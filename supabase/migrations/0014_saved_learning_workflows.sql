-- Additive learning workflow tables. Existing tables and user data remain untouched.
create table if not exists public.study_plan_items (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 course_id uuid not null references public.courses(id) on delete cascade,
 title text not null,
 details text,
 starts_at timestamptz not null,
 ends_at timestamptz,
 reminder_minutes integer not null default 15 check(reminder_minutes between 0 and 10080),
 completed_at timestamptz,
 created_at timestamptz not null default now(),
 check(ends_at is null or ends_at>starts_at)
);
create index if not exists study_plan_owner_start_idx on public.study_plan_items(owner_id,starts_at);
alter table public.study_plan_items enable row level security;
drop policy if exists study_plan_owner_all on public.study_plan_items;
create policy study_plan_owner_all on public.study_plan_items for all to authenticated using(owner_id=auth.uid()) with check(owner_id=auth.uid() and exists(select 1 from public.courses c where c.id=course_id and c.owner_id=auth.uid()));
-- Compatibility with the existing /flashcards experience and API.
create table if not exists public.flashcard_decks (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 course_id uuid not null references public.courses(id) on delete cascade,
 title text not null,
 source_refs uuid[] not null default '{}',
 created_at timestamptz not null default now()
);
alter table public.flashcards add column if not exists deck_id uuid references public.flashcard_decks(id) on delete cascade;
alter table public.flashcards add column if not exists ease_factor numeric(4,2) not null default 2.5;
alter table public.flashcards add column if not exists last_reviewed_at timestamptz;
alter table public.flashcards add column if not exists review_count integer not null default 0;
alter table public.flashcards add column if not exists repetitions integer not null default 0;
create index if not exists flashcard_decks_owner_course_idx on public.flashcard_decks(owner_id,course_id,created_at desc);
alter table public.flashcard_decks enable row level security;
drop policy if exists flashcard_decks_owner_all on public.flashcard_decks;
create policy flashcard_decks_owner_all on public.flashcard_decks for all to authenticated using(owner_id=auth.uid()) with check(owner_id=auth.uid() and exists(select 1 from public.courses c where c.id=course_id and c.owner_id=auth.uid()));
drop policy if exists shared_sources_read on public.sources;
create policy shared_sources_read on public.sources for select to authenticated using(exists(select 1 from public.resource_grants rg join public.group_members gm on gm.group_id=rg.group_id where rg.source_id=sources.id and gm.user_id=auth.uid() and rg.revoked_at is null));
drop policy if exists shared_chunks_read on public.source_chunks;
create policy shared_chunks_read on public.source_chunks for select to authenticated using(exists(select 1 from public.resource_grants rg join public.group_members gm on gm.group_id=rg.group_id where rg.source_id=source_chunks.source_id and gm.user_id=auth.uid() and rg.revoked_at is null));
