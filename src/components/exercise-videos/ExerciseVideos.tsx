"use client";

import { PlayCircle } from "lucide-react";
import dynamic from "next/dynamic";
import {
  createContext,
  use,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { exerciseSlug, type ExerciseVideoScript } from "@/lib/exercise-video";
import { invokeFunction } from "@/lib/functions";

/**
 * Shares the exercise video catalog with every "Watch demo" button on a page.
 *
 * The server passes in the catalog rows it already has. If any exercise is
 * missing, this asks the `exercise-videos` function to create it, one workout
 * at a time, so an exercise that appears in several workouts is only written
 * once. Nothing is generated for exercises that are already in the catalog.
 */

type Status = "ready" | "loading" | "failed";
type Catalog = { videos: Map<string, ExerciseVideoScript>; status: Status };

const CatalogContext = createContext<Catalog>({ videos: new Map(), status: "ready" });

export function ExerciseVideoProvider({
  workouts,
  initialVideos,
  children,
}: {
  /** Each workout on the page, with the exercise names it contains. */
  workouts: { id: string; exerciseNames: string[] }[];
  initialVideos: ExerciseVideoScript[];
  children: ReactNode;
}) {
  const [videos, setVideos] = useState(
    () => new Map(initialVideos.map((video) => [video.slug, video])),
  );
  const [status, setStatus] = useState<Status>("ready");
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    const known = new Set(initialVideos.map((video) => video.slug));
    const pending = workouts.filter((workout) =>
      workout.exerciseNames.some((name) => {
        const slug = exerciseSlug(name);
        return slug && !known.has(slug);
      }),
    );
    if (pending.length === 0) return;

    (async () => {
      setStatus("loading");
      let failed = false;
      for (const workout of pending) {
        // An earlier workout may already have added everything this one needs.
        if (workout.exerciseNames.every((name) => known.has(exerciseSlug(name)))) continue;
        try {
          const result = (await invokeFunction("exercise-videos", {
            workout_id: workout.id,
          })) as { videos?: ExerciseVideoScript[] };
          const fresh = result?.videos ?? [];
          fresh.forEach((video) => known.add(video.slug));
          setVideos((current) => {
            const next = new Map(current);
            fresh.forEach((video) => next.set(video.slug, video));
            return next;
          });
        } catch (error) {
          console.error("Could not load exercise videos:", error);
          failed = true;
        }
      }
      setStatus(failed ? "failed" : "ready");
    })();
    // Runs once per page view (the ref also stops React's development-mode
    // double run from asking twice). The server sends new props after a save.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <CatalogContext value={{ videos, status }}>{children}</CatalogContext>;
}

const VideoDialog = dynamic(() => import("./VideoDialog"), { ssr: false });
const ReportVideoForm = dynamic(() => import("./ReportVideoForm"), { ssr: false });

export function WatchDemoButton({
  name,
  sets,
  reps,
  reportWorkoutId,
}: {
  name: string;
  sets: number;
  reps: string | null;
  /** Lets an athlete report the video to the coach of this workout's plan. */
  reportWorkoutId?: string;
}) {
  const { videos, status } = use(CatalogContext);
  const [open, setOpen] = useState(false);
  const video = videos.get(exerciseSlug(name));

  const base =
    "inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold transition-colors";

  if (!video) {
    return (
      <span
        className={`${base} text-slate-400 dark:text-slate-500`}
        title={status === "loading" ? "Creating the demo video for this exercise" : undefined}
      >
        <PlayCircle aria-hidden className="size-3.5" />
        {status === "loading" ? "Preparing demo…" : "Demo unavailable"}
      </span>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`${base} cursor-pointer bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950 dark:text-indigo-300 dark:hover:bg-indigo-900`}
        aria-label={`Watch demo: ${name}`}
      >
        <PlayCircle aria-hidden className="size-3.5" />
        Watch demo
      </button>
      {open && (
        <VideoDialog
          video={{ ...video, name, sets, reps }}
          onClose={() => setOpen(false)}
          footer={
            reportWorkoutId && <ReportVideoForm workoutId={reportWorkoutId} name={name} />
          }
        />
      )}
    </>
  );
}
