import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading, mutedClass, Notice, PageShell } from "@/components/ui";
import { requireMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import CoachList from "./CoachList";

export const metadata: Metadata = { title: "Browse Coaches" };

export default function CoachesPage({ searchParams }: PageProps<"/coaches">) {
  return (
    <PageShell>
      <h1 className="text-3xl font-bold tracking-tight">Browse Coaches</h1>
      <p className={`mt-1 ${mutedClass}`}>
        Find a coach, compare their plans and start training.
      </p>
      <div className="mt-8 space-y-6">
        <Suspense fallback={<Loading />}>
          <Coaches searchParams={searchParams} />
        </Suspense>
      </div>
    </PageShell>
  );
}

async function Coaches({ searchParams }: Pick<PageProps<"/coaches">, "searchParams">) {
  await requireMember();
  const { purchase } = await searchParams;

  const supabase = await createClient();
  const { data: coaches, error } = await supabase
    .from("profiles")
    .select(
      `id, full_name, specialty, bio,
       plans!plans_coach_id_fkey(id, title, price_cents, workouts(count))`,
    )
    .eq("role", "coach")
    .eq("plans.is_published", true)
    .order("full_name");
  if (error) throw error;

  return (
    <>
      {purchase === "cancelled" && (
        <Notice tone="info">Checkout cancelled. You have not been charged.</Notice>
      )}
      <CoachList
        coaches={coaches.map((coach) => ({
          id: coach.id,
          name: coach.full_name ?? "Coach",
          specialty: coach.specialty ?? "",
          bio: coach.bio ?? "",
          plans: coach.plans.map((plan) => ({
            id: plan.id,
            title: plan.title,
            priceCents: plan.price_cents,
            workoutCount: plan.workouts[0]?.count ?? 0,
          })),
        }))}
      />
    </>
  );
}
