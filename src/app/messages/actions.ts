"use server";

import { revalidatePath } from "next/cache";
import { requireMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { isUuid, type ActionResult } from "@/lib/utils";

/** The coach and athlete of a conversation between the viewer and someone else. */
async function thread(partnerId: string) {
  const viewer = await requireMember();
  if (!isUuid(partnerId) || partnerId === viewer.id) return null;
  const pair =
    viewer.role === "coach"
      ? { coach_id: viewer.id, athlete_id: partnerId }
      : { coach_id: partnerId, athlete_id: viewer.id };
  return { viewer, pair };
}

const revalidateThread = (pair: { coach_id: string; athlete_id: string }) => {
  revalidatePath(`/coach/athletes/${pair.athlete_id}`);
  revalidatePath(`/athlete/messages/${pair.coach_id}`);
  revalidatePath("/coach", "layout");
  revalidatePath("/athlete");
};

export async function sendMessage(partnerId: string, body: string): Promise<ActionResult> {
  const conversation = await thread(partnerId);
  const text = String(body ?? "").trim().slice(0, 2000);
  if (!conversation) return { error: "Conversation not found." };
  if (!text) return { error: "Write a message first." };

  // Row Level Security only allows messages between a coach and an athlete
  // who subscribe to one of their plans.
  const supabase = await createClient();
  const { error } = await supabase.from("messages").insert({
    ...conversation.pair,
    sender_id: conversation.viewer.id,
    body: text,
  });
  if (error) {
    console.error("Could not send the message:", error.message);
    return { error: "We couldn't send that. Please try again." };
  }

  revalidateThread(conversation.pair);
  return {};
}

export async function markThreadRead(partnerId: string): Promise<ActionResult> {
  const conversation = await thread(partnerId);
  if (!conversation) return {};

  const supabase = await createClient();
  const { error } = await supabase
    .from("messages")
    .update({ read_at: new Date().toISOString() })
    .eq("coach_id", conversation.pair.coach_id)
    .eq("athlete_id", conversation.pair.athlete_id)
    .eq("sender_id", partnerId)
    .is("read_at", null);
  if (error) console.error("Could not mark messages as read:", error.message);

  revalidateThread(conversation.pair);
  return {};
}
