import { formatPrice } from "@/lib/utils";

/** CoachConnect's share. Keep in step with supabase/functions/_shared/stripe.ts. */
export const PLATFORM_FEE_PERCENT = 17;

/** Below this, card processing would cost more than CoachConnect's share. */
export const MIN_PRICE_CENTS = 500;
export const MAX_PRICE_CENTS = 999_999;

/** What the coach receives from one monthly payment. */
export const coachShare = (priceCents: number) =>
  priceCents - Math.round((priceCents * PLATFORM_FEE_PERCENT) / 100);

export const formatMonthly = (priceCents: number) => `${formatPrice(priceCents)}/month`;
