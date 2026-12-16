-- Recover uploads left in "processing" if a serverless worker is interrupted.
alter table public.sources add column if not exists processing_started_at timestamptz;
create index if not exists sources_processing_lease_idx on public.sources(processing_state,processing_started_at) where processing_state='processing';
