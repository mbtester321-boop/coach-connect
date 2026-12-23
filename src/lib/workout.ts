/** A workout being edited, before it is saved to a plan. */
export type WorkoutDraft = {
  title: string;
  focus_area: string;
  supersets: {
    label: string;
    exercises: {
      name: string;
      target_sets: number;
      target_reps: string;
      notes: string;
    }[];
  }[];
};

export const MAX_SETS = 20;

export const supersetLabel = (index: number) =>
  `Superset ${String.fromCharCode(65 + index)}`;

export const emptyExercise = () => ({
  name: "",
  target_sets: 3,
  target_reps: "8-12",
  notes: "",
});

export const emptySuperset = (index: number) => ({
  label: supersetLabel(index),
  exercises: [emptyExercise(), emptyExercise(), emptyExercise()],
});

export const emptyWorkout = (): WorkoutDraft => ({
  title: "",
  focus_area: "",
  supersets: [0, 1, 2].map(emptySuperset),
});

const text = (value: unknown, maxLength: number) =>
  typeof value === "string" ? value.trim().slice(0, maxLength) : "";

/** Validates untrusted input. Returns null unless it is a complete workout. */
export function parseWorkoutDraft(input: unknown): WorkoutDraft | null {
  const source = input as Partial<WorkoutDraft> | null;
  const title = text(source?.title, 120);
  if (!title || !Array.isArray(source?.supersets)) return null;
  if (source.supersets.length < 1 || source.supersets.length > 10) return null;

  const supersets: WorkoutDraft["supersets"] = [];
  for (const [index, superset] of source.supersets.entries()) {
    if (!Array.isArray(superset?.exercises)) return null;
    if (superset.exercises.length < 1 || superset.exercises.length > 10) return null;

    const exercises = [];
    for (const exercise of superset.exercises) {
      const name = text(exercise?.name, 120);
      const sets = Number(exercise?.target_sets);
      if (!name || !Number.isInteger(sets) || sets < 1 || sets > MAX_SETS) return null;
      exercises.push({
        name,
        target_sets: sets,
        target_reps: text(exercise.target_reps, 40),
        notes: text(exercise.notes, 500),
      });
    }
    supersets.push({ label: supersetLabel(index), exercises });
  }

  return { title, focus_area: text(source.focus_area, 120), supersets };
}
