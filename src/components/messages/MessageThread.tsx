import { createClient } from "@/lib/supabase/server";
import LocalDate from "@/components/LocalDate";
import { cardClass, mutedClass } from "@/components/ui";
import { MessageComposer, ThreadUpdater } from "./MessageComposer";

/** Loads and shows the conversation between the viewer and their coach or athlete. */
export default async function MessageThread({
  viewerId,
  coachId,
  athleteId,
  partnerName,
}: {
  viewerId: string;
  coachId: string;
  athleteId: string;
  partnerName: string;
}) {
  const partnerId = viewerId === coachId ? athleteId : coachId;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("messages")
    .select("id, sender_id, body, created_at, read_at")
    .eq("coach_id", coachId)
    .eq("athlete_id", athleteId)
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) throw error;

  const messages = data.reverse();
  const hasUnread = messages.some((m) => m.sender_id === partnerId && !m.read_at);

  return (
    <section className={`${cardClass} flex flex-col gap-4`} aria-label={`Messages with ${partnerName}`}>
      <h2 className="text-lg font-semibold">Messages with {partnerName}</h2>
      <ThreadUpdater partnerId={partnerId} hasUnread={hasUnread} />
      {messages.length === 0 ? (
        <p className={mutedClass}>No messages yet. Say hello!</p>
      ) : (
        <ol className="flex max-h-[28rem] flex-col gap-3 overflow-y-auto pr-1">
          {messages.map((message) => {
            const mine = message.sender_id === viewerId;
            return (
              <li key={message.id} className={`flex flex-col ${mine ? "items-end" : "items-start"}`}>
                <p
                  className={`max-w-[85%] rounded-2xl px-4 py-2 text-sm whitespace-pre-line ${
                    mine
                      ? "rounded-br-sm bg-indigo-600 text-white"
                      : "rounded-bl-sm bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-slate-100"
                  }`}
                >
                  {message.body}
                </p>
                <span className="mt-1 text-xs text-slate-500">
                  {mine ? "You" : partnerName} · <LocalDate value={message.created_at} withTime />
                </span>
              </li>
            );
          })}
        </ol>
      )}
      <MessageComposer partnerId={partnerId} partnerName={partnerName} />
    </section>
  );
}
