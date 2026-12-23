import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import {
  ExerciseVideoProvider,
  WatchDemoButton,
} from "@/components/exercise-videos/ExerciseVideos";
import LocalDate from "@/components/LocalDate";
import { cardClass, Loading, mutedClass, PageShell } from "@/components/ui";
import { requireCoach } from "@/lib/auth";
import { loadExerciseVideos } from "@/lib/exercise-video";
import { createClient } from "@/lib/supabase/server";
import ReviewReport, { FixAgain } from "./ReviewReport";

export const metadata: Metadata = { title: "Video reports" };

export default function ReportsPage() {
  return (
    <PageShell>
      <Link href="/coach" className={`${mutedClass} hover:underline`}>
        ← Coach Dashboard
      </Link>
      <h1 className="mt-4 text-3xl font-bold tracking-tight">Video reports</h1>
      <p className={`mt-2 max-w-2xl ${mutedClass}`}>
        Athletes flag demo videos that look wrong. Watch the video, then explain what the AI
        should change. The fixed video replaces the old one for every plan that uses this
        exercise.
      </p>
      <div className="mt-8">
        <Suspense fallback={<Loading />}>
          <Reports />
        </Suspense>
      </div>
    </PageShell>
  );
}

const REPORT_FIELDS = `id, exercise_name, note, status, coach_instructions, created_at, resolved_at,
  profiles(full_name), workouts(title, plans(title))`;

async function Reports() {
  await requireCoach();
  const supabase = await createClient();
  // Row Level Security limits both lists to reports on the coach's own plans.
  const [open, closed] = await Promise.all([
    supabase
      .from("video_reports")
      .select(REPORT_FIELDS)
      .eq("status", "open")
      .order("created_at", { ascending: true }),
    supabase
      .from("video_reports")
      .select(REPORT_FIELDS)
      .neq("status", "open")
      .order("resolved_at", { ascending: false })
      .limit(10),
  ]);
  if (open.error) throw open.error;
  if (closed.error) throw closed.error;

  const videos = await loadExerciseVideos(
    supabase,
    [...open.data, ...closed.data].map((report) => report.exercise_name),
  );

  return (
    // Keyed on the videos' versions, so a fixed video replaces the old one on screen.
    <ExerciseVideoProvider
      key={videos.map((video) => `${video.slug}@${video.updated_at}`).join(",")}
      workouts={[]}
      initialVideos={videos}
    >
      <section>
        <h2 className="text-xl font-semibold">To review</h2>
        {open.data.length === 0 ? (
          <p className={`mt-4 ${cardClass} ${mutedClass}`}>No reports right now. 🎉</p>
        ) : (
          <ul className="mt-4 space-y-4">
            {open.data.map((report) => (
              <li key={report.id} className={cardClass}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-semibold">{report.exercise_name}</h3>
                    <p className={mutedClass}>
                      Reported by {report.profiles.full_name ?? "an athlete"} ·{" "}
                      {report.workouts.plans.title} – {report.workouts.title} ·{" "}
                      <LocalDate value={report.created_at} />
                    </p>
                  </div>
                  <WatchDemoButton name={report.exercise_name} sets={3} reps={null} />
                </div>
                <blockquote className="mt-3 rounded-lg border-l-4 border-red-400 bg-red-50 px-4 py-2 text-sm dark:bg-red-950/40">
                  {report.note}
                </blockquote>
                <ReviewReport reportId={report.id} exerciseName={report.exercise_name} />
              </li>
            ))}
          </ul>
        )}
      </section>

      {closed.data.length > 0 && (
        <section className="mt-10">
          <h2 className="text-xl font-semibold">Recently handled</h2>
          <ul className="mt-4 space-y-3">
            {closed.data.map((report) => (
              <li key={report.id} className={`${cardClass} text-sm`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>
                    <span className="font-semibold">{report.exercise_name}</span>{" "}
                    <span
                      className={`ml-1 rounded-full px-2 py-0.5 text-xs font-semibold ${
                        report.status === "fixed"
                          ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                          : "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                      }`}
                    >
                      {report.status === "fixed" ? "Video updated" : "Dismissed"}
                    </span>
                  </span>
                  <span className="flex items-center gap-3">
                    {report.resolved_at && (
                      <span className={mutedClass}>
                        <LocalDate value={report.resolved_at} />
                      </span>
                    )}
                    <WatchDemoButton name={report.exercise_name} sets={3} reps={null} />
                  </span>
                </div>
                <p className={`mt-2 ${mutedClass}`}>Athlete: “{report.note}”</p>
                {report.coach_instructions && (
                  <p className={`mt-1 ${mutedClass}`}>You: “{report.coach_instructions}”</p>
                )}
                {report.status === "fixed" && (
                  <FixAgain reportId={report.id} exerciseName={report.exercise_name} />
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </ExerciseVideoProvider>
  );
}
