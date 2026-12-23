// Keep exerciseSlug and the three lists identical to the copies in
// src/lib/exercise-video.ts (which animates them) and the checks in
// supabase/migrations/20261218000001_exercise_videos.sql.

/** "Dumbbell Goblet Squat (slow)" -> "dumbbell-goblet-squat-slow" */
export function exerciseSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 80)
    .replace(/^-+|-+$/g, "");
}

/** The movements the animated character knows how to perform. */
export const MOVEMENTS = [
  "squat", "hinge", "lunge", "bench_press", "push_up", "overhead_press",
  "row", "pull_up", "curl", "triceps_extension", "lateral_raise",
  "chest_fly", "crunch", "plank", "hip_thrust", "calf_raise", "carry",
] as const;

/** The muscles the character can highlight. */
export const MUSCLES = [
  "chest", "shoulders", "triceps", "biceps", "forearms", "upper_back",
  "lats", "lower_back", "abs", "glutes", "quads", "hamstrings", "calves",
] as const;

/** For exercises that match none of the movements: the AI designs the motion. */
export const CUSTOM = "custom";

export const EQUIPMENT = [
  "barbell", "dumbbell", "kettlebell", "cable", "machine", "band", "bodyweight",
] as const;

const text = (value: unknown, maxLength: number): string =>
  typeof value === "string" ? value.trim().replace(/\s+/g, " ").slice(0, maxLength) : "";

const list = (value: unknown, maxItems: number, maxLength: number): string[] =>
  (Array.isArray(value) ? value : [])
    .map((item) => text(item, maxLength))
    .filter(Boolean)
    .slice(0, maxItems);

const id = (value: unknown) => text(value, 40).toLowerCase().replace(/[\s-]+/g, "_");

/** One pose of a custom movement, as joint angles in degrees. */
export type MotionPose = {
  /** Torso lean: 0 upright, 90 bent forward flat (chest down), -90 lying on the back. In front view, a side bend. */
  torso: number;
  /** [shoulder, elbow] for the near then far arm. */
  arms: [[number, number], [number, number]];
  /** [hip, knee] for the near then far leg. */
  legs: [[number, number], [number, number]];
  /** How far each foot points down from flat. */
  ankles: [number, number];
  /** Standing movements only: where the feet are. Omitted means on the floor. */
  on?: Placement;
};

export const PLACEMENTS = ["floor", "box", "air"] as const;
export type Placement = (typeof PLACEMENTS)[number];

export type CustomMotion = {
  view: "side" | "front";
  support: "feet" | "floor" | "bench" | "hanging" | "bars";
  /** Which half of the rep is the hard part. */
  effort: "start_to_end" | "end_to_start" | "hold";
  cable_from: "none" | "above" | "front" | "below" | "behind";
  /** Two to four key poses of one rep, in order. The rep plays them forwards, then back. */
  poses: MotionPose[];
};

export const MAX_POSES = 4;

// Allowed range for each angle. Anything outside is clamped, which keeps the
// character's joints believable even if the AI overshoots.
const RANGES = {
  torso: [-100, 100],
  shoulder: [-70, 200],
  elbow: [0, 155],
  hip: [-70, 160],
  knee: [0, 155],
  ankle: [-30, 60],
} as const;

function angle(value: unknown, [min, max]: readonly [number, number]): number | null {
  const n = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  if (!Number.isFinite(n)) return null;
  return Math.round(Math.min(max, Math.max(min, n)));
}

function pair(value: unknown, ranges: [readonly [number, number], readonly [number, number]]) {
  if (!Array.isArray(value) || value.length < 2) return null;
  const a = angle(value[0], ranges[0]);
  const b = angle(value[1], ranges[1]);
  return a === null || b === null ? null : ([a, b] as [number, number]);
}

function normalizePose(raw: unknown): MotionPose | null {
  const source = (raw ?? {}) as Record<string, unknown>;
  const torso = angle(source.torso, RANGES.torso);
  const arms = Array.isArray(source.arms) ? source.arms : [];
  const legs = Array.isArray(source.legs) ? source.legs : [];
  const nearArm = pair(arms[0], [RANGES.shoulder, RANGES.elbow]);
  const nearLeg = pair(legs[0], [RANGES.hip, RANGES.knee]);
  if (torso === null || !nearArm || !nearLeg) return null;
  // A missing far limb mirrors the near one.
  const farArm = pair(arms[1], [RANGES.shoulder, RANGES.elbow]) ?? nearArm;
  const farLeg = pair(legs[1], [RANGES.hip, RANGES.knee]) ?? nearLeg;
  const ankles = Array.isArray(source.ankles) ? source.ankles : [];
  const nearAnkle = angle(ankles[0], RANGES.ankle) ?? 0;
  const farAnkle = angle(ankles[1], RANGES.ankle) ?? nearAnkle;
  const pose: MotionPose = {
    torso,
    arms: [nearArm, farArm],
    legs: [nearLeg, farLeg],
    ankles: [nearAnkle, farAnkle],
  };
  const on = id(source.on);
  if (on === "box" || on === "air") pose.on = on;
  return pose;
}

/** How far apart two poses are: the biggest angle change, or 90 if the feet move to another place. */
function distance(a: MotionPose, b: MotionPose) {
  const values = (p: MotionPose) => [p.torso, ...p.arms.flat(), ...p.legs.flat(), ...p.ankles];
  const vb = values(b);
  const angles = Math.max(...values(a).map((v, i) => Math.abs(v - vb[i])));
  return (a.on ?? "floor") === (b.on ?? "floor") ? angles : Math.max(angles, 90);
}

const pick = <T extends string>(value: unknown, options: readonly T[], fallback: T): T =>
  options.includes(id(value) as T) ? (id(value) as T) : fallback;

/** Checks a custom movement from the model, or returns null if it is unusable. */
export function normalizeMotion(raw: unknown): CustomMotion | null {
  const source = (raw ?? {}) as Record<string, unknown>;
  // Older scripts (and some model replies) give only a start and an end pose.
  const rawPoses = Array.isArray(source.poses) ? source.poses : [source.start, source.end];
  if (rawPoses.length < 2) return null;
  const poses: MotionPose[] = [];
  for (const raw of rawPoses.slice(0, MAX_POSES)) {
    const pose = normalizePose(raw);
    if (!pose) return null;
    poses.push(pose);
  }

  const support = pick(source.support, ["feet", "floor", "bench", "hanging", "bars"] as const, "feet");
  // Boxes and jumps only make sense when standing.
  if (support !== "feet") poses.forEach((pose) => delete pose.on);

  const effort = pick(source.effort, ["start_to_end", "end_to_start", "hold"] as const, "start_to_end");
  // A rep needs something to move, unless the exercise is a hold.
  const moved = poses.slice(1).some((pose, i) => distance(poses[i], pose) >= 10);
  if (!moved && effort !== "hold") return null;

  return {
    view: pick(source.view, ["side", "front"] as const, "side"),
    support,
    effort,
    cable_from: pick(source.cable_from, ["none", "above", "front", "below", "behind"] as const, "none"),
    poses,
  };
}

export type ExerciseScript = {
  slug: string;
  name: string;
  movement: string;
  motion: CustomMotion | null;
  muscles: string[];
  equipment: string;
  steps: string[];
  mistakes: string[];
  breathing: string | null;
};

/**
 * Checks one script from the model and returns a catalog row for `name`, or
 * null if it is unusable. The name and slug always come from the workout, never
 * from the model.
 */
export function normalizeScript(raw: unknown, name: string): ExerciseScript | null {
  const source = (raw ?? {}) as Record<string, unknown>;
  const slug = exerciseSlug(name);
  const steps = list(source.steps, 5, 90);
  const movement = id(source.movement);
  if (!slug || steps.length < 2) return null;
  let motion: CustomMotion | null = null;
  if (movement === CUSTOM) {
    motion = normalizeMotion(source.motion);
    if (!motion) return null;
  } else if (!(MOVEMENTS as readonly string[]).includes(movement)) {
    return null;
  }

  const muscles = [
    ...new Set(
      (Array.isArray(source.muscles) ? source.muscles : [])
        .map(id)
        .filter((muscle) => (MUSCLES as readonly string[]).includes(muscle)),
    ),
  ].slice(0, 5);
  // A custom movement has no default muscles to fall back on.
  if (motion && muscles.length === 0) return null;
  const equipment = id(source.equipment);

  return {
    slug,
    name: name.trim().replace(/\s+/g, " ").slice(0, 80),
    movement,
    motion,
    muscles,
    equipment: (EQUIPMENT as readonly string[]).includes(equipment) ? equipment : "bodyweight",
    steps,
    mistakes: list(source.mistakes, 3, 90),
    breathing: text(source.breathing, 160) || null,
  };
}
