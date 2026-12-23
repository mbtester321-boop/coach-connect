"use client";

import { useEffect, useState } from "react";
import LocalDate from "@/components/LocalDate";
import {
  buttonClass,
  cardClass,
  Loading,
  mutedClass,
  Notice,
  secondaryButtonClass,
} from "@/components/ui";
import { invokeFunction } from "@/lib/functions";
import { formatPrice } from "@/lib/utils";

type Status = {
  started: boolean;
  ready: boolean;
  available_cents?: number;
  pending_cents?: number;
  payouts?: { id: string; amount_cents: number; status: string; arrival_date: string }[];
};

const PAYOUT_LABELS: Record<string, string> = {
  pending: "On its way",
  in_transit: "On its way",
  paid: "Paid",
  failed: "Failed",
  canceled: "Cancelled",
};

const loadStatus = () =>
  invokeFunction("coach-payouts", { action: "status" }) as Promise<Status>;

/** The coach's Stripe balance, with payout setup and withdrawals. */
export default function EarningsPanel() {
  const [status, setStatus] = useState<Status>();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let current = true;
    loadStatus()
      .then((data) => current && setStatus(data))
      .catch((error: Error) => current && setError(error.message));
    return () => {
      current = false;
    };
  }, []);

  async function run(action: string, work: () => Promise<void>) {
    setBusy(action);
    setError("");
    setMessage("");
    try {
      await work();
    } catch (error) {
      setError((error as Error).message);
    }
    setBusy("");
  }

  const openStripe = (action: "onboard" | "settings") =>
    run(action, async () => {
      const { url } = (await invokeFunction("coach-payouts", { action })) as { url: string };
      window.location.href = url;
    });

  const withdraw = () =>
    run("withdraw", async () => {
      const { amount_cents } = (await invokeFunction("coach-payouts", {
        action: "withdraw",
      })) as { amount_cents: number };
      setMessage(`${formatPrice(amount_cents)} is on its way to your bank.`);
      setStatus(await loadStatus());
    });

  if (!status) return error ? <Notice tone="error">{error}</Notice> : <Loading />;

  const available = status.available_cents ?? 0;
  const pending = status.pending_cents ?? 0;
  const payouts = status.payouts ?? [];

  return (
    <div className="space-y-6">
      {message && <Notice tone="success">{message}</Notice>}
      {error && <Notice tone="error">{error}</Notice>}

      {!status.ready && (
        <section className={cardClass}>
          <h2 className="text-lg font-semibold">
            {status.started ? "Finish setting up payouts" : "Set up payouts"}
          </h2>
          <p className={`mt-1 max-w-2xl ${mutedClass}`}>
            {status.started
              ? "Stripe still needs some details, or is checking what you sent. Athletes can subscribe once this is done."
              : "Athletes can subscribe to your plans once you can be paid. Stripe, our payment partner, will ask who you are and which bank account to use. CoachConnect never sees those details."}
          </p>
          <button
            type="button"
            onClick={() => openStripe("onboard")}
            disabled={busy !== ""}
            className={`mt-4 ${buttonClass}`}
          >
            {busy === "onboard" ? "Opening Stripe…" : status.started ? "Continue setup" : "Set up payouts"}
          </button>
        </section>
      )}

      {status.started && (
        <section className={cardClass}>
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <h2 className={mutedClass}>Available to withdraw</h2>
              <p className="text-4xl font-bold tracking-tight">{formatPrice(available)}</p>
              <p className={`mt-1 ${mutedClass}`}>
                {pending > 0
                  ? `${formatPrice(pending)} more is on its way into your balance. New payments take a few days to clear.`
                  : "New payments take a few days to clear before you can withdraw them."}
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={withdraw}
                disabled={busy !== "" || available <= 0}
                className={buttonClass}
              >
                {busy === "withdraw" ? "Withdrawing…" : `Withdraw ${formatPrice(Math.max(available, 0))}`}
              </button>
              {status.ready && (
                <button
                  type="button"
                  onClick={() => openStripe("settings")}
                  disabled={busy !== ""}
                  className={secondaryButtonClass}
                >
                  {busy === "settings" ? "Opening Stripe…" : "Bank details"}
                </button>
              )}
            </div>
          </div>

          {payouts.length > 0 && (
            <>
              <h3 className="mt-6 font-semibold">Recent withdrawals</h3>
              <ul className="mt-2 divide-y divide-slate-200 dark:divide-slate-800">
                {payouts.map((payout) => (
                  <li key={payout.id} className="flex justify-between gap-4 py-2.5 text-sm">
                    <span>
                      {formatPrice(payout.amount_cents)}{" "}
                      <span className="text-slate-500">
                        {PAYOUT_LABELS[payout.status] ?? payout.status}
                      </span>
                    </span>
                    <span className={mutedClass}>
                      <LocalDate value={payout.arrival_date} />
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}
    </div>
  );
}
