import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import {
  ExerciseVideoProvider,
  WatchDemoButton,
} from "@/components/exercise-videos/ExerciseVideos";
import { cardClass, Loading, mutedClass, PageShell } from "@/components/ui";
import { requireCoach } from "@/lib/auth";
import { loadExerciseVideos, videoProviderKey } from "@/lib/exercise-video";
import { createClient } from "@/lib/supabase/server";
import { bySchedule, groupByWeek, nextSlot, weekOptions } from "@/lib/schedule";
import { formatMonthly } from "@/lib/pricing";
import { byOrder, isUuid } from "@/lib/utils";
import { DeleteWorkoutButton, MoveWorkout, PublishButton } from "./PlanButtons";
import WorkoutBuilder from "./WorkoutBuilder";

export const metadata: Metadata = { title: "Edit plan" };

export default function PlanPage({ params }: PageProps<"/coach/plans/[planId]">) {
  return (
    <PageShell>
      <Link href="/coach" className={`${mutedClass} hover:underline`}>
        ← Coach Dashboard
      </Link>
      <div className="mt-4">
        <Suspense fallback={<Loading />}>
          <Plan params={params} />
        </Suspense>
      </div>
    </PageShell>
  );
}

async function Plan({ params }: Pick<PageProps<"/coach/plans/[planId]">, "params">) {
  const { planId } = await params;
  const viewer = await requireCoach();
  if (!isUuid(planId)) notFound();

  const supabase = await createClient();
  const { data: plan, error } = await supabase
    .from("plans")
    .select(
      `id, title, description, price_cents, is_published,
       workouts(id, title, focus_area, week, day, order_index,
         supersets(id, label, order_index,
           exercises(id, name, target_sets, target_reps, notes, order_index)))`,
    )
    .eq("id", planId)
    .eq("coach_id", viewer.id)
    .maybeSingle();
  if (error) throw error;
  if (!plan) notFound();

  const workouts = plan.workouts.sort(bySchedule).map((workout) => ({
    ...workout,
    supersets: workout.supersets.sort(byOrder).map((superset) => ({
      ...superset,
      exercises: superset.exercises.sort(byOrder),
    })),
  }));
  const videoWorkouts = workouts.map((workout) => ({
    id: workout.id,
    exerciseNames: workout.supersets.flatMap((s) => s.exercises.map((e) => e.name)),
  }));
  const weeks = weekOptions(workouts);
  const videos = await loadExerciseVideos(
    supabase,
    videoWorkouts.flatMap((workout) => workout.exerciseNames),
  );

  return (
    <>
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{plan.title}</h1>
          <p className={`mt-1 ${mutedClass}`}>
            {formatMonthly(plan.price_cents)} · {plan.is_published ? "Published" : "Draft"}
          </p>
          {plan.description && <p className="mt-3 max-w-2xl">{plan.description}</p>}
        </div>
        <PublishButton planId={plan.id} isPublished={plan.is_published} />
      </header>

      <div className="mt-8 grid items-start gap-8 lg:grid-cols-2">
        <section>
          <h2 className="text-xl font-semibold">Workouts</h2>
          {plan.workouts.length === 0 && (
            <p className={`mt-4 ${cardClass} ${mutedClass}`}>
              No workouts yet. Generate one with AI or build it by hand.
            </p>
          )}
          <ExerciseVideoProvider
            key={videoProviderKey(videoWorkouts, videos)}
            workouts={videoWorkouts}
            initialVideos={videos}
          >
          <div className="mt-4 space-y-8">
            {groupByWeek(workouts).map(({ week, items }) => (
              <section key={week} aria-label={`Week ${week}`}>
                <h3 className="text-sm font-semibold tracking-wide text-slate-500 uppercase">
                  Week {week}
                </h3>
                <ul className="mt-3 space-y-4">
                  {items.map((workout) => (
                    <li key={workout.id} className={cardClass}>
                      <div className="flex items-start justify-between gap-4">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                            Day {workout.day}
                          </p>
                          <h4 className="font-semibold">{workout.title}</h4>
                          <p className={mutedClass}>{workout.focus_area}</p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <MoveWorkout
                            workoutId={workout.id}
                            title={workout.title}
                            slot={{ week: workout.week, day: workout.day }}
                            weeks={weeks}
                          />
                          <DeleteWorkoutButton workoutId={workout.id} title={workout.title} />
                        </div>
                      </div>
                      {workout.supersets.map((superset) => (
                        <div key={superset.id} className="mt-4">
                          <h5 className="text-sm font-semibold text-indigo-600 dark:text-indigo-400">
                            {superset.label}
                          </h5>
                          <ul className="mt-1 space-y-1 text-sm">
                            {superset.exercises.map((exercise) => (
                              <li
                                key={exercise.id}
                                className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1"
                              >
                                <span>
                                  {exercise.name}{" "}
                                  <span className="text-slate-500">
                                    {exercise.target_sets} sets
                                    {exercise.target_reps && ` × ${exercise.target_reps} reps`}
                                  </span>
                                </span>
                                <WatchDemoButton
                                  name={exercise.name}
                                  sets={exercise.target_sets}
                                  reps={exercise.target_reps}
                                />
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
          </ExerciseVideoProvider>
        </section>
        <WorkoutBuilder planId={plan.id} defaultSlot={nextSlot(workouts)} weeks={weeks} />
      </div>
    </>
  );
}
