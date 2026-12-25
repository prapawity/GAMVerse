import type { FigurePart } from "../../figures/figure.js";
import { Clay, type PetView } from "../clay.js";
import { armParts } from "../petArms.js";
import { headParts } from "../petHead.js";
import type { PetLook } from "../petLook.js";
import type { PetJoint } from "../petPose.js";
import { paintTail } from "../petTail.js";
import { paintBack } from "../petTorso.js";
import type { PetShape } from "./shape.js";

/** Fish and whales are one big head with fins. They float through the office as if it were full of water. */
export function fish(look: PetLook, view: PetView): PetShape {
  const { hover = 4 } = look, [w, h, d] = look.head.size, front = d / 2 + 1, back = front - d, clay = new Clay(view), { wide, deep } = clay, middle = hover + h / 2, fins = [w / 2 - 0.6, hover + h * 0.36, 1.4] as const, parts: FigurePart<PetJoint>[] = [];
  if (look.back) paintBack(clay, { x: w / 2, low: hover, high: hover + h, back, front }, look.back);
  parts.push(...headParts(clay, look, hover, front, "body"));
  if (look.tail) { const tail = new Clay(view); paintTail(tail, middle, back, look.tail); parts.push(tail.part("tail")); }
  if (look.arms) parts.push(...armParts(view, look.arms, fins));
  return {
    parts, up: hover, reach: 0, skeleton: {
      body: { at: [0, middle, 0], on: null }, tail: { at: [0, middle, deep(back + 1)], on: "body" },
      armL: { at: [-wide(fins[0]), fins[1], deep(fins[2])], on: "body" }, armR: { at: [wide(fins[0]), fins[1], deep(fins[2])], on: "body" },
    },
  };
}
