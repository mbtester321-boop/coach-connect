import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, MessageCircle } from "lucide-react";
import { Suspense } from "react";
import LocalDate from "@/components/LocalDate";
import {
  buttonClass,
  cardClass,
  Loading,
  mutedClass,
  Notice,
  PageShell,
} from "@/components/ui";
import { requireMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { bySchedule, groupByWeek } from "@/lib/schedule";
import { pluralize } from "@/lib/utils";
import ManageSubscription from "./ManageSubscription";
import PurchaseWatcher from "./PurchaseWatcher";

export const metadata: Metadata = { title: "Athlete Dashboard" };

export default function AthletePage({ searchParams }: PageProps<"/athlete">) {
  return (
    <PageShell>
      <h1 className="text-3xl font-bold tracking-tight">Athlete Dashboard</h1>
      <div className="mt-8 space-y-8">
        <Suspense fallback={<Loading />}>
          <Dashboard searchParams={searchParams} />
        </Suspense>
      </div>
    </PageShell>
  );
}

async function Dashboard({ searchParams }: Pick<PageProps<"/athlete">, "searchParams">) {
  const viewer = await requireMember();
  const { purchase, workout } = await searchParams;

  const supabase = await createClient();
  const [purchases, logs, done, unread] = await Promise.all([
    supabase
      .from("plan_purchases")
      .select(
        `id, status, current_period_end, cancel_at_period_end,
         plans(id, title, description, coach_id,
           workouts(id, title, focus_area, week, day, order_index))`,
      )
      .eq("athlete_id", viewer.id)
      .order("purchased_at", { ascending: false }),
    supabase
      .from("workout_logs")
      .select(
        "id, completed_at, created_at, notes, workouts(title), set_logs(weight_lbs, reps_completed)",
      )
      .eq("athlete_id", viewer.id)
      .order("completed_at", { ascending: false })
      .limit(20),
    supabase.from("workout_logs").select("workout_id").eq("athlete_id", viewer.id),
    supabase
      .from("messages")
      .select("coach_id")
      .eq("athlete_id", viewer.id)
      .neq("sender_id", viewer.id)
      .is("read_at", null),
  ]);
  if (purchases.error) throw purchases.error;
  if (logs.error) throw logs.error;
  if (done.error) throw done.error;
  if (unread.error) throw unread.error;

  const active = purchases.data.filter(({ status }) => status === "completed");
  const pastDue = purchases.data.filter(({ status }) => status === "past_due");
  const ended = purchases.data.filter(({ status }) => status === "ended");
  const finished = new Set(done.data.map((log) => log.workout_id));
  const coachIds = [...new Set(active.map(({ plans }) => plans.coach_id))];
  const coaches = coachIds.length
    ? await supabase.from("profiles").select("id, full_name").in("id", coachIds)
    : { data: [], error: null };
  if (coaches.error) throw coaches.error;
  const unreadFrom = (coachId: string) =>
    unread.data.filter((message) => message.coach_id === coachId).length;

  return (
    <>
      {purchase === "success" && (
        <>
          <Notice tone="success">🎉 Plan unlocked! Ready to train.</Notice>
          <PurchaseWatcher />
        </>
      )}
      {workout === "saved" && (
        <Notice tone="success">Workout saved. Nice work!</Notice>
      )}

      {pastDue.length > 0 && (
        <Notice tone="error">
          Your last payment for {pastDue.map(({ plans }) => plans.title).join(" and ")} failed, so
          it&apos;s locked for now. <ManageSubscription label="Update your card" />
        </Notice>
      )}

      <section>
        <h2 className="text-xl font-semibold">Your plans</h2>
        {active.length === 0 && (
          <div className={`mt-4 ${cardClass}`}>
            <p className={mutedClass}>
              {purchase === "success"
                ? "Your plan is being added and should appear here in a few seconds."
                : "You don't have an active plan."}
            </p>
            <Link href="/coaches" className={`mt-4 ${buttonClass}`}>
              Browse Coaches
            </Link>
          </div>
        )}
        <ul className="mt-4 grid gap-5 md:grid-cols-2">
          {active.map(({ id, plans: plan, current_period_end, cancel_at_period_end }) => (
            <li key={id} id={`plan-${plan.id}`} className={`${cardClass} scroll-mt-24`}>
              <h3 className="text-lg font-semibold">{plan.title}</h3>
              {plan.description && (
                <p className={`mt-1 ${mutedClass}`}>{plan.description}</p>
              )}
              {plan.workouts.length === 0 && (
                <p className={`mt-4 ${mutedClass}`}>Your coach hasn&apos;t added workouts yet.</p>
              )}
              <PlanSchedule workouts={plan.workouts.sort(bySchedule)} finished={finished} />
              {current_period_end && (
                <p className={`mt-4 ${mutedClass}`}>
                  {cancel_at_period_end ? "Cancelled. Yours until" : "Renews"}{" "}
                  <LocalDate value={current_period_end} /> ·{" "}
                  <ManageSubscription
                    label={cancel_at_period_end ? "Resume subscription" : "Manage or cancel"}
                  />
                </p>
              )}
            </li>
          ))}
        </ul>
        {ended.length > 0 && (
          <p className={`mt-4 ${mutedClass}`}>
            Ended:{" "}
            {ended.map(({ id, plans: plan }, index) => (
              <span key={id}>
                {index > 0 && ", "}
                <Link href={`/coaches/${plan.coach_id}`} className="underline">
                  {plan.title}
                </Link>
              </span>
            ))}
          </p>
        )}
      </section>

      {coaches.data.length > 0 && (
        <section>
          <h2 className="text-xl font-semibold">Your coaches</h2>
          <ul className="mt-4 flex flex-wrap gap-3">
            {coaches.data.map((coach) => {
              const count = unreadFrom(coach.id);
              return (
                <li key={coach.id}>
                  <Link
                    href={`/athlete/messages/${coach.id}`}
                    className={`${cardClass} flex items-center gap-3 !py-3 hover:border-indigo-400`}
                  >
                    <MessageCircle className="size-4 text-indigo-600" aria-hidden />
                    <span className="font-medium">Message {coach.full_name ?? "your coach"}</span>
                    {count > 0 && (
                      <span className="rounded-full bg-indigo-600 px-2 py-0.5 text-xs font-semibold text-white">
                        {count} new
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section>
        <h2 className="text-xl font-semibold">Recent Completed Workouts</h2>
        {logs.data.length === 0 ? (
          <p className={`mt-4 ${mutedClass}`}>
            Finished workouts will show up here.
          </p>
        ) : (
          <ul className="mt-4 space-y-3">
            {logs.data.map((log) => {
              const volume = log.set_logs.reduce(
                (total, set) => total + (set.weight_lbs ?? 0) * (set.reps_completed ?? 0),
                0,
              );
              return (
                <li key={log.id} className={cardClass}>
                  <div className="flex flex-wrap justify-between gap-2">
                    <span className="font-semibold">{log.workouts.title}</span>
                    <span className={mutedClass}>
                      <LocalDate value={log.completed_at ?? log.created_at} />
                    </span>
                  </div>
                  <p className={mutedClass}>
                    {pluralize(log.set_logs.length, "set")} ·{" "}
                    {Math.round(volume).toLocaleString("en-US")} lbs total volume
                  </p>
                  {log.notes && <p className="mt-2 text-sm">{log.notes}</p>}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}

type ScheduledWorkout = {
  id: string;
  title: string;
  focus_area: string | null;
  week: number;
  day: number;
  order_index: number;
};

/** The plan's workouts by week, with finished ones ticked and the next one marked. */
function PlanSchedule({
  workouts,
  finished,
}: {
  workouts: ScheduledWorkout[];
  finished: Set<string>;
}) {
  const upNext = workouts.find((workout) => !finished.has(workout.id))?.id;

  return (
    <div className="mt-4 space-y-4">
      {groupByWeek(workouts).map(({ week, items }) => (
        <div key={week}>
          <h4 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
            Week {week}
          </h4>
          <ul className="mt-2 space-y-2">
            {items.map((item) => {
              const isDone = finished.has(item.id);
              const isNext = item.id === upNext;
              return (
                <li key={item.id}>
                  <Link
                    href={`/athlete/workouts/${item.id}`}
                    className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5 text-sm hover:border-indigo-400 ${
                      isNext
                        ? "border-indigo-400 bg-indigo-50 dark:border-indigo-700 dark:bg-indigo-950/50"
                        : "border-slate-200 dark:border-slate-800"
                    }`}
                  >
                    <span className="min-w-0">
                      <span className="text-xs text-slate-500">Day {item.day}</span>{" "}
                      <span className="font-medium">{item.title}</span>{" "}
                      <span className="text-slate-500">{item.focus_area}</span>
                    </span>
                    {isDone ? (
                      <span className="flex shrink-0 items-center gap-1 text-xs font-semibold text-emerald-600">
                        <CheckCircle2 className="size-4" aria-hidden /> Done
                      </span>
                    ) : isNext ? (
                      <span className="shrink-0 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                        Up next →
                      </span>
                    ) : (
                      <span aria-hidden>→</span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}
