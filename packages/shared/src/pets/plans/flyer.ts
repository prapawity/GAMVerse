import type { FigurePart } from "../../figures/figure.js";
import { Clay, CUSHION, type PetView } from "../clay.js";
import { armParts } from "../petArms.js";
import { headParts } from "../petHead.js";
import type { Coat, PetLook } from "../petLook.js";
import type { PetJoint } from "../petPose.js";
import { paintTail } from "../petTail.js";
import { boxOf, paintBack, paintBody } from "../petTorso.js";
import type { PetShape } from "./shape.js";

const BODY_MIDDLE = -2, HEAD_AHEAD = { round: 5, side: 5, front: 2, back: 4 } as const;
/** Seen from the front the body hangs below the head, so that its belly and its bands are seen. */
const HEAD_HIGH = { round: 0.4, side: 0.4, front: 0.75, back: 0.6 } as const;

/** Bees, bats and the like: they hang in the air between their wings and come down to rest. */
export function flyer(look: PetLook, view: PetView): PetShape {
  const { hover = 5 } = look, coat = view === "front" || view === "back" ? banded(look.coat) : look.coat, box = boxOf(look.body!, hover, BODY_MIDDLE), [w, h] = look.body!, body = new Clay(view), { wide, deep } = body, parts: FigurePart<PetJoint>[] = [];
  const chin = Math.round(hover + h * HEAD_HIGH[view] + (look.head.up ?? 0)), front = box.front + HEAD_AHEAD[view] + (look.head.ahead ?? 0), shoulder = [w / 2 - 1.4, box.high - 1.4, BODY_MIDDLE + 0.6] as const, legs = look.legs;
  paintBody(body, box, coat, 2.6);
  if (look.back) paintBack(body, box, look.back);
  if (legs) for (const z of [box.front - 2, box.back + 3]) body.pair([1, hover - legs.h, z - 1], [3, hover + 2, z + 1], CUSHION, legs.c ?? look.coat.main);
  parts.push(body.part("body"));
  if (look.tail) { const tail = new Clay(view); paintTail(tail, box.low + h * 0.5, box.back + 0.6, look.tail); parts.push(tail.part("tail")); }
  if (look.arms) parts.push(...armParts(view, look.arms, shoulder, box.back));
  parts.push(...headParts(new Clay(view), look, chin, front));
  return {
    parts, up: hover - (legs?.h ?? 0), reach: 0, skeleton: {
      body: { at: [0, hover + 2, 0], on: null }, head: { at: [0, chin + 2, deep(box.front - 1)], on: "body" }, tail: { at: [0, box.low + h * 0.5, deep(box.back + 1)], on: "body" },
      armL: { at: [-wide(shoulder[0]), shoulder[1], deep(shoulder[2])], on: "body" }, armR: { at: [wide(shoulder[0]), shoulder[1], deep(shoulder[2])], on: "body" },
    },
  };
}
/** Bands around a body that points at the viewer would be hidden behind each other: there they lie across it. */
const banded = (coat: Coat): Coat => (coat.stripes ? { ...coat, stripes: { ...coat.stripes, up: true } } : coat);
