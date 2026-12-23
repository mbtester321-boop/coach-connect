import Stripe from "npm:stripe@23";
import { handlePost, HttpError, json, readJson } from "../_shared/http.ts";
import { createStripe, siteUrl } from "../_shared/stripe.ts";
import { authenticate, createAdminClient } from "../_shared/supabase.ts";

type Admin = ReturnType<typeof createAdminClient>;
type User = { id: string; email?: string };

async function findAccount(admin: Admin, coachId: string) {
  const { data, error } = await admin
    .from("payout_accounts")
    .select("stripe_account_id")
    .eq("coach_id", coachId)
    .maybeSingle();
  if (error) throw error;
  return data?.stripe_account_id as string | undefined;
}

/** Money waits in the coach's balance until they choose to take it out. */
const holdPayouts = (stripe: Stripe, account: string) =>
  stripe.balanceSettings.update(
    { payments: { payouts: { schedule: { interval: "manual" } } } },
    { stripeAccount: account },
  );

/** Creates the coach's account at Stripe, which collects their identity and bank details. */
async function createAccount(admin: Admin, stripe: Stripe, user: User) {
  if (!user.email) throw new HttpError(400, "Your account needs an email address first.");
  const { data: profile, error } = await admin
    .from("profiles")
    .select("full_name")
    .eq("id", user.id)
    .single();
  if (error) throw error;

  const account = await stripe.v2.core.accounts.create(
    {
      contact_email: user.email,
      display_name: profile.full_name || "CoachConnect coach",
      dashboard: "express",
      defaults: {
        responsibilities: { fees_collector: "application", losses_collector: "application" },
      },
      identity: { country: "us" },
      configuration: {
        recipient: {
          capabilities: { stripe_balance: { stripe_transfers: { requested: true } } },
        },
      },
      metadata: { user_id: user.id },
    },
    // Two clicks at once must not create two accounts.
    { idempotencyKey: `payout-account-${user.id}` },
  );
  const { error: saveError } = await admin
    .from("payout_accounts")
    .upsert({ coach_id: user.id, stripe_account_id: account.id }, { onConflict: "coach_id" });
  if (saveError) throw saveError;
  return account.id;
}

/** Whether Stripe lets this coach be paid. Saved so that athletes can subscribe. */
async function checkReady(admin: Admin, stripe: Stripe, account: string, coachId: string) {
  const details = await stripe.v2.core.accounts.retrieve(account, {
    include: ["configuration.recipient"],
  });
  const transfers =
    details.configuration?.recipient?.capabilities?.stripe_balance?.stripe_transfers?.status;
  const ready = transfers === "active";
  // Set before the coach can be sold to, so no payout ever goes out by itself.
  if (ready) await holdPayouts(stripe, account);

  const { error } = await admin
    .from("profiles")
    .update({ payouts_ready: ready })
    .eq("id", coachId);
  if (error) throw error;
  return ready;
}

const usd = (amounts: { currency: string; amount: number }[]) =>
  amounts.filter((a) => a.currency === "usd").reduce((total, a) => total + a.amount, 0);

async function status(admin: Admin, stripe: Stripe, user: User) {
  const account = await findAccount(admin, user.id);
  if (!account) return { started: false, ready: false };

  const ready = await checkReady(admin, stripe, account, user.id);
  const [balance, payouts] = await Promise.all([
    stripe.balance.retrieve({}, { stripeAccount: account }),
    stripe.payouts.list({ limit: 10 }, { stripeAccount: account }),
  ]);
  return {
    started: true,
    ready,
    available_cents: usd(balance.available),
    pending_cents: usd(balance.pending),
    payouts: payouts.data.map((payout) => ({
      id: payout.id,
      amount_cents: payout.amount,
      status: payout.status,
      arrival_date: new Date(payout.arrival_date * 1000).toISOString(),
    })),
  };
}

async function onboard(admin: Admin, stripe: Stripe, user: User) {
  const account = (await findAccount(admin, user.id)) ?? (await createAccount(admin, stripe, user));
  const page = `${siteUrl()}/coach/earnings`;
  const link = await stripe.v2.core.accountLinks.create({
    account,
    use_case: {
      type: "account_onboarding",
      account_onboarding: {
        collection_options: { fields: "eventually_due" },
        // Links work once and expire; this sends the coach back to get a new one.
        refresh_url: `${page}?setup=expired`,
        return_url: page,
      },
    },
  });
  return { url: link.url };
}

async function withdraw(admin: Admin, stripe: Stripe, user: User) {
  const account = await findAccount(admin, user.id);
  if (!account) throw new HttpError(409, "Set up payouts first.");

  // The amount comes from Stripe, never from the browser.
  const balance = await stripe.balance.retrieve({}, { stripeAccount: account });
  const amount = usd(balance.available);
  if (amount <= 0) throw new HttpError(409, "There is nothing to withdraw yet.");

  try {
    // A second click finds an empty balance, so money can't go out twice.
    await stripe.payouts.create({ amount, currency: "usd" }, { stripeAccount: account });
  } catch (error) {
    if (error instanceof Stripe.errors.StripeInvalidRequestError) {
      console.error("Payout refused", error.code, error.message);
      throw new HttpError(
        409,
        "Stripe couldn't send this withdrawal. Check your bank details in your payout settings, then try again.",
      );
    }
    throw error;
  }
  return { amount_cents: amount };
}

/** Stripe's own page, where the coach can change their bank details. */
async function settings(admin: Admin, stripe: Stripe, user: User) {
  const account = await findAccount(admin, user.id);
  if (!account) throw new HttpError(409, "Set up payouts first.");
  const link = await stripe.v2.core.accountLinks.create({
    account,
    use_case: {
      type: "account_dashboard",
      account_dashboard: { refresh_url: `${siteUrl()}/coach/earnings` },
    },
  });
  return { url: link.url };
}

const ACTIONS = { status, onboard, withdraw, settings };

Deno.serve(handlePost(async (req) => {
  const { user, role } = await authenticate(req);
  if (role !== "coach") throw new HttpError(403, "Only coaches have earnings.");

  const { action } = await readJson(req);
  if (typeof action !== "string" || !Object.hasOwn(ACTIONS, action)) {
    throw new HttpError(400, "Unknown action.");
  }
  return json(
    await ACTIONS[action as keyof typeof ACTIONS](createAdminClient(), createStripe(), user),
  );
}));
