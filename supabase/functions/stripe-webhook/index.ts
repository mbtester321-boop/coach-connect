import Stripe from "npm:stripe@23";
import { handlePost, HttpError, json, requireEnv } from "../_shared/http.ts";
import { createAdminClient } from "../_shared/supabase.ts";

const cryptoProvider = Stripe.createSubtleCryptoProvider();

Deno.serve(handlePost(async (req) => {
  const signature = req.headers.get("stripe-signature");
  if (!signature) throw new HttpError(400, "Missing Stripe signature.");

  const stripe = new Stripe(requireEnv("STRIPE_SECRET_KEY"), {
    httpClient: Stripe.createFetchHttpClient(),
  });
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

  if (event.type === "checkout.session.completed") {
    const session = event.data.object;
    const { plan_id, athlete_id } = session.metadata ?? {};

    if (session.payment_status === "paid" && plan_id && athlete_id) {
      // Stripe can deliver the same event twice; the second is a no-op. An
      // error returns a 500, which makes Stripe retry later.
      const { error } = await createAdminClient()
        .from("plan_purchases")
        .upsert(
          {
            athlete_id,
            plan_id,
            stripe_session_id: session.id,
            amount_cents: session.amount_total,
            status: "completed",
          },
          { onConflict: "athlete_id,plan_id" },
        );
      if (error) throw error;
    } else {
      console.warn("Ignored checkout session", session.id, session.payment_status);
    }
  }

  return json({ received: true });
}));
