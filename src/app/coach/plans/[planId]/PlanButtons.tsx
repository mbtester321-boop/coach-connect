"use client";

import { useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { deleteWorkout, moveWorkout, setPlanPublished } from "@/app/coach/actions";
import { Notice, secondaryButtonClass } from "@/components/ui";
import { dayOptions, type Slot } from "@/lib/schedule";

export function PublishButton({
  planId,
  isPublished,
}: {
  planId: string;
  isPublished: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");

  return (
    <div className="space-y-2">
      <button
        type="button"
        disabled={pending}
        className={secondaryButtonClass}
        onClick={() =>
          startTransition(async () => {
            setError((await setPlanPublished(planId, !isPublished)).error ?? "");
          })
        }
      >
        {isPublished ? "Unpublish" : "Publish"}
      </button>
      {error && <Notice tone="error">{error}</Notice>}
    </div>
  );
}

export function DeleteWorkoutButton({
  workoutId,
  title,
}: {
  workoutId: string;
  title: string;
}) {
  const [pending, startTransition] = useTransition();

  return (
    <button
      type="button"
      disabled={pending}
      aria-label={`Delete ${title}`}
      className="cursor-pointer rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-600 disabled:opacity-50 dark:hover:bg-red-950"
      onClick={() => {
        const message = `Delete "${title}"? Athletes also lose anything they have logged for it.`;
        if (!window.confirm(message)) return;
        startTransition(async () => {
          const { error } = await deleteWorkout(workoutId);
          if (error) window.alert(error);
        });
      }}
    >
      <Trash2 className="size-4" aria-hidden />
    </button>
  );
}

const selectClass =
  "rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-900";

/** Moves a workout to another week or day as soon as either is changed. */
export function MoveWorkout({
  workoutId,
  title,
  slot,
  weeks,
}: {
  workoutId: string;
  title: string;
  slot: Slot;
  weeks: number[];
}) {
  const [pending, startTransition] = useTransition();
  const move = (next: Slot) =>
    startTransition(async () => {
      const { error } = await moveWorkout(workoutId, next);
      if (error) window.alert(error);
    });

  return (
    <span className="flex items-center gap-1.5 text-xs text-slate-500">
      <select
        aria-label={`Week for ${title}`}
        disabled={pending}
        value={slot.week}
        onChange={(event) => move({ ...slot, week: Number(event.target.value) })}
        className={selectClass}
      >
        {weeks.map((week) => (
          <option key={week} value={week}>
            Week {week}
          </option>
        ))}
      </select>
      <select
        aria-label={`Day for ${title}`}
        disabled={pending}
        value={slot.day}
        onChange={(event) => move({ ...slot, day: Number(event.target.value) })}
        className={selectClass}
      >
        {dayOptions.map((day) => (
          <option key={day} value={day}>
            Day {day}
          </option>
        ))}
      </select>
    </span>
  );
}
