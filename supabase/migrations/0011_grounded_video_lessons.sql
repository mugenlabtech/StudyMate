alter table public.video_generation_jobs
  add column if not exists lesson_script text,
  add column if not exists source_refs uuid[] not null default '{}',
  add column if not exists captions_path text,
  add column if not exists retry_count integer not null default 0;
