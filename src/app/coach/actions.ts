"use server";

import { revalidatePath } from "next/cache";
import { requireCoach } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { MAX_PRICE_CENTS, MIN_PRICE_CENTS } from "@/lib/pricing";
import { formatPrice, formText, isUuid, type ActionResult } from "@/lib/utils";
import { isValidSlot, type Slot } from "@/lib/schedule";
import { parseWorkoutDraft } from "@/lib/workout";

// Row Level Security also checks ownership on every write below.

const SAVE_FAILED = "We couldn't save that. Please try again.";

export async function updateProfile(form: FormData): Promise<ActionResult> {
  const viewer = await requireCoach();
  const fullName = formText(form, "full_name", 100);
  if (!fullName) return { error: "Enter your display name." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: fullName,
      specialty: formText(form, "specialty", 100) || null,
      bio: formText(form, "bio", 1000) || null,
    })
    .eq("id", viewer.id);
  if (error) {
    console.error("Could not update the profile:", error.message);
    return { error: SAVE_FAILED };
  }

  revalidatePath("/", "layout");
  return {};
}

export async function createPlan(form: FormData): Promise<ActionResult> {
  const viewer = await requireCoach();
  const title = formText(form, "title", 120);
  if (!title) return { error: "Enter a title." };

  const priceCents = Math.round(Number(formText(form, "price", 20)) * 100);
  if (
    !Number.isInteger(priceCents) ||
    priceCents < MIN_PRICE_CENTS ||
    priceCents > MAX_PRICE_CENTS
  ) {
    return {
      error: `Enter a monthly price between ${formatPrice(MIN_PRICE_CENTS)} and ${formatPrice(MAX_PRICE_CENTS)}.`,
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("plans").insert({
    coach_id: viewer.id,
    title,
    description: formText(form, "description", 500) || null,
    price_cents: priceCents,
    is_published: form.get("is_published") === "on",
  });
  if (error) {
    console.error("Could not create the plan:", error.message);
    return { error: SAVE_FAILED };
  }

  revalidatePath("/coach");
  return {};
}

export async function setPlanPublished(
  planId: string,
  isPublished: boolean,
): Promise<ActionResult> {
  const viewer = await requireCoach();
  if (!isUuid(planId)) return { error: SAVE_FAILED };

  const supabase = await createClient();
  const { error } = await supabase
    .from("plans")
    .update({ is_published: Boolean(isPublished) })
    .eq("id", planId)
    .eq("coach_id", viewer.id);
  if (error) {
    console.error("Could not update the plan:", error.message);
    return { error: SAVE_FAILED };
  }

  revalidatePath("/coach", "layout");
  return {};
}

export async function saveWorkout(
  planId: string,
  draft: unknown,
  slot: Slot,
): Promise<ActionResult> {
  await requireCoach();
  const workout = parseWorkoutDraft(draft);
  if (!isUuid(planId) || !workout) {
    return { error: "Give the workout a title and name every exercise." };
  }
  if (!isValidSlot(slot)) return { error: "Pick a week and a day." };

  const supabase = await createClient();
  const { error } = await supabase.rpc("save_workout", {
    p_plan_id: planId,
    p_workout: { ...workout, week: slot.week, day: slot.day },
  });
  if (error) {
    console.error("Could not save the workout:", error.message);
    return { error: SAVE_FAILED };
  }

  revalidatePath("/coach", "layout");
  return {};
}

export async function moveWorkout(workoutId: string, slot: Slot): Promise<ActionResult> {
  await requireCoach();
  if (!isUuid(workoutId) || !isValidSlot(slot)) return { error: "Pick a week and a day." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("workouts")
    .update({ week: slot.week, day: slot.day })
    .eq("id", workoutId);
  if (error) {
    console.error("Could not move the workout:", error.message);
    return { error: SAVE_FAILED };
  }

  revalidatePath("/coach", "layout");
  revalidatePath("/athlete", "layout");
  return {};
}

export async function deleteWorkout(workoutId: string): Promise<ActionResult> {
  await requireCoach();
  if (!isUuid(workoutId)) return { error: "Workout not found." };

  const supabase = await createClient();
  const { error } = await supabase.from("workouts").delete().eq("id", workoutId);
  if (error) {
    console.error("Could not delete the workout:", error.message);
    return { error: "We couldn't delete that workout. Please try again." };
  }

  revalidatePath("/coach", "layout");
  return {};
}

export async function dismissReport(reportId: string): Promise<ActionResult> {
  await requireCoach();
  if (!isUuid(reportId)) return { error: "Report not found." };

  // Row Level Security only lets the plan's coach close an open report.
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("video_reports")
    .update({ status: "dismissed", resolved_at: new Date().toISOString() })
    .eq("id", reportId)
    .eq("status", "open")
    .select("id");
  if (error || data.length === 0) {
    if (error) console.error("Could not dismiss the report:", error.message);
    return { error: "We couldn't update that report. Please refresh and try again." };
  }

  revalidatePath("/coach", "layout");
  return {};
}
