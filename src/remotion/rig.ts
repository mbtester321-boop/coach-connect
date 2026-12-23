/**
 * The animated lifter's skeleton.
 *
 * A pose places the hips, tilts the torso and says where the hands and feet
 * are. Elbows and knees are then worked out (two-bone inverse kinematics), so
 * a movement only needs a start pose and an end pose.
 *
 * Coordinates are pixels on a 640 x 720 stage, y pointing down, floor at
 * y = 600. Angles are degrees: 0 points straight down, and positive angles turn
 * towards the way the lifter faces (to the right in side view), so 90 is
 * forward, 180 is straight up and -90 is backwards.
 */

export type Vec = [number, number];
export type View = "side" | "front";

/** Where a hand goes: a stage position, an offset from the shoulder, or a spot on the torso. */
export type HandSpec =
  | Vec
  | { fromShoulder: Vec }
  /** `front` px out from the torso's centre line, `along` px up from the hips. */
  | { torso: { front: number; along: number } };

export type Pose = {
  hip: Vec;
  torso: number;
  /** Near (right in front view) then far (left) hand. */
  hands: [HandSpec, HandSpec];
  /** Ankles, near then far. */
  feet: [Vec, Vec];
  /** Angle of each foot from the ankle; 90 is flat and pointing forward. */
  footAngle?: [number, number];
};

export const FLOOR_Y = 600;

export const BONES = {
  torso: 140,
  neck: 14,
  head: 24,
  upperArm: 74,
  forearm: 70,
  thigh: 100,
  shin: 98,
  foot: 30,
  /** Half the shoulder and hip width, in front view. */
  shoulderHalf: 46,
  hipHalf: 20,
};

export const dir = (degrees: number): Vec => {
  const r = (degrees * Math.PI) / 180;
  return [Math.sin(r), Math.cos(r)];
};
export const add = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1]];
export const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1]];
export const scale = (a: Vec, k: number): Vec => [a[0] * k, a[1] * k];
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const lerpVec = (a: Vec, b: Vec, t: number): Vec => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
const length = (a: Vec) => Math.hypot(a[0], a[1]);
const angleOf = (v: Vec) => (Math.atan2(v[0], v[1]) * 180) / Math.PI;

/**
 * Places the middle joint of a two-bone limb (elbow or knee) so the limb runs
 * from `root` towards `target`, bending on the side nearest `pole`.
 */
export function solveLimb(root: Vec, target: Vec, upper: number, lower: number, pole: Vec) {
  const toTarget = sub(target, root);
  const reach = Math.min(
    Math.max(length(toTarget), Math.abs(upper - lower) + 1),
    upper + lower - 0.5,
  );
  const base = angleOf(toTarget);
  const cos = (upper * upper + reach * reach - lower * lower) / (2 * upper * reach);
  const bend = (Math.acos(Math.min(1, Math.max(-1, cos))) * 180) / Math.PI;
  const optionA = add(root, scale(dir(base + bend), upper));
  const optionB = add(root, scale(dir(base - bend), upper));
  const polePoint = add(root, pole);
  const joint =
    length(sub(optionA, polePoint)) <= length(sub(optionB, polePoint)) ? optionA : optionB;
  const end = add(joint, scale(dir(angleOf(sub(target, joint))), lower));
  return { joint, end };
}

export type Limb = { root: Vec; joint: Vec; end: Vec };

export type Skeleton = {
  view: View;
  hip: Vec;
  shoulder: Vec;
  /** Unit vector from hips to shoulders. */
  up: Vec;
  /** Unit vector out of the chest in side view; towards the screen's right in front view. */
  front: Vec;
  head: Vec;
  /** Near then far. */
  arms: [Limb, Limb];
  legs: [Limb, Limb];
  toes: [Vec, Vec];
};

export type Poles = { arms: [Vec, Vec]; legs: [Vec, Vec] };

/** Turns a pose into joint positions. */
export function buildSkeleton(
  view: View,
  pose: Pose,
  hands: [Vec, Vec],
  poles: Poles,
): Skeleton {
  const up = dir(pose.torso);
  const front: Vec = [-up[1], up[0]];
  const shoulder = add(pose.hip, scale(up, BONES.torso));
  const head = add(shoulder, scale(up, BONES.neck + BONES.head));

  const side = (sign: number, half: number, at: Vec): Vec =>
    view === "front" ? add(at, scale(front, sign * half)) : at;

  const arms = [0, 1].map((i) => {
    const root = side(i === 0 ? 1 : -1, BONES.shoulderHalf, shoulder);
    const { joint, end } = solveLimb(root, hands[i], BONES.upperArm, BONES.forearm, poles.arms[i]);
    return { root, joint, end };
  }) as [Limb, Limb];

  const legs = [0, 1].map((i) => {
    const root = side(i === 0 ? 1 : -1, BONES.hipHalf, pose.hip);
    const { joint, end } = solveLimb(root, pose.feet[i], BONES.thigh, BONES.shin, poles.legs[i]);
    return { root, joint, end };
  }) as [Limb, Limb];

  const toes = [0, 1].map((i) =>
    view === "front"
      ? add(legs[i].end, [i === 0 ? 12 : -12, 4])
      : add(legs[i].end, scale(dir(pose.footAngle?.[i] ?? 90), BONES.foot)),
  ) as [Vec, Vec];

  return { view, hip: pose.hip, shoulder, up, front, head, arms, legs, toes };
}

/** Where a hand spec lands for a pose (needs the pose's shoulder). */
export function resolveHand(spec: HandSpec, pose: Pose): Vec {
  const up = dir(pose.torso);
  const front: Vec = [-up[1], up[0]];
  const shoulder = add(pose.hip, scale(up, BONES.torso));
  if (Array.isArray(spec)) return spec;
  if ("fromShoulder" in spec) return add(shoulder, spec.fromShoulder);
  return add(add(pose.hip, scale(up, spec.torso.along)), scale(front, spec.torso.front));
}

/** Blends two hand specs, keeping hands that hang or rest on the body attached as the body moves. */
export function blendHand(a: HandSpec, b: HandSpec, t: number, pose: Pose): Vec {
  if (!Array.isArray(a) && !Array.isArray(b)) {
    if ("fromShoulder" in a && "fromShoulder" in b) {
      return resolveHand({ fromShoulder: lerpVec(a.fromShoulder, b.fromShoulder, t) }, pose);
    }
    if ("torso" in a && "torso" in b) {
      return resolveHand(
        {
          torso: {
            front: lerp(a.torso.front, b.torso.front, t),
            along: lerp(a.torso.along, b.torso.along, t),
          },
        },
        pose,
      );
    }
  }
  return lerpVec(resolveHand(a, pose), resolveHand(b, pose), t);
}
