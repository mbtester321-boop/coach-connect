import type Stripe from "npm:stripe@23";
import { handlePost, HttpError, json } from "../_shared/http.ts";
import { createStripe, siteUrl } from "../_shared/stripe.ts";
import { authenticate, createAdminClient } from "../_shared/supabase.ts";

const APP = "coach-connect";

/** What athletes can do on Stripe's billing page. Created once, then reused. */
async function portalConfiguration(stripe: Stripe) {
  const existing = await stripe.billingPortal.configurations.list({ active: true, limit: 100 });
  const ours = existing.data.find((configuration) => configuration.metadata?.app === APP);
  if (ours) return ours.id;

  const created = await stripe.billingPortal.configurations.create({
    metadata: { app: APP },
    business_profile: { headline: "Manage your CoachConnect subscriptions" },
    features: {
      invoice_history: { enabled: true },
      payment_method_update: { enabled: true },
      // Cancelling keeps the plan until the end of the month already paid for.
      subscription_cancel: { enabled: true, mode: "at_period_end" },
    },
  });
  return created.id;
}

Deno.serve(handlePost(async (req) => {
  const { user } = await authenticate(req);

  const { data, error } = await createAdminClient()
    .from("billing_customers")
    .select("stripe_customer_id")
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new HttpError(404, "You don't have any subscriptions yet.");

  const stripe = createStripe();
  const session = await stripe.billingPortal.sessions.create({
    customer: data.stripe_customer_id,
    configuration: await portalConfiguration(stripe),
    return_url: `${siteUrl()}/athlete`,
  });
  return json({ url: session.url });
}));
