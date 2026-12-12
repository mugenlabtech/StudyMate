import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const authorization = request.headers.get('authorization');
  if (!url || !key) return NextResponse.json({ error: 'Service unavailable.' }, { status: 503 });
  if (!authorization?.startsWith('Bearer ')) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });

  const db = createClient(url, key, { global: { headers: { Authorization: authorization } }, auth: { persistSession: false, autoRefreshToken: false } });
  const token = authorization.slice(7);
  const { data: { user }, error: authError } = await db.auth.getUser(token);
  if (authError || !user) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });

  let body: { offeringId?: string };
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'Invalid request.' }, { status: 400 }); }
  const offeringId = body.offeringId;
  if (typeof offeringId !== 'string' || !/^[0-9a-f-]{36}$/i.test(offeringId)) {
    return NextResponse.json({ error: 'Choose a valid course offering.' }, { status: 400 });
  }

  const { data: profile, error: profileError } = await db.from('profiles')
    .select('academic_institution_id,academic_department_id,academic_level,academic_semester,academic_session')
    .eq('id', user.id).single();
  if (profileError || !profile?.academic_institution_id || !profile.academic_department_id || !profile.academic_level) {
    return NextResponse.json({ error: 'Complete your academic profile before enrolling.' }, { status: 409 });
  }

  const { data: offering, error: offeringError } = await db.from('academic_course_offerings')
    .select('id,course_id,department_id,level,semester,academic_session,active,academic_courses!inner(id,code,title,institution_id,status)')
    .eq('id', offeringId).eq('active', true).eq('department_id', profile.academic_department_id)
    .eq('level', profile.academic_level).eq('academic_courses.institution_id', profile.academic_institution_id)
    .eq('academic_courses.status', 'approved').maybeSingle();
  if (offeringError || !offering) return NextResponse.json({ error: 'This course is not available for your academic profile.' }, { status: 404 });
  if (offering.semester && profile.academic_semester && offering.semester !== profile.academic_semester) {
    return NextResponse.json({ error: 'This course is offered in a different semester.' }, { status: 409 });
  }
  if (offering.academic_session && profile.academic_session && offering.academic_session !== profile.academic_session) {
    return NextResponse.json({ error: 'This course is offered in a different academic session.' }, { status: 409 });
  }

  const { data: existing } = await db.from('courses').select('id').eq('owner_id', user.id)
    .eq('catalog_course_id', offering.course_id).maybeSingle();
  if (existing) return NextResponse.json({ course: existing, alreadyEnrolled: true });

  const { error: enrolError } = await db.from('student_academic_courses')
    .upsert({ student_id: user.id, offering_id: offering.id }, { onConflict: 'student_id,offering_id', ignoreDuplicates: true });
  if (enrolError) return NextResponse.json({ error: 'Could not save course enrolment.' }, { status: 503 });

  const academicCourse = Array.isArray(offering.academic_courses) ? offering.academic_courses[0] : offering.academic_courses;
  const { data: course, error: courseError } = await db.from('courses').insert({
    owner_id: user.id, catalog_course_id: offering.course_id, code: academicCourse.code,
    title: academicCourse.title, semester: offering.semester || profile.academic_semester,
    level: offering.level
  }).select('id,code,title,semester,level,catalog_course_id').single();
  if (courseError) {
    await db.from('student_academic_courses').delete().eq('student_id', user.id).eq('offering_id', offering.id);
    return NextResponse.json({ error: 'Enrolment could not be added to your course workspace.' }, { status: 503 });
  }
  return NextResponse.json({ course, alreadyEnrolled: false }, { status: 201 });
}
