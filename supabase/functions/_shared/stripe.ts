import Stripe from "npm:stripe@23";
import { requireEnv } from "./http.ts";

/** CoachConnect's share of every payment. Keep in step with src/lib/pricing.ts. */
export const PLATFORM_FEE_PERCENT = 17;

export const createStripe = () =>
  new Stripe(requireEnv("STRIPE_SECRET_KEY"), {
    httpClient: Stripe.createFetchHttpClient(),
  });

/** The site's address, without a trailing slash. */
export const siteUrl = () => requireEnv("APP_URL").replace(/\/+$/, "");
