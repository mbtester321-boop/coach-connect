import "server-only";
import { cache } from "react";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Role } from "@/types/database";

export type Viewer = {
  id: string;
  /** Null until the user has finished onboarding. */
  role: Role | null;
  name: string;
};

/** The signed-in user, or null. Runs at most once per request. */
export const getViewer = cache(async (): Promise<Viewer | null> => {
  // Checking the session's expiry reads the clock, so keep it out of prerenders.
  await io();
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data) return null;

  const { claims } = data;
  const { data: profile, error } = await supabase
    .from("profiles")
    .select("full_name, role")
    .eq("id", claims.sub)
    .maybeSingle();
  if (error) console.error("Could not load the profile:", error.message);

  return {
    id: claims.sub,
    role: profile?.role ?? null,
    name: profile?.full_name || claims.user_metadata?.full_name || "Account",
  };
});

/** For pages and actions that need a signed-in user with a chosen role. */
export async function requireMember(): Promise<Viewer & { role: Role }> {
  const viewer = await getViewer();
  if (!viewer) redirect("/login");
  if (!viewer.role) redirect("/onboarding");
  return { ...viewer, role: viewer.role };
}

/** For coach-only pages and actions. */
export async function requireCoach() {
  const viewer = await requireMember();
  if (viewer.role !== "coach") redirect("/athlete");
  return viewer;
}
