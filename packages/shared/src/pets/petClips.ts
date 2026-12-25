import type { JointPose, Vec3 } from "../figures/placement.js";
import type { PetPlan } from "./petLook.js";
import type { PetPose } from "./petPose.js";

export const PET_CLIP_IDS = ["stand", "walk", "run", "sit", "sleep", "happy"] as const;
export type PetClipId = (typeof PET_CLIP_IDS)[number];
export type PetClip = { id: PetClipId; lengthS: number; /** Pictures of the cycle on the 2D map; the 3D pet moves smoothly. */ frames: number };
export const PET_CLIPS: Readonly<Record<PetClipId, PetClip>> = {
  stand: { id: "stand", lengthS: 3, frames: 6 }, walk: { id: "walk", lengthS: 0.7, frames: 6 }, run: { id: "run", lengthS: 0.44, frames: 6 },
  sit: { id: "sit", lengthS: 3.6, frames: 6 }, sleep: { id: "sleep", lengthS: 3.4, frames: 2 }, happy: { id: "happy", lengthS: 0.8, frames: 6 },
};

/**
 * Measures of the pet that a pose depends on, in cubes: height of the body over the floor and the way from its hips to
 * its shoulders; and how far from the floor its lowest cube is, without the legs, and that of its head (a trunk, a beard).
 */
export type PetMeasures = { up: number; reach: number; belly: number; headLow: number };
type Sampler = (at: number, m: PetMeasures) => PetPose;
type PlanClips = Record<PetClipId, Sampler>;

const { sin, cos, PI, abs, max, min } = Math, FULL = PI * 2;
const turn = (x: number, y = 0, z = 0): JointPose => ({ turn: [x, y, z] });
/** 0 → 1 → 0, the same at both ends of the cycle. */
const breath = (at: number) => (1 - cos(at * FULL)) / 2;
const wave = (at: number, times = 1, late = 0) => sin((at * times - late) * FULL);
/** The eyes close for one moment of a calm cycle. */
const blink = (at: number): PetPose => ({ eyes: at >= 0.82 && at < 0.98 ? "closed" : "open" });
/** In the air for the middle of the cycle, crouched before and after. */
const hop = (at: number) => max(0, sin(at * PI) * 1.15 - 0.15);
const pair = (left: "armL" | "legFL" | "legBL", right: "armR" | "legFR" | "legBR", pose: (side: -1 | 1) => JointPose): PetPose => ({ [left]: pose(-1), [right]: pose(1) });
/** Lifts both arms or wings to the side; `sweep` moves them forward. */
const arms = (up: number, sweep = 0, shift: Vec3 = [0, 0, 0]) => pair("armL", "armR", (side) => ({ turn: [0, -sweep * side, up * side], shift: [shift[0] * side, shift[1], shift[2]] }));
const legs = (pose: (side: -1 | 1) => JointPose) => pair("legBL", "legBR", pose);
/** Lays the head down by up to `most`, while the body sinks by `sunk`, but never through the floor. */
const headDown = ({ headLow }: PetMeasures, sunk: number, most: number) => max(-most, sunk - headLow);
const JOY: PetPose = { eyes: "happy", mouth: true };
const lift = (y: number, z = 0): JointPose => ({ shift: [0, y, z] });

/** On longer legs than this a pet sinks deeper as it sits, so its tail is lifted off the floor. */
const SITTING_PITCH = 0.62, LOW_BELLY = 2, USUAL_LEG = 3;
const fourLegs: PlanClips = {
  stand: (at) => ({ body: lift(breath(at) * -0.6), tail: turn(0, wave(at, 2) * 0.35), ...blink(at) }),
  walk: (at) => { const s = wave(at); return { body: lift(abs(s) * 0.9), head: { shift: [0, -abs(s) * 0.5, 0], turn: [abs(s) * 0.05, 0, 0] }, tail: turn(0, s * 0.4), legFL: turn(s * 0.6), legBR: turn(s * 0.6), legFR: turn(-s * 0.6), legBL: turn(-s * 0.6) }; },
  run: (at) => { const a = at * FULL; return { body: { shift: [0, 1.2 + sin(a) * 1.2, 0], turn: [cos(a) * 0.1, 0, 0] }, head: { shift: [0, sin(a) * -0.6, 0.6], turn: [-cos(a) * 0.08, 0, 0] }, tail: turn(-0.3, sin(a) * 0.3), legFL: turn(-cos(a) * 0.85), legFR: turn(-cos(a - 0.5) * 0.85), legBL: turn(cos(a - 0.4) * 0.85), legBR: turn(cos(a) * 0.85), mouth: true }; },
  sit: (at, { up, reach }) => {
    // On flippers or a frog's feet the belly is near the floor already: only the head comes up.
    if (up < LOW_BELLY) return { body: lift(-up), head: lift(breath(at) * 0.8), tail: turn(0, wave(at, 2) * 0.3), legFL: lift(up), legFR: lift(up), legBL: lift(up), legBR: lift(up), ...blink(at) };
    const drop = -(up - 1), over = reach * sin(SITTING_PITCH) + drop;
    // The front feet stay on the floor below the raised shoulders.
    const front: JointPose = { turn: [SITTING_PITCH, 0, 0], shift: [0, -over * cos(SITTING_PITCH), over * sin(SITTING_PITCH)] };
    return { body: { shift: [0, drop, 1], turn: [-SITTING_PITCH, 0, 0] }, head: { shift: [0, breath(at) * 0.6, 0], turn: [SITTING_PITCH, 0, 0] }, tail: { ...turn(SITTING_PITCH, wave(at, 2) * 0.5), shift: [0, max(0, up - USUAL_LEG) * 2, 0] }, legFL: front, legFR: front, ...legs((side) => turn(SITTING_PITCH - PI / 2, side * 0.3)), ...blink(at) };
  },
  sleep: (at, m) => { const lying = turn(-PI / 2), sunk = min(m.up, m.belly); return { body: lift(-sunk), head: lift(headDown(m, sunk, 2.4) + breath(at), 1), tail: turn(0.5, -0.9), legFL: lying, legFR: lying, legBL: lying, legBR: lying, eyes: "closed" }; },
  happy: (at) => { const h = hop(at); return { body: { shift: [0, h * 7, 0], turn: [-h * 0.12, 0, 0] }, head: lift(h * 0.8), tail: turn(-0.3, wave(at, 2) * 0.7), legFL: turn(-h * 0.9), legFR: turn(-h * 0.9), ...legs(() => turn(h * 0.9)), ...arms(h * 0.6), ...JOY }; },
};

const bird: PlanClips = {
  stand: (at) => ({ body: lift(breath(at) * -0.6), tail: turn(wave(at, 2) * 0.1), ...arms(0.04), ...blink(at) }),
  walk: (at) => { const s = wave(at); return { body: { shift: [s * 0.6, abs(s) * 0.8, 0], turn: [0, 0, -s * 0.06] }, head: { shift: [0, 0, 0.7 * wave(at, 2)] }, tail: turn(0, s * 0.2), ...arms(0.1 + abs(s) * 0.12), ...legs((side) => ({ turn: [side * s * 0.7, 0, 0], shift: [0, max(0, side * s) * 0.6, 0] })) }; },
  run: (at) => { const s = wave(at); return { body: { shift: [0, 1 + abs(s) * 1.4, 0] }, head: lift(0, 1), tail: turn(-0.2), ...arms(0.9 + wave(at, 2) * 0.6), ...legs((side) => turn(side * s)), mouth: true }; },
  sit: (at, { belly }) => ({ body: lift(-belly), head: lift(breath(at) * 0.6), tail: turn(wave(at, 2) * 0.1), ...arms(0.04), ...legs(() => lift(belly)), ...blink(at) }),
  sleep: (at, m) => ({ body: lift(-m.belly), head: lift(headDown(m, m.belly, 1.6) + breath(at)), ...arms(0), ...legs(() => lift(m.belly)), eyes: "closed" }),
  happy: (at) => { const h = hop(at); return { body: lift(h * 7), head: lift(h * 0.8), tail: turn(-h * 0.4), ...arms(0.5 + wave(at, 3) ** 2 * 1.3), ...legs(() => turn(h * 0.5)), ...JOY }; },
};

const fish: PlanClips = {
  stand: (at) => ({ body: lift(wave(at) * 1.2), tail: turn(0, wave(at, 2) * 0.4), ...arms(0.3 + wave(at, 2) * 0.25), ...blink(at) }),
  walk: (at) => ({ body: { shift: [0, wave(at) * 0.8, 0], turn: [0, wave(at) * 0.08, 0] }, tail: turn(0, wave(at, 1, 0.2) * 0.65), ...arms(0.2 + wave(at) * 0.35, -0.3) }),
  run: (at) => ({ body: { shift: [0, wave(at) * 0.8, 0], turn: [0.08, wave(at) * 0.12, 0] }, tail: turn(0, wave(at, 1, 0.2) * 0.9), ...arms(0.1 + wave(at) * 0.3, -0.7), mouth: true }),
  sit: (at, { up }) => ({ body: lift(-up / 2 + wave(at) * 0.6), tail: turn(0, wave(at) * 0.3), ...arms(0.2 + wave(at) * 0.2), ...blink(at) }),
  sleep: (at, { up }) => ({ body: lift(-up + breath(at)), tail: turn(0, -0.5), ...arms(0.5), eyes: "closed" }),
  happy: (at) => { const h = hop(at); return { body: { shift: [0, h * 6, 0], turn: [-0.1 * h, 0, 0] }, tail: turn(0, wave(at, 2) * 0.9), ...arms(0.4 + wave(at, 2) ** 2), ...JOY }; },
};

const flyer: PlanClips = {
  stand: (at) => ({ body: lift(wave(at) * 1.4), head: lift(wave(at, 1, 0.1) * 0.4), tail: turn(wave(at) * 0.15), ...arms(0.2 + wave(at, 6) * 0.55), ...blink(at) }),
  walk: (at) => ({ body: { shift: [0, wave(at) * 0.9, 0], turn: [0.1, 0, 0] }, tail: turn(-0.1), ...arms(0.2 + wave(at, 2) * 0.6) }),
  run: (at) => ({ body: { shift: [0, wave(at) * 1.2, 0], turn: [0.18, 0, 0] }, tail: turn(-0.2), ...arms(0.2 + wave(at, 1) * 0.9), mouth: true }),
  // On the floor the wings hang beside the body, drawn in a little.
  sit: (at, { up, belly }) => ({ body: lift(-min(up, belly)), head: lift(breath(at) * 0.6), ...arms(-0.15 + breath(at) * 0.1, 0, [-1, 1, 0]), ...blink(at) }),
  sleep: (at, m) => { const sunk = min(m.up, m.belly); return { body: lift(-sunk), head: lift(headDown(m, sunk, 1.4) + breath(at)), ...arms(-0.35, 0, [-2, 2, 0]), eyes: "closed" }; },
  happy: (at) => ({ body: { shift: [0, hop(at) * 6, 0] }, head: lift(0.6), tail: turn(0, wave(at, 2) * 0.5), ...arms(0.3 + wave(at, 3) * 0.8), ...JOY }),
};

/** Crabs step with their legs, caterpillars send a wave through their rings, seals hop on their belly. */
const crawler: PlanClips = {
  stand: (at) => ({ body: lift(0), head: lift(breath(at) * 0.6), tail: turn(0, wave(at) * 0.2), ring1: lift(breath(at) * 0.5), ring3: lift(breath(at) * 0.5), ...arms(wave(at) * 0.12), ...blink(at) }),
  walk: (at) => { const s = wave(at), hump = (late: number) => lift(max(0, wave(at, 1, late)) * 2, wave(at, 1, late + 0.25) * 0.6); return { body: lift(abs(s) * 0.6), head: lift(max(0, s) * 0.8), tail: turn(s * 0.2), ring1: hump(0.2), ring2: hump(0.4), ring3: hump(0.6), ...arms(s * 0.25), legFL: turn(s * 0.4, 0, s * 0.16), legBR: turn(s * 0.4, 0, -s * 0.16), legFR: turn(-s * 0.4, 0, s * 0.16), legBL: turn(-s * 0.4, 0, -s * 0.16) }; },
  run: (at) => { const s = wave(at), hump = (late: number) => lift(max(0, wave(at, 1, late)) * 3, wave(at, 1, late + 0.25)); return { body: lift(abs(s) * 1.4), head: lift(max(0, s) * 1.2), tail: turn(s * 0.3), ring1: hump(0.2), ring2: hump(0.4), ring3: hump(0.6), ...arms(0.3 + s * 0.3), legFL: turn(s * 0.6, 0, s * 0.2), legBR: turn(s * 0.6, 0, -s * 0.2), legFR: turn(-s * 0.6, 0, s * 0.2), legBL: turn(-s * 0.6, 0, -s * 0.2), mouth: true }; },
  sit: (at, { up }) => ({ body: lift(-up), head: lift(breath(at) * 0.6), tail: turn(0, wave(at) * 0.3), ...arms(wave(at) * 0.1), legFL: lift(up), legFR: lift(up), legBL: lift(up), legBR: lift(up), ...blink(at) }),
  sleep: (at, { up }) => ({ body: lift(-up), head: lift(breath(at) - 1), tail: turn(0, 0.4), ...arms(-0.3), legFL: lift(up), legFR: lift(up), legBL: lift(up), legBR: lift(up), eyes: "closed" }),
  happy: (at) => { const h = hop(at); return { body: lift(h * 6), head: lift(h), tail: turn(-h * 0.5, wave(at, 2) * 0.4), ring1: lift(h * 0.6), ring3: lift(-h * 0.6), ...arms(0.4 + wave(at, 2) * 0.5), legFL: turn(-h * 0.4), legFR: turn(-h * 0.4), legBL: turn(h * 0.4), legBR: turn(h * 0.4), ...JOY }; },
};

/** Two legs and arms. `swing` says how far the arms go with the steps. */
const twoLegs = (swing: number): PlanClips => ({
  stand: (at) => ({ body: lift(breath(at) * -0.6), tail: turn(0, wave(at) * 0.25), ...arms(0.08 + breath(at) * 0.06), ...blink(at) }),
  walk: (at) => { const s = wave(at); return { body: { shift: [0, abs(s) * 0.9, 0], turn: [0, s * 0.06, 0] }, tail: turn(0, s * 0.3), armL: turn(s * swing, 0, -0.1), armR: turn(-s * swing, 0, 0.1), ...legs((side) => turn(side * s * 0.65)) }; },
  run: (at) => { const s = wave(at); return { body: { shift: [0, 0.8 + abs(s) * 1.4, 0], turn: [0.08, 0, 0] }, tail: turn(-0.15, s * 0.35), armL: turn(s * swing * 1.6, 0, -0.2), armR: turn(-s * swing * 1.6, 0, 0.2), ...legs((side) => turn(side * s)), mouth: true }; },
  sit: (at, { up, belly }) => ({ body: lift(-(up - 1)), head: lift(breath(at) * 0.6), tail: turn(0, wave(at, 2) * 0.3), ...arms(0.12, 0, [0, max(0, up - 1 - belly), 0]), ...legs((side) => turn(-PI / 2, side * 0.25)), ...blink(at) }),
  sleep: (at, m) => ({ body: lift(-(m.up - 1)), head: lift(headDown(m, m.up - 1, 1.8) + breath(at), 0.6), tail: turn(0, -0.6), ...arms(0.02, 0, [0, max(0, m.up - 1 - m.belly), 0]), ...legs((side) => turn(-PI / 2, side * 0.25)), eyes: "closed" }),
  happy: (at) => { const h = hop(at); return { body: lift(h * 6), head: lift(h * 0.8), tail: turn(-h * 0.3, wave(at, 2) * 0.4), ...arms(swing < 0.5 ? 0.5 * h : 0.4 + h * 1.9), ...legs((side) => turn(0, 0, side * h * 0.35)), ...JOY }; },
});

const blob: PlanClips = {
  stand: (at, { up }) => ({ body: lift(up ? wave(at) * 1.2 : breath(at) * -0.7), ring1: { shift: [0, up ? wave(at, 1, 0.12) * 1.2 : 0, 0], turn: [0, wave(at) * 0.12, 0] }, ...arms(0.2 + wave(at) * 0.1), ...blink(at) }),
  walk: (at, { up }) => { const s = wave(at); return { body: up ? { shift: [0, s, 0] } : lift(max(0, s) * 2.4 - max(0, -s) * 0.8, 0.4 * s), ring1: up ? { shift: [0, wave(at, 1, 0.15), 0], turn: [0.16, s * 0.2, 0] } : lift(max(0, wave(at, 1, 0.08)) * 1.6), ...arms(0.3 + s * 0.3) }; },
  run: (at, { up }) => { const s = wave(at); return { body: up ? { shift: [0, s * 1.4, 0] } : lift(max(0, s) * 4 - max(0, -s), 0.6 * s), ring1: up ? { shift: [0, wave(at, 1, 0.15) * 1.4, 0], turn: [0.3, 0, 0] } : lift(max(0, wave(at, 1, 0.08)) * 3), ...arms(0.7 + s * 0.4), mouth: true }; },
  sit: (at, { up }) => ({ body: lift(-up + breath(at) * -0.7), ring1: lift(-up), ...arms(0.1), ...blink(at) }),
  sleep: (at, { up }) => ({ body: lift(-up - 1.4 + breath(at)), ring1: lift(-up), ...arms(0), eyes: "closed" }),
  happy: (at) => { const h = hop(at); return { body: lift(h * 6.6 - (1 - h) * 0.6 * sin(at * PI)), ring1: lift(h * 5.6), ...arms(0.5 + h * 1.4), ...JOY }; },
};

const CLIPS_OF: Record<PetPlan, PlanClips> = { fourLegs, bird, fish, flyer, crawler, dino: twoLegs(0.35), imp: twoLegs(0.7), blob };
/** The pose of a pet at a point of a clip, 0..1. */
export const petPose = (plan: PetPlan, clip: PetClipId, at: number, measures: PetMeasures): PetPose => CLIPS_OF[plan][clip](at, measures);
