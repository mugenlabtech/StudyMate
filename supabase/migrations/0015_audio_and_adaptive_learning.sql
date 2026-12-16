-- Persist generated narrated lessons and improve recency-sensitive mastery.
create table if not exists public.generated_audio_lessons(
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 course_id uuid not null references public.courses(id) on delete cascade,
 title text not null,
 model text not null,
 segments jsonb not null,
 created_at timestamptz not null default now()
);
alter table public.generated_audio_lessons enable row level security;
drop policy if exists generated_audio_owner on public.generated_audio_lessons;
create policy generated_audio_owner on public.generated_audio_lessons for select to authenticated using(owner_id=auth.uid());
create index if not exists generated_audio_owner_idx on public.generated_audio_lessons(owner_id,course_id,created_at desc);
alter table public.topic_mastery add column if not exists correct_streak integer not null default 0;
alter table public.topic_mastery add column if not exists latest_result boolean;
alter table public.topic_mastery add column if not exists weakness_score numeric(5,2) not null default 100;
create or replace function public.record_topic_mastery(p_owner uuid,p_course uuid,p_topic text,p_correct boolean)
returns void language plpgsql security definer set search_path=public as $$
declare v_score numeric(5,2); v_streak integer; v_due timestamptz;
begin
 if p_topic is null or length(trim(p_topic))=0 then return; end if;
 insert into public.topic_mastery(owner_id,course_id,topic,attempts,correct_count,mastery_score,last_practiced_at,next_review_at,correct_streak,latest_result,weakness_score)
 values(p_owner,p_course,trim(p_topic),1,case when p_correct then 1 else 0 end,case when p_correct then 100 else 0 end,now(),case when p_correct then now()+interval '3 days' else now()+interval '1 day' end,case when p_correct then 1 else 0 end,p_correct,case when p_correct then 0 else 100 end)
 on conflict(owner_id,course_id,topic) do update set
 attempts=topic_mastery.attempts+1,
 correct_count=topic_mastery.correct_count+case when p_correct then 1 else 0 end,
 mastery_score=round(greatest(0,least(100,topic_mastery.mastery_score*0.72+case when p_correct then 28 else 0 end)),2),
 correct_streak=case when p_correct then topic_mastery.correct_streak+1 else 0 end,
 latest_result=p_correct,
 weakness_score=round(greatest(0,least(100,100-(topic_mastery.mastery_score*0.72+case when p_correct then 28 else 0 end))),2),
 last_practiced_at=now(),
 next_review_at=case
  when not p_correct then now()+interval '12 hours'
  when topic_mastery.mastery_score*0.72+28 >= 90 then now()+interval '14 days'
  when topic_mastery.mastery_score*0.72+28 >= 75 then now()+interval '7 days'
  else now()+interval '2 days' end;
end $$;
revoke all on function public.record_topic_mastery(uuid,uuid,text,boolean) from public,anon,authenticated;
grant execute on function public.record_topic_mastery(uuid,uuid,text,boolean) to service_role;
