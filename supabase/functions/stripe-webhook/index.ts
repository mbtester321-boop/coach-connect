import Stripe from "npm:stripe@23";
import { handlePost, HttpError, json, requireEnv } from "../_shared/http.ts";
import { createStripe } from "../_shared/stripe.ts";
import { createAdminClient } from "../_shared/supabase.ts";

const cryptoProvider = Stripe.createSubtleCryptoProvider();

/** What each Stripe subscription status means for access to the plan. */
const ACCESS: Record<string, "completed" | "past_due" | "ended" | undefined> = {
  active: "completed",
  trialing: "completed",
  past_due: "past_due",
  unpaid: "past_due",
  paused: "ended",
  canceled: "ended",
  incomplete_expired: "ended",
  // "incomplete" is left out: the first payment hasn't gone through yet.
};

/**
 * Copies a subscription's current state into plan_purchases. It always reads the
 * subscription fresh from Stripe, so repeated or out-of-order events are harmless.
 */
async function syncSubscription(stripe: Stripe, id: string) {
  const subscription = await stripe.subscriptions.retrieve(id);
  const { plan_id, athlete_id } = subscription.metadata;
  const status = ACCESS[subscription.status];
  if (!plan_id || !athlete_id || !status) {
    console.warn("Ignored subscription", subscription.id, subscription.status);
    return;
  }

  const admin = createAdminClient();
  const { data: current, error: readError } = await admin
    .from("plan_purchases")
    .select("stripe_subscription_id")
    .eq("athlete_id", athlete_id)
    .eq("plan_id", plan_id)
    .maybeSingle();
  if (readError) throw readError;
  // An athlete who came back has a newer subscription; news about the old one
  // must not lock them out. The same goes for a one-time purchase.
  if (status === "ended" && current?.stripe_subscription_id !== subscription.id) return;

  const item = subscription.items.data[0];
  // An error returns a 500, which makes Stripe retry later.
  const { error } = await admin.from("plan_purchases").upsert(
    {
      athlete_id,
      plan_id,
      stripe_subscription_id: subscription.id,
      amount_cents: item?.price.unit_amount ?? null,
      status,
      current_period_end: item ? new Date(item.current_period_end * 1000).toISOString() : null,
      // The customer portal can record a cancellation as either of these.
      cancel_at_period_end: subscription.cancel_at_period_end || subscription.cancel_at !== null,
    },
    { onConflict: "athlete_id,plan_id" },
  );
  if (error) throw error;
}

Deno.serve(handlePost(async (req) => {
  const signature = req.headers.get("stripe-signature");
  if (!signature) throw new HttpError(400, "Missing Stripe signature.");

  const stripe = createStripe();
  const webhookSecret = requireEnv("STRIPE_WEBHOOK_SECRET");

  // The signature covers the exact bytes Stripe sent, so read the raw body.
  const payload = await req.text();
  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(
      payload,
      signature,
      webhookSecret,
      undefined,
      cryptoProvider,
    );
  } catch (error) {
    console.error("Signature check failed", error);
    throw new HttpError(400, "Invalid Stripe signature.");
  }

  switch (event.type) {
    case "checkout.session.completed": {
      const { subscription } = event.data.object;
      if (subscription) {
        await syncSubscription(
          stripe,
          typeof subscription === "string" ? subscription : subscription.id,
        );
      }
      break;
    }
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
      await syncSubscription(stripe, event.data.object.id);
      break;
  }

  return json({ received: true });
}));
