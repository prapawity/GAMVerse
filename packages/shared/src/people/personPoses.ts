import type { Vec3 } from "../figures/placement.js";
import type { PersonPose } from "./personPose.js";

export type PoseClip = {
  id: string;
  lengthS: number;
  /** Repeats until something else happens; otherwise it plays once. */
  loop: boolean;
  /** Only arms, head and face matter, so it can be shown while walking or sitting. */
  upper: boolean;
  /** Pictures of the cycle on the 2D map. The 3D figure moves smoothly. */
  frames: number;
  /** The pose at a point of the cycle, 0..1. */
  sample: (at: number) => PersonPose;
};

const { sin, cos, PI, abs, max } = Math, FULL = PI * 2;
/** 0 → 1 → 0 with soft ends between two points of the cycle. */
const during = (at: number, from: number, to: number, soft = 0.12) => smooth((at - from) / soft) * smooth((to - at) / soft);
const smooth = (t: number) => { const q = Math.min(1, max(0, t)); return q * q * (3 - 2 * q); };
const clip = (id: string, lengthS: number, frames: number, sample: PoseClip["sample"], { loop = true, upper = false } = {}): PoseClip => ({ id, lengthS, frames, sample, loop, upper });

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

export const POSE_CLIPS = [
  clip("idle", 3.2, 4, (at) => { const b = (1 - cos(at * FULL)) / 2; return { body: { shift: [0, b * -0.6, 0] }, armL: { turn: [0, 0, -0.05 - b * 0.05] }, armR: { turn: [0, 0, 0.05 + b * 0.05] }, eyes: at > 0.9 ? "closed" : "open" }; }),
  clip("walk", 0.8, 8, (at) => stride(at, 0.62, 1, 0.04)),
  clip("run", 0.52, 8, (at) => stride(at, 0.95, 2, 0.16)),
  clip("sit", 4, 2, (at) => { const b = (1 - cos(at * FULL)) / 2; return { ...seated, body: seatedBody(b * -0.4), armL: { turn: [-0.75, 0.25, 0] }, armR: { turn: [-0.75, -0.25, 0] }, foreL: { turn: [-0.5, 0, 0] }, foreR: { turn: [-0.5, 0, 0] }, eyes: at > 0.93 ? "closed" : "open" }; }),
  clip("type", 1.2, 4, (at) => { const tap = (p: number) => max(0, sin(at * FULL * 3 + p)) * 0.22; return { ...seated, body: seatedBody(0, [0.06, 0, 0]), armL: { turn: [-0.85, 0.12, 0] }, armR: { turn: [-0.85, -0.12, 0] }, foreL: { turn: [-0.75 + tap(0), 0, 0] }, foreR: { turn: [-0.75 + tap(PI), 0, 0] } }; }),
  clip("sleep", 4, 2, (at) => ({ body: { shift: [0, LYING_ON + (1 - cos(at * FULL)) * 0.3, LYING_MIDDLE], turn: [-PI / 2, 0, 0] }, armL: { turn: [0, 0, -0.1] }, armR: { turn: [0, 0, 0.1] }, eyes: "closed" })),
  clip("wave", 2, 4, (at) => ({ armR: { turn: [-0.2, 0, 2 + sin(at * FULL * 2) * 0.12], shift: [1, 1, 1] }, foreR: { turn: [0, 0, 0.5 + sin(at * FULL * 2) * 0.5] }, head: { turn: [0, 0, 0.07] }, eyes: "happy", mouth: at > 0.2 && at < 0.8 }), { loop: false, upper: true }),
  clip("raise-hand", 2, 2, (at) => ({ armR: { turn: [-0.1, 0, 2.55 + sin(at * FULL) * 0.06], shift: [3, 3, 2] }, body: { shift: [0, sin(at * FULL) * 0.3, 0] } }), { upper: true }),
  clip("clap", 1.6, 4, (at) => { const open = (1 + cos(at * FULL * 4)) / 2; return { armL: { turn: [-1.15, 0.75 - open * 0.45, 0] }, armR: { turn: [-1.15, -0.75 + open * 0.45, 0] }, foreL: { turn: [-0.35, 0.35, 0] }, foreR: { turn: [-0.35, -0.35, 0] }, body: { shift: [0, abs(sin(at * FULL * 2)) * 0.8, 0] }, eyes: "happy" }; }, { loop: false, upper: true }),
  clip("cheer", 1.4, 4, (at) => { const up = abs(sin(at * FULL)); return { body: { shift: [0, up * 5, 0] }, armL: { turn: [0, 0, -2.6 - up * 0.3] }, armR: { turn: [0, 0, 2.6 + up * 0.3] }, legL: { turn: [0, 0, -up * 0.3] }, legR: { turn: [0, 0, up * 0.3] }, eyes: "happy", mouth: true }; }),
  clip("wai", 2.4, 4, (at) => { const down = during(at, 0.1, 0.9, 0.25); return { armL: { turn: [-1.2 * down, 0.7 * down, 0] }, armR: { turn: [-1.2 * down, -0.7 * down, 0] }, foreL: { turn: [-1.15 * down, 0.3 * down, 0] }, foreR: { turn: [-1.15 * down, -0.3 * down, 0] }, body: { turn: [down * 0.12, 0, 0] }, head: { turn: [down * 0.3, 0, 0], shift: [0, -down, 0] }, eyes: down > 0.6 ? "closed" : "open" }; }, { loop: false, upper: true }),
  clip("drink", 3, 4, (at) => { const up = during(at, 0.15, 0.7, 0.18); return { armR: { turn: [-0.75 - up * 0.7, -0.35 - up * 0.45, 0], shift: [-up * 1.5, up, up * 2] }, foreR: { turn: [-0.75 - up * 0.65, -up * 0.2, 0] }, head: { turn: [-up * 0.12, 0, 0] }, held: [-up * 0.7, 0, 0], eyes: up > 0.6 ? "closed" : "open" }; }, { upper: true }),
  clip("dance", 1.6, 8, (at) => { const a = at * FULL, s = sin(a), d = sin(a * 2); return { body: { shift: [s * 2, abs(d) * 1.5, 0], turn: [0, s * 0.35, s * 0.08] }, head: { turn: [0, -s * 0.2, -s * 0.12] }, armL: { turn: [-0.4, 0, -1.5 - d * 0.9] }, armR: { turn: [-0.4, 0, 1.5 - d * 0.9] }, foreL: { turn: [0, 0, -0.7] }, foreR: { turn: [0, 0, 0.7] }, legL: { turn: [-max(0, s) * 0.5, 0, -0.1] }, legR: { turn: [-max(0, -s) * 0.5, 0, 0.1] }, shinL: { turn: [max(0, s) * 0.7, 0, 0] }, shinR: { turn: [max(0, -s) * 0.7, 0, 0] }, eyes: "happy", mouth: abs(d) > 0.5 }; }),
] as const satisfies readonly PoseClip[];

const BY_ID: ReadonlyMap<string, PoseClip> = new Map(POSE_CLIPS.map((one) => [one.id, one]));
export const poseClip = (id: string): PoseClip | undefined => BY_ID.get(id);
