-- CoachConnect: monthly subscriptions and coach payouts.

-- ---------------------------------------------------------------------------
-- Subscriptions. A plan_purchases row now follows a Stripe subscription.
--   completed: paid up, so the plan is unlocked. Purchases made before
--              subscriptions existed have no subscription and stay unlocked.
--   past_due:  the latest payment failed; locked until it is paid.
--   ended:     cancelled; locked.
alter table public.plan_purchases
  add column stripe_subscription_id text unique,
  add column current_period_end timestamptz,
  add column cancel_at_period_end boolean not null default false,
  add constraint plan_purchases_status_check
    check (status in ('completed', 'past_due', 'ended'));

-- Coaches can read their sales, but Stripe's ids are nobody's business.
revoke select on public.plan_purchases from authenticated;
grant select (
  id, athlete_id, plan_id, amount_cents, status, purchased_at,
  current_period_end, cancel_at_period_end
) on public.plan_purchases to authenticated;

-- ---------------------------------------------------------------------------
-- Stripe ids. Only the Edge Functions (service role) can touch these tables.
create table public.billing_customers (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  stripe_customer_id text not null unique,
  created_at timestamptz not null default now()
);

create table public.payout_accounts (
  coach_id uuid primary key references public.profiles (id) on delete cascade,
  stripe_account_id text not null unique,
  created_at timestamptz not null default now()
);

alter table public.billing_customers enable row level security;
alter table public.payout_accounts enable row level security;
revoke all on public.billing_customers, public.payout_accounts from anon, authenticated;
grant all on public.billing_customers, public.payout_accounts to service_role;

-- Whether Stripe has cleared this coach to be paid. Users can read it but not
-- write it: the insert and update grants on profiles list their columns.
alter table public.profiles add column payouts_ready boolean not null default false;
grant select (payouts_ready) on public.profiles to authenticated;

-- ---------------------------------------------------------------------------
-- Former subscribers keep seeing the plan's title, so their own training log
-- still makes sense. The workouts' contents stay locked.
create function private.ever_purchased(p_plan_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.plan_purchases
    where plan_id = p_plan_id and athlete_id = (select auth.uid())
  );
$$;

-- Deleting a plan would erase the record of subscriptions Stripe still bills.
create function private.has_subscribers(p_plan_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.plan_purchases
    where plan_id = p_plan_id
      and stripe_subscription_id is not null
      and status <> 'ended'
  );
$$;

revoke execute on function
  private.ever_purchased(uuid), private.has_subscribers(uuid)
from public;
grant execute on function
  private.ever_purchased(uuid), private.has_subscribers(uuid)
to authenticated;

drop policy "View published, own and purchased plans" on public.plans;
create policy "View published, own and purchased plans" on public.plans
  for select to authenticated
  using (
    is_published
    or coach_id = (select auth.uid())
    or private.ever_purchased(id)
  );

drop policy "Coaches delete own plans" on public.plans;
create policy "Coaches delete own plans without subscribers" on public.plans
  for delete to authenticated
  using (coach_id = (select auth.uid()) and not private.has_subscribers(id));
