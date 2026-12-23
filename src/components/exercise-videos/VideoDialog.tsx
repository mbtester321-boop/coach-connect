"use client";

import { Player } from "@remotion/player";
import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  type ExerciseVideoProps,
  VIDEO_FPS,
  VIDEO_HEIGHT,
  VIDEO_WIDTH,
  videoScenes,
} from "@/lib/exercise-video";
import { ExerciseVideo } from "@/remotion/ExerciseVideo";

/** Plays one exercise's demo in a modal. Loaded only when a demo is opened. */
export default function VideoDialog({
  video,
  onClose,
  footer,
}: {
  video: ExerciseVideoProps;
  onClose: () => void;
  /** Shown under the video, e.g. a way to report it. */
  footer?: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  // Rendered at the end of <body>: the button may sit inside another form
  // (the workout logger), and the report form must not be nested in it.
  return createPortal(
    <dialog
      ref={dialog}
      onClose={onClose}
      onClick={(event) => {
        // A click on the backdrop (the dialog itself, not its contents) closes it.
        if (event.target === dialog.current) dialog.current.close();
      }}
      aria-label={`${video.name} demo`}
      className="m-auto w-[min(960px,calc(100vw-2rem))] max-w-none rounded-2xl bg-slate-900 p-0 text-white shadow-2xl backdrop:bg-slate-950/70"
    >
      <div className="flex items-center justify-between gap-4 px-4 py-3">
        <h2 className="truncate font-semibold">{video.name}</h2>
        <button
          type="button"
          onClick={() => dialog.current?.close()}
          className="cursor-pointer rounded-lg p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
          aria-label="Close demo"
        >
          <X aria-hidden className="size-5" />
        </button>
      </div>
      <Player
        component={ExerciseVideo}
        inputProps={video}
        durationInFrames={videoScenes(video).total}
        fps={VIDEO_FPS}
        compositionWidth={VIDEO_WIDTH}
        compositionHeight={VIDEO_HEIGHT}
        style={{ width: "100%" }}
        controls
        autoPlay
        loop
        clickToPlay
        acknowledgeRemotionLicense
      />
      {footer}
    </dialog>,
    document.body,
  );
}
