"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { exerciseSlug } from "@/lib/exercise-video";
import { isUuid, type ActionResult } from "@/lib/utils";

export type CompletedSet = {
  exercise_id: string;
  set_number: number;
  /** Null for bodyweight sets. */
  weight_lbs: number | null;
  reps_completed: number;
};

const isValidSet = (set: CompletedSet) =>
  isUuid(set?.exercise_id) &&
  Number.isInteger(set.set_number) &&
  set.set_number >= 1 &&
  Number.isInteger(set.reps_completed) &&
  set.reps_completed >= 0 &&
  (set.weight_lbs === null ||
    (Number.isFinite(set.weight_lbs) && set.weight_lbs >= 0));

export async function completeWorkout(
  workoutId: string,
  notes: string,
  sets: CompletedSet[],
): Promise<ActionResult> {
  await requireMember();
  if (!isUuid(workoutId) || !Array.isArray(sets) || !sets.every(isValidSet)) {
    return { error: "Check the weights and reps, then try again." };
  }
  if (sets.length === 0) return { error: "Mark at least one set as done." };

  // Row Level Security rejects workouts the athlete has not purchased.
  const supabase = await createClient();
  const { error } = await supabase.rpc("complete_workout", {
    p_workout_id: workoutId,
    p_notes: String(notes ?? "").trim().slice(0, 2000),
    p_sets: sets,
  });
  if (error) {
    console.error("Could not save the workout log:", error.message);
    return { error: "We couldn't save your workout. Please try again." };
  }

  revalidatePath("/athlete", "layout");
  redirect("/athlete?workout=saved");
}

/** Tells the plan's coach that an exercise's demo video looks wrong. */
export async function reportVideo(
  workoutId: string,
  exerciseName: string,
  note: string,
): Promise<ActionResult> {
  const viewer = await requireMember();
  const text = String(note ?? "").trim().slice(0, 1000);
  if (!isUuid(workoutId) || typeof exerciseName !== "string") return { error: "Video not found." };
  if (text.length < 3) return { error: "Tell your coach what looks wrong." };

  // Only exercises in this workout can be reported; RLS also checks the purchase.
  const supabase = await createClient();
  const { data: supersets, error: readError } = await supabase
    .from("supersets")
    .select("exercises(name)")
    .eq("workout_id", workoutId);
  if (readError) {
    console.error("Could not read the workout:", readError.message);
    return { error: "We couldn't send that. Please try again." };
  }
  const name = supersets
    .flatMap((superset) => superset.exercises)
    .find((exercise) => exerciseSlug(exercise.name) === exerciseSlug(exerciseName))?.name;
  if (!name) return { error: "Video not found." };

  const { error } = await supabase.from("video_reports").insert({
    slug: exerciseSlug(name),
    exercise_name: name.slice(0, 120),
    workout_id: workoutId,
    athlete_id: viewer.id,
    note: text,
  });
  if (error?.code === "23505") {
    return { error: "You already reported this video. Your coach will take a look." };
  }
  if (error) {
    console.error("Could not save the report:", error.message);
    return { error: "We couldn't send that. Please try again." };
  }

  revalidatePath("/coach", "layout");
  return {};
}
