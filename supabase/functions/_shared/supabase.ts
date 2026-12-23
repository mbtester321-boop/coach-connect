import { createClient } from "npm:@supabase/supabase-js@2";
import { HttpError, requireEnv } from "./http.ts";

/**
 * Supabase provides these keys to every function. Newer projects supply them as
 * a JSON object of named keys; older ones as a single legacy key.
 */
function projectKey(newName: string, legacyName: string): string {
  const keys = Deno.env.get(newName);
  if (keys) {
    const key = JSON.parse(keys).default;
    if (typeof key === "string") return key;
  }
  return requireEnv(legacyName);
}

/** Bypasses Row Level Security. Only for trusted server-to-server work. */
export function createAdminClient() {
  return createClient(
    requireEnv("SUPABASE_URL"),
    projectKey("SUPABASE_SECRET_KEYS", "SUPABASE_SERVICE_ROLE_KEY"),
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}

/** Verifies the caller's token and loads their role. Queries run under RLS. */
export async function authenticate(req: Request) {
  const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) throw new HttpError(401, "Please sign in first.");

  const supabase = createClient(
    requireEnv("SUPABASE_URL"),
    projectKey("SUPABASE_PUBLISHABLE_KEYS", "SUPABASE_ANON_KEY"),
    {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    },
  );

  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) {
    throw new HttpError(401, "Your session has expired. Please sign in again.");
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", data.user.id)
    .maybeSingle();
  if (profileError) throw profileError;

  return { supabase, user: data.user, role: profile?.role as string | undefined };
}
