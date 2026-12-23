"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

const INTERVAL_MS = 2000;
const MAX_ATTEMPTS = 5;

/**
 * Stripe's webhook can arrive a moment after the athlete does, so refresh a few
 * times to pick up the plan they just bought.
 */
export default function PurchaseWatcher() {
  const router = useRouter();

  useEffect(() => {
    let attempts = 0;
    const timer = setInterval(() => {
      router.refresh();
      if (++attempts >= MAX_ATTEMPTS) clearInterval(timer);
    }, INTERVAL_MS);
    return () => clearInterval(timer);
  }, [router]);

  return null;
}
