import { mixRgb, toneRgb as tone } from "../../voxelArt/artColour.js";
import type { FigurePart, Skeleton } from "../../figures/figure.js";
import { armParts } from "../petArms.js";
import { Clay, CUSHION, SOFT, type PetView } from "../clay.js";
import { headParts } from "../petHead.js";
import type { PetLook } from "../petLook.js";
import type { PetJoint } from "../petPose.js";
import { paintTail } from "../petTail.js";
import { boxOf, neckPaint, paintBack, paintBody } from "../petTorso.js";
import type { PetShape } from "./shape.js";

/** The body lies a little behind the middle, because the head reaches far ahead. */
const BODY_MIDDLE = -2.5;
/** How far the head reaches beyond the breast. From the front it sits farther back, so that the feet are seen. */
const HEAD_AHEAD = { round: 6, side: 6, front: 2.6, back: 5 } as const;
/** Haunches are a little darker than the rump between them. */
const HAUNCH = 0.92;

export function fourLegs(look: PetLook, view: PetView): PetShape {
  const { h: up = 3, w: thick = 3, c: legColour = look.coat.main, foot = tone(legColour, 0.8), kind = "paw" } = look.legs ?? { h: 3 };
  const box = boxOf(look.body!, up, BODY_MIDDLE), parts: FigurePart<PetJoint>[] = [], body = new Clay(view), { wide, deep } = body;
  const chin = Math.round(up + look.body![1] * 0.55 + (look.head.up ?? 0)), front = box.front + HEAD_AHEAD[view] + (look.head.ahead ?? 0), neck = box.front - 2;
  paintBody(body, box, look.coat);
  if ((look.head.up ?? 0) > 2) { const { neck: r = 2.7 } = look.head; body.tube([[0, box.high - 2.4, box.front - 2.4, r + 0.3], [0, chin + 2, front - look.head.size[2] / 2, r - 0.3]], neckPaint(look.coat)); }
  if (look.back) paintBack(body, box, look.back);
  if (view === "back") body.tintPair([box.x * 0.42, up - 1, box.back - 1], [box.x + 1, up + look.body![1] * 0.72, box.back + 4], SOFT, (_p, _q, _r, x, y, z) => { const c = body.at(x, y, z); return c === null ? null : mixRgb(c, tone(c, HAUNCH), 1); });
  parts.push(body.part("body"));
  const hips = { x: box.x - thick / 2 - 0.2, y: up + 2, front: box.front - thick / 2 - 0.6, back: box.back + thick / 2 + 0.6 };
  for (const [name, side, z] of [["legFL", -1, hips.front], ["legFR", 1, hips.front], ["legBL", -1, hips.back], ["legBR", 1, hips.back]] as const) {
    const leg = new Clay(view), x = hips.x * side;
    if (kind === "flipper") leg.solid([x + side * 1 - 2.4, 0, z - 2], [x + side * 2.6 + 2.4, 2, z + 2.6], CUSHION, legColour);
    else if (kind === "frog") {
      // Folded: the knee stands beside the body, the long foot lies on the floor.
      if (z === hips.back) leg.solid([x + side * 1.4 - 2.4, 1, z - 2.6], [x + side * 1.4 + 2.4, up + 6.4, z + 3.6], SOFT, legColour);
      leg.solid([x + side * 1.4 - 2, 0, z - 1.4], [x + side * 1.4 + 2, 1.6, z + (z === hips.back ? 5 : 3)], CUSHION, foot);
      if (z === hips.front) leg.tube([[x, up + 3, z, 1.2], [x + side * 1.4, 1, z, 1.1]], legColour);
    } else leg.solid([x - thick / 2, 0, z - thick / 2], [x + thick / 2, up + 3, z + thick / 2], CUSHION * 2, legColour).solid([x - thick / 2, 0, z - thick / 2], [x + thick / 2, 1.6, z + thick / 2 + 1], CUSHION * 2, foot);
    parts.push(leg.part(name));
  }
  if (look.tail) { const tail = new Clay(view); paintTail(tail, box.high - 1.5, box.back, look.tail); parts.push(tail.part("tail")); }
  const wings = [2, box.high - 0.6, view === "back" ? box.back + 3 : box.front - 5] as const;
  if (look.arms) parts.push(...armParts(view, look.arms, wings));
  parts.push(...headParts(new Clay(view), look, chin, front));
  const skeleton: Skeleton<string> = {
    body: { at: [0, up + 1, deep(box.back + 3)], on: null }, head: { at: [0, chin + 2, deep(neck)], on: "body" }, tail: { at: [0, box.high - 1.5, deep(box.back + 1)], on: "body" },
    armL: { at: [-wide(wings[0]), wings[1], deep(wings[2])], on: "body" }, armR: { at: [wide(wings[0]), wings[1], deep(wings[2])], on: "body" },
    legFL: { at: [-wide(hips.x), hips.y, deep(hips.front)], on: "body" }, legFR: { at: [wide(hips.x), hips.y, deep(hips.front)], on: "body" },
    legBL: { at: [-wide(hips.x), hips.y, deep(hips.back)], on: "body" }, legBR: { at: [wide(hips.x), hips.y, deep(hips.back)], on: "body" },
  };
  return { skeleton, parts, up, reach: deep(hips.front) - deep(box.back + 3) };
}
