-- Durable flashcard decks, scheduled study reminders and revocable resource sharing.
create table if not exists public.flashcard_decks (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 course_id uuid not null references public.courses(id) on delete cascade,
 title text not null,
 source_refs uuid[] not null default '{}',
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
alter table public.flashcards add column if not exists deck_id uuid references public.flashcard_decks(id) on delete cascade;
alter table public.flashcards add column if not exists last_reviewed_at timestamptz;
alter table public.flashcards add column if not exists ease_factor numeric(4,2) not null default 2.50;
alter table public.flashcards add column if not exists repetitions integer not null default 0;
alter table public.flashcards add column if not exists review_count integer not null default 0;
alter table public.study_tasks add column if not exists reminder_at timestamptz;
alter table public.study_tasks add column if not exists reminder_sent_at timestamptz;
alter table public.study_tasks add column if not exists updated_at timestamptz not null default now();
alter table public.flashcard_decks enable row level security;
drop policy if exists flashcard_decks_owner on public.flashcard_decks;
create policy flashcard_decks_owner on public.flashcard_decks for all to authenticated using(owner_id=auth.uid()) with check(owner_id=auth.uid() and exists(select 1 from public.courses c where c.id=course_id and c.owner_id=auth.uid()));
create index if not exists flashcards_deck_due_idx on public.flashcards(owner_id,deck_id,due_at);
create index if not exists study_tasks_reminder_idx on public.study_tasks(owner_id,reminder_at) where done=false and reminder_at is not null;
-- Share grants are deliberately read-only and can be revoked by their owner.
alter table public.resource_grants add column if not exists revoked_at timestamptz;
create index if not exists resource_grants_active_idx on public.resource_grants(source_id,group_id) where revoked_at is null;

-- Durable study sessions for the dedicated planner API.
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
create policy study_plan_owner_all on public.study_plan_items for all to authenticated
 using(owner_id=auth.uid())
 with check(owner_id=auth.uid() and exists(select 1 from public.courses c where c.id=course_id and c.owner_id=auth.uid()));
