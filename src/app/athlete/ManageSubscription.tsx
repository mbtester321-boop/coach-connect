"use client";

import { useState } from "react";
import { invokeFunction } from "@/lib/functions";

/** Opens Stripe's billing page, to change the card or cancel. */
export default function ManageSubscription({ label = "Manage or cancel" }: { label?: string }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function open() {
    setPending(true);
    setError("");
    try {
      const { url } = (await invokeFunction("manage-subscription", {})) as { url: string };
      window.location.href = url;
    } catch (error) {
      setError((error as Error).message);
    }
    setPending(false);
  }

  return (
    <>
      <button
        type="button"
        onClick={open}
        disabled={pending}
        className="cursor-pointer font-medium text-indigo-600 hover:underline disabled:opacity-60 dark:text-indigo-400"
      >
        {pending ? "Opening Stripe…" : label}
      </button>
      {error && (
        <span role="alert" className="ml-2 text-red-600 dark:text-red-400">
          {error}
        </span>
      )}
    </>
  );
}
