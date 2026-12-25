import { armTo, armsTo, between, handsTo, handTo, PALM_REST } from "../armReach.js";
import { abs, clip, cos, during, FULL, sin } from "./clip.js";

const ONCE = { loop: false, upper: true, carried: "stays" } as const, ON = { upper: true, carried: "stays" } as const;

export const FEELINGS = [
  clip("think", 3.6, 4, (at) => ({ ...handTo("R", [5, 17.5, 8.5], [-0.2, 1, 0.1]), ...armTo("L", [-2.5, 13.5, 7], [1, -0.6, 0]), finger: "R", head: { turn: [0, 0, 0.08 + sin(at * FULL) * 0.08] }, eyes: at > 0.75 ? "closed" : "open" }), { ...ON, carried: "other-hand" }),
  clip("laugh", 1.6, 8, (at) => { const shake = abs(sin(at * FULL * 2)); return { ...armsTo([4, 13.5 + shake, 7], [1, -0.7, 0]), body: { shift: [0, shake * 1.2, 0] }, head: { turn: [-0.08, 0, sin(at * FULL) * 0.16] }, eyes: "happy", mouth: true }; }, ONCE),
  clip("sad", 4, 4, (at) => { const sigh = (1 - cos(at * FULL)) / 2; return { ...armsTo([8, 11.2 - sigh * 0.4, 2.5]), body: { shift: [0, -sigh * 0.6, 0], turn: [0.06, 0, 0] }, head: { turn: [0.3 + sigh * 0.1, 0, 0.06] }, eyes: "sad" }; }, ON),
  clip("surprised", 1.6, 6, (at) => { const up = during(at, 0, 1, 0.08), hop = Math.max(0, sin(at * FULL * 1.5)) * (at < 1 / 3 ? 1 : 0); return { body: { shift: [0, hop * 4, 0] }, ...handsTo(between(PALM_REST, [14, 22.5, 5], up), between([0, -1, 0], [0.15, 1, 0.1], up)), head: { turn: [-0.06, 0, 0] }, eyes: "wide", mouth: true }; }, ONCE),
  clip("stretch", 3, 6, (at) => { const up = during(at, 0, 1, 0.25), s = sin(at * FULL); return { ...handsTo(between(PALM_REST, [15, 31, 0], up), between([0, -1, 0], [-0.3, 1, 0], up)), farHand: true, body: { turn: [-0.04 * up, 0, s * 0.05] }, head: { turn: [-0.1 * up, 0, -s * 0.12] }, eyes: up > 0.5 ? "closed" : "open", mouth: up > 0.9 }; }, { ...ONCE, carried: "away" }),
  clip("yawn", 2.8, 6, (at) => { const up = during(at, 0, 1, 0.25); return { ...armTo("R", between(PALM_REST, [5, 20, 9], up), [0.6, -1, 0]), head: { turn: [-0.15 * up, 0, 0.1 * up] }, eyes: up > 0.4 ? "closed" : "open", mouth: up > 0.6 && at < 0.8 }; }, { ...ONCE, carried: "other-hand" }),
  clip("dance", 1.6, 8, (at) => { const a = at * FULL, s = sin(a), d = sin(a * 2); return { body: { shift: [s * 2, abs(d) * 1.5, 0], turn: [0, s * 0.35, s * 0.08] }, head: { turn: [0, -s * 0.2, -s * 0.12] }, armL: { turn: [-0.4, 0, -1.5 - d * 0.9] }, armR: { turn: [-0.4, 0, 1.5 - d * 0.9] }, foreL: { turn: [0, 0, -0.7] }, foreR: { turn: [0, 0, 0.7] }, legL: { turn: [-Math.max(0, s) * 0.5, 0, -0.1] }, legR: { turn: [-Math.max(0, -s) * 0.5, 0, 0.1] }, shinL: { turn: [Math.max(0, s) * 0.7, 0, 0] }, shinR: { turn: [Math.max(0, -s) * 0.7, 0, 0] }, eyes: "happy", mouth: abs(d) > 0.5 }; }, { carried: "stays" }),
] as const;
