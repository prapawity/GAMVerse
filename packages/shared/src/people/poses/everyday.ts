import type { Vec3 } from "../../figures/placement.js";
import { armTo, armsTo } from "../armReach.js";
import type { PersonPose } from "../personPose.js";
import { abs, clip, cos, FULL, max, PI, reached, sin } from "./clip.js";

/** Thighs ahead, shins down. The trunk sinks so that the legs lie on the seat. */
export const SEAT_DROP = -6;
const seated = { legL: { turn: [-PI / 2, 0.08, 0] }, legR: { turn: [-PI / 2, -0.08, 0] }, shinL: { turn: [PI / 2, 0, 0] }, shinR: { turn: [PI / 2, 0, 0] } } as const satisfies PersonPose;
const seatedBody = (dy = 0, turn: Vec3 = [0, 0, 0]) => ({ shift: [0, SEAT_DROP + dy, 0] as Vec3, turn });

/** Lying on the back: the mattress carries the trunk, and the middle of the body lies where the person is. */
const LYING_ON = 5, LYING_MIDDLE = 22;

function stride(at: number, reach: number, bounce: number, lean: number): PersonPose {
  const a = at * FULL, s = sin(a), c = cos(a);
  return {
    body: { shift: [0, abs(s) * -bounce + bounce, 0], turn: [lean, s * 0.06, 0] },
    head: { turn: [-lean, -s * 0.06, 0] },
    legL: { turn: [-s * reach, 0, 0] }, legR: { turn: [s * reach, 0, 0] },
    shinL: { turn: [max(0, -c) * reach * 1.1, 0, 0] }, shinR: { turn: [max(0, c) * reach * 1.1, 0, 0] },
    armL: { turn: [s * reach * 1.05, 0, -0.08] }, armR: { turn: [-s * reach * 1.05, 0, 0.08] },
    foreL: { turn: [-0.25 - max(0, -s) * reach * 0.6, 0, 0] }, foreR: { turn: [-0.25 - max(0, s) * reach * 0.6, 0, 0] },
  };
}
const breath = (at: number) => (1 - cos(at * FULL)) / 2;
/** A blink at the end of the cycle; the 2D map gives it a short picture of its own. */
const BLINK_AT = 0.94, BLINKS = [0, 0.3, 0.6, BLINK_AT] as const;
const blink = (at: number) => (at >= BLINK_AT && at < 0.995 ? "closed" : "open");

export const EVERYDAY = [
  clip("idle", 3.2, 4, (at) => { const b = breath(at); return { body: { shift: [0, b * -0.6, 0] }, armL: { turn: [0, 0, -0.05 - b * 0.05] }, armR: { turn: [0, 0, 0.05 + b * 0.05] }, eyes: blink(at) }; }, { beats: BLINKS }),
  clip("walk", 0.8, 8, (at) => stride(at, 0.62, 1, 0.04)),
  clip("run", 0.52, 8, (at) => stride(at, 0.95, 2, 0.16)),
  clip("sit", 4, 4, (at) => ({ ...seated, body: seatedBody(breath(at) * -0.6), ...armsTo([7, 10.5, 6], [1, -0.4, -0.3]), side: reached("R", [7, 13, 7], [9.5, 14, 1]), eyes: blink(at) }), { beats: BLINKS }),
  clip("type", 1.2, 4, (at) => { const tap = (p: number) => max(0, sin(at * FULL + p)) * 3; return { ...seated, body: seatedBody(0, [0.06, 0, 0]), ...armTo("L", [4.5, 14 + tap(0), 10]), ...armTo("R", [4.5, 14 + tap(PI), 10]), side: { ...reached("R", [7, 16 + tap(PI), 13], [9.5, 14, 3]), ...reached("L", [6, 12 + tap(0), 15], [8, 12, 6]) }, head: { turn: [0.14, 0, 0] } }; }),
  clip("sleep", 4, 2, (at) => ({ body: { shift: [0, LYING_ON + (1 - cos(at * FULL)) * 0.3, LYING_MIDDLE], turn: [-PI / 2, 0, 0] }, armL: { turn: [0, 0, -0.1] }, armR: { turn: [0, 0, 0.1] }, eyes: "closed" })),
] as const;
