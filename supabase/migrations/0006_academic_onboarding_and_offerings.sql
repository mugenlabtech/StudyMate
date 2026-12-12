-- StudyMate academic profile onboarding and catalogue-to-student integration.
-- Apply after 0005_admin_academic.sql. Existing accounts remain valid and are prompted
-- by the application only while onboarding_completed_at is null.
alter table public.profiles
  add column if not exists academic_institution_id uuid references public.academic_institutions(id) on delete set null,
  add column if not exists academic_faculty_id uuid references public.academic_faculties(id) on delete set null,
  add column if not exists academic_department_id uuid references public.academic_departments(id) on delete set null,
  add column if not exists academic_level integer,
  add column if not exists academic_semester text,
  add column if not exists academic_session text,
  add column if not exists onboarding_completed_at timestamptz;

create index if not exists profiles_academic_directory_idx
  on public.profiles(academic_institution_id,academic_faculty_id,academic_department_id,academic_level);

-- A course can be offered to more than one department or level without duplicating
-- the central academic_courses record.
create table if not exists public.academic_course_offerings(
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.academic_courses(id) on delete cascade,
  department_id uuid references public.academic_departments(id) on delete cascade,
  level integer not null,
  semester text,
  academic_session text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique(course_id,department_id,level,semester,academic_session)
);

create table if not exists public.student_academic_courses(
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references auth.users(id) on delete cascade,
  offering_id uuid not null references public.academic_course_offerings(id) on delete cascade,
  enrolled_at timestamptz not null default now(),
  unique(student_id,offering_id)
);

alter table public.academic_course_offerings enable row level security;
alter table public.student_academic_courses enable row level security;

drop policy if exists "catalogue faculties" on public.academic_faculties;
create policy "catalogue faculties" on public.academic_faculties
  for select to authenticated using (exists(
    select 1 from public.academic_institutions i
    where i.id=institution_id and i.status='active'
  ));

drop policy if exists "catalogue departments" on public.academic_departments;
create policy "catalogue departments" on public.academic_departments
  for select to authenticated using (exists(
    select 1 from public.academic_faculties f
    join public.academic_institutions i on i.id=f.institution_id
    where f.id=faculty_id and i.status='active'
  ));

drop policy if exists "catalogue course offerings" on public.academic_course_offerings;
create policy "catalogue course offerings" on public.academic_course_offerings
  for select to authenticated using (active and exists(
    select 1 from public.academic_courses c
    where c.id=course_id and c.status='approved'
  ));

drop policy if exists "student academic courses read own" on public.student_academic_courses;
create policy "student academic courses read own" on public.student_academic_courses
  for select to authenticated using (student_id=auth.uid());
drop policy if exists "student academic courses insert own" on public.student_academic_courses;
create policy "student academic courses insert own" on public.student_academic_courses
  for insert to authenticated with check (
    student_id=auth.uid() and exists(
      select 1 from public.academic_course_offerings o
      where o.id=offering_id and o.active
    )
  );
drop policy if exists "student academic courses delete own" on public.student_academic_courses;
create policy "student academic courses delete own" on public.student_academic_courses
  for delete to authenticated using (student_id=auth.uid());

create index if not exists academic_course_offerings_lookup_idx
  on public.academic_course_offerings(department_id,level,semester,academic_session)
  where active=true;
create index if not exists student_academic_courses_student_idx
  on public.student_academic_courses(student_id);
