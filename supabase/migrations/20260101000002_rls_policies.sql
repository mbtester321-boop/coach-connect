-- CoachConnect: Row Level Security policies and table privileges.

alter table public.profiles enable row level security;
alter table public.plans enable row level security;
alter table public.workouts enable row level security;
alter table public.supersets enable row level security;
alter table public.exercises enable row level security;
alter table public.plan_purchases enable row level security;
alter table public.workout_logs enable row level security;
alter table public.set_logs enable row level security;

-- Privileges. Signed-out visitors get nothing; everything else is narrowed by
-- the policies below.
revoke all on
  public.profiles, public.plans, public.workouts, public.supersets,
  public.exercises, public.plan_purchases, public.workout_logs, public.set_logs
from anon, authenticated;

grant all on
  public.profiles, public.plans, public.workouts, public.supersets,
  public.exercises, public.plan_purchases, public.workout_logs, public.set_logs
to service_role;

-- Coach profiles are visible to every signed-in user, so `email` is left out of
-- the readable columns. The role is chosen once, at onboarding.
grant select (id, full_name, role, bio, specialty, avatar_url, created_at)
  on public.profiles to authenticated;
grant insert (id, full_name, role, bio, specialty, avatar_url)
  on public.profiles to authenticated;
grant update (full_name, bio, specialty, avatar_url)
  on public.profiles to authenticated;

grant select, insert, update, delete on
  public.plans, public.workouts, public.supersets, public.exercises,
  public.workout_logs, public.set_logs
to authenticated;

-- Purchases are only written by the Stripe webhook, using the service role.
grant select on public.plan_purchases to authenticated;

-- profiles
create policy "View coach profiles and own profile" on public.profiles
  for select to authenticated
  using (role = 'coach' or id = (select auth.uid()));
create policy "Create own profile" on public.profiles
  for insert to authenticated
  with check (id = (select auth.uid()));
create policy "Update own profile" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- plans: buyers keep access even if the coach later unpublishes the plan.
create policy "View published, own and purchased plans" on public.plans
  for select to authenticated
  using (
    is_published
    or coach_id = (select auth.uid())
    or private.has_purchased(id)
  );
create policy "Coaches create own plans" on public.plans
  for insert to authenticated
  with check (coach_id = (select auth.uid()) and private.is_coach());
create policy "Coaches update own plans" on public.plans
  for update to authenticated
  using (coach_id = (select auth.uid()))
  with check (coach_id = (select auth.uid()));
create policy "Coaches delete own plans" on public.plans
  for delete to authenticated
  using (coach_id = (select auth.uid()));

-- workouts: titles of any visible plan can be previewed (the subquery is itself
-- subject to the plans policy). The contents stay locked until purchase.
create policy "View workouts of visible plans" on public.workouts
  for select to authenticated
  using (exists (select 1 from public.plans p where p.id = plan_id));
create policy "Coaches create workouts" on public.workouts
  for insert to authenticated
  with check (private.owns_plan(plan_id));
create policy "Coaches update workouts" on public.workouts
  for update to authenticated
  using (private.owns_plan(plan_id))
  with check (private.owns_plan(plan_id));
create policy "Coaches delete workouts" on public.workouts
  for delete to authenticated
  using (private.owns_plan(plan_id));

-- supersets
create policy "View supersets of own or purchased plans" on public.supersets
  for select to authenticated
  using (
    private.owns_plan(private.workout_plan_id(workout_id))
    or private.has_purchased(private.workout_plan_id(workout_id))
  );
create policy "Coaches create supersets" on public.supersets
  for insert to authenticated
  with check (private.owns_plan(private.workout_plan_id(workout_id)));
create policy "Coaches update supersets" on public.supersets
  for update to authenticated
  using (private.owns_plan(private.workout_plan_id(workout_id)))
  with check (private.owns_plan(private.workout_plan_id(workout_id)));
create policy "Coaches delete supersets" on public.supersets
  for delete to authenticated
  using (private.owns_plan(private.workout_plan_id(workout_id)));

-- exercises
create policy "View exercises of own or purchased plans" on public.exercises
  for select to authenticated
  using (
    private.owns_plan(private.superset_plan_id(superset_id))
    or private.has_purchased(private.superset_plan_id(superset_id))
  );
create policy "Coaches create exercises" on public.exercises
  for insert to authenticated
  with check (private.owns_plan(private.superset_plan_id(superset_id)));
create policy "Coaches update exercises" on public.exercises
  for update to authenticated
  using (private.owns_plan(private.superset_plan_id(superset_id)))
  with check (private.owns_plan(private.superset_plan_id(superset_id)));
create policy "Coaches delete exercises" on public.exercises
  for delete to authenticated
  using (private.owns_plan(private.superset_plan_id(superset_id)));

-- plan_purchases
create policy "Athletes view own purchases, coaches view sales" on public.plan_purchases
  for select to authenticated
  using (athlete_id = (select auth.uid()) or private.owns_plan(plan_id));

-- workout_logs: only for workouts the user can actually open.
create policy "View own workout logs" on public.workout_logs
  for select to authenticated
  using (athlete_id = (select auth.uid()));
create policy "Create own workout logs" on public.workout_logs
  for insert to authenticated
  with check (
    athlete_id = (select auth.uid())
    and (
      private.has_purchased(private.workout_plan_id(workout_id))
      or private.owns_plan(private.workout_plan_id(workout_id))
    )
  );
create policy "Update own workout logs" on public.workout_logs
  for update to authenticated
  using (athlete_id = (select auth.uid()))
  with check (
    athlete_id = (select auth.uid())
    and (
      private.has_purchased(private.workout_plan_id(workout_id))
      or private.owns_plan(private.workout_plan_id(workout_id))
    )
  );
create policy "Delete own workout logs" on public.workout_logs
  for delete to authenticated
  using (athlete_id = (select auth.uid()));

-- set_logs: the parent log must be the user's, and the exercise must belong to
-- the workout being logged. Subqueries are subject to the policies above.
create policy "View own set logs" on public.set_logs
  for select to authenticated
  using (exists (select 1 from public.workout_logs l where l.id = workout_log_id));
create policy "Create own set logs" on public.set_logs
  for insert to authenticated
  with check (exists (
    select 1
    from public.workout_logs l
    join public.supersets s on s.workout_id = l.workout_id
    join public.exercises e on e.superset_id = s.id
    where l.id = workout_log_id and e.id = exercise_id
  ));
create policy "Update own set logs" on public.set_logs
  for update to authenticated
  using (exists (select 1 from public.workout_logs l where l.id = workout_log_id))
  with check (exists (
    select 1
    from public.workout_logs l
    join public.supersets s on s.workout_id = l.workout_id
    join public.exercises e on e.superset_id = s.id
    where l.id = workout_log_id and e.id = exercise_id
  ));
create policy "Delete own set logs" on public.set_logs
  for delete to authenticated
  using (exists (select 1 from public.workout_logs l where l.id = workout_log_id));
