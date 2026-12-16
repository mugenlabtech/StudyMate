create table if not exists public.video_generation_jobs (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null references auth.users(id) on delete cascade, course_id uuid not null references public.courses(id) on delete cascade, title text not null, prompt text not null, provider_job_id text not null unique, model text not null, status text not null default 'pending' check(status in ('pending','processing','completed','failed','cancelled','expired')), storage_path text, last_error text, created_at timestamptz not null default now(), completed_at timestamptz
);
create index if not exists video_generation_jobs_owner_created_idx on public.video_generation_jobs(owner_id,created_at desc);
alter table public.video_generation_jobs enable row level security;
create policy "Users can view their own generated videos" on public.video_generation_jobs for select to authenticated using(auth.uid()=owner_id);
create policy "Users can create their own generated videos" on public.video_generation_jobs for insert to authenticated with check(auth.uid()=owner_id);
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('generated-videos','generated-videos',false,209715200,array['video/mp4']) on conflict(id) do update set public=false,file_size_limit=209715200,allowed_mime_types=array['video/mp4'];
create policy "Users can read their generated videos" on storage.objects for select to authenticated using(bucket_id='generated-videos' and (storage.foldername(name))[1]=auth.uid()::text);


-- Fields required by the grounded lesson workflow, retries and caption sidecar.
alter table public.video_generation_jobs add column if not exists lesson_script text;
alter table public.video_generation_jobs add column if not exists source_refs jsonb not null default '[]'::jsonb;
alter table public.video_generation_jobs add column if not exists retry_count integer not null default 0;
alter table public.video_generation_jobs add column if not exists captions_path text;
