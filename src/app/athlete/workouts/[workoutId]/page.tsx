import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { ExerciseVideoProvider } from "@/components/exercise-videos/ExerciseVideos";
import LocalDate from "@/components/LocalDate";
import { Loading, mutedClass, PageShell } from "@/components/ui";
import { requireMember } from "@/lib/auth";
import { loadExerciseVideos, videoProviderKey } from "@/lib/exercise-video";
import { createClient } from "@/lib/supabase/server";
import { byOrder, isUuid } from "@/lib/utils";
import WorkoutLogger from "./WorkoutLogger";

export const metadata: Metadata = { title: "Log workout" };

type Props = PageProps<"/athlete/workouts/[workoutId]">;

export default function WorkoutPage({ params }: Props) {
  return (
    <PageShell>
      <Link href="/athlete" className={`${mutedClass} hover:underline`}>
        ← Athlete Dashboard
      </Link>
      <div className="mt-4">
        <Suspense fallback={<Loading />}>
          <Workout params={params} />
        </Suspense>
      </div>
    </PageShell>
  );
}

async function Workout({ params }: Pick<Props, "params">) {
  const { workoutId } = await params;
  const viewer = await requireMember();
  if (!isUuid(workoutId)) notFound();

  const supabase = await createClient();
  const { data: workout, error } = await supabase
    .from("workouts")
    .select(
      `id, title, focus_area, week, day, plans(id, coach_id),
       supersets(id, label, order_index,
         exercises(id, name, target_sets, target_reps, notes, order_index))`,
    )
    .eq("id", workoutId)
    .maybeSingle();
  if (error) throw error;
  if (!workout) notFound();

  const [purchase, lastLog] = await Promise.all([
    supabase
      .from("plan_purchases")
      .select("id")
      .eq("athlete_id", viewer.id)
      .eq("plan_id", workout.plans.id)
      .eq("status", "completed")
      .maybeSingle(),
    supabase
      .from("workout_logs")
      .select(
        "id, completed_at, created_at, set_logs(exercise_id, set_number, weight_lbs, reps_completed)",
      )
      .eq("athlete_id", viewer.id)
      .eq("workout_id", workout.id)
      .order("completed_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  if (purchase.error) throw purchase.error;
  if (lastLog.error) throw lastLog.error;
  if (!purchase.data && workout.plans.coach_id !== viewer.id) {
    redirect(`/coaches/${workout.plans.coach_id}`);
  }

  const supersets = workout.supersets.sort(byOrder).map((superset) => ({
    ...superset,
    exercises: superset.exercises.sort(byOrder),
  }));
  const exerciseNames = supersets.flatMap((s) => s.exercises.map((e) => e.name));
  const videos = await loadExerciseVideos(supabase, exerciseNames);

  return (
    <>
      <p className="text-sm font-semibold text-indigo-600 dark:text-indigo-400">
        Week {workout.week} · Day {workout.day}
      </p>
      <h1 className="text-3xl font-bold tracking-tight">{workout.title}</h1>
      <p className={`mt-1 ${mutedClass}`}>
        {workout.focus_area}
        {lastLog.data && (
          <>
            {workout.focus_area && " · "}Last done{" "}
            <LocalDate value={lastLog.data.completed_at ?? lastLog.data.created_at} />
          </>
        )}
      </p>
      <ExerciseVideoProvider
        key={videoProviderKey([{ id: workout.id, exerciseNames }], videos)}
        workouts={[{ id: workout.id, exerciseNames }]}
        initialVideos={videos}
      >
        {/* Keyed on the last log, so saving a workout starts the next one blank. */}
        <WorkoutLogger
          key={lastLog.data?.id ?? "first"}
          workoutId={workout.id}
          supersets={supersets}
          previousSets={lastLog.data?.set_logs ?? []}
          canReportVideos={Boolean(purchase.data)}
        />
      </ExerciseVideoProvider>
    </>
  );
}
