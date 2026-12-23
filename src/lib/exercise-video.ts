import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

// Keep exerciseSlug and the three lists identical to the copies in
// supabase/functions/exercise-videos/catalog.ts and the checks in
// supabase/migrations/20261218000001_exercise_videos.sql.

/** The movements the animated character knows how to perform. */
export const MOVEMENTS = [
  "squat", "hinge", "lunge", "bench_press", "push_up", "overhead_press",
  "row", "pull_up", "curl", "triceps_extension", "lateral_raise",
  "chest_fly", "crunch", "plank", "hip_thrust", "calf_raise", "carry",
] as const;
export type MovementId = (typeof MOVEMENTS)[number];

/** For exercises that match none of the movements: the AI designs the motion. */
export const CUSTOM_MOVEMENT = "custom";

/** One pose of a custom movement, as joint angles in degrees (see src/remotion/custom.ts). */
export type MotionPose = {
  torso: number;
  arms: [[number, number], [number, number]];
  legs: [[number, number], [number, number]];
  ankles: [number, number];
  /** Standing movements only: where the feet are. Omitted means on the floor. */
  on?: "floor" | "box" | "air";
};

/** A movement the AI designed for one exercise; checked by the Edge Function before it is stored. */
export type CustomMotion = {
  view: "side" | "front";
  support: "feet" | "floor" | "bench" | "hanging" | "bars";
  effort: "start_to_end" | "end_to_start" | "hold";
  cable_from: "none" | "above" | "front" | "below" | "behind";
  /** Two to four key poses of one rep, played forwards then back. */
  poses?: MotionPose[];
  /** The older format: only a start and an end pose. */
  start?: MotionPose;
  end?: MotionPose;
};

/** The key poses of a custom movement, whichever format it was saved in. */
export function motionPoses(motion: CustomMotion): MotionPose[] {
  if (Array.isArray(motion.poses) && motion.poses.length >= 2) return motion.poses;
  return motion.start && motion.end ? [motion.start, motion.end] : [];
}

/** The muscles the character can highlight, with the names shown on screen. */
export const MUSCLE_LABELS = {
  chest: "Chest",
  shoulders: "Shoulders",
  triceps: "Triceps",
  biceps: "Biceps",
  forearms: "Forearms",
  upper_back: "Upper back",
  lats: "Lats",
  lower_back: "Lower back",
  abs: "Core",
  glutes: "Glutes",
  quads: "Quads",
  hamstrings: "Hamstrings",
  calves: "Calves",
} as const;
export type MuscleId = keyof typeof MUSCLE_LABELS;

export const EQUIPMENT = [
  "barbell", "dumbbell", "kettlebell", "cable", "machine", "band", "bodyweight",
] as const;
export type EquipmentId = (typeof EQUIPMENT)[number];

export const EQUIPMENT_LABELS: Record<EquipmentId, string> = {
  barbell: "Barbell",
  dumbbell: "Dumbbells",
  kettlebell: "Kettlebell",
  cable: "Cable",
  machine: "Machine",
  band: "Band",
  bodyweight: "Bodyweight",
};

export type ExerciseVideoScript = Pick<
  Database["public"]["Tables"]["exercise_videos"]["Row"],
  | "slug"
  | "name"
  | "movement"
  | "motion"
  | "muscles"
  | "equipment"
  | "steps"
  | "mistakes"
  | "breathing"
  | "updated_at"
>;

/** What the video shows: the catalog script plus this workout's sets and reps. */
export type ExerciseVideoProps = ExerciseVideoScript & {
  sets: number;
  reps: string | null;
};

/** "Dumbbell Goblet Squat (slow)" -> "dumbbell-goblet-squat-slow" */
export function exerciseSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 80)
    .replace(/^-+|-+$/g, "");
}

export const VIDEO_FPS = 30;
export const VIDEO_WIDTH = 1280;
export const VIDEO_HEIGHT = 720;

/** How long each part of the coaching text stays up, in seconds. */
export const SCENE_SECONDS = { intro: 2.5, step: 3, mistakes: 4, finish: 4 };

/**
 * When each part of the side panel shows. The character keeps lifting the
 * whole time; the video's length follows from how much text there is.
 */
export function videoScenes(props: Pick<ExerciseVideoProps, "steps" | "mistakes">) {
  const f = (seconds: number) => Math.round(seconds * VIDEO_FPS);
  const intro = f(SCENE_SECONDS.intro);
  const steps = f(SCENE_SECONDS.step) * props.steps.length;
  const mistakes = props.mistakes.length > 0 ? f(SCENE_SECONDS.mistakes) : 0;
  const finish = f(SCENE_SECONDS.finish);
  return {
    intro: { from: 0, durationInFrames: intro },
    steps: { from: intro, durationInFrames: steps, perStep: f(SCENE_SECONDS.step) },
    mistakes: { from: intro + steps, durationInFrames: mistakes },
    finish: { from: intro + steps + mistakes, durationInFrames: finish },
    total: intro + steps + mistakes + finish,
  };
}

/** Reads the catalog rows that already exist for these exercise names. */
export async function loadExerciseVideos(
  supabase: SupabaseClient<Database>,
  names: string[],
): Promise<ExerciseVideoScript[]> {
  const slugs = [...new Set(names.map(exerciseSlug).filter(Boolean))];
  if (slugs.length === 0) return [];
  const { data, error } = await supabase
    .from("exercise_videos")
    .select("slug, name, movement, motion, muscles, equipment, steps, mistakes, breathing, updated_at")
    .in("slug", slugs);
  if (error) {
    // Videos are an extra: the page still works, and the browser will ask
    // the function for anything missing.
    console.error("Could not read the exercise video catalog:", error.message);
    return [];
  }
  return data;
}

/** A key that changes when a page's workouts or exercises change. */
export function videoProviderKey(
  workouts: { id: string; exerciseNames: string[] }[],
  videos: { slug: string; updated_at: string }[] = [],
) {
  return [
    ...workouts.map((w) => `${w.id}:${w.exerciseNames.join("|")}`),
    ...videos.map((v) => `${v.slug}@${v.updated_at}`),
  ].join(",");
}
