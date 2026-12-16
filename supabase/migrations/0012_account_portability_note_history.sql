-- Account portability, verified deletion and immutable note revision history.
create table if not exists public.note_versions (
 id uuid primary key default gen_random_uuid(),
 note_id uuid not null references public.notes(id) on delete cascade,
 owner_id uuid not null references auth.users(id) on delete cascade,
 course_id uuid not null references public.courses(id) on delete cascade,
 body text not null,
 version integer not null,
 source_id uuid references public.sources(id) on delete set null,
 source_version integer,
 saved_at timestamptz not null,
 archived_at timestamptz not null default now(),
 unique(note_id,version)
);
alter table public.note_versions enable row level security;
drop policy if exists "Students read own note versions" on public.note_versions;
create policy "Students read own note versions" on public.note_versions for select to authenticated using(owner_id=auth.uid());
create index if not exists note_versions_owner_course_idx on public.note_versions(owner_id,course_id,archived_at desc);

create or replace function public.archive_note_revision() returns trigger
language plpgsql security definer set search_path=public as $$
begin
 if old.body is distinct from new.body then
  insert into public.note_versions(note_id,owner_id,course_id,body,version,source_id,source_version,saved_at)
  values(old.id,old.owner_id,old.course_id,old.body,old.version,old.source_id,old.source_version,old.saved_at)
  on conflict(note_id,version) do nothing;
  new.version := greatest(old.version,1)+1;
  new.saved_at := now();
 end if;
 return new;
end $$;
drop trigger if exists notes_archive_revision on public.notes;
create trigger notes_archive_revision before update on public.notes
for each row execute function public.archive_note_revision();

-- Export/deletion endpoints use the authenticated user's ownership filters and the
-- server-only service role only for storage cleanup and auth.users deletion.
