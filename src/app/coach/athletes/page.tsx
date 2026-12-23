import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import LocalDate from "@/components/LocalDate";
import { cardClass, Loading, mutedClass, PageShell } from "@/components/ui";
import { requireCoach } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { pluralize } from "@/lib/utils";

export const metadata: Metadata = { title: "Your athletes" };

export default function AthletesPage() {
  return (
    <PageShell>
      <Link href="/coach" className={`${mutedClass} hover:underline`}>
        ← Coach Dashboard
      </Link>
      <h1 className="mt-4 text-3xl font-bold tracking-tight">Your athletes</h1>
      <div className="mt-8">
        <Suspense fallback={<Loading />}>
          <AthleteList />
        </Suspense>
      </div>
    </PageShell>
  );
}

async function AthleteList() {
  const viewer = await requireCoach();
  const supabase = await createClient();

  // Row Level Security limits each of these to the coach's own plans and athletes.
  const [sales, logs, unread] = await Promise.all([
    supabase
      .from("plan_purchases")
      .select("athlete_id, plans(title, coach_id)")
      .eq("status", "completed"),
    supabase
      .from("workout_logs")
      .select("athlete_id, completed_at, created_at")
      .neq("athlete_id", viewer.id),
    supabase
      .from("messages")
      .select("athlete_id")
      .eq("coach_id", viewer.id)
      .neq("sender_id", viewer.id)
      .is("read_at", null),
  ]);
  if (sales.error) throw sales.error;
  if (logs.error) throw logs.error;
  if (unread.error) throw unread.error;

  const plansByAthlete = new Map<string, string[]>();
  for (const sale of sales.data) {
    if (sale.plans.coach_id !== viewer.id) continue;
    plansByAthlete.set(sale.athlete_id, [
      ...(plansByAthlete.get(sale.athlete_id) ?? []),
      sale.plans.title,
    ]);
  }
  const athleteIds = [...plansByAthlete.keys()];
  if (athleteIds.length === 0) {
    return (
      <p className={`${cardClass} ${mutedClass}`}>
        No athletes yet. They appear here once they subscribe to one of your plans.
      </p>
    );
  }

  const profiles = await supabase.from("profiles").select("id, full_name").in("id", athleteIds);
  if (profiles.error) throw profiles.error;

  const athletes = profiles.data
    .map((profile) => {
      const theirLogs = logs.data.filter((log) => log.athlete_id === profile.id);
      const last = theirLogs
        .map((log) => log.completed_at ?? log.created_at)
        .sort()
        .at(-1);
      return {
        ...profile,
        plans: plansByAthlete.get(profile.id) ?? [],
        workouts: theirLogs.length,
        last,
        unread: unread.data.filter((message) => message.athlete_id === profile.id).length,
      };
    })
    .sort((a, b) => b.unread - a.unread || (b.last ?? "").localeCompare(a.last ?? ""));

  return (
    <ul className="grid gap-4 md:grid-cols-2">
      {athletes.map((athlete) => (
        <li key={athlete.id}>
          <Link
            href={`/coach/athletes/${athlete.id}`}
            className={`${cardClass} block transition-colors hover:border-indigo-400`}
          >
            <span className="flex items-center justify-between gap-3">
              <span className="font-semibold">{athlete.full_name ?? "Athlete"}</span>
              {athlete.unread > 0 && (
                <span className="rounded-full bg-indigo-600 px-2 py-0.5 text-xs font-semibold text-white">
                  {pluralize(athlete.unread, "new message")}
                </span>
              )}
            </span>
            <span className={`mt-1 block ${mutedClass}`}>{athlete.plans.join(", ")}</span>
            <span className={`mt-2 block ${mutedClass}`}>
              {pluralize(athlete.workouts, "workout")} completed
              {athlete.last && (
                <>
                  {" "}· last <LocalDate value={athlete.last} />
                </>
              )}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
