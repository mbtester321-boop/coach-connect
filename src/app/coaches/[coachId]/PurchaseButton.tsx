"use client";

import { useState } from "react";
import { buttonClass, Notice } from "@/components/ui";
import { invokeFunction } from "@/lib/functions";
import { formatPrice } from "@/lib/utils";

export default function PurchaseButton({
  planId,
  priceCents,
}: {
  planId: string;
  priceCents: number;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function purchase() {
    setPending(true);
    setError("");
    try {
      const data = (await invokeFunction("create-checkout-session", {
        plan_id: planId,
      })) as { url: string };
      window.location.href = data.url;
    } catch (error) {
      setError((error as Error).message);
    }
    // Re-enabled even on success, in case the user comes back from Stripe.
    setPending(false);
  }

  return (
    <div className="space-y-3">
      <button type="button" onClick={purchase} disabled={pending} className={buttonClass}>
        {pending ? "Opening checkout…" : `Purchase Plan (${formatPrice(priceCents)})`}
      </button>
      {error && <Notice tone="error">{error}</Notice>}
    </div>
  );
}
