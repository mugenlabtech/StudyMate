import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const runtime = 'nodejs';

function clientFor(request: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const token = request.headers.get('authorization');
  if (!url || !key) throw new Error('Catalogue is not configured.');
  if (!token?.startsWith('Bearer ')) throw new Error('Sign in required.');
  return { db: createClient(url, key, { global: { headers: { Authorization: token } }, auth: { persistSession: false, autoRefreshToken: false } }), token: token.slice(7) };
}

export async function GET(request: Request) {
  try {
    const { db, token } = clientFor(request);
    const { data: { user }, error: authError } = await db.auth.getUser(token);
    if (authError || !user) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });

    const { data: profile, error: profileError } = await db.from('profiles')
      .select('academic_institution_id,academic_department_id,academic_level,academic_semester,academic_session')
      .eq('id', user.id).maybeSingle();
    if (profileError) return NextResponse.json({ error: 'Could not read your academic profile.' }, { status: 503 });
    if (!profile?.academic_institution_id || !profile.academic_department_id || !profile.academic_level) {
      return NextResponse.json({ courses: [], profileIncomplete: true });
    }

    const params = new URL(request.url).searchParams;
    const term = (params.get('q') || '').trim().slice(0, 40).replace(/[%,()]/g, '');
    let query = db.from('academic_course_offerings')
      .select('id,course_id,department_id,level,semester,academic_session,academic_courses!inner(id,code,title,institution_id,status)')
      .eq('active', true)
      .eq('department_id', profile.academic_department_id)
      .eq('level', profile.academic_level)
      .eq('academic_courses.institution_id', profile.academic_institution_id)
      .eq('academic_courses.status', 'approved')
      .order('created_at', { ascending: true })
      .limit(100);
    if (profile.academic_semester) query = query.or(`semester.is.null,semester.eq."${profile.academic_semester}"`);
    if (profile.academic_session) query = query.or(`academic_session.is.null,academic_session.eq."${profile.academic_session}"`);
    if (term) query = query.or(`code.ilike.%${term}%,title.ilike.%${term}%`, { foreignTable: 'academic_courses' });
    const { data, error } = await query;
    if (error) return NextResponse.json({ error: 'Course catalogue unavailable.' }, { status: 503 });

    const { data: enrolled, error: enrolledError } = await db.from('student_academic_courses')
      .select('offering_id').eq('student_id', user.id);
    if (enrolledError) return NextResponse.json({ error: 'Could not load your enrolments.' }, { status: 503 });
    const enrolledIds = new Set((enrolled || []).map(row => row.offering_id));
    const courses = (data || []).map((row: any) => ({
      offeringId: row.id, courseId: row.course_id, code: row.academic_courses.code,
      title: row.academic_courses.title, level: row.level, semester: row.semester,
      academicSession: row.academic_session, enrolled: enrolledIds.has(row.id)
    }));
    return NextResponse.json({ courses, profileIncomplete: false }, { headers: { 'Cache-Control': 'private, max-age=20' } });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Catalogue request failed.';
    return NextResponse.json({ error: message }, { status: message === 'Sign in required.' ? 401 : 503 });
  }
}
