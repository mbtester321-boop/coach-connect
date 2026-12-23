"use client";

import { useState } from "react";
import { Notice, secondaryButtonClass } from "@/components/ui";
import { createClient } from "@/lib/supabase/client";

export default function GoogleButton() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function signIn() {
    setPending(true);
    setError("");
    // On success the browser leaves for Google, so `pending` stays on.
    const { error } = await createClient().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: window.location.origin + "/auth/callback" },
    });
    if (error) {
      setError(error.message);
      setPending(false);
    }
  }

  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={signIn}
        disabled={pending}
        className={`${secondaryButtonClass} w-full`}
      >
        {pending ? "Redirecting…" : "Continue with Google"}
      </button>
      {error && <Notice tone="error">{error}</Notice>}
    </div>
  );
}
