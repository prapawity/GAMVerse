import type { Vec3 } from "../figures/placement.js";
import { armTo } from "./armReach.js";
import type { Hand, PersonPose } from "./personPose.js";

/** What the legs do while somebody carries a thing. */
export type Carrying = "stand" | "walk" | "sit";
export type Hold = {
  /** The arms that carry; the other one swings or rests. */
  hands: readonly Hand[];
  /** Where the right palm is while standing. */
  palm: Vec3;
  /** In a picture from the side the thing is in the hand away from the viewer: long things would hide the face. */
  farHand?: boolean;
  /** @param swing -1..1, the way of the arms in the stride; 0 at rest. */
  arms: (doing: Carrying, swing: number) => PersonPose;
};

/** One hand rises a little with every step; two keep a plate level. */
const LIFT = 0.6;
const steps = (at: Vec3, doing: Carrying, swing: number, reach: number, lift = LIFT): Vec3 => (doing === "walk" ? [at[0], at[1] + Math.abs(swing) * lift, at[2] + swing * reach] : at);

const inOneHand = (palm: Vec3, seated: Vec3, reach: number, held?: (doing: Carrying) => Vec3, elbow?: Vec3): Hold => ({
  hands: ["R"], palm, arms: (doing, swing) => ({ ...armTo("R", steps(doing === "sit" ? seated : palm, doing, swing, reach), elbow), ...(held && { held: held(doing) }) }),
});
const inBothHands = (palm: Vec3, seated: Vec3): Hold => ({
  hands: ["L", "R"], palm, arms: (doing, swing) => { const at = steps(doing === "sit" ? seated : palm, doing, swing, 0.5, 0); return { ...armTo("L", at), ...armTo("R", at) }; },
});

/** How things are carried. Every way keeps the face free, from the front and from the side. */
export const HOLDS = {
  /** In front of the chest, ready to use: cups, food, small tools. */
  hand: inOneHand([11, 15, 4.5], [10.5, 15, 5.5], 1),
  /** Hanging from the hand: bags and cans. */
  hang: inOneHand([11, 12, 1], [11.5, 14, 4], 2.4, undefined, [0.4, -1, -0.6]),
  /** In front of the body: boxes, plates, computers. */
  both: inBothHands([5, 12.5, 5.5], [5, 12.5, 6.5]),
  /** Leaning on the shoulder, its long end behind the back. A seated person stands it on the floor instead. */
  shoulder: inOneHand([11, 15.5, 4.5], [13.5, 14, -1], 0.6, (doing) => (doing === "sit" ? [0, 0, -0.1] : [-0.75, 0, -0.3])),
  /** High beside the head: umbrellas, signs, flags, balloons. */
  above: { ...inOneHand([14, 21, 1], [14, 21, 1], 0.4, undefined, [0.6, -1, 0]), farHand: true },
  /** Across the belly, one hand on the strings and one on the neck. */
  strum: { hands: ["L", "R"], palm: [6, 14, 9], arms: (_doing, _swing) => ({ ...armTo("R", [6, 14, 9], [1, -0.6, 0]), ...armTo("L", [13, 17.5, 7], [0.6, -1, 0]) }) },
} as const satisfies Record<string, Hold>;
export type HoldId = keyof typeof HOLDS;
