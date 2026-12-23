"use client";

import { Flag } from "lucide-react";
import { useState, useTransition, type FormEvent } from "react";
import { reportVideo } from "@/app/athlete/actions";

/** Under an athlete's demo video: tell the coach the animation looks wrong. */
export default function ReportVideoForm({ workoutId, name }: { workoutId: string; name: string }) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [result, setResult] = useState<{ error?: string } | null>(null);
  const [pending, startTransition] = useTransition();

  function submit(event: FormEvent) {
    event.preventDefault();
    // React passes events up through portals; keep this one from reaching the
    // workout form the "Watch demo" button sits in.
    event.stopPropagation();
    startTransition(async () => setResult(await reportVideo(workoutId, name, note)));
  }

  if (result && !result.error) {
    return (
      <p role="status" className="px-4 py-3 text-sm text-emerald-300">
        Thanks! Your coach will review this video.
      </p>
    );
  }

  if (!open) {
    return (
      <div className="px-4 py-3">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex cursor-pointer items-center gap-1.5 text-sm text-slate-300 hover:text-white hover:underline"
        >
          <Flag aria-hidden className="size-4" /> Something wrong with this video?
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-3 px-4 py-3">
      <label className="block space-y-1.5">
        <span className="text-sm font-medium">What looks wrong?</span>
        <textarea
          required
          minLength={3}
          maxLength={1000}
          rows={2}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder="e.g. The bar should touch the chest, and my elbows tuck in"
          className="w-full rounded-lg border border-slate-600 bg-slate-800 px-3 py-2 text-sm text-white placeholder:text-slate-400"
        />
      </label>
      {result?.error && (
        <p role="alert" className="text-sm text-red-300">
          {result.error}
        </p>
      )}
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={pending}
          className="cursor-pointer rounded-lg bg-red-500 px-3 py-1.5 text-sm font-semibold text-white hover:bg-red-400 disabled:opacity-60"
        >
          {pending ? "Sending…" : "Report to coach"}
        </button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="cursor-pointer rounded-lg px-3 py-1.5 text-sm text-slate-300 hover:bg-slate-800"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
