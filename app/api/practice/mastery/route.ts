import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { authenticatedDatabase } from '../../../../lib/ai/auth';
import { AIError, normalizeError } from '../../../../lib/ai/openrouter';

export const runtime = 'nodejs';
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET(request: Request) {
  try {
    const { db, user } = await authenticatedDatabase(request);
    const courseId = new URL(request.url).searchParams.get('courseId');
    if (!courseId || !uuid.test(courseId)) throw new AIError('INVALID_INPUT', 400, 'Choose a valid course.');
    const { data: course, error: courseError } = await db.from('courses').select('id')
      .eq('id', courseId).eq('owner_id', user.id).maybeSingle();
    if (courseError || !course) throw new AIError('COURSE_NOT_FOUND', 404, 'Course not found.');
    const serviceUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!serviceUrl || !serviceKey) throw new AIError('PRACTICE_NOT_CONFIGURED', 503, 'Mastery tracking is not configured.');
    const admin = createClient(serviceUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await admin.from('topic_mastery').select('topic,attempts,correct_count,mastery_score,weakness_score,correct_streak,latest_result,last_practiced_at,next_review_at')
      .eq('owner_id', user.id).eq('course_id', courseId).order('weakness_score', { ascending: false });
    if (error) throw new AIError('MASTERY_UNAVAILABLE', 503, 'Could not load topic mastery.');
    return NextResponse.json({ topics: data || [] }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    const e = normalizeError(error);
    return NextResponse.json({ error: e.code, message: e.message }, { status: e.status });
  }
}
