import type { EquipmentId, MovementId, MuscleId } from "@/lib/exercise-video";
import type { HandSpec, Pose, Vec, View } from "./rig";

/**
 * Every movement the lifter can perform, as a start pose (a) and an end pose
 * (b). One rep goes a -> b -> a. `lift` says which half is the hard
 * (concentric) part, when the working muscles glow brightest.
 *
 * Stage: 640 x 720, floor at y = 600, standing ankles at (300, 592), standing
 * hips at (300, 398). See rig.ts for the angle convention.
 */

/** What is drawn around the lifter. */
export type SceneProps = {
  /** False when the hands are on the floor, a bar or the head, so nothing is drawn in them. */
  holds: boolean;
  bench?: { x1: number; x2: number; top: number };
  pullUpBar?: Vec;
  /** A plyo box in front of the lifter, for box jumps and step-ups. */
  box?: { x1: number; x2: number; top: number };
  /** Parallel bars held at hip height, for dips. */
  dipBars?: Vec;
  /** Where a cable runs to, per hand. */
  cableAnchor?: [Vec, Vec];
};

export type Movement = SceneProps & {
  view: View;
  a: Pose;
  b: Pose;
  lift: "toB" | "toA" | "hold";
  /** Which way elbows and knees bend: a point, relative to the shoulder or hip, they lean towards. */
  armPole: Vec | [Vec, Vec];
  legPole: Vec | [Vec, Vec];
  muscles: MuscleId[];
  /** Different hand placement for some equipment, e.g. a barbell on the back. */
  equipmentHands?: Partial<Record<EquipmentId, { a: [HandSpec, HandSpec]; b: [HandSpec, HandSpec] }>>;
};

const STAND_FEET: [Vec, Vec] = [
  [300, 592],
  [296, 592],
];
const STAND_HIP: Vec = [300, 398];
const both = (spec: HandSpec, farShift = 4): [HandSpec, HandSpec] => {
  if (Array.isArray(spec)) return [spec, [spec[0] - farShift, spec[1]]];
  if ("fromShoulder" in spec) {
    return [spec, { fromShoulder: [spec.fromShoulder[0] - farShift, spec.fromShoulder[1]] }];
  }
  return [spec, { torso: { front: spec.torso.front - farShift, along: spec.torso.along } }];
};

export const MOVEMENT_LIBRARY: Record<MovementId, Movement> = {
  squat: {
    view: "side",
    lift: "toA",
    armPole: [40, 100],
    legPole: [200, -20],
    muscles: ["quads", "glutes", "abs"],
    holds: true,
    a: { hip: STAND_HIP, torso: 180, feet: STAND_FEET, hands: both({ torso: { front: 34, along: 100 } }) },
    b: { hip: [238, 500], torso: 150, feet: STAND_FEET, hands: both({ torso: { front: 34, along: 100 } }) },
    equipmentHands: {
      barbell: {
        a: both({ torso: { front: -8, along: 146 } }),
        b: both({ torso: { front: -8, along: 146 } }),
      },
    },
  },

  hinge: {
    view: "side",
    lift: "toA",
    armPole: [-30, 100],
    legPole: [200, 0],
    muscles: ["hamstrings", "glutes", "lower_back"],
    holds: true,
    a: { hip: STAND_HIP, torso: 180, feet: STAND_FEET, hands: both({ fromShoulder: [8, 140] }) },
    b: { hip: [185, 432], torso: 108, feet: STAND_FEET, hands: both({ fromShoulder: [8, 140] }) },
  },

  lunge: {
    view: "side",
    lift: "toA",
    armPole: [-20, 100],
    legPole: [
      [200, 0],
      [40, 200],
    ],
    muscles: ["quads", "glutes"],
    holds: true,
    a: {
      hip: [292, 410],
      torso: 180,
      feet: [
        [360, 592],
        [208, 576],
      ],
      footAngle: [90, 55],
      hands: both({ fromShoulder: [4, 140] }),
    },
    b: {
      hip: [290, 488],
      torso: 180,
      feet: [
        [360, 592],
        [208, 576],
      ],
      footAngle: [90, 55],
      hands: both({ fromShoulder: [4, 140] }),
    },
  },

  bench_press: {
    view: "side",
    lift: "toA",
    armPole: [60, 100],
    legPole: [40, -120],
    muscles: ["chest", "triceps", "shoulders"],
    holds: true,
    bench: { x1: 130, x2: 400, top: 500 },
    a: {
      hip: [330, 478],
      torso: -90,
      feet: [
        [440, 592],
        [436, 592],
      ],
      hands: both([190, 338]),
    },
    b: {
      hip: [330, 478],
      torso: -90,
      feet: [
        [440, 592],
        [436, 592],
      ],
      hands: both([205, 446]),
    },
  },

  push_up: {
    view: "side",
    lift: "toA",
    armPole: [-100, 0],
    legPole: [0, 100],
    muscles: ["chest", "triceps", "abs"],
    holds: false,
    a: {
      hip: [340, 507],
      torso: 113,
      feet: [
        [160, 585],
        [156, 585],
      ],
      footAngle: [30, 30],
      hands: both([467, 592]),
    },
    b: {
      hip: [355, 563],
      torso: 96,
      feet: [
        [160, 585],
        [156, 585],
      ],
      footAngle: [30, 30],
      hands: both([467, 592]),
    },
  },

  overhead_press: {
    view: "side",
    lift: "toB",
    armPole: [100, 60],
    legPole: [200, 0],
    muscles: ["shoulders", "triceps"],
    holds: true,
    a: { hip: STAND_HIP, torso: 180, feet: STAND_FEET, hands: both({ fromShoulder: [22, -8] }) },
    b: { hip: STAND_HIP, torso: 180, feet: STAND_FEET, hands: both({ fromShoulder: [4, -142] }) },
  },

  row: {
    view: "side",
    lift: "toB",
    armPole: [-100, -40],
    legPole: [200, 0],
    muscles: ["lats", "upper_back", "biceps"],
    holds: true,
    cableAnchor: [
      [560, 560],
      [556, 560],
    ],
    a: { hip: [225, 412], torso: 115, feet: STAND_FEET, hands: both({ fromShoulder: [2, 138] }) },
    b: {
      hip: [225, 412],
      torso: 115,
      feet: STAND_FEET,
      hands: both({ torso: { front: 28, along: 84 } }),
    },
  },

  pull_up: {
    view: "side",
    lift: "toB",
    armPole: [100, 40],
    legPole: [100, 0],
    muscles: ["lats", "biceps"],
    holds: false,
    pullUpBar: [330, 96],
    a: {
      hip: [334, 378],
      torso: 185,
      feet: [
        [290, 555],
        [286, 555],
      ],
      footAngle: [60, 60],
      hands: both([330, 96]),
    },
    b: {
      hip: [330, 289],
      torso: 185,
      feet: [
        [286, 466],
        [282, 466],
      ],
      footAngle: [60, 60],
      hands: both([330, 96]),
    },
  },

  curl: {
    view: "side",
    lift: "toB",
    armPole: [-20, 100],
    legPole: [200, 0],
    muscles: ["biceps", "forearms"],
    holds: true,
    cableAnchor: [
      [420, 596],
      [416, 596],
    ],
    a: { hip: STAND_HIP, torso: 180, feet: STAND_FEET, hands: both({ fromShoulder: [6, 140] }) },
    b: { hip: STAND_HIP, torso: 180, feet: STAND_FEET, hands: both({ fromShoulder: [35, 13] }) },
  },

  triceps_extension: {
    view: "side",
    lift: "toB",
    armPole: [-30, 100],
    legPole: [200, 0],
    muscles: ["triceps"],
    holds: true,
    cableAnchor: [
      [430, 110],
      [426, 110],
    ],
    a: { hip: STAND_HIP, torso: 172, feet: STAND_FEET, hands: both({ fromShoulder: [61, 39] }) },
    b: { hip: STAND_HIP, torso: 172, feet: STAND_FEET, hands: both({ fromShoulder: [8, 142] }) },
  },

  lateral_raise: {
    view: "front",
    lift: "toB",
    armPole: [
      [60, 100],
      [-60, 100],
    ],
    legPole: [
      [0, -100],
      [0, -100],
    ],
    muscles: ["shoulders", "upper_back"],
    holds: true,
    a: {
      hip: [310, 398],
      torso: 180,
      feet: [
        [334, 592],
        [286, 592],
      ],
      hands: [
        [372, 400],
        [248, 400],
      ],
    },
    b: {
      hip: [310, 398],
      torso: 180,
      feet: [
        [334, 592],
        [286, 592],
      ],
      hands: [
        [494, 278],
        [126, 278],
      ],
    },
  },

  chest_fly: {
    view: "front",
    lift: "toB",
    armPole: [
      [60, 120],
      [-60, 120],
    ],
    legPole: [
      [0, -100],
      [0, -100],
    ],
    muscles: ["chest", "shoulders"],
    holds: true,
    cableAnchor: [
      [596, 200],
      [44, 200],
    ],
    a: {
      hip: [310, 398],
      torso: 180,
      feet: [
        [334, 592],
        [286, 592],
      ],
      hands: [
        [490, 300],
        [130, 300],
      ],
    },
    b: {
      hip: [310, 398],
      torso: 180,
      feet: [
        [334, 592],
        [286, 592],
      ],
      hands: [
        [322, 340],
        [298, 340],
      ],
    },
  },

  crunch: {
    view: "side",
    lift: "toB",
    armPole: [60, 0],
    legPole: [40, -120],
    muscles: ["abs"],
    holds: false,
    a: {
      hip: [330, 576],
      torso: -90,
      feet: [
        [450, 590],
        [446, 590],
      ],
      hands: both({ torso: { front: 16, along: 150 } }),
    },
    b: {
      hip: [330, 576],
      torso: -122,
      feet: [
        [450, 590],
        [446, 590],
      ],
      hands: both({ torso: { front: 16, along: 150 } }),
    },
  },

  plank: {
    view: "side",
    lift: "hold",
    armPole: [0, 100],
    legPole: [0, 100],
    muscles: ["abs", "shoulders"],
    holds: false,
    a: {
      hip: [352, 546],
      torso: 101.5,
      feet: [
        [160, 585],
        [156, 585],
      ],
      footAngle: [30, 30],
      hands: both([562, 588]),
    },
    b: {
      hip: [352, 541],
      torso: 102.5,
      feet: [
        [160, 585],
        [156, 585],
      ],
      footAngle: [30, 30],
      hands: both([562, 588]),
    },
  },

  hip_thrust: {
    view: "side",
    lift: "toB",
    armPole: [60, 60],
    legPole: [40, -120],
    muscles: ["glutes", "hamstrings"],
    holds: true,
    bench: { x1: 100, x2: 250, top: 505 },
    a: {
      hip: [330, 572],
      torso: -126,
      feet: [
        [430, 590],
        [426, 590],
      ],
      hands: both({ torso: { front: 22, along: 10 } }),
    },
    b: {
      hip: [345, 478],
      torso: -85,
      feet: [
        [430, 590],
        [426, 590],
      ],
      hands: both({ torso: { front: 22, along: 10 } }),
    },
  },

  calf_raise: {
    view: "side",
    lift: "toB",
    armPole: [-20, 100],
    legPole: [200, 0],
    muscles: ["calves"],
    holds: true,
    a: {
      hip: STAND_HIP,
      torso: 180,
      feet: STAND_FEET,
      footAngle: [90, 90],
      hands: both({ fromShoulder: [4, 140] }),
    },
    b: {
      hip: [307, 379],
      torso: 180,
      feet: [
        [307, 573],
        [303, 573],
      ],
      footAngle: [50, 50],
      hands: both({ fromShoulder: [4, 140] }),
    },
  },

  carry: {
    view: "side",
    lift: "hold",
    armPole: [-20, 100],
    legPole: [200, 0],
    muscles: ["forearms", "upper_back", "abs"],
    holds: true,
    a: {
      hip: [300, 402],
      torso: 180,
      feet: [
        [335, 592],
        [262, 580],
      ],
      footAngle: [100, 60],
      hands: both({ fromShoulder: [2, 140] }),
    },
    b: {
      hip: [300, 402],
      torso: 180,
      feet: [
        [262, 580],
        [335, 592],
      ],
      footAngle: [60, 100],
      hands: both({ fromShoulder: [2, 140] }),
    },
  },
};

export function getMovement(id: string): Movement | undefined {
  return MOVEMENT_LIBRARY[id as MovementId];
}
