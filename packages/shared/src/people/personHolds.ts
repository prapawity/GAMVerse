import type { Vec3 } from "../figures/placement.js";
import { armTo, longArm } from "./armReach.js";
import type { Hand, Limbs, PersonPose } from "./personPose.js";

/** What the legs do while somebody carries a thing. */
export type Carrying = "stand" | "walk" | "sit";
export type Hold = {
  /** The arms that carry; the other one swings or rests. */
  hands: readonly Hand[];
  /** Where the right palm is while standing, in pictures from the front. */
  palm: Vec3;
  /** The same for pictures from the side. */
  aside: DrawnArm;
  /** @param swing -1..1, the way of the arms in the stride; 0 at rest. */
  arms: (doing: Carrying, swing: number) => PersonPose;
};

/** One hand rises a little with every step; two keep a plate level. */
const LIFT = 0.6, STILL: Vec3 = [0, 0, 0];
/** A seated trunk is lower, so its hands are held higher: things must not reach below the shoes. */
const SEATED_HIGHER = 1.5;
const steps = (at: Vec3, doing: Carrying, swing: number, reach: number, lift = LIFT): Vec3 => (doing === "walk" ? [at[0], at[1] + Math.abs(swing) * lift, at[2] + swing * reach] : at);

/** Palm and elbow in pictures. Seen from above, a hand near the viewer lies lower than it is; so it is held higher there. */
export type DrawnArm = { palm: Vec3; elbow: Vec3 };
const drawnArm = ({ palm: [x, y, z], elbow }: DrawnArm, doing: Carrying, swing: number, reach: number): Limbs => longArm("R", steps([x, y + (doing === "sit" ? SEATED_HIGHER : 0), z], doing, swing, reach), elbow);

type OneHand = { palm: Vec3; seated: Vec3; aside: DrawnArm; /** In all other pictures, where that differs. */ drawn?: DrawnArm; reach: number; elbow?: Vec3; held?: (doing: Carrying) => Vec3 };
const inOneHand = ({ palm, seated, aside, drawn, reach, elbow, held }: OneHand): Hold => ({
  hands: ["R"], palm: drawn?.palm ?? palm, aside, arms: (doing, swing) => ({
    ...armTo("R", steps(doing === "sit" ? seated : palm, doing, swing, reach), elbow), ...(held && { held: held(doing) }), side: { ...drawnArm(aside, doing, swing, reach), held: STILL },
    ...(drawn && { flat: { ...drawnArm(drawn, doing, swing, reach), held: STILL } }),
  }),
});
const inBothHands = (palm: Vec3, seated: Vec3, aside: DrawnArm): Hold => ({
  hands: ["L", "R"], palm, aside, arms: (doing, swing) => { const at = steps(doing === "sit" ? seated : palm, doing, swing, 0.5, 0); return { ...armTo("L", at), ...armTo("R", at), side: drawnArm(aside, doing, swing, 0.5) }; },
});

const STRUM: DrawnArm = { palm: [7, 17, 7], elbow: [9.5, 14.5, 1] };
/** How things are carried. Every way keeps the face free, from the front and from the side. */
export const HOLDS = {
  /** In front of the chest, ready to use: cups, food, small tools. */
  hand: inOneHand({ palm: [11, 15, 4.5], seated: [10.5, 15, 5.5], reach: 1, drawn: { palm: [14, 15, 4.5], elbow: [11.5, 13.5, 2] }, aside: { palm: [8, 16, 13.5], elbow: [9, 14.5, 4] } }),
  /** Hanging from the hand: bags and cans. */
  hang: inOneHand({ palm: [11, 12, 1], seated: [11.5, 14, 4], reach: 2.4, elbow: [0.4, -1, -0.6], drawn: { palm: [13, 13, 1], elbow: [10, 15, -0.5] }, aside: { palm: [8, 18.5, 5], elbow: [9.5, 16, 1] } }),
  /** Like a walking stick, its tip just above the ground: a closed umbrella. */
  stick: inOneHand({ palm: [12.5, 14.5, 5], seated: [13.5, 14.5, 5], reach: 1, drawn: { palm: [15.5, 16.5, 3], elbow: [12, 14, 1.5] }, aside: { palm: [7, 21.4, 16.5], elbow: [9, 15.5, 8] } }),
  /** In front of the body: boxes, plates, computers. */
  both: inBothHands([5, 13.3, 5], [5, 14.6, 5], { palm: [7, 15, 9.5], elbow: [9, 14.5, 2.5] }),
  /** Leaning on the shoulder, its long end behind the back; a seated person stands it on the floor. Pictures show it upright. */
  shoulder: inOneHand({ palm: [11, 15.5, 4.5], seated: [13.5, 14, -1], reach: 0.6, drawn: { palm: [15.5, 16, 2], elbow: [12, 13.5, 1] }, aside: { palm: [7, 18.5, 18.5], elbow: [9, 15, 9] }, held: (doing) => (doing === "sit" ? [0, 0, -0.1] : [-0.75, 0, -0.3]) }),
  /** High beside the head: umbrellas, signs, flags, balloons. From the side it is in front of the face. */
  above: inOneHand({ palm: [14, 21, 1], seated: [14, 21, 1], reach: 0.4, elbow: [0.6, -1, 0], aside: { palm: [7, 27, 16], elbow: [9, 16.5, 14] } }),
  /** Across the belly, one hand on the strings and one on the neck. */
  strum: { hands: ["L", "R"], palm: [6, 17, 8], aside: STRUM, arms: () => ({ ...armTo("R", [6, 17, 8], [1, -0.6, 0]), ...armTo("L", [13, 17.5, 7], [0.6, -1, 0]), side: longArm("R", STRUM.palm, STRUM.elbow) }) },
} as const satisfies Record<string, Hold>;
export type HoldId = keyof typeof HOLDS;
