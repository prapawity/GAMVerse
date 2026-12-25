import { armTo, between, handTo } from "../armReach.js";
import { HOLDS } from "../personHolds.js";
import { abs, clip, cos, during, FULL, max, PI, sin, speaks } from "./clip.js";

// What people do with the thing in their hand. The right hand starts where the thing is carried (personHolds.ts).

const ON = { upper: true } as const, FRONT = HOLDS.hand.palm;

export const DOINGS = [
  clip("drink", 3.2, 5, (at) => { const up = during(at, 0.15, 0.75, 0.18); return { ...armTo("R", between(FRONT, [1.5, 22.5, 9], up), [0.5, -1, 0]), head: { turn: [-up * 0.12, 0, 0] }, held: [-up * 0.55, 0, 0], eyes: up > 0.6 ? "closed" : "open" }; }, { ...ON, beats: [0, 0.2, 0.3, 0.6, 0.72] }),
  clip("eat", 2.4, 8, (at) => { const up = during(at, 0.05, 0.5, 0.16), chew = during(at, 0.45, 1, 0.1) * max(0, sin(at * FULL * 5)); return { ...armTo("R", between(FRONT, [2, 21.5, 9], up), [0.5, -1, 0]), head: { turn: [up * 0.12 + chew * 0.12, 0, 0] }, held: [-up * 0.2, 0, up * 0.2], eyes: at > 0.55 ? "happy" : "open", mouth: up > 0.3 }; }, ON),
  clip("read", 4.8, 6, (at) => { const turn = during(at, 0.62, 0.92, 0.1); return { ...armTo("L", [5.5, 14, 7.5]), ...armTo("R", [5.5 - turn * 5, 14, 7.5 + turn], [1, -0.6, 0]), head: { turn: [0.16, 0, 0], shift: [sin(at * FULL * 2) * 0.9, 0, 0] }, eyes: at > 0.62 && at < 0.7 ? "closed" : "open" }; }, ON),
  clip("phone-call", 3.2, 6, (at) => ({ ...handTo("R", [14, 22.5, -0.5], [-0.1, 1, 0]), ...armTo("L", [9, 13.5 + sin(at * FULL) * 1.5, 5]), head: { turn: [0.04, 0, -0.1 + sin(at * FULL) * 0.04] }, held: [-PI / 2, PI / 2, 0], mouth: speaks(at) }), ON),
  clip("write-board", 2.4, 6, (at) => { const s = sin(at * FULL), d = sin(at * FULL * 3); return { ...handTo("R", [13.5 + s * 2.2, 24.5 + d * 1.4, 10.5], [0.1, 1, 0.7]), head: { turn: [-0.05, s * 0.1, 0], shift: [0, 0, -1] } }; }, ON),
  clip("play-guitar", 1.6, 8, (at) => { const strum = sin(at * FULL * 2), s = sin(at * FULL); return { ...HOLDS.strum.arms("stand", 0), ...armTo("R", [6, 14 + strum * 2.2, 9.5], [1, -0.6, 0]), head: { turn: [abs(s) * 0.1, 0, s * 0.12] }, eyes: "happy", mouth: at > 0.5 }; }, ON),
  clip("sweep", 1.4, 6, (at) => { const s = sin(at * FULL); return { ...armTo("R", [8.5 + s * 2.5, 17, 6.5], [1, -0.6, 0]), ...armTo("L", [-4 - s * 2.5, 12.5, 8], [1, -0.6, 0]), body: { turn: [0.08, s * 0.12, 0] }, head: { turn: [0.12, 0, 0] }, held: [0, 0, PI - 0.45 + s * 0.16] }; }),
  clip("water-plants", 2.4, 6, (at) => { const pour = during(at, 0.1, 0.95, 0.15), s = sin(at * FULL); return { ...armTo("R", [9.5 + s, 14 + pour, 8]), head: { turn: [0.16 * pour, 0, 0] }, held: [pour * 0.45, 0, 0], inUse: pour > 0.5, eyes: pour > 0.8 ? "happy" : "open" }; }, ON),
  clip("photograph", 2, 6, (at) => { const up = during(at, 0, 1, 0.16); return { ...armTo("L", between(HOLDS.both.palm, [5, 19, 7.5], up)), ...armTo("R", between(HOLDS.both.palm, [5, 19, 7.5], up)), head: { turn: [0.1 * up, 0, 0] }, inUse: at > 0.5 && at < 0.66, eyes: "open", mouth: false }; }, { ...ON, loop: false }),
  clip("sing", 2.4, 8, (at) => { const s = sin(at * FULL), long = max(0, sin(at * FULL * 2)); return { ...armTo("R", [5.5, 15, 10], [0.6, -1, 0]), ...armTo("L", [13 + long * 2, 15 + long * 5, 4], [0.5, -1, 0]), body: { turn: [0, 0, s * 0.03] }, head: { turn: [-long * 0.1, 0, s * 0.14] }, eyes: long > 0.3 ? "closed" : "happy", mouth: long > 0.3 || cos(at * FULL * 4) > 0.5 }; }, ON),
] as const;
