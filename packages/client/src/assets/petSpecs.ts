import type { Box } from "./boxModels/boxModelTypes";
import type { AvatarBone, AvatarBox } from "./heroAvatars";
import { petSpeciesDetails } from "./petSpeciesDetails";

// The boxes the pets are built from, without Three.js: the thread that builds models reads this file too.

type Vec3 = readonly [number, number, number];
/** Pets face +Z (the world's forward); sizes are metres. */
export type PetSpec = { boxes: AvatarBox[]; pivots: Partial<Record<AvatarBone, Vec3>>; kind: "quadruped" | "biped" | "floater" };

const EYE = "#1d1d24";

// Pets: one generator per body plan, coloured by the animal's name.
const PET_COLOURS: readonly [RegExp, string, string][] = [
  [/panda|blacksheep|holstein|spotted|zebra|penguin|skull|orca/, "#f2f2f0", "#1d1d24"],
  [/cat|fox|tiger|red|carnotaurus|corgi|squirrel/, "#e8742a", "#f2f2f0"],
  [/dog|beaver|deer|doe|hare|bunny|marmot|calf|bull|rat|monkey|koala|hedgehog|owl|kiwi|goat|lamb|sheep/, "#a8754a", "#f1dcc0"],
  [/pig|piglet|flamingo|hog/, "#f2a6b4", "#e07a8f"],
  [/lion|giraffe|chick|bee|duck|yellow|rooster|toucan|bluetang/, "#f2c14e", "#2b2f36"],
  [/elephant|hippo|rhino|polar|seal|whale|shark|ghost|yeti|goose|pelican|eagle/, "#9aa3ad", "#f2f2f0"],
  [/frog|cactus|alien|demon|dino|ankylo|oviraptor|pachy|plesio|ptero|spino|stego|trex|tricer|caterpillar|tree|cthulhu|minion|green/, "#5fae5a", "#2f6b3a"],
  [/fish|jelly|fugu|anglerfish|crab|blue|parrot|macaw|peacock|hummingbird|platypus|cyclops|mushroom|bat/, "#3f9ad1", "#e04f5f"],
];
function petPlan(id: string): "quadruped" | "biped" | "floater" {
  if (/fish|shark|whale|jelly|fugu|bluetang|ghost|bee|bat|ptero|plesio|cthulhu|skull|mushroom/.test(id)) return "floater";
  if (/bird|chick|parrot|penguin|duck|owl|goose|rooster|eagle|flamingo|kiwi|macaw|peacock|pelican|toucan|hummingbird|chicken|minion|alien|cyclops|yeti|demon|trex|oviraptor|carnotaurus|spino|tree|cactus/.test(id)) return "biped";
  return "quadruped";
}

function petSpec(id: string): PetSpec {
  const [, main, accent] = PET_COLOURS.find(([pattern]) => pattern.test(id)) ?? [/./, "#c98d60", "#f1dcc0"];
  const kind = petPlan(id);
  const b: AvatarBox[] = [];
  const eyes = (y: number, z: number, spread: number) => b.push([-spread, y, z, 0.04, 0.04, 0.01, EYE, "body"], [spread, y, z, 0.04, 0.04, 0.01, EYE, "body"]);
  if (kind === "quadruped") {
    const big = /elephant|rhino|hippo|bull|cow|giraffe|lion|tiger|polar|ankylo|stego|tricer/.test(id) ? 1.3 : 1;
    const s = (v: number) => v * big;
    for (const [x, z, leg] of [[-1, 1, "legFL"], [1, 1, "legFR"], [-1, -1, "legBL"], [1, -1, "legBR"]] as const) b.push([x * s(0.09), 0, z * s(0.13), s(0.07), s(0.14), s(0.07), main, leg]);
    b.push([0, s(0.14), 0, s(0.26), s(0.16), s(0.38), main, "body"], [0, s(0.15), s(0.02), s(0.2), s(0.06), s(0.3), accent, "body"]);
    const neck = /giraffe/.test(id) ? s(0.32) : 0;
    b.push([0, s(0.22) + neck, s(0.24), s(0.2), s(0.18), s(0.18), main, "body"], [0, s(0.24) + neck, s(0.335), s(0.1), s(0.07), s(0.04), accent, "body"]);
    b.push([-s(0.07), s(0.4) + neck, s(0.22), s(0.05), s(0.06), s(0.04), main, "body"], [s(0.07), s(0.4) + neck, s(0.22), s(0.05), s(0.06), s(0.04), main, "body"]);
    eyes(s(0.32) + neck, s(0.331), s(0.05));
    b.push([0, s(0.24), -s(0.22), s(0.05), s(0.05), s(0.1), main, "tail"]);
    b.push(...petSpeciesDetails(id, kind, main, accent, big));
    return { boxes: b, kind, pivots: { legFL: [-s(0.09), s(0.14), s(0.13)], legFR: [s(0.09), s(0.14), s(0.13)], legBL: [-s(0.09), s(0.14), -s(0.13)], legBR: [s(0.09), s(0.14), -s(0.13)], tail: [0, s(0.26), -s(0.18)] } };
  }
  if (kind === "biped") {
    for (const [x, leg] of [[-1, "legL"], [1, "legR"]] as const) b.push([x * 0.06, 0, 0.02, 0.05, 0.12, 0.08, accent, leg]);
    b.push([0, 0.12, 0, 0.24, 0.26, 0.24, main, "body"], [0, 0.14, 0.115, 0.16, 0.16, 0.02, accent, "body"]);
    b.push([-0.13, 0.18, 0, 0.03, 0.14, 0.16, main, "armL"], [0.13, 0.18, 0, 0.03, 0.14, 0.16, main, "armR"]);
    b.push([0, 0.38, 0.02, 0.2, 0.16, 0.2, main, "body"], [0, 0.42, 0.13, 0.06, 0.04, 0.06, "#f2a33a", "body"]);
    eyes(0.47, 0.121, 0.05);
    b.push(...petSpeciesDetails(id, kind, main, accent));
    return { boxes: b, kind, pivots: { legL: [-0.06, 0.12, 0.02], legR: [0.06, 0.12, 0.02], armL: [-0.13, 0.3, 0], armR: [0.13, 0.3, 0] } };
  }
  // Floaters hover above the ground and only bob and wag their tail.
  b.push([0, 0.18, 0, 0.24, 0.2, 0.34, main, "body"], [0, 0.18, 0.06, 0.18, 0.08, 0.2, accent, "body"]);
  b.push([-0.15, 0.26, 0, 0.08, 0.02, 0.14, accent, "armL"], [0.15, 0.26, 0, 0.08, 0.02, 0.14, accent, "armR"]);
  eyes(0.3, 0.171, 0.06);
  b.push([0, 0.2, -0.22, 0.04, 0.14, 0.1, accent, "tail"]);
  b.push(...petSpeciesDetails(id, kind, main, accent));
  return { boxes: b, kind, pivots: { armL: [-0.11, 0.27, 0], armR: [0.11, 0.27, 0], tail: [0, 0.27, -0.17] } };
}

const specs = new Map<string, PetSpec>();
export function petSpecOf(id: string): PetSpec {
  let spec = specs.get(id);
  if (!spec) specs.set(id, spec = petSpec(id));
  return spec;
}

/** The pet as plain boxes, for thumbnails (same Box format as the other box models). */
export const petBoxes = (id: string): Box[] => petSpecOf(id).boxes.map(([x, y, z, w, h, d, c]) => [x, y, z, w, h, d, c]);
