import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { cardClass, Loading, mutedClass, PageShell } from "@/components/ui";
import { requireCoach } from "@/lib/auth";
import { coachShare, PLATFORM_FEE_PERCENT } from "@/lib/pricing";
import { createClient } from "@/lib/supabase/server";
import { formatPrice, pluralize } from "@/lib/utils";
import EarningsPanel from "./EarningsPanel";

export const metadata: Metadata = { title: "Earnings" };

export default function EarningsPage() {
  return (
    <PageShell>
      <Link href="/coach" className={`${mutedClass} hover:underline`}>
        ← Coach Dashboard
      </Link>
      <h1 className="mt-4 text-3xl font-bold tracking-tight">Earnings</h1>
      <div className="mt-8 space-y-8">
        <Suspense fallback={<Loading />}>
          <Earnings />
        </Suspense>
      </div>
    </PageShell>
  );
}

async function Earnings() {
  const viewer = await requireCoach();
  const supabase = await createClient();
  const { data: plans, error } = await supabase
    .from("plans")
    .select("id, title, plan_purchases(amount_cents, status, current_period_end)")
    .eq("coach_id", viewer.id)
    .order("created_at", { ascending: false });
  if (error) throw error;

  // Older one-time purchases have no billing period, so they aren't subscribers.
  const rows = plans.map((plan) => {
    const active = plan.plan_purchases.filter(
      (purchase) => purchase.status === "completed" && purchase.current_period_end,
    );
    return {
      id: plan.id,
      title: plan.title,
      subscribers: active.length,
      monthly: active.reduce((total, p) => total + coachShare(p.amount_cents ?? 0), 0),
    };
  });
  const monthly = rows.reduce((total, row) => total + row.monthly, 0);

  return (
    <>
      <EarningsPanel />
      <section className={cardClass}>
        <h2 className="text-lg font-semibold">Subscribers</h2>
        <p className={`mt-1 ${mutedClass}`}>
          About {formatPrice(monthly)} a month for you, after the {PLATFORM_FEE_PERCENT}%
          CoachConnect fee.
        </p>
        <ul className="mt-4 divide-y divide-slate-200 dark:divide-slate-800">
          {rows.map((row) => (
            <li key={row.id} className="flex justify-between gap-4 py-3 text-sm">
              <span className="min-w-0">
                <span className="font-medium">{row.title}</span>{" "}
                <span className="text-slate-500">{pluralize(row.subscribers, "subscriber")}</span>
              </span>
              <span className="shrink-0 font-semibold">{formatPrice(row.monthly)}/month</span>
            </li>
          ))}
          {rows.length === 0 && <li className={`py-3 ${mutedClass}`}>No plans yet.</li>}
        </ul>
      </section>
    </>
  );
}
