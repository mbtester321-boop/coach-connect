"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getViewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formText, type ActionResult } from "@/lib/utils";

export async function createProfile(form: FormData): Promise<ActionResult> {
  const viewer = await getViewer();
  if (!viewer) redirect("/login");
  if (viewer.role) redirect(`/${viewer.role}`);

  const fullName = formText(form, "full_name", 100);
  const role = form.get("role");
  if (!fullName) return { error: "Enter your display name." };
  if (role !== "coach" && role !== "athlete") {
    return { error: "Choose whether you're an athlete or a coach." };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("profiles").insert({
    id: viewer.id,
    full_name: fullName,
    role,
    bio: formText(form, "bio", 1000) || null,
    specialty:
      role === "coach" ? formText(form, "specialty", 100) || null : null,
  });
  if (error) {
    console.error("Could not create the profile:", error.message);
    return { error: "We couldn't save your profile. Please try again." };
  }

  revalidatePath("/", "layout");
  redirect(`/${role}`);
}
