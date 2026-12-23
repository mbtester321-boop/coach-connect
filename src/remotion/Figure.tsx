import type { EquipmentId, MuscleId } from "@/lib/exercise-video";
import type { Movement, SceneProps } from "./movements";
import {
  add,
  blendHand,
  BONES,
  buildSkeleton,
  FLOOR_Y,
  lerp,
  lerpVec,
  type Limb,
  type Pose,
  type Poles,
  scale,
  type Skeleton,
  sub,
  type Vec,
} from "./rig";

/**
 * Draws the lifter at one moment of a rep, with the working muscles in red.
 * `t` runs from 0 (start pose) to 1 (end pose); `effort` from 0 to 1 sets how
 * brightly the muscles glow.
 */

const BODY_NEAR = "#e2e8f0";
const BODY_FAR = "#94a3b8";
const MUSCLE = "#ef4444";
const PROP = "#64748b";
const PROP_DARK = "#334155";

const WIDTH = { torsoSide: 44, torsoFront: 64, upperArm: 20, forearm: 17, thigh: 30, shin: 22, foot: 12, neck: 14 };

export function poseAt(movement: Movement, t: number, equipment: EquipmentId) {
  const { a, b } = movement;
  const handsA = movement.equipmentHands?.[equipment]?.a ?? a.hands;
  const handsB = movement.equipmentHands?.[equipment]?.b ?? b.hands;
  const pose: Pose = {
    hip: lerpVec(a.hip, b.hip, t),
    torso: lerp(a.torso, b.torso, t),
    feet: [lerpVec(a.feet[0], b.feet[0], t), lerpVec(a.feet[1], b.feet[1], t)],
    footAngle: [
      lerp(a.footAngle?.[0] ?? 90, b.footAngle?.[0] ?? 90, t),
      lerp(a.footAngle?.[1] ?? 90, b.footAngle?.[1] ?? 90, t),
    ],
    hands: a.hands,
  };
  const hands: [Vec, Vec] = [
    blendHand(handsA[0], handsB[0], t, pose),
    blendHand(handsA[1], handsB[1], t, pose),
  ];
  const pair = (pole: Vec | [Vec, Vec]): [Vec, Vec] =>
    Array.isArray(pole[0]) ? (pole as [Vec, Vec]) : [pole as Vec, pole as Vec];
  const poles: Poles = { arms: pair(movement.armPole), legs: pair(movement.legPole) };
  return buildSkeleton(movement.view, pose, hands, poles);
}

export function Figure({
  skeleton,
  scene,
  effort,
  muscles,
  equipment,
}: {
  skeleton: Skeleton;
  scene: SceneProps;
  effort: number;
  muscles: MuscleId[];
  equipment: EquipmentId;
}) {
  const glow = 0.55 + 0.45 * effort;
  const working = new Set(muscles);
  const showProps = scene.holds && equipment !== "bodyweight";
  const muscle = (side: Side, parts: MuscleId[]) => (
    <Muscles skeleton={skeleton} side={side} parts={parts} working={working} glow={glow} />
  );

  if (skeleton.view === "front") {
    return (
      <g>
        <Shadow x={skeleton.hip[0]} width={150} />
        {showProps && <Cables scene={scene} skeleton={skeleton} equipment={equipment} />}
        {[0, 1].map((i) => (
          <g key={`leg${i}`}>
            <LimbShape limb={skeleton.legs[i]} widths={[WIDTH.thigh, WIDTH.shin]} color={BODY_NEAR} />
            <Segment from={skeleton.legs[i].end} to={skeleton.toes[i]} width={WIDTH.foot} color={BODY_NEAR} />
            {muscle(i as Side, ["quads", "calves"])}
          </g>
        ))}
        <Torso skeleton={skeleton} />
        <Head skeleton={skeleton} />
        {[0, 1].map((i) => (
          <g key={`arm${i}`}>
            <LimbShape limb={skeleton.arms[i]} widths={[WIDTH.upperArm, WIDTH.forearm]} color={BODY_NEAR} />
            {muscle(i as Side, ["biceps", "triceps", "forearms"])}
            {showProps && <HandProp hand={skeleton.arms[i]} equipment={equipment} view="front" />}
          </g>
        ))}
        {/* Torso muscles go over the arms, so arms crossing the chest never hide them. */}
        {muscle(0, ["abs", "chest", "lats", "upper_back", "shoulders"])}
        {muscle(1, ["chest", "lats", "upper_back", "shoulders"])}
      </g>
    );
  }

  return (
    <g>
      <Shadow x={(skeleton.hip[0] + skeleton.legs[0].end[0]) / 2} width={180} />
      {scene.bench && <Bench {...scene.bench} />}
      {scene.box && <PlyoBox {...scene.box} />}
      {scene.pullUpBar && <PullUpBar at={scene.pullUpBar} />}
      {scene.dipBars && <DipBars at={scene.dipBars} />}
      {showProps && <Cables scene={scene} skeleton={skeleton} equipment={equipment} />}
      {showProps && equipment === "barbell" && <BarbellPlate skeleton={skeleton} />}

      {/* Far side, drawn darker and behind. */}
      {showProps && <HandProp hand={skeleton.arms[1]} equipment={equipment} view="side" far />}
      <LimbShape limb={skeleton.arms[1]} widths={[WIDTH.upperArm, WIDTH.forearm]} color={BODY_FAR} />
      {muscle(1, ["biceps", "triceps", "forearms"])}
      <LimbShape limb={skeleton.legs[1]} widths={[WIDTH.thigh, WIDTH.shin]} color={BODY_FAR} />
      <Segment from={skeleton.legs[1].end} to={skeleton.toes[1]} width={WIDTH.foot} color={BODY_FAR} />
      {muscle(1, ["quads", "hamstrings", "calves"])}

      <Torso skeleton={skeleton} />
      {muscle(0, ["abs", "chest", "lats", "upper_back", "lower_back", "glutes"])}
      <Head skeleton={skeleton} />

      <LimbShape limb={skeleton.legs[0]} widths={[WIDTH.thigh, WIDTH.shin]} color={BODY_NEAR} />
      <Segment from={skeleton.legs[0].end} to={skeleton.toes[0]} width={WIDTH.foot} color={BODY_NEAR} />
      {muscle(0, ["quads", "hamstrings", "calves"])}

      <LimbShape limb={skeleton.arms[0]} widths={[WIDTH.upperArm, WIDTH.forearm]} color={BODY_NEAR} />
      {muscle(0, ["shoulders", "biceps", "triceps", "forearms"])}
      {showProps && <HandProp hand={skeleton.arms[0]} equipment={equipment} view="side" />}
    </g>
  );
}

/** Rounds to 0.01 px: plenty for drawing, and identical on server and client. */
const r2 = (n: number) => Math.round(n * 100) / 100;

function Segment({ from, to, width, color, opacity }: { from: Vec; to: Vec; width: number; color: string; opacity?: number }) {
  return (
    <line
      x1={r2(from[0])}
      y1={r2(from[1])}
      x2={r2(to[0])}
      y2={r2(to[1])}
      stroke={color}
      strokeWidth={width}
      strokeLinecap="round"
      opacity={opacity}
    />
  );
}

function LimbShape({ limb, widths, color }: { limb: Limb; widths: [number, number]; color: string }) {
  return (
    <>
      <Segment from={limb.root} to={limb.joint} width={widths[0]} color={color} />
      <Segment from={limb.joint} to={limb.end} width={widths[1]} color={color} />
    </>
  );
}

function Torso({ skeleton }: { skeleton: Skeleton }) {
  const neckEnd = add(skeleton.shoulder, scale(skeleton.up, BONES.neck + 4));
  if (skeleton.view === "front") {
    const [left, right] = [skeleton.arms[1].root, skeleton.arms[0].root];
    const [hipL, hipR] = [skeleton.legs[1].root, skeleton.legs[0].root];
    const chestL = add(left, [6, 6]);
    const chestR = add(right, [-6, 6]);
    return (
      <g>
        <Segment from={skeleton.shoulder} to={neckEnd} width={WIDTH.neck} color={BODY_NEAR} />
        <path
          d={`M ${chestL[0]} ${chestL[1] - 10} L ${chestR[0]} ${chestR[1] - 10} L ${hipR[0] + 12} ${hipR[1] + 8} L ${hipL[0] - 12} ${hipL[1] + 8} Z`}
          fill={BODY_NEAR}
          stroke={BODY_NEAR}
          strokeWidth={22}
          strokeLinejoin="round"
        />
      </g>
    );
  }
  return (
    <g>
      <Segment from={skeleton.shoulder} to={neckEnd} width={WIDTH.neck} color={BODY_NEAR} />
      <Segment from={skeleton.hip} to={skeleton.shoulder} width={WIDTH.torsoSide} color={BODY_NEAR} />
    </g>
  );
}

function Head({ skeleton }: { skeleton: Skeleton }) {
  const eye = add(add(skeleton.head, scale(skeleton.front, 11)), scale(skeleton.up, 4));
  return (
    <g>
      <circle cx={skeleton.head[0]} cy={skeleton.head[1]} r={BONES.head} fill={BODY_NEAR} />
      {skeleton.view === "side" ? (
        <circle cx={eye[0]} cy={eye[1]} r={3.5} fill="#0f172a" />
      ) : (
        <>
          <circle cx={skeleton.head[0] - 8} cy={skeleton.head[1] - 3} r={3} fill="#0f172a" />
          <circle cx={skeleton.head[0] + 8} cy={skeleton.head[1] - 3} r={3} fill="#0f172a" />
        </>
      )}
    </g>
  );
}

function Shadow({ x, width }: { x: number; width: number }) {
  return <ellipse cx={x} cy={FLOOR_Y + 4} rx={width / 2} ry={8} fill="rgba(0,0,0,0.35)" />;
}

function Bench({ x1, x2, top }: { x1: number; x2: number; top: number }) {
  return (
    <g>
      <rect x={x1} y={top} width={x2 - x1} height={16} rx={6} fill={PROP} />
      <rect x={x1 + 20} y={top + 16} width={10} height={FLOOR_Y - top - 16} fill={PROP_DARK} />
      <rect x={x2 - 30} y={top + 16} width={10} height={FLOOR_Y - top - 16} fill={PROP_DARK} />
    </g>
  );
}

function PlyoBox({ x1, x2, top }: { x1: number; x2: number; top: number }) {
  return (
    <g>
      <rect x={x1} y={top} width={x2 - x1} height={FLOOR_Y - top} rx={4} fill={PROP_DARK} stroke={PROP} strokeWidth={3} />
      <line x1={x1 + 4} y1={top + 2} x2={x2 - 4} y2={top + 2} stroke={PROP} strokeWidth={4} />
    </g>
  );
}

function PullUpBar({ at }: { at: Vec }) {
  const postX = at[0] + 200;
  return (
    <g>
      <line x1={postX} y1={at[1] - 14} x2={postX} y2={FLOOR_Y} stroke={PROP_DARK} strokeWidth={12} />
      <line x1={at[0]} y1={at[1] - 14} x2={postX} y2={at[1] - 14} stroke={PROP_DARK} strokeWidth={10} />
      <circle cx={at[0]} cy={at[1]} r={8} fill={PROP} />
    </g>
  );
}

function DipBars({ at }: { at: Vec }) {
  return (
    <g>
      <line x1={at[0] + 30} y1={at[1] + 8} x2={at[0] + 30} y2={FLOOR_Y} stroke={PROP_DARK} strokeWidth={10} />
      <line x1={at[0] - 70} y1={at[1] + 8} x2={at[0] + 60} y2={at[1] + 8} stroke={PROP} strokeWidth={10} strokeLinecap="round" />
    </g>
  );
}

function Cables({ scene, skeleton, equipment }: { scene: SceneProps; skeleton: Skeleton; equipment: EquipmentId }) {
  if (equipment !== "cable" && equipment !== "machine" && equipment !== "band") return null;
  // Machines only get a cable when the movement says where it runs from.
  if (equipment === "machine" && !scene.cableAnchor) return null;
  const anchors =
    scene.cableAnchor ??
    ([0, 1].map((i) => [skeleton.arms[i].end[0] + 150, FLOOR_Y - 4]) as [Vec, Vec]);
  const color = equipment === "band" ? "#f59e0b" : "#cbd5e1";
  return (
    <g>
      {[0, 1].map((i) => (
        <g key={i}>
          <line
            x1={anchors[i][0]}
            y1={anchors[i][1]}
            x2={skeleton.arms[i].end[0]}
            y2={skeleton.arms[i].end[1]}
            stroke={color}
            strokeWidth={equipment === "band" ? 5 : 2.5}
            opacity={i === 1 && skeleton.view === "side" ? 0.5 : 0.9}
          />
          <circle cx={anchors[i][0]} cy={anchors[i][1]} r={9} fill={PROP_DARK} stroke={PROP} strokeWidth={3} />
        </g>
      ))}
    </g>
  );
}

function BarbellPlate({ skeleton }: { skeleton: Skeleton }) {
  const hand = skeleton.arms[0].end;
  return (
    <g>
      <circle cx={hand[0]} cy={hand[1]} r={34} fill={PROP_DARK} stroke={PROP} strokeWidth={4} />
      <circle cx={hand[0]} cy={hand[1]} r={7} fill={PROP} />
    </g>
  );
}

function HandProp({ hand, equipment, view, far }: { hand: Limb; equipment: EquipmentId; view: "side" | "front"; far?: boolean }) {
  const [x, y] = hand.end;
  const opacity = far ? 0.6 : 1;
  if (equipment === "barbell") {
    return <circle cx={x} cy={y} r={6} fill={PROP} opacity={opacity} />;
  }
  if (equipment === "dumbbell") {
    if (view === "front") {
      return (
        <g opacity={opacity}>
          <rect x={x - 22} y={y - 4} width={44} height={8} rx={3} fill={PROP} />
          <rect x={x - 26} y={y - 12} width={10} height={24} rx={3} fill={PROP_DARK} />
          <rect x={x + 16} y={y - 12} width={10} height={24} rx={3} fill={PROP_DARK} />
        </g>
      );
    }
    return (
      <g opacity={opacity}>
        <circle cx={x} cy={y} r={15} fill={PROP_DARK} stroke={PROP} strokeWidth={3} />
        <circle cx={x} cy={y} r={4} fill={PROP} />
      </g>
    );
  }
  if (equipment === "kettlebell") {
    return (
      <g opacity={opacity}>
        <circle cx={x} cy={y + 22} r={17} fill={PROP_DARK} />
        <path d={`M ${x - 9} ${y + 10} Q ${x} ${y - 8} ${x + 9} ${y + 10}`} stroke={PROP} strokeWidth={4} fill="none" />
      </g>
    );
  }
  // Cable, machine and band handles.
  return <rect x={x - 10} y={y - 4} width={20} height={8} rx={3} fill={PROP} opacity={opacity} />;
}

type Side = 0 | 1;
type MuscleShape = { from: Vec; to: Vec; width: number } | { center: Vec; r: number };

function Muscles({
  skeleton,
  side,
  parts,
  working,
  glow,
}: {
  skeleton: Skeleton;
  side: Side;
  parts: MuscleId[];
  working: Set<MuscleId>;
  glow: number;
}) {
  const shapes = parts
    .filter((part) => working.has(part))
    .flatMap((part) => muscleShapes(skeleton, part, side));
  if (shapes.length === 0) return null;
  const opacity = r2(glow * (skeleton.view === "side" && side === 1 ? 0.6 : 1));
  return (
    <g opacity={opacity} filter="url(#muscle-glow)">
      {shapes.map((shape, index) =>
        "r" in shape ? (
          <circle key={index} cx={r2(shape.center[0])} cy={r2(shape.center[1])} r={shape.r} fill={MUSCLE} />
        ) : (
          <Segment key={index} from={shape.from} to={shape.to} width={shape.width} color={MUSCLE} />
        ),
      )}
    </g>
  );
}

/** Where each muscle sits on the body, for the given side. */
function muscleShapes(s: Skeleton, muscle: MuscleId, side: Side): MuscleShape[] {
  const arm = s.arms[side];
  const leg = s.legs[side];
  // A point on a bone, `along` of the way down it, pushed `out` to its front.
  const onBone = (from: Vec, to: Vec, along: number, out: number): Vec => {
    const v = sub(to, from);
    const len = Math.hypot(v[0], v[1]) || 1;
    const unit: Vec = [v[0] / len, v[1] / len];
    const frontOfLimb: Vec = [unit[1], -unit[0]];
    return add(add(from, scale(v, along)), scale(frontOfLimb, out));
  };
  const limbStrip = (from: Vec, to: Vec, start: number, end: number, out: number, width: number): MuscleShape => ({
    from: onBone(from, to, start, out),
    to: onBone(from, to, end, out),
    width,
  });
  // A point on the torso, `along` of the way from hips to shoulders, `out` to the front (side) or right (front).
  const onTorso = (along: number, out: number): Vec =>
    add(add(s.hip, scale(s.up, along * BONES.torso)), scale(s.front, out));
  const torsoStrip = (start: number, end: number, out: number, width: number): MuscleShape => ({
    from: onTorso(start, out),
    to: onTorso(end, out),
    width,
  });

  if (s.view === "front") {
    // In front view the right side is mirrored for the left.
    const m = side === 0 ? 1 : -1;
    switch (muscle) {
      case "chest":
        return [{ from: onTorso(0.74, 10 * m), to: onTorso(0.74, 30 * m), width: 24 }];
      case "abs":
        return side === 0 ? [torsoStrip(0.12, 0.55, 0, 24)] : [];
      case "lats":
        return [{ from: onTorso(0.4, 30 * m), to: onTorso(0.72, 36 * m), width: 12 }];
      case "upper_back":
        return [{ from: add(s.shoulder, [10 * m, -6]), to: add(arm.root, [-8 * m, -8]), width: 12 }];
      case "shoulders":
        return [{ center: arm.root, r: 15 }];
      case "biceps":
        return [limbStrip(arm.root, arm.joint, 0.25, 0.8, 0, 11)];
      case "triceps":
        return [limbStrip(arm.root, arm.joint, 0.2, 0.8, 5 * m, 7)];
      case "forearms":
        return [limbStrip(arm.joint, arm.end, 0.1, 0.55, 0, 11)];
      case "quads":
        return [limbStrip(leg.root, leg.joint, 0.15, 0.85, 0, 18)];
      case "calves":
        return [limbStrip(leg.joint, leg.end, 0.1, 0.5, 0, 12)];
      default:
        return []; // Glutes, hamstrings and lower back face away from the camera.
    }
  }

  switch (muscle) {
    case "chest":
      return [torsoStrip(0.58, 0.86, 13, 18)];
    case "abs":
      return [torsoStrip(0.12, 0.5, 12, 14)];
    case "lats":
      return [torsoStrip(0.42, 0.8, -12, 18)];
    case "upper_back":
      return [torsoStrip(0.8, 0.98, -12, 16)];
    case "lower_back":
      return [torsoStrip(0.08, 0.4, -13, 14)];
    case "glutes":
      return [{ center: onTorso(-0.02, -12), r: 16 }];
    case "shoulders":
      return [{ center: add(s.shoulder, scale(s.front, 4)), r: 14 }];
    case "biceps":
      return [limbStrip(arm.root, arm.joint, 0.2, 0.85, 5, 11)];
    case "triceps":
      return [limbStrip(arm.root, arm.joint, 0.15, 0.85, -5, 11)];
    case "forearms":
      return [limbStrip(arm.joint, arm.end, 0.08, 0.55, 0, 12)];
    case "quads":
      return [limbStrip(leg.root, leg.joint, 0.15, 0.85, 8, 14)];
    case "hamstrings":
      return [limbStrip(leg.root, leg.joint, 0.15, 0.85, -8, 13)];
    case "calves":
      return [limbStrip(leg.joint, leg.end, 0.08, 0.5, -6, 13)];
  }
}

/** The glow filter the muscles use; render once inside the <svg>. */
export function FigureDefs() {
  return (
    <defs>
      {/* Sized in stage units: a region relative to each shape would be zero-high for a perfectly horizontal stripe, hiding it. */}
      <filter id="muscle-glow" filterUnits="userSpaceOnUse" x={-200} y={-200} width={1100} height={1100}>
        <feGaussianBlur stdDeviation="3" result="blur" />
        <feMerge>
          <feMergeNode in="blur" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
    </defs>
  );
}

