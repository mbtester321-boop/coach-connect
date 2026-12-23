import { type CustomMotion, type MotionPose, motionPoses } from "@/lib/exercise-video";
import type { SceneProps } from "./movements";
import {
  add,
  BONES,
  dir,
  FLOOR_Y,
  lerp,
  lerpVec,
  type Limb,
  scale,
  type Skeleton,
  sub,
  type Vec,
} from "./rig";

/**
 * Movements the AI designed for exercises that match none of the built-in
 * ones. A pose is a set of joint angles (see the Edge Function's prompt):
 *
 * - torso: lean from upright (0 standing, 90 bent forward flat, -90 lying on the back)
 * - shoulder / hip: limb angle from hanging along the torso, towards the front
 * - elbow / knee: how far the joint is bent
 * - ankle: how far the foot points down from flat
 *
 * The angles become joint positions (forward kinematics), then the whole body
 * is placed so it rests on the floor, the bench or the bar.
 */

const BENCH = { x1: 150, x2: 420, top: 500 };
const BAR: Vec = [330, 96];
/** Where the hands hold parallel bars (dips). */
const DIP_BARS: Vec = [330, 380];

const CABLE_ANCHORS: Record<Exclude<CustomMotion["cable_from"], "none">, [Vec, Vec]> = {
  above: [
    [370, 80],
    [366, 80],
  ],
  front: [
    [600, 330],
    [596, 330],
  ],
  below: [
    [560, 596],
    [556, 596],
  ],
  behind: [
    [40, 330],
    [44, 330],
  ],
};

/** A plyo box in front of the lifter (side view) or under them (front view). */
const BOX_TOP = FLOOR_Y - 120;
const boxFor = (view: CustomMotion["view"]) =>
  view === "front" ? { x1: 230, x2: 390, top: BOX_TOP } : { x1: 380, x2: 500, top: BOX_TOP };

const usesBox = (motion: CustomMotion) =>
  motion.support === "feet" && motionPoses(motion).some((pose) => pose.on === "box");

/** Where the near foot goes for a standing pose: on the floor, on the box, or mid-jump. */
function feetAnchor(motion: CustomMotion, pose: MotionPose): Vec {
  const floorX = motion.view === "front" ? 310 : 300;
  const boxX = motion.view === "front" ? 310 : 420;
  if (pose.on === "box") return [boxX, BOX_TOP];
  if (pose.on === "air") {
    return usesBox(motion)
      ? [(floorX + boxX) / 2, BOX_TOP - 30]
      : [floorX, FLOOR_Y - 70];
  }
  return [floorX, FLOOR_Y];
}

/** How much slower than a two-pose rep this movement should play. */
export const customTempo = (motion: CustomMotion) =>
  1 + 0.4 * Math.max(0, motionPoses(motion).length - 2);

/** The bench, bar, box and cables a custom movement needs. */
export function customScene(motion: CustomMotion): SceneProps {
  return {
    box: usesBox(motion) ? boxFor(motion.view) : undefined,
    holds: motion.support !== "hanging" && motion.support !== "bars",
    bench: motion.support === "bench" ? BENCH : undefined,
    pullUpBar: motion.support === "hanging" ? BAR : undefined,
    dipBars: motion.support === "bars" ? DIP_BARS : undefined,
    cableAnchor: motion.cable_from === "none" ? undefined : CABLE_ANCHORS[motion.cable_from],
  };
}

export function customLift(motion: CustomMotion) {
  return motion.effort === "start_to_end" ? "toB" : motion.effort === "end_to_start" ? "toA" : "hold";
}

function blend(a: MotionPose, b: MotionPose, t: number): MotionPose {
  const pair = (x: [number, number], y: [number, number]): [number, number] => [
    lerp(x[0], y[0], t),
    lerp(x[1], y[1], t),
  ];
  return {
    torso: lerp(a.torso, b.torso, t),
    arms: [pair(a.arms[0], b.arms[0]), pair(a.arms[1], b.arms[1])],
    legs: [pair(a.legs[0], b.legs[0]), pair(a.legs[1], b.legs[1])],
    ankles: [lerp(a.ankles[0], b.ankles[0], t), lerp(a.ankles[1], b.ankles[1], t)],
  };
}

/** Joint positions with the hips at (0, 0). */
function kinematics(view: CustomMotion["view"], pose: MotionPose): Skeleton {
  const hip: Vec = [0, 0];
  const torsoAngle = 180 - pose.torso;
  const up = dir(torsoAngle);
  const front: Vec = [-up[1], up[0]];
  const shoulder = add(hip, scale(up, BONES.torso));
  const head = add(shoulder, scale(up, BONES.neck + BONES.head));
  // Limbs hang along the torso (towards the hips) at 0 degrees.
  const along = torsoAngle + 180;

  const arms = [0, 1].map((i) => {
    const [shoulderAngle, elbow] = pose.arms[i];
    // In front view the far side is the lifter's left, mirrored.
    const m = view === "front" && i === 1 ? -1 : 1;
    const root = view === "front" ? add(shoulder, scale(front, m * BONES.shoulderHalf)) : shoulder;
    const upper = along + m * shoulderAngle;
    const joint = add(root, scale(dir(upper), BONES.upperArm));
    const end = add(joint, scale(dir(upper + m * elbow), BONES.forearm));
    return { root, joint, end };
  }) as [Limb, Limb];

  const toes: Vec[] = [];
  const legs = [0, 1].map((i) => {
    const [hipAngle, knee] = pose.legs[i];
    const m = view === "front" && i === 1 ? -1 : 1;
    const root = view === "front" ? add(hip, scale(front, m * BONES.hipHalf)) : hip;
    const thigh = along + m * hipAngle;
    const shin = thigh - m * knee;
    const joint = add(root, scale(dir(thigh), BONES.thigh));
    const end = add(joint, scale(dir(shin), BONES.shin));
    toes.push(
      view === "front"
        ? add(end, [m * 12, 4])
        : add(end, scale(dir(shin + 90 - pose.ankles[i]), BONES.foot)),
    );
    return { root, joint, end };
  }) as [Limb, Limb];

  return { view, hip, shoulder, up, front, head, arms, legs, toes: toes as [Vec, Vec] };
}

function shift(s: Skeleton, by: Vec): Skeleton {
  const move = (p: Vec) => add(p, by);
  const limb = (l: Limb): Limb => ({ root: move(l.root), joint: move(l.joint), end: move(l.end) });
  return {
    ...s,
    hip: move(s.hip),
    shoulder: move(s.shoulder),
    head: move(s.head),
    arms: [limb(s.arms[0]), limb(s.arms[1])],
    legs: [limb(s.legs[0]), limb(s.legs[1])],
    toes: [move(s.toes[0]), move(s.toes[1])],
  };
}

/** The lowest point of the body, allowing for how thick each part is drawn. */
function lowestY(s: Skeleton) {
  const points: [Vec, number][] = [
    [s.head, BONES.head],
    [s.shoulder, 22],
    [s.hip, 22],
    ...s.arms.flatMap((a): [Vec, number][] => [
      [a.joint, 10],
      [a.end, 8],
    ]),
    ...s.legs.flatMap((l): [Vec, number][] => [
      [l.joint, 15],
      [l.end, 8],
    ]),
    [s.toes[0], 6],
    [s.toes[1], 6],
  ];
  return Math.max(...points.map(([p, r]) => p[1] + r));
}

const smooth = (u: number) => u * u * (3 - 2 * u);

/** Places the body on its support for this moment of the rep (t from 0 to 1). */
export function customSkeleton(motion: CustomMotion, t: number): Skeleton {
  const poses = motionPoses(motion);
  // Which pair of key poses this moment falls between, and how far along.
  const position = Math.min(Math.max(t, 0), 1) * (poses.length - 1);
  const index = Math.min(Math.floor(position), poses.length - 2);
  // With several key poses, ease into each one so every phase reads clearly.
  const u = poses.length > 2 ? smooth(position - index) : position - index;
  const [from, to] = [poses[index], poses[index + 1]];
  const body = kinematics(motion.view, blend(from, to, u));
  const centreX = motion.view === "front" ? 310 : 300;

  switch (motion.support) {
    case "hanging": {
      // Hands on the bar.
      return shift(body, sub(BAR, body.arms[0].end));
    }
    case "bars": {
      // Hands on the parallel bars.
      return shift(body, sub(DIP_BARS, body.arms[0].end));
    }
    case "bench": {
      // Hips on the bench; anything below the floor would be odd, so lift if needed.
      const placed = shift(body, sub([330, BENCH.top - 20], body.hip));
      const sink = lowestY(placed) - FLOOR_Y;
      return sink > 0 ? shift(placed, [0, -sink]) : placed;
    }
    case "floor": {
      const x = centreX + 20 - body.hip[0];
      return shift(body, [x, FLOOR_Y - lowestY(body)]);
    }
    default: {
      // Standing, stepping or jumping: the lowest point of the feet goes where
      // this moment's feet belong (floor, box or mid-air), the near ankle in line.
      const anchor = lerpVec(feetAnchor(motion, from), feetAnchor(motion, to), u);
      const feetLow = Math.max(
        body.legs[0].end[1] + 8,
        body.legs[1].end[1] + 8,
        body.toes[0][1] + 6,
        body.toes[1][1] + 6,
      );
      return shift(body, [anchor[0] - body.legs[0].end[0], anchor[1] - feetLow]);
    }
  }
}
