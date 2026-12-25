import { toneRgb as tone } from "../../voxelArt/artColour.js";
import type { FigurePart } from "../../figures/figure.js";
import { Clay, CUSHION, SOFT, type PetView } from "../clay.js";
import { armParts } from "../petArms.js";
import { headParts } from "../petHead.js";
import type { PetLook } from "../petLook.js";
import type { PetJoint } from "../petPose.js";
import type { PetShape } from "./shape.js";

/** Round all over: ghosts, slimes, mushrooms, a skull, a jellyfish. The hem below the face moves on its own. */
export function blob(look: PetLook, view: PetView): PetShape {
  const { hover = 0, hem } = look, [w, h, d] = look.head.size, low = hover + (hem?.h ?? 0), front = d / 2, clay = new Clay(view), { wide, deep } = clay, parts: FigurePart<PetJoint>[] = [], arms = [w / 2 - 0.4, low + h * 0.42, 1] as const;
  if (hem) {
    const { kind, h: tall, c, c2 = tone(c, 0.86) } = hem, skirt = new Clay(view), r = w / 2;
    if (kind === "drip") for (let i = 0; i < 9; i += 1) { const a = (i / 9) * Math.PI * 2, x = Math.sin(a) * (r - 1.6), z = Math.cos(a) * (d / 2 - 1.6); skirt.tube([[x, low + 2, z, 1.8], [x * 0.96, hover + (i & 1 ? 1.8 : 0.6), z, 1.1]], i & 1 ? c2 : c); }
    if (kind === "puddle") skirt.solid([-r - 1.4, 0, -d / 2 - 1.2], [r + 1.4, tall + 3, d / 2 + 1.2], SOFT, (_p, q) => (q < -0.4 ? c2 : c));
    if (kind === "strings") for (const [i, x] of [-4, -2, 0, 2, 4].entries()) for (const z of i & 1 ? [-1.6, 2] : [0]) skirt.tube([[x, low + 1.6, z, 1.1], [x * 1.1 + (i & 1 ? 1 : -1), low - tall * 0.5, z, 0.9], [x * 1.2, hover + (i & 1 ? 1.4 : 0.2), z, 0.7]], i & 1 ? c2 : c);
    if (kind === "stem") skirt.solid([-r + 1.4, 0, -d / 2 + 1.4], [r - 1.4, tall + 3, d / 2 - 1.4], CUSHION, c).pair([1, 0, 1], [r - 1.6, 1.6, d / 2 + 0.4], CUSHION, c2);
    if (kind === "jaw") skirt.solid([-r + 2, hover, -d / 2 + 4], [r - 2, low + 1.4, d / 2 - 1], CUSHION, (p, q, z) => (z > 0.6 && q > 0 && Math.round((p + 1) * 4) % 2 === 0 ? c2 : c));
    parts.push(skirt.part("ring1"));
  }
  parts.push(...headParts(clay, look, low, front, "body"));
  if (look.arms) parts.push(...armParts(view, look.arms, arms));
  return {
    parts, up: hover, reach: 0, skeleton: {
      body: { at: [0, low, 0], on: null }, ring1: { at: [0, low, 0], on: null },
      armL: { at: [-wide(arms[0]), arms[1], deep(arms[2])], on: "body" }, armR: { at: [wide(arms[0]), arms[1], deep(arms[2])], on: "body" },
    },
  };
}
