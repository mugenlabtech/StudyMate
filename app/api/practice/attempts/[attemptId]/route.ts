import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { authenticatedDatabase } from '../../../../../lib/ai/auth';
import { AIError, normalizeError } from '../../../../../lib/ai/openrouter';

export const runtime = 'nodejs';
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
type Question = { id: string; question: string; options: string[]; correctAnswer: string; explanation: string; topic: string; difficulty: string };

export async function POST(request: Request, { params }: { params: Promise<{ attemptId: string }> }) {
  try {
    const { db, user } = await authenticatedDatabase(request);
    const { attemptId } = await params;
    if (!uuid.test(attemptId)) throw new AIError('INVALID_INPUT', 400, 'Invalid practice attempt.');
    const body = await request.json();
    if (!body || !body.answers || typeof body.answers !== 'object' || Array.isArray(body.answers)) {
      throw new AIError('INVALID_INPUT', 400, 'Submit your selected answers.');
    }
    const serviceUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!serviceUrl || !serviceKey) throw new AIError('PRACTICE_NOT_CONFIGURED', 503, 'Practice storage is not configured.');
    const admin = createClient(serviceUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: attempt, error: attemptError } = await admin.from('assessment_attempts')
      .select('id,owner_id,course_id,title,questions,status').eq('id', attemptId).eq('owner_id', user.id).single();
    if (attemptError || !attempt) throw new AIError('ATTEMPT_NOT_FOUND', 404, 'Practice attempt not found.');
    if (attempt.status !== 'draft') throw new AIError('ATTEMPT_ALREADY_SUBMITTED', 409, 'This practice attempt has already been submitted.');

    const questions = attempt.questions as Question[];
    const submitted = body.answers as Record<string, unknown>;
    const answers: Record<string, string> = {};
    let correct = 0;
    const topicResults = new Map<string, { correct: boolean }[]>();
    for (const question of questions) {
      const selected = typeof submitted[question.id] === 'string' ? String(submitted[question.id]) : '';
      answers[question.id] = selected;
      const isCorrect = !!selected && selected.trim().toLocaleLowerCase() === question.correctAnswer.trim().toLocaleLowerCase();
      if (isCorrect) correct++;
      const topic = question.topic || 'General';
      topicResults.set(topic, [...(topicResults.get(topic) || []), { correct: isCorrect }]);
    }
    const score = Math.round((correct / questions.length) * 10000) / 100;
    const { data: updated, error: updateError } = await admin.from('assessment_attempts')
      .update({ answers, correct_answers: correct, score, status: 'submitted', submitted_at: new Date().toISOString() })
      .eq('id', attemptId).eq('owner_id', user.id).eq('status', 'draft').select('id').maybeSingle();
    if (updateError || !updated) throw new AIError('ATTEMPT_SUBMIT_FAILED', 409, 'This attempt could not be submitted. Refresh and check its status.');

    let masteryUpdated = true;
    for (const [topic, results] of topicResults) {
      for (const result of results) {
        const { error } = await admin.rpc('record_topic_mastery', {
          p_owner: user.id, p_course: attempt.course_id, p_topic: topic, p_correct: result.correct
        });
        if (error) masteryUpdated = false;
      }
    }
    const { data: mastery } = await admin.from('topic_mastery')
      .select('topic,attempts,correct_count,mastery_score,last_practiced_at,next_review_at')
      .eq('owner_id', user.id).eq('course_id', attempt.course_id)
      .order('mastery_score', { ascending: true }).limit(20);

    const reviewedQuestions = questions.map(question => ({
      id: question.id, question: question.question, options: question.options,
      selectedAnswer: answers[question.id], correctAnswer: question.correctAnswer,
      isCorrect: !!answers[question.id] && answers[question.id].trim().toLocaleLowerCase() === question.correctAnswer.trim().toLocaleLowerCase(),
      explanation: question.explanation, topic: question.topic
    }));
    return NextResponse.json({
      score, correct, total: questions.length, questions: reviewedQuestions,
      mastery: mastery || [], masteryUpdated,
      weakTopics: (mastery || []).filter((item: any) => Number(item.mastery_score) < 70).map((item: any) => item.topic)
    });
  } catch (error) {
    const e = normalizeError(error);
    return NextResponse.json({ error: e.code, message: e.message }, { status: e.status, headers: { 'Cache-Control': 'no-store' } });
  }
}
