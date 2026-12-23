import { FunctionsHttpError } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";

/**
 * Calls a Supabase Edge Function from the browser with the user's session
 * token, and throws an Error with a message that can be shown to the user.
 */
export async function invokeFunction(name: string, body: Record<string, unknown>) {
  const { data, error } = await createClient().functions.invoke(name, { body });
  if (!error) return data as unknown;

  let message = "Something went wrong. Please try again.";
  if (error instanceof FunctionsHttpError) {
    const details = await error.context.json().catch(() => null);
    if (typeof details?.error === "string") message = details.error;
  }
  throw new Error(message);
}
