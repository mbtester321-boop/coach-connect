"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition, type FormEvent } from "react";
import { markThreadRead, sendMessage } from "@/app/messages/actions";
import { buttonClass, inputClass, Notice } from "@/components/ui";

export function MessageComposer({
  partnerId,
  partnerName,
}: {
  partnerId: string;
  partnerName: string;
}) {
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!body.trim()) return;
    setError("");
    startTransition(async () => {
      const result = await sendMessage(partnerId, body);
      if (result.error) setError(result.error);
      else setBody("");
    });
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <textarea
        rows={3}
        maxLength={2000}
        required
        value={body}
        onChange={(event) => setBody(event.target.value)}
        onKeyDown={(event) => {
          // Cmd/Ctrl+Enter sends.
          if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
            event.currentTarget.form?.requestSubmit();
          }
        }}
        aria-label={`Message to ${partnerName}`}
        placeholder={`Write to ${partnerName}…`}
        className={inputClass}
      />
      {error && <Notice tone="error">{error}</Notice>}
      <button type="submit" disabled={pending || !body.trim()} className={buttonClass}>
        {pending ? "Sending…" : "Send"}
      </button>
    </form>
  );
}

/**
 * Marks the partner's messages as read once they have been shown, and checks
 * for new ones every 15 seconds while the page is visible.
 */
export function ThreadUpdater({
  partnerId,
  hasUnread,
}: {
  partnerId: string;
  hasUnread: boolean;
}) {
  const router = useRouter();

  useEffect(() => {
    if (hasUnread) void markThreadRead(partnerId);
  }, [partnerId, hasUnread]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, 15_000);
    return () => window.clearInterval(timer);
  }, [router]);

  return null;
}
