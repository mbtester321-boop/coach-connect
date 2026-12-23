"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { Sparkles } from "lucide-react";
import { dismissReport } from "@/app/coach/actions";
import {
  buttonClass,
  Field,
  inputClass,
  Notice,
  secondaryButtonClass,
} from "@/components/ui";
import { invokeFunction } from "@/lib/functions";

/** The coach explains what is wrong, and the AI rewrites the video. */
export default function ReviewReport({
  reportId,
  exerciseName,
  again = false,
}: {
  reportId: string;
  exerciseName: string;
  /** For a video already fixed once: no dismiss button. */
  again?: boolean;
}) {
  const router = useRouter();
  const [instructions, setInstructions] = useState("");
  const [error, setError] = useState("");
  const [updating, setUpdating] = useState(false);
  const [dismissing, startDismiss] = useTransition();
  const busy = updating || dismissing;

  async function update(event: FormEvent) {
    event.preventDefault();
    setError("");
    setUpdating(true);
    try {
      await invokeFunction("exercise-videos", {
        action: "revise",
        report_id: reportId,
        instructions,
      });
      router.refresh();
    } catch (failure) {
      setError((failure as Error).message);
      setUpdating(false);
    }
  }

  return (
    <form onSubmit={update} className="mt-4 space-y-3">
      <Field
        label={`What should the AI change about the ${exerciseName} video?`}
      >
        <textarea
          required
          minLength={5}
          maxLength={2000}
          rows={3}
          value={instructions}
          onChange={(event) => setInstructions(event.target.value)}
          placeholder="e.g. This is a seated machine. The athlete sits upright with knees bent at 90°, then straightens the legs. Only the quads should be highlighted."
          className={inputClass}
        />
      </Field>
      {error && <Notice tone="error">{error}</Notice>}
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={busy} className={buttonClass}>
          <Sparkles aria-hidden className="size-4" />
          {updating ? "Updating video…" : "Update video"}
        </button>
        {!again && (
          <button
            type="button"
            disabled={busy}
            className={secondaryButtonClass}
            onClick={() =>
              startDismiss(async () => {
                const result = await dismissReport(reportId);
                if (result.error) setError(result.error);
              })
            }
          >
            {dismissing ? "Dismissing…" : "Video is fine – dismiss"}
          </button>
        )}
      </div>
    </form>
  );
}

/** Under a fixed video: open the correction form again. */
export function FixAgain({
  reportId,
  exerciseName,
}: {
  reportId: string;
  exerciseName: string;
}) {
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-2 cursor-pointer text-sm font-medium text-indigo-600 hover:underline dark:text-indigo-400"
      >
        Still wrong? Fix it again
      </button>
    );
  }
  return <ReviewReport reportId={reportId} exerciseName={exerciseName} again />;
}
