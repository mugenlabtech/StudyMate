-- Audio binaries remain in the private-sources bucket; this table stores only owned lesson metadata and segment provenance.
create table if not exists public.generated_audio_lessons (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 course_id uuid not null references public.courses(id) on delete cascade,
 title text not null,
 model text not null,
 segments jsonb not null,
 created_at timestamptz not null default now()
);
create index if not exists generated_audio_owner_course_idx on public.generated_audio_lessons(owner_id,course_id,created_at desc);
alter table public.generated_audio_lessons enable row level security;
drop policy if exists generated_audio_owner_read on public.generated_audio_lessons;
create policy generated_audio_owner_read on public.generated_audio_lessons for select to authenticated using(owner_id=auth.uid());
