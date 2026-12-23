import Stripe from "npm:stripe@23";
import { handlePost, HttpError, json, readJson, requireEnv } from "../_shared/http.ts";
import { authenticate } from "../_shared/supabase.ts";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

Deno.serve(handlePost(async (req) => {
  const { supabase, user, role } = await authenticate(req);
  if (role !== "athlete") {
    throw new HttpError(403, "Only athlete accounts can purchase plans.");
  }

  const { plan_id: planId } = await readJson(req);
  if (typeof planId !== "string" || !UUID.test(planId)) {
    throw new HttpError(400, "Invalid plan.");
  }

  // The price always comes from the database, never from the browser.
  const { data: plan, error: planError } = await supabase
    .from("plans")
    .select("id, title, description, price_cents")
    .eq("id", planId)
    .eq("is_published", true)
    .maybeSingle();
  if (planError) throw planError;
  if (!plan) throw new HttpError(404, "This plan is not available.");

  const { data: purchase, error: purchaseError } = await supabase
    .from("plan_purchases")
    .select("id")
    .eq("plan_id", plan.id)
    .eq("athlete_id", user.id)
    .maybeSingle();
  if (purchaseError) throw purchaseError;
  if (purchase) throw new HttpError(409, "You already own this plan.");

  const stripe = new Stripe(requireEnv("STRIPE_SECRET_KEY"), {
    httpClient: Stripe.createFetchHttpClient(),
  });
  const appUrl = requireEnv("APP_URL").replace(/\/+$/, "");

  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    // Cards settle immediately, so a completed session is always a paid one.
    allowed_payment_method_types: ["card"],
    customer_email: user.email,
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: "usd",
          unit_amount: plan.price_cents,
          product_data: {
            name: plan.title,
            // Stripe rejects empty descriptions.
            ...(plan.description ? { description: plan.description } : {}),
          },
        },
      },
    ],
    metadata: { plan_id: plan.id, athlete_id: user.id },
    success_url: `${appUrl}/athlete?purchase=success`,
    cancel_url: `${appUrl}/coaches?purchase=cancelled`,
  });

  return json({ url: session.url });
}));
