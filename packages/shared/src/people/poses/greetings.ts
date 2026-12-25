import type { Vec3 } from "../../figures/placement.js";
import { armTo, between, handsTo, handTo, PALM_REST } from "../armReach.js";
import { abs, clip, cos, during, FULL, max, raised, sin, speaks } from "./clip.js";

// What people say to each other without words. Hands go beside the head or in front of the chest, never over the face.

const ONCE = { loop: false, upper: true } as const, ON = { upper: true } as const, HANGING: Vec3 = [0, -1, 0];
/** A hand on its way from hanging down (0) to being held up (1), with the forearm in a direction of its own. */
const heldUp = (palm: Vec3, forearm: Vec3, t: number) => handTo("R", between(PALM_REST, palm, t), between(HANGING, forearm, t));

export const GREETINGS = [
  clip("wave", 2, 8, (at) => { const up = during(at, 0, 1, 0.08), s = sin(at * FULL * 2); return { ...heldUp([17 + s * 2.6, 28.5 - abs(s) * 0.8, 3], [0.1 + s * 0.75, 1, 0.1], up), head: { turn: [0, 0, 0.12 * up] }, eyes: "happy", mouth: at > 0.2 && at < 0.8, farHand: true }; }, ONCE),
  clip("raise-hand", 2, 4, (at) => ({ ...handTo("R", [16.5 + sin(at * FULL), 31, 1.5], [0.12 + sin(at * FULL) * 0.2, 1, 0]), farHand: true }), ON),
  clip("clap", 1.6, 8, (at) => { const open = (1 + cos(at * FULL * 4)) / 2; return { ...handsTo([1.6 + open * 4.2, 17.5, 7.5], [-0.5, 0.6, 0.7]), body: { shift: [0, (1 - open) * 0.8, 0] }, eyes: "happy", mouth: at > 0.4 }; }, ONCE),
  clip("cheer", 1.4, 6, (at) => { const up = abs(sin(at * FULL)); return { body: { shift: [0, up * 5, 0] }, ...handsTo([16.5 - up, 28 + up * 2.5, 2], [0.35 - up * 0.25, 1, 0]), legL: { turn: [0, 0, -up * 0.3] }, legR: { turn: [0, 0, up * 0.3] }, eyes: "happy", mouth: true, farHand: true, inUse: at > 0.3 && at < 0.9 }; }, { ...ON, carried: "stays" }),
  clip("wai", 2.4, 6, (at) => { const down = during(at, 0, 1, 0.22); return { ...handsTo(between(PALM_REST, [1.6, 17.8, 8.5], down), between(HANGING, [-0.35, 1, 0.25], down)), body: { turn: [down * 0.08, 0, 0] }, head: { turn: [down * 0.26, 0, 0] }, eyes: down > 0.6 ? "closed" : "open" }; }, ONCE),
  clip("thumbs-up", 2, 6, (at) => { const up = during(at, 0, 1, 0.1), push = max(0, sin(at * FULL * 2)); return { ...heldUp([16.5, 20 + push * 1.8, 3.5], [0.05, 1, 0], up), head: { turn: [0.1 * push, 0, 0.1 * up] }, finger: "R", eyes: "happy" }; }, ONCE),
  clip("point", 2, 6, (at) => { const out = during(at, 0, 1, 0.1), push = max(0, sin(at * FULL * 2)); return { ...raised("R", [16.5 + push, 22, 6 + push], out, [0, -1, 0]), head: { turn: [0, 0.25 * out, 0], shift: [out, 0, 0] }, finger: "R", mouth: at > 0.3 && at < 0.6 }; }, ONCE),
  clip("nod", 1.6, 8, (at) => { const down = (1 - cos(at * FULL * 2)) / 2; return { head: { turn: [down * 0.42, 0, 0] }, eyes: down > 0.8 ? "happy" : "open" }; }, ONCE),
  clip("shake-head", 1.6, 8, (at) => { const s = sin(at * FULL * 2) * during(at, 0, 1, 0.1); return { head: { turn: [0.05, s * 0.55, 0], shift: [s * 2.4, 0, 0] }, eyes: "closed" }; }, ONCE),
  clip("talk", 2.4, 6, (at) => { const s = sin(at * FULL), d = sin(at * FULL * 2); return { ...armTo("R", [12 + s * 1.5, 16 + d * 1.5, 6]), ...armTo("L", [10.5, 13.5 - s * 1.5, 5]), head: { turn: [0.08 + d * 0.08, 0, s * 0.05] }, mouth: speaks(at) }; }, { ...ON, carried: "stays" }),
  clip("listen", 3.2, 4, (at) => { const lean = 0.5 - cos(at * FULL) / 2; return { ...handTo("R", [14, 25, 2.5], [-0.35, 1, 0]), head: { turn: [0.06 + lean * 0.14, 0, -0.14] } }; }, ON),
  clip("present", 3.2, 8, (at) => { const s = sin(at * FULL), d = sin(at * FULL * 2); return { ...armTo("R", [17 + s, 22 + d * 1.5, 5], [0, -1, 0]), ...armTo("L", [8 + d * 1.5, 14.5 - s, 6.5]), head: { turn: [0, s * 0.12, 0], shift: [s, 0, 0] }, eyes: at > 0.85 ? "happy" : "open", mouth: speaks(at) }; }, ON),
] as const;
