import type { Vec3 } from "../../figures/placement.js";
import { armTo, between, handsTo, handTo, PALM_REST } from "../armReach.js";
import { abs, asideAt, bothReached, clip, cos, during, FULL, max, raised, reached, sin, speaks } from "./clip.js";

// What people say to each other without words. Hands go beside the head or in front of the chest, never over the face.
// `flat` and `side` are for the pictures of the 2D map: a raised hand stands above the hair, and from the side before the face.

const ONCE = { loop: false, upper: true } as const, ON = { upper: true } as const, HANGING: Vec3 = [0, -1, 0];
/** Elbow of an arm that goes up: beside the head, and from the side in front of the chest. */
const BESIDE: Vec3 = [15, 24, 0], BEFORE = [17, 5] as const;
/** A hand on its way from hanging down (0) to being held up (1), with the forearm in a direction of its own. */
const heldUp = (palm: Vec3, forearm: Vec3, t: number) => handTo("R", between(PALM_REST, palm, t), between(HANGING, forearm, t));

export const GREETINGS = [
  clip("wave", 2, 8, (at) => { const up = during(at, 0, 1, 0.08), s = sin(at * FULL * 2); return { ...heldUp([17 + s * 2.6, 28.5 - abs(s) * 0.8, 3], [0.1 + s * 0.75, 1, 0.1], up), flat: reached("R", [17.5 + s * 4, 45 - abs(s) * 1.5, 1.5], BESIDE, up), side: asideAt("R", [18 + s * 3.5, 30 - abs(s) * 1.5], BEFORE, up), head: { turn: [0, 0, 0.12 * up] }, shapes: { R: "palm" }, eyes: "happy", mouth: at > 0.2 && at < 0.8 }; }, ONCE),
  clip("raise-hand", 2, 4, (at) => { const s = sin(at * FULL); return { ...handTo("R", [16.5 + s, 31, 1.5], [0.12 + s * 0.2, 1, 0]), flat: reached("R", [16 + s, 57, 1.5], BESIDE), side: asideAt("R", [17 + s, 45], BEFORE), shapes: { R: "palm" } }; }, ON),
  clip("clap", 1.6, 6, (at) => { const open = (1 + sin(at * FULL * 3)) / 2; return { ...handsTo([1.6 + open * 7.5, 17.5, 8], [open * 0.5 - 0.5, 0.6, 0.7]), side: { ...asideAt("R", [16 - open * 3, 8 - open * 6], [6, 3]), ...asideAt("L", [16 - open, 8 + open * 1.5], [7, 6]) }, body: { shift: [0, (1 - open) * 0.8, 0] }, head: { shift: [0, (1 - open) * 1.4, 0] }, eyes: "happy", mouth: at > 0.4 }; }, ONCE),
  clip("cheer", 1.4, 6, (at) => { const up = abs(sin(at * FULL)); return { body: { shift: [0, up * 5, 0] }, ...handsTo([16.5 - up, 28 + up * 2.5, 2], [0.35 - up * 0.25, 1, 0]), flat: bothReached([17.5 - up * 2, 43 + up * 3, 2], BESIDE), side: { ...asideAt("R", [19.5, 30 + up * 3], BEFORE), ...asideAt("L", [16.5, 31 + up * 3], [14, 9]) }, legL: { turn: [0, 0, -up * 0.3] }, legR: { turn: [0, 0, up * 0.3] }, shapes: { L: "palm", R: "palm" }, eyes: "happy", mouth: true, inUse: at > 0.3 && at < 0.9 }; }, { ...ON, carried: "stays" }),
  clip("wai", 2.4, 6, (at) => { const down = during(at, 0, 1, 0.22); return { ...handsTo(between(PALM_REST, [2.6, 20.5, 11], down), between(HANGING, [-0.35, 1, 0.25], down)), body: { turn: [down * 0.08, 0, 0] }, head: { turn: [down * 0.12, 0, 0] }, side: { ...asideAt("R", [12.5, 7], [6, 3], down), ...asideAt("L", [12.5, 7], [6, 4], down) }, eyes: down > 0.6 ? "closed" : "open", pressed: down > 0.6 }; }, ONCE),
  clip("thumbs-up", 2, 6, (at) => { const up = during(at, 0, 1, 0.1), push = max(0, sin(at * FULL * 2)); return { ...heldUp([15, 19 + push * 1.8, 7], [0, 0, 1], up), flat: reached("R", [15.5, 15.5 + push * 2.7, 3], [12.5, 13, 2], up), side: asideAt("R", [17, 7 + push * 2], [9, 4], up), head: { turn: [0.1 * push, 0, 0.1 * up] }, shapes: { R: "thumb" }, eyes: "happy" }; }, ONCE),
  clip("point", 2, 6, (at) => { const out = during(at, 0, 1, 0.1), push = max(0, sin(at * FULL * 2)); return { ...raised("R", [16.5 + push, 22, 6 + push], out, [0, -1, 0]), flat: reached("R", [18 + push * 2, 20, 2], [13, 19.5, 2], out), side: asideAt("R", [16 + push * 2, 8], [8, 6], out), head: { turn: [0, 0.25 * out, 0], shift: [out, 0, 0] }, shapes: { R: "finger" }, mouth: at > 0.3 && at < 0.6 }; }, ONCE),
  clip("nod", 1.6, 8, (at) => { const down = (1 - cos(at * FULL * 2)) / 2; return { head: { turn: [down * 0.42, 0, 0] }, eyes: down > 0.8 ? "happy" : "open" }; }, ONCE),
  clip("shake-head", 1.6, 8, (at) => { const s = sin(at * FULL * 2) * during(at, 0, 1, 0.1); return { head: { turn: [0.05, s * 0.6, 0], shift: [s * 4, 0, 0] }, side: { head: { shift: [0, 0, s * 2.4] } }, mouth: "frown" }; }, ONCE),
  clip("talk", 2.4, 6, (at) => { const s = sin(at * FULL), d = sin(at * FULL * 2); return { ...armTo("R", [12 + s * 1.5, 16 + d * 1.5, 6]), ...armTo("L", [10.5, 13.5 - s * 1.5, 5]), side: asideAt("R", [12 + s * 1.5, 6 + d * 1.5], [4, 3]), head: { turn: [0.08 + d * 0.08, 0, s * 0.05] }, mouth: speaks(at) }; }, { ...ON, carried: "stays" }),
  clip("listen", 3.2, 4, (at) => { const lean = 0.5 - cos(at * FULL) / 2; return { ...handTo("R", [14, 25, 1.5], [-0.35, 1, 0]), flat: reached("R", [15, 29, 5], [14, 16, 2]), side: asideAt("R", [-3, 14], [4, 5]), head: { turn: [0.06 + lean * 0.14, 0, -0.28] }, shapes: { R: "palm" } }; }, ON),
  clip("present", 3.2, 8, (at) => { const s = sin(at * FULL), d = sin(at * FULL * 2); return { ...armTo("R", [17 + s, 18 + d * 1.5, 5], [0, -1, 0]), ...armTo("L", [8 + d * 1.5, 14.5 - s, 6.5]), flat: reached("R", [17.5 + s * 1.5, 17 + d * 1.5, 4], [12.5, 14.5, 3]), side: asideAt("R", [16 + s * 1.5, 6 + d], [8, 3]), head: { turn: [0, s * 0.12, 0], shift: [s, 0, 0] }, shapes: { R: "palm" }, eyes: at > 0.85 ? "happy" : "open", mouth: speaks(at) }; }, ON),
] as const;
