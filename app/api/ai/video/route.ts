import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { authenticatedDatabase } from '../../../../lib/ai/auth';
import { AIError, normalizeError } from '../../../../lib/ai/openrouter';
import { captionsToVtt, buildGroundedVideoLesson, type GroundedVideoLesson, type SelectedMaterial } from '../../../../lib/ai/video-lesson';
import { downloadStudyVideo, getStudyVideo, studyVideoModel, submitStudyVideo } from '../../../../lib/ai/video';

export const runtime = 'nodejs';
export const maxDuration = 60;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function adminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new AIError('VIDEO_STORAGE_NOT_CONFIGURED', 503, 'Video storage is not configured.');
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
function errorResponse(error: unknown) {
  const e = normalizeError(error);
  return NextResponse.json({ error: e.code, message: e.message }, { status: e.status, headers: { 'Cache-Control': 'no-store' } });
}
function normalizeStatus(status: string) {
  if (['queued','pending','in_queue'].includes(status)) return 'pending';
  if (['processing','in_progress','running'].includes(status)) return 'processing';
  if (['completed','failed','cancelled','expired'].includes(status)) return status;
  return 'processing';
}
async function signedResult(admin: ReturnType<typeof adminClient>, job: any) {
  const { data: video, error: videoError } = await admin.storage.from('generated-videos').createSignedUrl(job.storage_path, 3600);
  if (videoError || !video) throw new AIError('VIDEO_URL_FAILED', 503, 'Saved video is temporarily unavailable.');
  let captionsUrl: string | undefined;
  if (job.captions_path) {
    const { data: captions } = await admin.storage.from('generated-videos').createSignedUrl(job.captions_path, 3600);
    captionsUrl = captions?.signedUrl;
  }
  return { id: job.id, status: job.status, title: job.title, model: job.model, videoUrl: video.signedUrl, captionsUrl, sourceRefs: job.source_refs || [] };
}
export async function POST(request: Request) {
  try {
    const { db, user } = await authenticatedDatabase(request);
    const body = await request.json() as { courseId?: string; prompt?: string; title?: string; materialIds?: SelectedMaterial[]; retryJobId?: string };
    if (body.retryJobId) {
      if (!uuid.test(body.retryJobId)) throw new AIError('INVALID_INPUT', 400, 'Invalid video job ID.');
      const admin = adminClient();
      const { data: previous, error: previousError } = await admin.from('video_generation_jobs').select('*').eq('id', body.retryJobId).eq('owner_id', user.id).maybeSingle();
      if (previousError || !previous) throw new AIError('VIDEO_NOT_FOUND', 404, 'Video job not found.');
      if (previous.status !== 'failed') throw new AIError('VIDEO_NOT_RETRYABLE', 409, 'Only failed video renders can be retried.');
      if ((previous.retry_count || 0) >= 2) throw new AIError('VIDEO_RETRY_LIMIT', 429, 'This video has reached its two-retry limit.');
      const upstream = await submitStudyVideo(previous.prompt, request.signal);
      if (!upstream.id) throw new AIError('VIDEO_INVALID_RESPONSE', 502, 'OpenRouter did not return a retry job ID.');
      const { data: retried, error: retryError } = await admin.from('video_generation_jobs').update({
        provider_job_id: upstream.id, status: normalizeStatus(upstream.status || 'pending'),
        retry_count: (previous.retry_count || 0) + 1, last_error: null, storage_path: null,
        captions_path: null, completed_at: null,
      }).eq('id', previous.id).eq('owner_id', user.id).eq('status', 'failed').select('id,status,title,model,created_at,source_refs').single();
      if (retryError || !retried) throw new AIError('VIDEO_RETRY_SAVE_FAILED', 503, 'The retry was submitted but StudyMate could not update the job record.');
      return NextResponse.json({ job: retried }, { status: 202, headers: { 'Cache-Control': 'no-store' } });
    }
    if (!body.courseId || !uuid.test(body.courseId) || typeof body.prompt !== 'string' || body.prompt.trim().length < 3 || body.prompt.length > 3000) {
      throw new AIError('INVALID_INPUT', 400, 'Choose a course and describe the concept you want explained.');
    }
    // The lesson plan is built from this student's authorised, processed course notes,
    // document chunks and lecture transcripts before any paid video request is submitted.
    if (!Array.isArray(body.materialIds) || body.materialIds.length < 1 || body.materialIds.length > 8) throw new AIError('SELECT_MATERIALS', 400, 'Select one to eight specific course materials before generating the video.');
    const lesson = await buildGroundedVideoLesson(db, user.id, body.courseId, body.prompt.trim(), body.materialIds, request.signal);
    const prompt = [
      'Generate an 8-second, 16:9, 720p educational visual clip for a university lesson.',
      'The following narration and visual plan were derived from the student\'s authorised course materials. Preserve their meaning exactly.',
      'Do not introduce extra scientific claims, labels, numbers or terminology. Avoid gibberish text and subtitles; captions are supplied separately.',
      'Lesson title: ' + lesson.title,
      'Narration: ' + lesson.narration,
      'Visual direction: ' + lesson.visualPrompt,
    ].join('\n');
    const upstream = await submitStudyVideo(prompt, request.signal);
    if (!upstream.id) throw new AIError('VIDEO_INVALID_RESPONSE', 502, 'OpenRouter did not return a video job ID.');
    const { data, error } = await adminClient().from('video_generation_jobs').insert({
      owner_id: user.id,
      course_id: body.courseId,
      title: lesson.title || (body.title || body.prompt).trim().slice(0, 120),
      prompt,
      lesson_script: JSON.stringify(lesson),
      source_refs: lesson.sourceRefs,
      provider_job_id: upstream.id,
      model: studyVideoModel(),
      status: normalizeStatus(upstream.status || 'pending'),
    }).select('id,status,title,model,created_at,source_refs').single();
    if (error || !data) throw new AIError('VIDEO_JOB_SAVE_FAILED', 503, 'The video request was submitted, but StudyMate could not save its job record. Check your video jobs before retrying.');
    return NextResponse.json({ job: data, lesson: { title: lesson.title, narration: lesson.narration, sourceRefs: lesson.sourceRefs } }, { status: 202, headers: { 'Cache-Control': 'no-store' } });
  } catch (error) { return errorResponse(error); }
}
export async function GET(request: Request) {
  try {
    const { user } = await authenticatedDatabase(request);
    const id = new URL(request.url).searchParams.get('id');
    if (!id || !uuid.test(id)) throw new AIError('INVALID_INPUT', 400, 'A valid video job ID is required.');
    const admin = adminClient();
    const { data: job, error } = await admin.from('video_generation_jobs').select('*').eq('id', id).eq('owner_id', user.id).maybeSingle();
    if (error || !job) throw new AIError('VIDEO_NOT_FOUND', 404, 'Video generation job not found.');
    if (job.status === 'completed' && job.storage_path) return NextResponse.json({ job: await signedResult(admin, job) });
    if (['failed','cancelled','expired'].includes(job.status)) return NextResponse.json({ job: { id: job.id, status: job.status, title: job.title, error: job.last_error } });
    const upstream = await getStudyVideo(job.provider_job_id, request.signal);
    const status = normalizeStatus(upstream.status);
    if (status === 'completed') {
      const bytes = await downloadStudyVideo(upstream, request.signal);
      if (!bytes.length || bytes.length > 200 * 1024 * 1024) throw new AIError('VIDEO_SIZE_INVALID', 502, 'The generated video is empty or too large.');
      const lesson = JSON.parse(job.lesson_script || '{}') as GroundedVideoLesson;
      const videoPath = user.id + '/' + job.id + '.mp4';
      const captionPath = user.id + '/' + job.id + '.vtt';
      const { error: uploadError } = await admin.storage.from('generated-videos').upload(videoPath, bytes, { contentType: 'video/mp4', upsert: true });
      if (uploadError) throw new AIError('VIDEO_SAVE_FAILED', 503, 'The video was generated but could not be saved to your StudyMate library.');
      const { error: captionError } = await admin.storage.from('generated-videos').upload(captionPath, captionsToVtt(lesson.captions), { contentType: 'text/vtt', upsert: true });
      if (captionError) throw new AIError('VIDEO_CAPTIONS_SAVE_FAILED', 503, 'The video was saved, but its captions could not be saved.');
      const { error: updateError } = await admin.from('video_generation_jobs').update({ status: 'completed', storage_path: videoPath, captions_path: captionPath, completed_at: new Date().toISOString() }).eq('id', id).eq('owner_id', user.id);
      if (updateError) throw new AIError('VIDEO_SAVE_FAILED', 503, 'The video was saved but its library record could not be updated.');
      const { data: saved, error: readError } = await admin.from('video_generation_jobs').select('*').eq('id', id).single();
      if (readError || !saved) throw new AIError('VIDEO_SAVE_FAILED', 503, 'The completed video record could not be reloaded.');
      return NextResponse.json({ job: await signedResult(admin, saved) });
    }
    await admin.from('video_generation_jobs').update({
      status,
      last_error: status === 'failed' ? (typeof upstream.error === 'string' ? upstream.error : upstream.error?.message || 'Video generation failed.') : null,
    }).eq('id', id).eq('owner_id', user.id);
    return NextResponse.json({ job: { id, status, title: job.title, model: job.model, sourceRefs: job.source_refs || [] } }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) { return errorResponse(error); }
}
