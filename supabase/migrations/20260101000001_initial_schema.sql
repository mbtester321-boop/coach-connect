-- CoachConnect: tables, indexes, and helper functions.

-- Helpers live outside `public` so they are not exposed through the Data API.
create schema if not exists private;
grant usage on schema private to authenticated;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  full_name text,
  role text check (role in ('coach', 'athlete')),
  bio text,
  specialty text,
  avatar_url text,
  created_at timestamptz not null default now()
);

create table public.plans (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  description text,
  -- Stripe rejects USD charges below $0.50.
  price_cents integer not null check (price_cents >= 50),
  is_published boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.workouts (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.plans (id) on delete cascade,
  title text not null,
  focus_area text,
  order_index integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.supersets (
  id uuid primary key default gen_random_uuid(),
  workout_id uuid not null references public.workouts (id) on delete cascade,
  label text not null,
  order_index integer not null default 0
);

create table public.exercises (
  id uuid primary key default gen_random_uuid(),
  superset_id uuid not null references public.supersets (id) on delete cascade,
  name text not null,
  target_sets integer not null default 3 check (target_sets between 1 and 20),
  target_reps text,
  notes text,
  order_index integer not null default 0
);

create table public.plan_purchases (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null references public.profiles (id) on delete cascade,
  plan_id uuid not null references public.plans (id) on delete cascade,
  stripe_session_id text unique,
  amount_cents integer,
  status text not null default 'completed',
  purchased_at timestamptz not null default now(),
  unique (athlete_id, plan_id)
);

create table public.workout_logs (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null references public.profiles (id) on delete cascade,
  workout_id uuid not null references public.workouts (id) on delete cascade,
  completed_at timestamptz,
  notes text,
  created_at timestamptz not null default now()
);

create table public.set_logs (
  id uuid primary key default gen_random_uuid(),
  workout_log_id uuid not null references public.workout_logs (id) on delete cascade,
  exercise_id uuid not null references public.exercises (id) on delete cascade,
  set_number integer not null check (set_number >= 1),
  weight_lbs numeric check (weight_lbs >= 0),
  reps_completed integer check (reps_completed >= 0),
  completed boolean not null default true,
  unique (workout_log_id, exercise_id, set_number)
);

create index profiles_role_idx on public.profiles (role);
create index plans_coach_id_idx on public.plans (coach_id);
create index workouts_plan_id_idx on public.workouts (plan_id, order_index);
create index supersets_workout_id_idx on public.supersets (workout_id, order_index);
create index exercises_superset_id_idx on public.exercises (superset_id, order_index);
create index plan_purchases_plan_id_idx on public.plan_purchases (plan_id);
create index workout_logs_athlete_id_idx on public.workout_logs (athlete_id, completed_at desc);
create index workout_logs_workout_id_idx on public.workout_logs (workout_id);
create index set_logs_exercise_id_idx on public.set_logs (exercise_id);

-- The email always comes from the auth account, never from the browser.
create function private.set_profile_email()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.email := (select u.email from auth.users u where u.id = new.id);
  return new;
end;
$$;

create trigger set_profile_email
  before insert on public.profiles
  for each row execute function private.set_profile_email();

-- Access checks used by the RLS policies. They are SECURITY DEFINER so that
-- policies on plans and plan_purchases can refer to each other without
-- recursing. Each one only ever answers for the calling user.
create function private.is_coach()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'coach'
  );
$$;

create function private.owns_plan(p_plan_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.plans
    where id = p_plan_id and coach_id = (select auth.uid())
  );
$$;

create function private.has_purchased(p_plan_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.plan_purchases
    where plan_id = p_plan_id
      and athlete_id = (select auth.uid())
      and status = 'completed'
  );
$$;

create function private.workout_plan_id(p_workout_id uuid)
returns uuid
language sql stable security definer
set search_path = ''
as $$
  select plan_id from public.workouts where id = p_workout_id;
$$;

create function private.superset_plan_id(p_superset_id uuid)
returns uuid
language sql stable security definer
set search_path = ''
as $$
  select w.plan_id
  from public.supersets s
  join public.workouts w on w.id = s.workout_id
  where s.id = p_superset_id;
$$;

revoke execute on all functions in schema private from public;
grant execute on function
  private.is_coach(),
  private.owns_plan(uuid),
  private.has_purchased(uuid),
  private.workout_plan_id(uuid),
  private.superset_plan_id(uuid)
to authenticated;

-- Saves a workout with its supersets and exercises in one transaction, so a
-- failure can never leave a half-saved workout. Runs as the caller: RLS applies.
create function public.save_workout(p_plan_id uuid, p_workout jsonb)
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
  insert into public.workouts (plan_id, title, focus_area, order_index)
  values (
    p_plan_id,
    p_workout ->> 'title',
    p_workout ->> 'focus_area',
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

-- Records a finished workout and its sets in one transaction. RLS applies.
create function public.complete_workout(p_workout_id uuid, p_notes text, p_sets jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_log_id uuid;
begin
  insert into public.workout_logs (athlete_id, workout_id, completed_at, notes)
  values ((select auth.uid()), p_workout_id, now(), p_notes)
  returning id into v_log_id;

  insert into public.set_logs
    (workout_log_id, exercise_id, set_number, weight_lbs, reps_completed, completed)
  select
    v_log_id,
    (value ->> 'exercise_id')::uuid,
    (value ->> 'set_number')::integer,
    (value ->> 'weight_lbs')::numeric,
    (value ->> 'reps_completed')::integer,
    true
  from jsonb_array_elements(p_sets);

  return v_log_id;
end;
$$;

revoke execute on function public.save_workout(uuid, jsonb) from public, anon;
revoke execute on function public.complete_workout(uuid, text, jsonb) from public, anon;
grant execute on function public.save_workout(uuid, jsonb) to authenticated;
grant execute on function public.complete_workout(uuid, text, jsonb) to authenticated;
