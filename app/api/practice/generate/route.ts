import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { authenticatedDatabase } from '../../../../lib/ai/auth';
import { generateAcademicAI } from '../../../../../lib/ai/service';
import { AIError, normalizeError } from '../../../../../lib/ai/openrouter';

export const runtime = 'nodejs';
export const maxDuration = 60;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  try {
    const { db, user } = await authenticatedDatabase(request);
    const body = await request.json();
    if (!body || typeof body.courseId !== 'string' || !uuid.test(body.courseId)) {
      throw new AIError('INVALID_INPUT', 400, 'Choose a course before generating practice.');
    }
    const count = Number(body.count ?? 10);
    if (!Number.isInteger(count) || count < 5 || count > 20) {
      throw new AIError('INVALID_INPUT', 400, 'Choose between 5 and 20 questions.');
    }
    const { data: course, error: courseError } = await db.from('courses')
      .select('id,code,title').eq('id', body.courseId).eq('owner_id', user.id).single();
    if (courseError || !course) throw new AIError('COURSE_NOT_FOUND', 404, 'Course not found.');

    const result = await generateAcademicAI(db, {
      userId: user.id, courseId: course.id, feature: 'cbt', maxTokens: Math.min(5000, count * 240),
      prompt: `Create ${count} multiple-choice revision questions for ${course.code} — ${course.title || 'this course'}. Use the student's processed course sources where available. Mix recall, understanding and application. Every question must have exactly four plausible options. Return each question with: question (string), options (array of four strings), correct_answer (exactly one option string), explanation (brief rationale), topic (specific concept), and difficulty (easy, medium or hard). Do not put the correct answer in the question text. Avoid duplicate questions. If source material is missing, create clearly general course-level questions without pretending they came from uploaded notes.`
    });

    const output = result.output as { questions?: unknown[]; title?: unknown };
    if (!Array.isArray(output.questions) || output.questions.length < 5) {
      throw new AIError('AI_INVALID_QUESTIONS', 502, 'The AI did not return enough usable questions. Please try again.');
    }
    const questions = output.questions.slice(0, count).map((item, index) => {
      if (!item || typeof item !== 'object') throw new AIError('AI_INVALID_QUESTIONS', 502, 'A generated question was incomplete.');
      const q = item as Record<string, unknown>;
      const options = Array.isArray(q.options) ? q.options.map(value => typeof value === 'string' ? value : '').filter(Boolean) : [];
      const answer = typeof q.correct_answer === 'string' ? q.correct_answer : typeof q.answer === 'string' ? q.answer : '';
      const correctAnswer = /^[A-D]$/i.test(answer) ? options[answer.toUpperCase().charCodeAt(0) - 65] : answer;
      if (typeof q.question !== 'string' || !q.question.trim() || options.length !== 4 || !options.includes(correctAnswer)) {
        throw new AIError('AI_INVALID_QUESTIONS', 502, 'A generated question did not contain four options and a valid answer. Please regenerate.');
      }
      return {
        id: `q${index + 1}`, question: q.question.trim(), options,
        correctAnswer, explanation: typeof q.explanation === 'string' ? q.explanation : '',
        topic: typeof q.topic === 'string' && q.topic.trim() ? q.topic.trim().slice(0, 120) : 'General',
        difficulty: typeof q.difficulty === 'string' ? q.difficulty : 'medium'
      };
    });

    const serviceUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!serviceUrl || !serviceKey) throw new AIError('PRACTICE_NOT_CONFIGURED', 503, 'Practice storage is not configured.');
    const admin = createClient(serviceUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const title = typeof output.title === 'string' ? output.title : `${course.code} practice`;
    const { data: attempt, error: saveError } = await admin.from('assessment_attempts')
      .insert({ owner_id: user.id, course_id: course.id, title, questions, total_questions: questions.length })
      .select('id').single();
    if (saveError || !attempt) throw new AIError('PRACTICE_SAVE_FAILED', 503, 'Could not save this practice attempt.');
    return NextResponse.json({
      attemptId: attempt.id, title,
      questions: questions.map(({ correctAnswer, explanation, ...question }) => question),
      model: result.model
    }, { status: 201, headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    const e = normalizeError(error);
    return NextResponse.json({ error: e.code, message: e.message }, { status: e.status, headers: { 'Cache-Control': 'no-store' } });
  }
}
