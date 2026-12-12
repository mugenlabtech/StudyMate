-- Preserve original lecture transcripts independently from AI-generated study notes.
create table if not exists public.source_transcripts (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null unique references public.sources(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  transcript text not null,
  provider_model text not null,
  created_at timestamptz not null default now()
);
alter table public.source_transcripts enable row level security;
drop policy if exists "transcripts read own" on public.source_transcripts;
create policy "transcripts read own" on public.source_transcripts
  for select to authenticated using (owner_id=auth.uid());
create index if not exists source_transcripts_owner_idx
  on public.source_transcripts(owner_id,created_at desc);
