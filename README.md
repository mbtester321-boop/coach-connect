# CoachConnect

A web app that connects athletes with coaches. Coaches build weekly training plans, by hand or with AI, and sell them as monthly subscriptions through Stripe. Athletes subscribe to a plan, follow it week by week, log every set, and watch an animated demo of each exercise.

## Features

**Coaches**
- Create, price and publish training plans, with workouts arranged by week and day
- Generate a workout from a prompt such as "give me chest workouts", then edit it before saving
- See each athlete's training log: weights, reps, volume and notes
- Message their subscribers
- See their 83% share in a balance and withdraw it to their bank
- Review reported demo videos and tell the AI what to change

**Athletes**
- Browse coaches and subscribe to plans through Stripe Checkout; change card or cancel any time
- Follow a weekly schedule that marks finished workouts and what is up next
- Log weight and reps per set, with the previous numbers shown alongside
- Watch animated demos that highlight the working muscles, and report ones that look wrong

**Exercise videos** are Remotion animations played in the browser. Each exercise is written by the AI once, stored in a shared catalog, and reused everywhere.

## Tech stack

- Next.js (App Router), React, TypeScript, Tailwind CSS
- Supabase: Postgres with Row Level Security, Auth (Google sign-in), Edge Functions
- OpenAI API, Stripe (Checkout, Billing, Connect), Remotion

## Setup

You need Node.js 20.9 or newer, a Supabase project with Google sign-in enabled, an OpenAI API key and a Stripe account in test mode.

1. Install dependencies and create your environment file:

   ```bash
   npm install
   cp .env.example .env.local
   ```

   Fill in `.env.local` with your Supabase URL and publishable (anon) key.

2. Link your Supabase project and create the tables:

   ```bash
   npx supabase login
   npx supabase link --project-ref YOUR-PROJECT-REF
   npx supabase db push --remote
   ```

3. Store the server-side secrets in Supabase. They never go in this repo or in the web host:

   | Secret | Used for |
   | --- | --- |
   | `OPENAI_API_KEY` | Workout and exercise video generation |
   | `STRIPE_SECRET_KEY` | Creating checkout sessions |
   | `STRIPE_WEBHOOK_SECRET` | Verifying Stripe webhook calls |
   | `APP_URL` | Where Stripe sends people back to |

   ```bash
   npx supabase secrets set NAME=value
   ```

4. Deploy the Edge Functions. Each one checks the user's session, or Stripe's signature, itself:

   ```bash
   npx supabase functions deploy generate-workout-with-ai --no-verify-jwt
   npx supabase functions deploy exercise-videos --no-verify-jwt
   npx supabase functions deploy create-checkout-session --no-verify-jwt
   npx supabase functions deploy stripe-webhook --no-verify-jwt
   npx supabase functions deploy manage-subscription --no-verify-jwt
   npx supabase functions deploy coach-payouts --no-verify-jwt
   ```

5. In Stripe, turn on Connect, then add a webhook that points to `https://YOUR-PROJECT-REF.supabase.co/functions/v1/stripe-webhook` with these events:
   - `checkout.session.completed`
   - `customer.subscription.created`
   - `customer.subscription.updated`
   - `customer.subscription.deleted`

## Payments

Coaches set a monthly price of at least $5. CoachConnect keeps 17% of each payment and Stripe moves the other 83% to the coach's Stripe balance, where it waits until the coach withdraws it. Stripe's processing fees come out of the 17%. The fee is set in `supabase/functions/_shared/stripe.ts` and `src/lib/pricing.ts`.

## Usage

```bash
npm run dev     # http://localhost:3000
npm run build   # production build
npm run lint
```

## Project structure

```
src/app/              Pages and server actions (coach, athlete, coaches, login, onboarding)
src/components/       Shared UI, messages and the exercise video player
src/lib/              Supabase clients, auth, scheduling and workout helpers
src/remotion/         The animated character and its movements
src/types/            Database types
supabase/migrations/  Tables, functions and Row Level Security policies
supabase/functions/   Edge Functions for AI, checkout and the Stripe webhook
```
