"use client";

import { useState, useTransition, type ReactNode } from "react";
import { buttonClass, Notice } from "@/components/ui";
import type { ActionResult } from "@/lib/utils";

/**
 * A form that runs a Server Action and shows its result. What the user typed is
 * kept when the action reports an error.
 */
export default function ActionForm({
  action,
  submitLabel,
  successMessage,
  resetOnSuccess = false,
  children,
}: {
  action: (form: FormData) => Promise<ActionResult>;
  submitLabel: string;
  successMessage?: string;
  resetOnSuccess?: boolean;
  children: ReactNode;
}) {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<ActionResult | null>(null);

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const data = new FormData(form);
        setResult(null);
        startTransition(async () => {
          const next = await action(data);
          setResult(next);
          if (!next.error && resetOnSuccess) form.reset();
        });
      }}
    >
      {children}
      {result?.error && <Notice tone="error">{result.error}</Notice>}
      {result && !result.error && successMessage && (
        <Notice tone="success">{successMessage}</Notice>
      )}
      <button type="submit" disabled={pending} className={buttonClass}>
        {pending ? "Saving…" : submitLabel}
      </button>
    </form>
  );
}
