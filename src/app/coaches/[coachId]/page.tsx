import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import {
  cardClass,
  Loading,
  mutedClass,
  PageShell,
  secondaryButtonClass,
} from "@/components/ui";
import { requireMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { bySchedule } from "@/lib/schedule";
import { formatMonthly } from "@/lib/pricing";
import { isUuid } from "@/lib/utils";
import PurchaseButton from "./PurchaseButton";

export const metadata: Metadata = { title: "Coach" };

export default function CoachProfilePage({ params }: PageProps<"/coaches/[coachId]">) {
  return (
    <PageShell>
      <Link href="/coaches" className={`${mutedClass} hover:underline`}>
        ← All coaches
      </Link>
      <div className="mt-4">
        <Suspense fallback={<Loading />}>
          <CoachProfile params={params} />
        </Suspense>
      </div>
    </PageShell>
  );
}

async function CoachProfile({
  params,
}: Pick<PageProps<"/coaches/[coachId]">, "params">) {
  const { coachId } = await params;
  const viewer = await requireMember();
  if (!isUuid(coachId)) notFound();

  const supabase = await createClient();
  const [coach, purchases] = await Promise.all([
    supabase
      .from("profiles")
      .select(
        `full_name, specialty, bio, payouts_ready,
         plans!plans_coach_id_fkey(id, title, description, price_cents,
           workouts(id, title, week, day, order_index))`,
      )
      .eq("id", coachId)
      .eq("role", "coach")
      .eq("plans.is_published", true)
      .maybeSingle(),
    supabase.from("plan_purchases").select("plan_id, status").eq("athlete_id", viewer.id),
  ]);
  if (coach.error) throw coach.error;
  if (purchases.error) throw purchases.error;
  if (!coach.data) notFound();

  // A failed payment still belongs to a subscription; the dashboard has the fix.
  const owned = new Set(
    purchases.data.filter(({ status }) => status !== "ended").map(({ plan_id }) => plan_id),
  );

  return (
    <>
      <h1 className="text-3xl font-bold tracking-tight">{coach.data.full_name}</h1>
      {coach.data.specialty && (
        <p className="mt-1 font-medium text-indigo-600 dark:text-indigo-400">
          {coach.data.specialty}
        </p>
      )}
      {coach.data.bio && (
        <p className="mt-4 max-w-2xl whitespace-pre-line">{coach.data.bio}</p>
      )}

      <h2 className="mt-10 text-xl font-semibold">Training plans</h2>
      {coach.data.plans.length === 0 && (
        <p className={`mt-4 ${mutedClass}`}>No plans available yet.</p>
      )}
      <ul className="mt-4 grid gap-5 md:grid-cols-2">
        {coach.data.plans.map((plan) => (
          <li key={plan.id} className={`${cardClass} flex flex-col`}>
            <h3 className="text-lg font-semibold">{plan.title}</h3>
            {plan.description && <p className={`mt-1 ${mutedClass}`}>{plan.description}</p>}
            <ul className="my-4 flex-1 space-y-1 text-sm">
              {plan.workouts.length === 0 && (
                <li className={mutedClass}>No workouts added yet.</li>
              )}
              {plan.workouts.sort(bySchedule).map((workout) => (
                <li key={workout.id}>
                  <span className="text-slate-500">
                    Week {workout.week} · Day {workout.day}
                  </span>{" "}
                  {workout.title}
                </li>
              ))}
            </ul>
            {owned.has(plan.id) ? (
              <Link href={`/athlete#plan-${plan.id}`} className={secondaryButtonClass}>
                Already Subscribed — Open Plan
              </Link>
            ) : viewer.role === "athlete" && coach.data!.payouts_ready ? (
              <PurchaseButton planId={plan.id} priceCents={plan.price_cents} />
            ) : (
              <div>
                <p className="font-semibold">{formatMonthly(plan.price_cents)}</p>
                {!coach.data!.payouts_ready && (
                  <p className={mutedClass}>Not open for subscriptions yet.</p>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
