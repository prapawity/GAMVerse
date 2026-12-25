import type { Rgb } from "../voxelArt/artColour.js";
import type { Vec3 } from "../figures/placement.js";

export const PET_PLANS = ["fourLegs", "bird", "fish", "flyer", "crawler", "dino", "imp", "blob"] as const;
export type PetPlan = (typeof PET_PLANS)[number];

/** A patch of colour on a part: middle and reach as shares of the part, -1..1 from left, bottom and back. On both sides unless `one`. */
export type Mark = { at: Vec3; r: Vec3; c: Rgb; one?: true };
/** Bands around the body from nose to tail (or up the body): colour, how many, and which share of each is coloured. */
export type Stripes = { c: Rgb; count: number; share: number; up?: true; /** Only this far down from the back, 0..2. */ reach?: number };
export type Coat = { main: Rgb; belly?: Rgb; marks?: readonly Mark[]; stripes?: Stripes; wool?: true };

export type EyeStyle = "big" | "small" | "tall" | "bead" | "frog" | "one" | "hollow" | "glow" | "owl";
export type PetEyesLook = { style?: EyeStyle; /** Gap from the middle to the eye, and height above the chin. */ at: readonly [x: number, y: number]; colour?: Rgb; /** How far behind the front the eye lies when seen from the side. */ back?: number; /** False when a dark patch around the eye is part of the face. */ rim?: false };
export type Muzzle = {
  size: Vec3; y: number; c: Rgb;
  nose?: { c: Rgb; w: number; h: number }; nostrils?: Rgb; mouth?: Rgb; tusks?: Rgb; beard?: Rgb; trunk?: Rgb;
  /** The flat end of a pig's snout. */
  disc?: Rgb;
};
export type Beak = { kind: "cone" | "flat" | "bill" | "hook" | "huge" | "pouch" | "needle" | "bent"; y: number; c: Rgb; /** Its end; of a pelican the skin that hangs below it. */ tip?: Rgb; /** The red skin under the beak of a hen. */ wattle?: Rgb };
export type Ears = { kind: "point" | "round" | "long" | "flop" | "side" | "fan" | "fold" | "tuft" | "fin"; c: Rgb; inner?: Rgb; tip?: Rgb; size?: number };
export type Horns = { kind: "bull" | "wide" | "goat" | "antlers" | "stub" | "devil" | "nose" | "brow" | "one" | "studs"; c: Rgb; tip?: Rgb };
export type Crown = { kind: "mane" | "frill" | "fringe" | "tuft" | "comb" | "crest" | "sweep" | "bone" | "feelers" | "leaf" | "sprout" | "acorn" | "ridge" | "bristles" | "cap" | "lamp" | "wool" | "leaves" | "dome" | "flame" | "flower" | "stalks" | "beardlets" | "spout" | "spikes" | "crystals" | "geode" | "buckteeth" | "fangs" | "studs" | "stalk" | "lumps" | "moss" | "fern" | "drop"; c: Rgb; c2?: Rgb };
export type Tail = { kind: "stub" | "long" | "bushy" | "tuft" | "curl" | "flat" | "puff" | "thick" | "club" | "arrow" | "squirrel" | "feathers" | "plume" | "eyes" | "ringed" | "fish" | "shark" | "fluke" | "sting" | "spiked" | "monkey"; c: Rgb; c2?: Rgb; /** 1 is the usual size; for bushy tails. */ size?: number };
export type Back = { kind: "plates" | "sail" | "shell" | "quills" | "ridge" | "fin" | "batwings" | "sailfin" | "hump"; c: Rgb; c2?: Rgb };

export type Arms = { kind: "wing" | "bat" | "feather" | "clear" | "arm" | "fin" | "claw" | "tiny" | "paws" | "nut" | "branch" | "flipper" | "stone"; c: Rgb; tip?: Rgb; size?: number };

export type PetHeadLook = {
  size: Vec3; /** Rounding of a head that is no dome: slimes, ghosts, fish. */ round?: number; coat?: Coat;
  /** Moves the head up and ahead of its usual place. */
  up?: number; ahead?: number; /** Half the thickness of a long neck. */ neck?: number;
  eyes: PetEyesLook; muzzle?: Muzzle; beak?: Beak; ears?: Ears; horns?: Horns; crowns?: readonly Crown[]; cheeks?: Rgb | false;
};
export type PetLook = {
  plan: PetPlan;
  coat: Coat;
  head: PetHeadLook;
  /** Width, height and length of the body without head and legs. Fish and blobs are all head and have none. */
  body?: Vec3;
  legs?: { h: number; w?: number; c?: Rgb; foot?: Rgb; /** "frog": folded hind legs with long feet. */ kind?: "paw" | "flipper" | "frog" };
  arms?: Arms;
  tail?: Tail; back?: Back;
  /** What a round pet stands on or trails below its face. */
  hem?: { kind: "drip" | "puddle" | "strings" | "stem" | "jaw" | "feet"; h: number; c: Rgb; c2?: Rgb };
  /** Cubes between the floor and somebody who floats. */
  hover?: number;
};
