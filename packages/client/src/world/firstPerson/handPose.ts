import type { PersonActivity } from "@gammyverse/shared";

// Where the two hands are, seen through one's own eyes: metres to the right, up and forward of the eyes.

/** `lift` 0 lets the arm hang, 90 points it forward, 180 holds the hand up. `turn` moves the elbow outwards, `tilt` leans the hand to the side. In degrees. */
export type HandPlace = { x: number; y: number; z: number; lift: number; turn: number; tilt: number };
export type HandPair = { left: HandPlace; right: HandPlace };
/** What the hands follow: the activity of the own person, with gestures and things as far as the world knows them. */
export type HandsActivity = Pick<PersonActivity, "motion" | "stride" | "working" | "handRaised" | "dancing" | "thing"> & { gesture?: { id: string; elapsedS: number }; holding?: boolean };

/** Hands at rest look out of the lower edge, wide apart, so that they never cover what one looks at. */
const REST: HandPlace = { x: 0.53, y: -0.6, z: -1.04, lift: 112, turn: 16, tilt: 0 };
const WIDE_ENOUGH = 1.5, BREATH_M = 0.003, BREATHS_PER_S = 0.22, STEP_UP_M = 0.008, STEP_FORWARD_M = 0.026, TAPS_PER_S = 2.6, TAP_M = 0.014;
const wave = (t: number) => Math.sin(t * Math.PI * 2);
/** 0 at both ends, 1 in the middle, with a rest in the middle. */
const reach = (t: number) => { const share = Math.min(1, Math.max(0, Math.min(t, 1 - t) * 3.2)); return share * share * (3 - 2 * share); };
const mirror = (place: HandPlace): HandPlace => ({ ...place, x: -place.x, turn: -place.turn, tilt: -place.tilt });
const both = (right: HandPlace): HandPair => ({ left: mirror(right), right });
const place = (change: Partial<HandPlace>): HandPlace => ({ ...REST, ...change });

type Move = (seconds: number, rest: HandPair) => HandPair;
const lifted = (rest: HandPair, to: Partial<HandPlace>, share: number): HandPair => ({ left: rest.left, right: mix(rest.right, place(to), share) });
/** From the hand to the mouth and back. */
const toMouth: Move = (t, rest) => lifted(rest, { x: 0.07, y: -0.17, z: -0.34, lift: 140, turn: 34 }, reach((t / 2.6) % 1));
const MOVES: Readonly<Record<string, Move>> = {
  wave: (t, rest) => ({ left: rest.left, right: place({ x: 0.5, y: -0.17, z: -0.9, lift: 168, turn: 6, tilt: wave(t * 1.5) * 20 }) }),
  point: (_t, rest) => ({ left: rest.left, right: place({ x: 0.24, y: -0.27, z: -0.86, lift: 104, turn: 12 }) }),
  "thumbs-up": (_t, rest) => ({ left: rest.left, right: place({ x: 0.38, y: -0.23, z: -0.86, lift: 130, turn: 18, tilt: 12 }) }),
  drink: toMouth, eat: toMouth,
  wai: () => both(place({ x: 0.052, y: -0.16, z: -0.44, lift: 152, turn: 38 })),
  clap: (t) => both(place({ x: 0.05 + Math.abs(wave(t * 1.2)) * 0.09, y: -0.17, z: -0.46, lift: 135, turn: 34 })),
  cheer: (t) => both(place({ x: 0.5, y: -0.16 + wave(t * 1.2) * 0.03, z: -0.9, lift: 172, turn: 4 })),
  read: () => both(place({ x: 0.13, y: -0.2, z: -0.46, lift: 122, turn: 24 })),
  photograph: () => both(place({ x: 0.11, y: -0.12, z: -0.4, lift: 138, turn: 30 })),
  dance: (t) => ({ left: mirror(place({ x: 0.44, y: -0.25 + wave(t * 0.9) * 0.05, z: -0.86, lift: 150, tilt: wave(t * 0.9) * 10 })), right: place({ x: 0.44, y: -0.25 - wave(t * 0.9) * 0.05, z: -0.86, lift: 150, tilt: -wave(t * 0.9) * 10 }) }),
};

export function mix(a: HandPlace, b: HandPlace, t: number): HandPlace {
  const at = (from: number, to: number) => from + (to - from) * t;
  return { x: at(a.x, b.x), y: at(a.y, b.y), z: at(a.z, b.z), lift: at(a.lift, b.lift), turn: at(a.turn, b.turn), tilt: at(a.tilt, b.tilt) };
}
export const mixHands = (a: HandPair, b: HandPair, t: number): HandPair => ({ left: mix(a.left, b.left, t), right: mix(a.right, b.right, t) });

/** Hands beside the work: small moves, no moves at all for people who asked for less motion. */
function atRest(activity: HandsActivity, seconds: number, still: boolean): HandPair {
  const walking = !still && (activity.motion === "walk" || activity.motion === "run"), swing = walking ? wave(activity.stride ?? 0) : 0, breath = still || walking ? 0 : wave(seconds * BREATHS_PER_S) * BREATH_M;
  const moved = (side: number, extra: Partial<HandPlace> = {}) => { const base = place(extra); return { ...base, y: base.y + breath + Math.abs(swing) * STEP_UP_M, z: base.z + swing * side * STEP_FORWARD_M }; };
  return { left: mirror(moved(-1)), right: moved(1, activity.holding ? { x: 0.32, y: -0.33, lift: 104 } : {}) };
}

export function handPair(activity: HandsActivity, seconds: number, still = false): HandPair {
  const rest = atRest(activity, seconds, still), clock = still ? 0.25 : seconds;
  const move = activity.gesture && MOVES[activity.gesture.id];
  if (move) return move(still ? 1.3 : activity.gesture!.elapsedS, rest);
  if (activity.handRaised) return { left: rest.left, right: place({ x: 0.52, y: -0.16 + (still ? 0 : wave(clock * 0.3) * 0.006), z: -0.9, lift: 174, turn: 4 }) };
  if (activity.dancing) return MOVES.dance!(clock, rest);
  if (activity.working && !activity.holding) {
    const tap = (shift: number) => (still ? 0 : Math.max(0, wave(clock * TAPS_PER_S + shift)) * TAP_M);
    const typing = (shift: number) => place({ x: 0.29, y: -0.385 + tap(shift), z: -0.72, lift: 108, turn: 24 });
    return { left: mirror(typing(0.5)), right: typing(0) };
  }
  return rest;
}

/** On a narrow screen the hands move together, so both stay in the picture. */
export function fitHands(pair: HandPair, aspect: number): HandPair {
  // A little farther away as well, so that they stay small beside the picture.
  const share = Math.min(1, aspect / WIDE_ENOUGH), away = 1 + (1 - share) * 0.45, fit = (hand: HandPlace) => ({ ...hand, x: hand.x * share * away, y: hand.y * away, z: hand.z * away });
  return share === 1 ? pair : { left: fit(pair.left), right: fit(pair.right) };
}
