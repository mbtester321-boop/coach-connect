import type Stripe from "npm:stripe@23";
import { handlePost, HttpError, json, readJson } from "../_shared/http.ts";
import { createStripe, PLATFORM_FEE_PERCENT, siteUrl } from "../_shared/stripe.ts";
import { authenticate, createAdminClient } from "../_shared/supabase.ts";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Subscriptions in these states never bill again. */
const FINISHED = ["canceled", "incomplete_expired"];

type Admin = ReturnType<typeof createAdminClient>;

/** Each athlete is one customer in Stripe, however many plans they follow. */
async function customerFor(admin: Admin, stripe: Stripe, user: { id: string; email?: string }) {
  const { data, error } = await admin
    .from("billing_customers")
    .select("stripe_customer_id")
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) throw error;
  if (data) return data.stripe_customer_id as string;

  const customer = await stripe.customers.create(
    { email: user.email, metadata: { user_id: user.id } },
    // Two clicks at once must not create two customers.
    { idempotencyKey: `customer-${user.id}` },
  );
  const { error: saveError } = await admin
    .from("billing_customers")
    .upsert({ user_id: user.id, stripe_customer_id: customer.id }, { onConflict: "user_id" });
  if (saveError) throw saveError;
  return customer.id;
}

/** Makes sure one athlete can never end up paying twice for the same plan. */
async function preventDoubleBilling(stripe: Stripe, customer: string, planId: string) {
  const subscriptions = await stripe.subscriptions.list({ customer, status: "all", limit: 100 });
  for (const subscription of subscriptions.data) {
    if (subscription.metadata.plan_id !== planId || FINISHED.includes(subscription.status)) continue;
    // A first payment that never went through; start over.
    if (subscription.status === "incomplete") {
      await stripe.subscriptions.cancel(subscription.id);
      continue;
    }
    throw new HttpError(409, "You already subscribe to this plan.");
  }

  // Close checkout pages for this plan that are still open in another tab.
  const sessions = await stripe.checkout.sessions.list({ customer, status: "open", limit: 100 });
  for (const session of sessions.data) {
    if (session.metadata?.plan_id === planId) await stripe.checkout.sessions.expire(session.id);
  }
}

Deno.serve(handlePost(async (req) => {
  const { supabase, user, role } = await authenticate(req);
  if (role !== "athlete") {
    throw new HttpError(403, "Only athlete accounts can subscribe to plans.");
  }

  const { plan_id: planId } = await readJson(req);
  if (typeof planId !== "string" || !UUID.test(planId)) {
    throw new HttpError(400, "Invalid plan.");
  }

  // The price always comes from the database, never from the browser.
  const { data: plan, error: planError } = await supabase
    .from("plans")
    .select("id, coach_id, title, description, price_cents")
    .eq("id", planId)
    .eq("is_published", true)
    .maybeSingle();
  if (planError) throw planError;
  if (!plan) throw new HttpError(404, "This plan is not available.");

  const { data: purchase, error: purchaseError } = await supabase
    .from("plan_purchases")
    .select("status")
    .eq("plan_id", plan.id)
    .eq("athlete_id", user.id)
    .maybeSingle();
  if (purchaseError) throw purchaseError;
  if (purchase?.status === "completed") throw new HttpError(409, "You already have this plan.");
  if (purchase?.status === "past_due") {
    throw new HttpError(409, "Your last payment for this plan failed. Update your card on your dashboard.");
  }

  const admin = createAdminClient();
  const [account, coach] = await Promise.all([
    admin.from("payout_accounts").select("stripe_account_id").eq("coach_id", plan.coach_id).maybeSingle(),
    admin.from("profiles").select("payouts_ready").eq("id", plan.coach_id).maybeSingle(),
  ]);
  if (account.error) throw account.error;
  if (coach.error) throw coach.error;
  if (!account.data || !coach.data?.payouts_ready) {
    throw new HttpError(409, "This coach can't take payments yet. Please check back soon.");
  }

  const stripe = createStripe();
  const customer = await customerFor(admin, stripe, user);
  await preventDoubleBilling(stripe, customer, plan.id);

  const appUrl = siteUrl();
  const metadata = { plan_id: plan.id, athlete_id: user.id };
  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    allowed_payment_method_types: ["card"],
    customer,
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: "usd",
          unit_amount: plan.price_cents,
          recurring: { interval: "month" },
          product_data: {
            name: plan.title,
            // Stripe rejects empty descriptions.
            ...(plan.description ? { description: plan.description } : {}),
          },
        },
      },
    ],
    metadata,
    subscription_data: {
      metadata,
      // Every month Stripe keeps our share and moves the rest to the coach.
      application_fee_percent: PLATFORM_FEE_PERCENT,
      transfer_data: { destination: account.data.stripe_account_id },
    },
    success_url: `${appUrl}/athlete?purchase=success`,
    cancel_url: `${appUrl}/coaches?purchase=cancelled`,
  });

  return json({ url: session.url });
}));
