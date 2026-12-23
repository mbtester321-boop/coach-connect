export const SUPERSETS = 3;
export const EXERCISES_PER_SUPERSET = 3;
export const SETS_PER_EXERCISE = 3;

const text = (value: unknown, maxLength: number): string =>
  typeof value === "string" || typeof value === "number"
    ? String(value).trim().slice(0, maxLength)
    : "";

/**
 * Checks the model's output and returns it in exactly the shape the app expects,
 * or null if it is not a full 3 x 3 workout.
 */
export function normalizeWorkout(raw: unknown) {
  const source = (raw ?? {}) as Record<string, unknown>;
  if (!Array.isArray(source.supersets) || source.supersets.length < SUPERSETS) {
    return null;
  }

  const supersets = source.supersets.slice(0, SUPERSETS).map((superset, index) => ({
    label: `Superset ${String.fromCharCode(65 + index)}`,
    exercises: (Array.isArray(superset?.exercises) ? superset.exercises : [])
      .map((exercise: Record<string, unknown> | null) => ({
        name: text(exercise?.name, 120),
        target_sets: SETS_PER_EXERCISE,
        target_reps: text(exercise?.target_reps, 40) || "8-12",
        notes: text(exercise?.notes, 500),
      }))
      .filter((exercise: { name: string }) => exercise.name)
      .slice(0, EXERCISES_PER_SUPERSET),
  }));

  if (supersets.some((s) => s.exercises.length < EXERCISES_PER_SUPERSET)) {
    return null;
  }

  return {
    title: text(source.title, 120) || "New workout",
    focus_area: text(source.focus_area, 120),
    supersets,
  };
}
