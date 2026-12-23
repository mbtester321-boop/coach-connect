import {
  AbsoluteFill,
  Easing,
  interpolate,
  Sequence,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import {
  CUSTOM_MOVEMENT,
  type CustomMotion,
  EQUIPMENT,
  motionPoses,
  EQUIPMENT_LABELS,
  type EquipmentId,
  type ExerciseVideoProps,
  MUSCLE_LABELS,
  type MuscleId,
  videoScenes,
} from "@/lib/exercise-video";
import { customLift, customScene, customSkeleton, customTempo } from "./custom";
import { Figure, FigureDefs, poseAt } from "./Figure";
import { getMovement, MOVEMENT_LIBRARY, type Movement, type SceneProps } from "./movements";
import { FLOOR_Y, type Skeleton } from "./rig";

/**
 * An exercise demo: an animated lifter performs the movement on the left, with
 * the working muscles glowing red, while the coaching text runs on the right.
 * Everything is drawn from the catalog row, so it needs no media files.
 */

const COLORS = {
  background: "#0f172a",
  panel: "rgba(255,255,255,0.06)",
  accent: "#818cf8",
  accentStrong: "#6366f1",
  text: "#f8fafc",
  muted: "#94a3b8",
  muscle: "#ef4444",
  success: "#34d399",
};
const FONT = "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif";
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const ease = Easing.bezier(0.16, 1, 0.3, 1);
const STAGE_WIDTH = 700;
/** The part of the 640 x 720 rig stage that is shown: trims empty sky and floor. */
const STAGE_VIEW = "20 60 600 600";

/** Seconds in one rep: pause, first half, pause, second half. */
const REP = { pauseA: 0.35, toB: 1.3, pauseB: 0.35, toA: 1.4 };

/** What the lifter does: a built-in movement, or one the AI designed for this exercise. */
type Motion = {
  lift: Movement["lift"];
  scene: SceneProps;
  defaultMuscles: MuscleId[];
  skeletonAt: (t: number) => Skeleton;
  /** 1 for a normal rep; more for movements with several phases. */
  tempo: number;
};

function motionFor(props: ExerciseVideoProps, equipment: EquipmentId): Motion {
  const custom = props.motion as unknown as CustomMotion | null;
  if (props.movement === CUSTOM_MOVEMENT && custom && motionPoses(custom).length >= 2) {
    return {
      tempo: customTempo(custom),
      lift: customLift(custom),
      scene: customScene(custom),
      defaultMuscles: [],
      skeletonAt: (t) => customSkeleton(custom, t),
    };
  }
  const movement = getMovement(props.movement) ?? MOVEMENT_LIBRARY.squat;
  return {
    tempo: 1,
    lift: movement.lift,
    scene: movement,
    defaultMuscles: movement.muscles,
    skeletonAt: (t) => poseAt(movement, t, equipment),
  };
}

function workingMuscles(props: ExerciseVideoProps, motion: Motion): MuscleId[] {
  const known = props.muscles.filter((m): m is MuscleId => m in MUSCLE_LABELS);
  return known.length > 0 ? known : motion.defaultMuscles;
}

function equipmentOf(props: ExerciseVideoProps): EquipmentId {
  return (EQUIPMENT as readonly string[]).includes(props.equipment)
    ? (props.equipment as EquipmentId)
    : "bodyweight";
}

export function ExerciseVideo(props: ExerciseVideoProps) {
  const scenes = videoScenes(props);
  const equipment = equipmentOf(props);
  const motion = motionFor(props, equipment);
  const muscles = workingMuscles(props, motion);

  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(circle at 25% 10%, #312e81 0%, ${COLORS.background} 60%)`,
        color: COLORS.text,
        fontFamily: FONT,
        flexDirection: "row",
      }}
    >
      <div style={{ width: STAGE_WIDTH, height: "100%", position: "relative" }}>
        <Stage motion={motion} muscles={muscles} equipment={equipment} />
      </div>
      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          padding: "56px 48px 48px 0",
          gap: 28,
        }}
      >
        <Header {...props} muscles={muscles} equipment={equipment} />
        <div style={{ position: "relative", flex: 1 }}>
          <Sequence name="Intro" {...scenes.intro} layout="none">
            <Intro />
          </Sequence>
          <Sequence name="Steps" from={scenes.steps.from} durationInFrames={scenes.steps.durationInFrames} layout="none">
            <Steps steps={props.steps} perStep={scenes.steps.perStep} />
          </Sequence>
          {scenes.mistakes.durationInFrames > 0 && (
            <Sequence name="Mistakes" {...scenes.mistakes} layout="none">
              <Mistakes mistakes={props.mistakes} />
            </Sequence>
          )}
          <Sequence name="Finish" {...scenes.finish} layout="none">
            <Finish breathing={props.breathing} />
          </Sequence>
        </div>
      </div>
      <ProgressBar total={scenes.total} />
    </AbsoluteFill>
  );
}

/** Where in the rep we are (0 = start pose, 1 = end pose) and how hard the muscles work. */
export function repState(frame: number, fps: number, lift: Movement["lift"], tempo = 1) {
  const f = (seconds: number) => seconds * fps;
  const toB = REP.toB * tempo;
  const toA = REP.toA * tempo;
  const marks = [
    0,
    f(REP.pauseA),
    f(REP.pauseA + toB),
    f(REP.pauseA + toB + REP.pauseB),
    f(REP.pauseA + toB + REP.pauseB + toA),
  ];
  const local = frame % marks[4];
  const easing = Easing.bezier(0.45, 0, 0.55, 1);
  const t =
    local < marks[2]
      ? interpolate(local, [marks[1], marks[2]], [0, 1], { ...clamp, easing })
      : interpolate(local, [marks[3], marks[4]], [1, 0], { ...clamp, easing });

  let effort: number;
  if (lift === "hold") {
    effort = 0.8 + 0.2 * Math.sin((frame / fps) * Math.PI);
  } else {
    // High while the lifter works against the weight, low on the way back.
    const working = lift === "toB" ? [marks[1], marks[2]] : [marks[3], marks[4]];
    const ramp = f(0.15);
    effort =
      local >= working[0] - ramp && local <= working[1] + ramp
        ? interpolate(
            local,
            [working[0] - ramp, working[0], working[1], working[1] + ramp],
            [0.3, 1, 1, 0.55],
            clamp,
          )
        : 0.3;
  }
  return { t, effort };
}

function Stage({
  motion,
  muscles,
  equipment,
}: {
  motion: Motion;
  muscles: MuscleId[];
  equipment: EquipmentId;
}) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { t, effort } = repState(frame, fps, motion.lift, motion.tempo);

  return (
    <svg viewBox={STAGE_VIEW} width="100%" height="100%">
      <FigureDefs />
      <line x1={30} y1={FLOOR_Y} x2={610} y2={FLOOR_Y} stroke="rgba(255,255,255,0.18)" strokeWidth={3} />
      <Figure
        skeleton={motion.skeletonAt(t)}
        scene={motion.scene}
        effort={effort}
        muscles={muscles}
        equipment={equipment}
      />
    </svg>
  );
}

function setsLine({ sets, reps }: { sets: number; reps: string | null }) {
  return `${sets} ${sets === 1 ? "set" : "sets"}${reps ? ` × ${reps} reps` : ""}`;
}

function FadeUp({
  delay = 0,
  children,
  style,
}: {
  delay?: number;
  children: React.ReactNode;
  style?: React.CSSProperties;
}) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <div
      style={{
        ...style,
        opacity: interpolate(frame, [delay, delay + 0.4 * fps], [0, 1], clamp),
        translate: interpolate(frame, [delay, delay + 0.5 * fps], ["0px 24px", "0px 0px"], {
          ...clamp,
          easing: ease,
        }),
      }}
    >
      {children}
    </div>
  );
}

function Label({ children, color = COLORS.accent }: { children: string; color?: string }) {
  return (
    <div style={{ fontSize: 18, fontWeight: 700, letterSpacing: 3, textTransform: "uppercase", color }}>
      {children}
    </div>
  );
}

function Header({
  name,
  sets,
  reps,
  muscles,
  equipment,
}: Omit<ExerciseVideoProps, "muscles" | "equipment"> & {
  muscles: MuscleId[];
  equipment: EquipmentId;
}) {
  const { fps } = useVideoConfig();
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <FadeUp>
        <div style={{ fontSize: name.length > 24 ? 40 : 50, fontWeight: 800, lineHeight: 1.05 }}>{name}</div>
      </FadeUp>
      <FadeUp delay={0.2 * fps} style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
        {muscles.map((muscle) => (
          <span
            key={muscle}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              padding: "6px 14px",
              borderRadius: 999,
              fontSize: 20,
              fontWeight: 600,
              background: "rgba(239,68,68,0.16)",
              color: "#fecaca",
            }}
          >
            <span style={{ width: 10, height: 10, borderRadius: 999, background: COLORS.muscle }} />
            {MUSCLE_LABELS[muscle]}
          </span>
        ))}
        <span
          style={{
            padding: "6px 14px",
            borderRadius: 999,
            fontSize: 20,
            fontWeight: 600,
            background: COLORS.panel,
            color: COLORS.muted,
          }}
        >
          {EQUIPMENT_LABELS[equipment]}
        </span>
      </FadeUp>
      <FadeUp delay={0.35 * fps}>
        <div style={{ fontSize: 24, color: COLORS.muted }}>{setsLine({ sets, reps })}</div>
      </FadeUp>
    </div>
  );
}

const panelStyle: React.CSSProperties = {
  position: "absolute",
  inset: 0,
  display: "flex",
  flexDirection: "column",
  gap: 16,
};

function Intro() {
  return (
    <FadeUp style={panelStyle}>
      <Label>Watch the form</Label>
      <div style={{ fontSize: 30, fontWeight: 600, lineHeight: 1.3 }}>
        The muscles glowing <span style={{ color: COLORS.muscle }}>red</span> do the work. Feel them
        on every rep.
      </div>
    </FadeUp>
  );
}

function Steps({ steps, perStep }: { steps: string[]; perStep: number }) {
  const frame = useCurrentFrame();
  const active = Math.min(steps.length - 1, Math.floor(frame / perStep));
  return (
    <div style={panelStyle}>
      <Label>How to do it</Label>
      {steps.map((step, index) => (
        <StepRow
          key={index}
          number={index + 1}
          text={step}
          state={index < active ? "done" : index === active ? "active" : "upcoming"}
          startFrame={index * perStep}
          perStep={perStep}
        />
      ))}
    </div>
  );
}

function StepRow({
  number,
  text,
  state,
  startFrame,
  perStep,
}: {
  number: number;
  text: string;
  state: "done" | "active" | "upcoming";
  startFrame: number;
  perStep: number;
}) {
  const frame = useCurrentFrame();
  const local = frame - startFrame;
  const isActive = state === "active";
  return (
    <div
      style={{
        position: "relative",
        display: "flex",
        alignItems: "center",
        gap: 16,
        padding: "12px 16px",
        borderRadius: 16,
        overflow: "hidden",
        background: isActive ? "rgba(99,102,241,0.22)" : COLORS.panel,
        opacity: state === "upcoming" ? 0.4 : state === "done" ? 0.6 : 1,
      }}
    >
      <div
        style={{
          flex: "none",
          width: 38,
          height: 38,
          borderRadius: 999,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: 18,
          fontWeight: 800,
          background: state === "done" ? COLORS.success : isActive ? COLORS.accentStrong : "transparent",
          border: state === "upcoming" ? `2px solid ${COLORS.muted}` : "none",
          color: state === "upcoming" ? COLORS.muted : "#0f172a",
        }}
      >
        {state === "done" ? "✓" : number}
      </div>
      <div style={{ fontSize: 24, fontWeight: isActive ? 700 : 500, lineHeight: 1.25 }}>{text}</div>
      {isActive && (
        <div
          style={{
            position: "absolute",
            left: 0,
            bottom: 0,
            height: 4,
            background: COLORS.accent,
            width: `${interpolate(local, [0, perStep], [0, 100], clamp)}%`,
          }}
        />
      )}
    </div>
  );
}

function Mistakes({ mistakes }: { mistakes: string[] }) {
  const { fps } = useVideoConfig();
  return (
    <div style={panelStyle}>
      <FadeUp>
        <Label color={COLORS.muscle}>Avoid these mistakes</Label>
      </FadeUp>
      {mistakes.map((mistake, index) => (
        <FadeUp
          key={index}
          delay={(0.25 + index * 0.4) * fps}
          style={{ display: "flex", alignItems: "center", gap: 16 }}
        >
          <span style={{ fontSize: 30, fontWeight: 800, color: COLORS.muscle }}>✕</span>
          <span style={{ fontSize: 26, fontWeight: 600 }}>{mistake}</span>
        </FadeUp>
      ))}
    </div>
  );
}

function Finish({ breathing }: { breathing: string | null }) {
  return (
    <div style={panelStyle}>
      <FadeUp style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <Label color={COLORS.success}>{breathing ? "Breathing" : "Tempo"}</Label>
        <div style={{ fontSize: 28, fontWeight: 600, lineHeight: 1.3 }}>
          {breathing ?? "Control every rep, then reset before the next one."}
        </div>
      </FadeUp>
    </div>
  );
}

function ProgressBar({ total }: { total: number }) {
  const frame = useCurrentFrame();
  return (
    <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 6, background: COLORS.panel }}>
      <div
        style={{
          height: "100%",
          background: COLORS.accentStrong,
          width: `${interpolate(frame, [0, total - 1], [0, 100], clamp)}%`,
        }}
      />
    </div>
  );
}
