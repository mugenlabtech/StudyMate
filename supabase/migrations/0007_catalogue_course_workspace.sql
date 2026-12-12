-- Connect canonical catalogue courses to the existing student-owned course workspace.
alter table public.courses
  add column if not exists catalog_course_id uuid references public.academic_courses(id) on delete set null;
create unique index if not exists courses_owner_catalog_course_idx
  on public.courses(owner_id,catalog_course_id) where catalog_course_id is not null;

-- A student may only enrol in an offering matching their saved academic profile.
drop policy if exists "student academic courses insert own" on public.student_academic_courses;
create policy "student academic courses insert own" on public.student_academic_courses
  for insert to authenticated with check (
    student_id=auth.uid() and exists(
      select 1 from public.academic_course_offerings o
      join public.academic_courses c on c.id=o.course_id
      join public.profiles p on p.id=auth.uid()
      where o.id=offering_id and o.active and c.status='approved'
        and c.institution_id=p.academic_institution_id
        and o.department_id=p.academic_department_id
        and o.level=p.academic_level
        and (o.semester is null or o.semester=p.academic_semester)
        and (o.academic_session is null or p.academic_session is null or o.academic_session=p.academic_session)
    )
  );

-- Treat NULL semester/session as one shared offering variant during admin upserts.
create unique index if not exists academic_course_offerings_unique_nulls_idx
  on public.academic_course_offerings(course_id,department_id,level,semester,academic_session)
  nulls not distinct;
