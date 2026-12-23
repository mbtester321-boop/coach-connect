"use client";

import { useState, useTransition, type FormEvent } from "react";
import { Plus, Sparkles, Trash2 } from "lucide-react";
import { saveWorkout } from "@/app/coach/actions";
import {
  buttonClass,
  cardClass,
  Field,
  inputClass,
  mutedClass,
  Notice,
  secondaryButtonClass,
} from "@/components/ui";
import { invokeFunction } from "@/lib/functions";
import { dayOptions, type Slot } from "@/lib/schedule";
import {
  emptyExercise,
  emptySuperset,
  emptyWorkout,
  MAX_SETS,
  parseWorkoutDraft,
  supersetLabel,
  type WorkoutDraft,
} from "@/lib/workout";

export default function WorkoutBuilder({
  planId,
  defaultSlot,
  weeks,
}: {
  planId: string;
  /** Where the next workout goes unless the coach picks another day. */
  defaultSlot: Slot;
  weeks: number[];
}) {
  const [prompt, setPrompt] = useState("");
  // Null until the coach picks a day, so the default follows newly saved workouts.
  const [chosenSlot, setChosenSlot] = useState<Slot | null>(null);
  const slot = chosenSlot ?? defaultSlot;
  const [draft, setDraft] = useState<WorkoutDraft | null>(null);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string }>();
  const [generating, setGenerating] = useState(false);
  const [saving, startSaving] = useTransition();

  const canReplaceDraft = () =>
    !draft || window.confirm("Replace the workout you're editing?");

  async function generate(event: FormEvent) {
    event.preventDefault();
    if (!canReplaceDraft()) return;
    setGenerating(true);
    setMessage(undefined);
    try {
      const workout = parseWorkoutDraft(
        await invokeFunction("generate-workout-with-ai", { prompt }),
      );
      if (!workout) throw new Error("The AI returned an incomplete workout. Please try again.");
      setDraft(workout);
    } catch (error) {
      setMessage({ tone: "error", text: (error as Error).message });
    } finally {
      setGenerating(false);
    }
  }

  function save(event: FormEvent) {
    event.preventDefault();
    setMessage(undefined);
    startSaving(async () => {
      const { error } = await saveWorkout(planId, draft, slot);
      if (error) {
        setMessage({ tone: "error", text: error });
      } else {
        setDraft(null);
        setChosenSlot(null);
        setPrompt("");
        setMessage({ tone: "success", text: "Workout saved to the plan." });
      }
    });
  }

  return (
    <section className="space-y-6">
      <form onSubmit={generate} className={`${cardClass} space-y-4`}>
        <h2 className="flex items-center gap-2 text-xl font-semibold">
          <Sparkles className="size-5 text-indigo-600 dark:text-indigo-400" aria-hidden />
          AI Workout Builder
        </h2>
        <Field label="What should this workout train?">
          <textarea
            required
            rows={2}
            maxLength={500}
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
            placeholder="give me chest workouts"
            className={inputClass}
          />
        </Field>
        <div className="flex flex-wrap gap-3">
          <button type="submit" disabled={generating || saving} className={buttonClass}>
            {generating ? "Generating…" : "Generate with AI"}
          </button>
          <button
            type="button"
            disabled={generating || saving}
            className={secondaryButtonClass}
            onClick={() => {
              if (!canReplaceDraft()) return;
              setMessage(undefined);
              setDraft(emptyWorkout());
            }}
          >
            Build it by hand
          </button>
        </div>
      </form>

      {message && <Notice tone={message.tone}>{message.text}</Notice>}

      {draft && (
        <form onSubmit={save} className={`${cardClass} space-y-5`}>
          <h2 className="text-lg font-semibold">Review and edit</h2>
          <DraftFields draft={draft} onChange={setDraft} />
          <div className="grid grid-cols-2 gap-3">
            <Field label="Week">
              <select
                value={slot.week}
                onChange={(event) => setChosenSlot({ ...slot, week: Number(event.target.value) })}
                className={inputClass}
              >
                {weeks.map((week) => (
                  <option key={week} value={week}>
                    Week {week}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Day">
              <select
                value={slot.day}
                onChange={(event) => setChosenSlot({ ...slot, day: Number(event.target.value) })}
                className={inputClass}
              >
                {dayOptions.map((day) => (
                  <option key={day} value={day}>
                    Day {day}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div className="flex flex-wrap gap-3">
            <button type="submit" disabled={saving} className={buttonClass}>
              {saving ? "Saving…" : "Save Workout to Plan"}
            </button>
            <button
              type="button"
              disabled={saving}
              className={secondaryButtonClass}
              onClick={() => setDraft(null)}
            >
              Discard
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

function DraftFields({
  draft,
  onChange,
}: {
  draft: WorkoutDraft;
  onChange: (draft: WorkoutDraft) => void;
}) {
  type Exercise = WorkoutDraft["supersets"][number]["exercises"][number];

  /** Replaces one superset's exercises, dropping supersets left empty. */
  const setExercises = (index: number, exercises: Exercise[]) =>
    onChange({
      ...draft,
      supersets: draft.supersets
        .map((superset, i) => (i === index ? { ...superset, exercises } : superset))
        .filter((superset) => superset.exercises.length > 0)
        .map((superset, i) => ({ ...superset, label: supersetLabel(i) })),
    });

  return (
    <>
      <Field label="Workout title">
        <input
          required
          maxLength={120}
          value={draft.title}
          onChange={(event) => onChange({ ...draft, title: event.target.value })}
          className={inputClass}
        />
      </Field>
      <Field label="Focus area">
        <input
          maxLength={120}
          value={draft.focus_area}
          onChange={(event) => onChange({ ...draft, focus_area: event.target.value })}
          className={inputClass}
        />
      </Field>

      {draft.supersets.map((superset, s) => (
        <fieldset
          key={s}
          className="space-y-3 rounded-xl border border-slate-200 p-4 dark:border-slate-800"
        >
          <legend className="px-1 font-semibold text-indigo-600 dark:text-indigo-400">
            {superset.label}
          </legend>
          {superset.exercises.map((exercise, e) => {
            const name = `${superset.label}, exercise ${e + 1}`;
            const update = (change: Partial<Exercise>) =>
              setExercises(
                s,
                superset.exercises.map((x, i) => (i === e ? { ...x, ...change } : x)),
              );
            return (
              <div key={e} className="space-y-2">
                <div className="flex gap-2">
                  <input
                    required
                    maxLength={120}
                    aria-label={`${name}: name`}
                    placeholder={`Exercise ${e + 1}`}
                    value={exercise.name}
                    onChange={(event) => update({ name: event.target.value })}
                    className={inputClass}
                  />
                  <button
                    type="button"
                    aria-label={`Remove ${name}`}
                    onClick={() =>
                      setExercises(s, superset.exercises.filter((_, i) => i !== e))
                    }
                    className="cursor-pointer rounded-lg p-2 text-slate-500 hover:text-red-600"
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </button>
                </div>
                <div className="grid grid-cols-[5rem_7rem_1fr] gap-2">
                  <input
                    type="number"
                    required
                    min={1}
                    max={MAX_SETS}
                    aria-label={`${name}: sets`}
                    value={exercise.target_sets || ""}
                    onChange={(event) => update({ target_sets: Number(event.target.value) })}
                    className={inputClass}
                  />
                  <input
                    maxLength={40}
                    aria-label={`${name}: target reps`}
                    placeholder="Reps"
                    value={exercise.target_reps}
                    onChange={(event) => update({ target_reps: event.target.value })}
                    className={inputClass}
                  />
                  <input
                    maxLength={500}
                    aria-label={`${name}: notes`}
                    placeholder="Notes"
                    value={exercise.notes}
                    onChange={(event) => update({ notes: event.target.value })}
                    className={inputClass}
                  />
                </div>
              </div>
            );
          })}
          {superset.exercises.length < 10 && (
            <button
              type="button"
              onClick={() => setExercises(s, [...superset.exercises, emptyExercise()])}
              className={`inline-flex cursor-pointer items-center gap-1 hover:underline ${mutedClass}`}
            >
              <Plus className="size-4" aria-hidden /> Add exercise
            </button>
          )}
        </fieldset>
      ))}
      {draft.supersets.length < 10 && (
        <button
          type="button"
          onClick={() =>
            onChange({
              ...draft,
              supersets: [...draft.supersets, emptySuperset(draft.supersets.length)],
            })
          }
          className={secondaryButtonClass}
        >
          <Plus className="size-4" aria-hidden /> Add superset
        </button>
      )}
    </>
  );
}
