import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import LocalDate from "@/components/LocalDate";
import MessageThread from "@/components/messages/MessageThread";
import { cardClass, Loading, mutedClass, PageShell } from "@/components/ui";
import { requireCoach } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { isUuid, pluralize } from "@/lib/utils";

export const metadata: Metadata = { title: "Athlete" };

type Props = PageProps<"/coach/athletes/[athleteId]">;

export default function AthletePage({ params }: Props) {
  return (
    <PageShell>
      <Link href="/coach/athletes" className={`${mutedClass} hover:underline`}>
        ← Your athletes
      </Link>
      <div className="mt-4">
        <Suspense fallback={<Loading />}>
          <Athlete params={params} />
        </Suspense>
      </div>
    </PageShell>
  );
}

type SetLog = {
  set_number: number;
  weight_lbs: number | null;
  reps_completed: number | null;
  exercises: { name: string };
};

/** "Bench Press: 135 lbs × 8, 145 lbs × 6", one line per exercise in set order. */
function exerciseLines(sets: SetLog[]) {
  const byExercise = new Map<string, SetLog[]>();
  for (const set of sets) {
    byExercise.set(set.exercises.name, [...(byExercise.get(set.exercises.name) ?? []), set]);
  }
  return [...byExercise].map(([name, list]) => ({
    name,
    sets: list
      .sort((a, b) => a.set_number - b.set_number)
      .map((set) =>
        `${set.weight_lbs === null ? "Bodyweight" : `${set.weight_lbs} lbs`} × ${set.reps_completed ?? 0}`,
      )
      .join(", "),
  }));
}

async function Athlete({ params }: Pick<Props, "params">) {
  const { athleteId } = await params;
  const viewer = await requireCoach();
  if (!isUuid(athleteId)) notFound();

  const supabase = await createClient();
  // The profile is only visible to coaches whose plan this athlete subscribes to.
  const [profile, purchases, logs] = await Promise.all([
    supabase.from("profiles").select("full_name").eq("id", athleteId).maybeSingle(),
    supabase
      .from("plan_purchases")
      .select("purchased_at, plans(title, coach_id)")
      .eq("status", "completed")
      .eq("athlete_id", athleteId),
    supabase
      .from("workout_logs")
      .select(
        `id, completed_at, created_at, notes,
         workouts(title, week, day, plans(title)),
         set_logs(set_number, weight_lbs, reps_completed, exercises(name))`,
      )
      .eq("athlete_id", athleteId)
      .order("completed_at", { ascending: false })
      .limit(30),
  ]);
  if (profile.error) throw profile.error;
  if (purchases.error) throw purchases.error;
  if (logs.error) throw logs.error;
  const plans = purchases.data.filter(({ plans }) => plans.coach_id === viewer.id);
  if (!profile.data || plans.length === 0) notFound();

  const name = profile.data.full_name ?? "Athlete";

  return (
    <>
      <h1 className="text-3xl font-bold tracking-tight">{name}</h1>
      <p className={`mt-1 ${mutedClass}`}>
        {plans.map(({ plans: plan, purchased_at }, index) => (
          <span key={index}>
            {index > 0 && " · "}
            {plan.title} (joined <LocalDate value={purchased_at} />)
          </span>
        ))}
      </p>

      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[1fr_26rem]">
        <section>
          <h2 className="text-xl font-semibold">Training log</h2>
          {logs.data.length === 0 ? (
            <p className={`mt-4 ${cardClass} ${mutedClass}`}>
              {name} hasn&apos;t logged a workout yet.
            </p>
          ) : (
            <ul className="mt-4 space-y-4">
              {logs.data.map((log) => {
                const volume = log.set_logs.reduce(
                  (total, set) => total + (set.weight_lbs ?? 0) * (set.reps_completed ?? 0),
                  0,
                );
                return (
                  <li key={log.id} className={cardClass}>
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span>
                        <span className="font-semibold">{log.workouts.title}</span>{" "}
                        <span className={mutedClass}>
                          {log.workouts.plans.title} · Week {log.workouts.week} · Day{" "}
                          {log.workouts.day}
                        </span>
                      </span>
                      <span className={mutedClass}>
                        <LocalDate value={log.completed_at ?? log.created_at} />
                      </span>
                    </div>
                    <p className={mutedClass}>
                      {pluralize(log.set_logs.length, "set")} ·{" "}
                      {Math.round(volume).toLocaleString("en-US")} lbs total volume
                    </p>
                    <dl className="mt-3 space-y-1 text-sm">
                      {exerciseLines(log.set_logs).map((line) => (
                        <div key={line.name} className="flex flex-wrap gap-x-2">
                          <dt className="font-medium">{line.name}:</dt>
                          <dd className="text-slate-600 dark:text-slate-400">{line.sets}</dd>
                        </div>
                      ))}
                    </dl>
                    {log.notes && (
                      <p className="mt-3 rounded-lg bg-slate-100 px-3 py-2 text-sm dark:bg-slate-800">
                        “{log.notes}”
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <MessageThread
          viewerId={viewer.id}
          coachId={viewer.id}
          athleteId={athleteId}
          partnerName={name}
        />
      </div>
    </>
  );
}
