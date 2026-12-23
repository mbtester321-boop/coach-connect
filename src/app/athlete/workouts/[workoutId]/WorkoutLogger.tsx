"use client";

import { useState, useTransition, type FormEvent } from "react";
import { completeWorkout, type CompletedSet } from "@/app/athlete/actions";
import { WatchDemoButton } from "@/components/exercise-videos/ExerciseVideos";
import {
  buttonClass,
  cardClass,
  Field,
  inputClass,
  mutedClass,
  Notice,
} from "@/components/ui";

type Exercise = {
  id: string;
  name: string;
  target_sets: number;
  target_reps: string | null;
  notes: string | null;
};
type Superset = { id: string; label: string; exercises: Exercise[] };
type PreviousSet = {
  exercise_id: string;
  set_number: number;
  weight_lbs: number | null;
  reps_completed: number | null;
};
type SetEntry = { weight: string; reps: string; done: boolean };

const EMPTY: SetEntry = { weight: "", reps: "", done: false };
const setKey = (exerciseId: string, setNumber: number) => `${exerciseId}:${setNumber}`;
const setNumbers = (exercise: Exercise) =>
  Array.from({ length: exercise.target_sets }, (_, index) => index + 1);

const describe = (set: PreviousSet) =>
  `${set.weight_lbs === null ? "Bodyweight" : `${set.weight_lbs} lbs`} × ${set.reps_completed ?? 0}`;

export default function WorkoutLogger({
  workoutId,
  supersets,
  previousSets,
  canReportVideos,
}: {
  workoutId: string;
  /** Athletes who subscribe to the plan can report a wrong demo to its coach. */
  canReportVideos: boolean;
  supersets: Superset[];
  previousSets: PreviousSet[];
}) {
  const [entries, setEntries] = useState<Record<string, SetEntry>>({});
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  const previous = new Map(
    previousSets.map((set) => [setKey(set.exercise_id, set.set_number), set]),
  );

  const update = (key: string, change: Partial<SetEntry>) =>
    setEntries((current) => ({
      ...current,
      [key]: { ...(current[key] ?? EMPTY), ...change },
    }));

  function submit(event: FormEvent) {
    event.preventDefault();
    const sets: CompletedSet[] = [];

    for (const exercise of supersets.flatMap((superset) => superset.exercises)) {
      for (const number of setNumbers(exercise)) {
        const entry = entries[setKey(exercise.id, number)] ?? EMPTY;
        if (entry.done) {
          sets.push({
            exercise_id: exercise.id,
            set_number: number,
            weight_lbs: entry.weight === "" ? null : Number(entry.weight),
            reps_completed: Number(entry.reps),
          });
        } else if (entry.weight !== "" || entry.reps !== "") {
          // Never drop numbers the athlete typed without telling them.
          setError(`Mark set ${number} of ${exercise.name} as done, or clear it.`);
          return;
        }
      }
    }
    if (sets.length === 0) {
      setError("Mark at least one set as done.");
      return;
    }

    setError("");
    startTransition(async () => {
      const result = await completeWorkout(workoutId, notes, sets);
      if (result?.error) setError(result.error);
    });
  }

  if (supersets.length === 0) {
    return <p className={`mt-8 ${mutedClass}`}>This workout has no exercises yet.</p>;
  }

  return (
    <form onSubmit={submit} className="mt-8 space-y-6">
      {supersets.map((superset) => (
        <section key={superset.id} className={cardClass}>
          <h2 className="text-lg font-semibold text-indigo-600 dark:text-indigo-400">
            {superset.label}
          </h2>
          <p className={mutedClass}>Do these exercises back to back, then rest.</p>
          <div className="mt-5 grid gap-6 lg:grid-cols-3">
            {superset.exercises.map((exercise) => (
              <div key={exercise.id}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-semibold">{exercise.name}</h3>
                  <WatchDemoButton
                    name={exercise.name}
                    sets={exercise.target_sets}
                    reps={exercise.target_reps}
                    reportWorkoutId={canReportVideos ? workoutId : undefined}
                  />
                </div>
                {exercise.notes && <p className={mutedClass}>{exercise.notes}</p>}
                <ul className="mt-3 space-y-3">
                  {setNumbers(exercise).map((number) => {
                    const key = setKey(exercise.id, number);
                    const entry = entries[key] ?? EMPTY;
                    const last = previous.get(key);
                    const name = `${exercise.name}, set ${number}`;
                    return (
                      <li key={key}>
                        <div className="flex flex-wrap justify-between gap-x-2 text-xs text-slate-500 dark:text-slate-400">
                          <span>
                            Set {number}
                            {exercise.target_reps && ` · ${exercise.target_reps} reps`}
                          </span>
                          {last && <span>Last: {describe(last)}</span>}
                        </div>
                        <div className="mt-1 flex items-center gap-2">
                          <input
                            type="number"
                            inputMode="decimal"
                            min={0}
                            max={9999}
                            step="any"
                            placeholder="lbs"
                            aria-label={`${name}: weight in pounds`}
                            value={entry.weight}
                            onChange={(event) => update(key, { weight: event.target.value })}
                            className={inputClass}
                          />
                          <input
                            type="number"
                            inputMode="numeric"
                            min={0}
                            max={9999}
                            step={1}
                            required={entry.done}
                            placeholder="reps"
                            aria-label={`${name}: reps`}
                            value={entry.reps}
                            onChange={(event) => update(key, { reps: event.target.value })}
                            className={inputClass}
                          />
                          <label className="flex shrink-0 cursor-pointer items-center gap-1.5 text-sm">
                            <input
                              type="checkbox"
                              aria-label={`${name}: done`}
                              checked={entry.done}
                              onChange={(event) => update(key, { done: event.target.checked })}
                              className="size-5"
                            />
                            Done
                          </label>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </section>
      ))}

      <section className={`${cardClass} space-y-4`}>
        <Field label="Workout notes">
          <textarea
            rows={3}
            maxLength={2000}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="How did it feel?"
            className={inputClass}
          />
        </Field>
        {error && <Notice tone="error">{error}</Notice>}
        <button type="submit" disabled={pending} className={buttonClass}>
          {pending ? "Saving…" : "Complete & Save Workout"}
        </button>
      </section>
    </form>
  );
}
