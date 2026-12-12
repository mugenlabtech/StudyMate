-- Durable CBT attempts and adaptive topic mastery. Server routes write these tables with service-role access.
create table if not exists public.assessment_attempts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  title text not null default 'Course practice',
  questions jsonb not null,
  answers jsonb not null default '{}'::jsonb,
  total_questions integer not null check(total_questions > 0),
  correct_answers integer,
  score numeric(5,2),
  status text not null default 'draft' check(status in ('draft','submitted')),
  created_at timestamptz not null default now(),
  submitted_at timestamptz
);
create index if not exists assessment_attempts_owner_course_idx
  on public.assessment_attempts(owner_id,course_id,created_at desc);
alter table public.assessment_attempts enable row level security;

create table if not exists public.topic_mastery (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  topic text not null,
  attempts integer not null default 0,
  correct_count integer not null default 0,
  mastery_score numeric(5,2) not null default 0,
  last_practiced_at timestamptz,
  next_review_at timestamptz,
  unique(owner_id,course_id,topic)
);
create index if not exists topic_mastery_due_idx
  on public.topic_mastery(owner_id,next_review_at);
alter table public.topic_mastery enable row level security;

create or replace function public.record_topic_mastery(
  p_owner uuid,p_course uuid,p_topic text,p_correct boolean
) returns void language plpgsql security definer set search_path=public as $$
declare v_attempts integer; v_correct integer; v_score numeric(5,2);
begin
  if p_topic is null or length(trim(p_topic))=0 then return; end if;
  insert into public.topic_mastery(owner_id,course_id,topic,attempts,correct_count,mastery_score,last_practiced_at,next_review_at)
  values(p_owner,p_course,trim(p_topic),1,case when p_correct then 1 else 0 end,
    case when p_correct then 100 else 0 end,now(),case when p_correct then now()+interval '3 days' else now()+interval '1 day' end)
  on conflict(owner_id,course_id,topic) do update set
    attempts=topic_mastery.attempts+1,
    correct_count=topic_mastery.correct_count+case when p_correct then 1 else 0 end,
    mastery_score=round(((topic_mastery.correct_count+case when p_correct then 1 else 0 end)::numeric/(topic_mastery.attempts+1))*100,2),
    last_practiced_at=now(),
    next_review_at=case
      when not p_correct then now()+interval '1 day'
      when ((topic_mastery.correct_count+1)::numeric/(topic_mastery.attempts+1))*100 >= 85 then now()+interval '14 days'
      when ((topic_mastery.correct_count+1)::numeric/(topic_mastery.attempts+1))*100 >= 70 then now()+interval '7 days'
      else now()+interval '3 days' end;
end $$;
revoke all on function public.record_topic_mastery(uuid,uuid,text,boolean) from public,anon,authenticated;
grant execute on function public.record_topic_mastery(uuid,uuid,text,boolean) to service_role;
