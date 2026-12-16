-- Additive learning workflow tables. Existing tables and user data remain untouched.
create table if not exists public.flashcard_sets (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 course_id uuid not null references public.courses(id) on delete cascade,
 title text not null,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table if not exists public.flashcard_set_items (
 id uuid primary key default gen_random_uuid(),
 set_id uuid not null references public.flashcard_sets(id) on delete cascade,
 owner_id uuid not null references auth.users(id) on delete cascade,
 question text not null,
 answer text not null,
 due_at timestamptz not null default now(),
 interval_days integer not null default 0,
 repetitions integer not null default 0,
 created_at timestamptz not null default now()
);
create index if not exists flashcard_sets_owner_course_idx on public.flashcard_sets(owner_id,course_id,updated_at desc);
create index if not exists flashcard_items_set_due_idx on public.flashcard_set_items(set_id,due_at);
alter table public.flashcard_sets enable row level security;
alter table public.flashcard_set_items enable row level security;
drop policy if exists flashcard_sets_owner_all on public.flashcard_sets;
create policy flashcard_sets_owner_all on public.flashcard_sets for all to authenticated using(owner_id=auth.uid()) with check(owner_id=auth.uid() and exists(select 1 from public.courses c where c.id=course_id and c.owner_id=auth.uid()));
drop policy if exists flashcard_items_owner_all on public.flashcard_set_items;
create policy flashcard_items_owner_all on public.flashcard_set_items for all to authenticated using(owner_id=auth.uid() and exists(select 1 from public.flashcard_sets s where s.id=set_id and s.owner_id=auth.uid())) with check(owner_id=auth.uid() and exists(select 1 from public.flashcard_sets s where s.id=set_id and s.owner_id=auth.uid()));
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
create table if not exists public.source_shares (
 id uuid primary key default gen_random_uuid(),
 source_id uuid not null references public.sources(id) on delete cascade,
 owner_id uuid not null references auth.users(id) on delete cascade,
 recipient_id uuid not null references auth.users(id) on delete cascade,
 permission text not null default 'view' check(permission in ('view')),
 created_at timestamptz not null default now(),
 revoked_at timestamptz,
 unique(source_id,recipient_id)
);
create index if not exists source_shares_recipient_idx on public.source_shares(recipient_id) where revoked_at is null;
alter table public.source_shares enable row level security;
drop policy if exists source_shares_owner_manage on public.source_shares;
create policy source_shares_owner_manage on public.source_shares for all to authenticated using(owner_id=auth.uid()) with check(owner_id=auth.uid() and exists(select 1 from public.sources s where s.id=source_id and s.owner_id=auth.uid()));
drop policy if exists source_shares_recipient_read on public.source_shares;
create policy source_shares_recipient_read on public.source_shares for select to authenticated using(recipient_id=auth.uid() and revoked_at is null);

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
create policy shared_sources_read on public.sources for select to authenticated using(exists(select 1 from public.source_shares sh where sh.source_id=sources.id and sh.recipient_id=auth.uid() and sh.revoked_at is null));
drop policy if exists shared_chunks_read on public.source_chunks;
create policy shared_chunks_read on public.source_chunks for select to authenticated using(exists(select 1 from public.source_shares sh where sh.source_id=source_chunks.source_id and sh.recipient_id=auth.uid() and sh.revoked_at is null));
