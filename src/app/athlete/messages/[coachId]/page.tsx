import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import MessageThread from "@/components/messages/MessageThread";
import { Loading, mutedClass, PageShell } from "@/components/ui";
import { requireMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/utils";

export const metadata: Metadata = { title: "Messages" };

type Props = PageProps<"/athlete/messages/[coachId]">;

export default function AthleteMessagesPage({ params }: Props) {
  return (
    <PageShell>
      <Link href="/athlete" className={`${mutedClass} hover:underline`}>
        ← Athlete Dashboard
      </Link>
      <div className="mx-auto mt-4 max-w-2xl">
        <Suspense fallback={<Loading />}>
          <Conversation params={params} />
        </Suspense>
      </div>
    </PageShell>
  );
}

async function Conversation({ params }: Pick<Props, "params">) {
  const { coachId } = await params;
  const viewer = await requireMember();
  if (!isUuid(coachId) || viewer.role !== "athlete") notFound();

  const supabase = await createClient();
  const [coach, purchases] = await Promise.all([
    supabase
      .from("profiles")
      .select("full_name")
      .eq("id", coachId)
      .eq("role", "coach")
      .maybeSingle(),
    supabase
      .from("plan_purchases")
      .select("plans(coach_id)")
      .eq("athlete_id", viewer.id)
      .eq("status", "completed"),
  ]);
  if (coach.error) throw coach.error;
  if (purchases.error) throw purchases.error;
  // Messaging opens up once the athlete subscribes to one of the coach's plans.
  const connected = purchases.data.some(({ plans }) => plans.coach_id === coachId);
  if (!coach.data || !connected) notFound();

  return (
    <MessageThread
      viewerId={viewer.id}
      coachId={coachId}
      athleteId={viewer.id}
      partnerName={coach.data.full_name ?? "Your coach"}
    />
  );
}
