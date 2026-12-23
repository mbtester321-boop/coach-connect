-- Weekly schedule, coach access to their athletes' training, coach-athlete
-- messages, and athlete reports on exercise demo videos.

-- ---------------------------------------------------------------------------
-- Weekly schedule: every workout sits on a day of a week of its plan.

alter table public.workouts
  add column week integer not null default 1 check (week between 1 and 52),
  add column day integer not null default 1 check (day between 1 and 7);

-- Spread existing workouts over the days of week 1, in their current order.
update public.workouts w
set day = least(r.position, 7)
from (
  select id, row_number() over (partition by plan_id order by order_index, created_at) as position
  from public.workouts
) r
where r.id = w.id;

drop index public.workouts_plan_id_idx;
create index workouts_plan_schedule_idx on public.workouts (plan_id, week, day, order_index);

-- Same as before, plus the week and day from the workout JSON (default: week 1, day 1).
create or replace function public.save_workout(p_plan_id uuid, p_workout jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_workout_id uuid;
  v_superset_id uuid;
  v_superset jsonb;
  v_superset_index bigint;
begin
  insert into public.workouts (plan_id, title, focus_area, week, day, order_index)
  values (
    p_plan_id,
    p_workout ->> 'title',
    p_workout ->> 'focus_area',
    coalesce((p_workout ->> 'week')::integer, 1),
    coalesce((p_workout ->> 'day')::integer, 1),
    (select coalesce(max(order_index) + 1, 0) from public.workouts where plan_id = p_plan_id)
  )
  returning id into v_workout_id;

  for v_superset, v_superset_index in
    select value, ordinality
    from jsonb_array_elements(p_workout -> 'supersets') with ordinality
  loop
    insert into public.supersets (workout_id, label, order_index)
    values (v_workout_id, v_superset ->> 'label', v_superset_index - 1)
    returning id into v_superset_id;

    insert into public.exercises
      (superset_id, name, target_sets, target_reps, notes, order_index)
    select
      v_superset_id,
      value ->> 'name',
      coalesce((value ->> 'target_sets')::integer, 3),
      value ->> 'target_reps',
      value ->> 'notes',
      ordinality - 1
    from jsonb_array_elements(v_superset -> 'exercises') with ordinality;
  end loop;

  return v_workout_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Coaches see the athletes who bought one of their plans, and their training.

-- True when the calling user is the coach of a plan this athlete bought.
create function private.coaches_athlete(p_athlete_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.plan_purchases pp
    join public.plans p on p.id = pp.plan_id
    where pp.athlete_id = p_athlete_id
      and pp.status = 'completed'
      and p.coach_id = (select auth.uid())
  );
$$;

-- True when this athlete bought one of this coach's plans. Only answers for
-- pairs the calling user is part of, so it cannot be used to look up others.
create function private.is_connected(p_coach_id uuid, p_athlete_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select (select auth.uid()) in (p_coach_id, p_athlete_id)
    and exists (
      select 1
      from public.plan_purchases pp
      join public.plans p on p.id = pp.plan_id
      where pp.athlete_id = p_athlete_id
        and pp.status = 'completed'
        and p.coach_id = p_coach_id
    );
$$;

revoke execute on function
  private.coaches_athlete(uuid),
  private.is_connected(uuid, uuid)
from public;
grant execute on function
  private.coaches_athlete(uuid),
  private.is_connected(uuid, uuid)
to authenticated;

drop policy "View coach profiles and own profile" on public.profiles;
create policy "View coach profiles, own profile and own athletes" on public.profiles
  for select to authenticated
  using (
    role = 'coach'
    or id = (select auth.uid())
    or private.coaches_athlete(id)
  );

create policy "Coaches view logs of their plans" on public.workout_logs
  for select to authenticated
  using (private.owns_plan(private.workout_plan_id(workout_id)));

-- Set logs follow their workout log for reading, so coaches can now read them
-- too. Writing stays with the athlete who owns the log.
drop policy "Create own set logs" on public.set_logs;
drop policy "Update own set logs" on public.set_logs;
drop policy "Delete own set logs" on public.set_logs;

create policy "Create own set logs" on public.set_logs
  for insert to authenticated
  with check (exists (
    select 1
    from public.workout_logs l
    join public.supersets s on s.workout_id = l.workout_id
    join public.exercises e on e.superset_id = s.id
    where l.id = workout_log_id
      and l.athlete_id = (select auth.uid())
      and e.id = exercise_id
  ));
create policy "Update own set logs" on public.set_logs
  for update to authenticated
  using (exists (
    select 1 from public.workout_logs l
    where l.id = workout_log_id and l.athlete_id = (select auth.uid())
  ))
  with check (exists (
    select 1
    from public.workout_logs l
    join public.supersets s on s.workout_id = l.workout_id
    join public.exercises e on e.superset_id = s.id
    where l.id = workout_log_id
      and l.athlete_id = (select auth.uid())
      and e.id = exercise_id
  ));
create policy "Delete own set logs" on public.set_logs
  for delete to authenticated
  using (exists (
    select 1 from public.workout_logs l
    where l.id = workout_log_id and l.athlete_id = (select auth.uid())
  ));

-- ---------------------------------------------------------------------------
-- Messages between a coach and an athlete who bought one of their plans.

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null references public.profiles (id) on delete cascade,
  athlete_id uuid not null references public.profiles (id) on delete cascade,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now(),
  read_at timestamptz,
  check (sender_id in (coach_id, athlete_id))
);

create index messages_thread_idx on public.messages (coach_id, athlete_id, created_at);
create index messages_athlete_idx on public.messages (athlete_id, created_at);

alter table public.messages enable row level security;
revoke all on public.messages from anon, authenticated;
grant all on public.messages to service_role;
grant select on public.messages to authenticated;
grant insert (coach_id, athlete_id, sender_id, body) on public.messages to authenticated;
-- Only the "read" mark can change after sending.
grant update (read_at) on public.messages to authenticated;

create policy "View own conversations" on public.messages
  for select to authenticated
  using ((select auth.uid()) in (coach_id, athlete_id));
create policy "Send messages to connected coaches and athletes" on public.messages
  for insert to authenticated
  with check (
    sender_id = (select auth.uid())
    and private.is_connected(coach_id, athlete_id)
  );
create policy "Mark received messages as read" on public.messages
  for update to authenticated
  using ((select auth.uid()) in (coach_id, athlete_id) and sender_id <> (select auth.uid()))
  with check ((select auth.uid()) in (coach_id, athlete_id) and sender_id <> (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Athletes report a demo video as inaccurate; the plan's coach reviews it and
-- tells the AI what to change (that update runs in the exercise-videos function).

alter table public.exercise_videos
  add column updated_at timestamptz not null default now();

create table public.video_reports (
  id uuid primary key default gen_random_uuid(),
  slug text not null references public.exercise_videos (slug) on delete cascade,
  exercise_name text not null check (char_length(exercise_name) between 1 and 120),
  workout_id uuid not null references public.workouts (id) on delete cascade,
  athlete_id uuid not null references public.profiles (id) on delete cascade,
  note text not null check (char_length(note) between 1 and 1000),
  status text not null default 'open' check (status in ('open', 'fixed', 'dismissed')),
  coach_instructions text check (char_length(coach_instructions) <= 2000),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

-- One open report per athlete and exercise.
create unique index video_reports_one_open_idx on public.video_reports (athlete_id, slug)
  where status = 'open';
create index video_reports_workout_idx on public.video_reports (workout_id, status);
create index video_reports_slug_idx on public.video_reports (slug, status);

alter table public.video_reports enable row level security;
revoke all on public.video_reports from anon, authenticated;
grant all on public.video_reports to service_role;
grant select on public.video_reports to authenticated;
grant insert (slug, exercise_name, workout_id, athlete_id, note)
  on public.video_reports to authenticated;
grant update (status, resolved_at) on public.video_reports to authenticated;

create policy "Athletes view own reports, coaches view reports on their plans"
  on public.video_reports
  for select to authenticated
  using (
    athlete_id = (select auth.uid())
    or private.owns_plan(private.workout_plan_id(workout_id))
  );
create policy "Athletes report videos in workouts they bought" on public.video_reports
  for insert to authenticated
  with check (
    athlete_id = (select auth.uid())
    and private.has_purchased(private.workout_plan_id(workout_id))
  );
-- Coaches may dismiss a report; fixing one goes through the Edge Function.
create policy "Coaches dismiss reports on their plans" on public.video_reports
  for update to authenticated
  using (status = 'open' and private.owns_plan(private.workout_plan_id(workout_id)))
  with check (status = 'dismissed' and private.owns_plan(private.workout_plan_id(workout_id)));
