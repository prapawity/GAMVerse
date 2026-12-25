import { toneRgb as tone } from "../../voxelArt/artColour.js";
import type { FigurePart, Skeleton } from "../../figures/figure.js";
import { Clay, CUSHION, type PetView } from "../clay.js";
import { headParts } from "../petHead.js";
import type { PetLook } from "../petLook.js";
import type { PetJoint } from "../petPose.js";
import { boxOf, paintBack, paintBody, paintTail } from "../petTorso.js";
import type { PetShape } from "./shape.js";

/** The body lies a little behind the middle, because the head reaches far ahead. */
const BODY_MIDDLE = -2.5;
/** How far the head reaches beyond the breast. From the front it sits farther back, so that the feet are seen. */
const HEAD_AHEAD = { round: 6, side: 6, front: 2.6 } as const;

export function fourLegs(look: PetLook, view: PetView): PetShape {
  const { h: up = 3, w: thick = 3, c: legColour = look.coat.main, foot = tone(legColour, 0.8), kind = "paw" } = look.legs ?? { h: 3 };
  const box = boxOf(look.body!, up, BODY_MIDDLE), parts: FigurePart<PetJoint>[] = [], body = new Clay(view), { wide, deep } = body;
  const chin = Math.round(up + look.body![1] * 0.55 + (look.head.up ?? 0)), front = box.front + HEAD_AHEAD[view] + (look.head.ahead ?? 0), neck = box.front - 2;
  paintBody(body, box, look.coat);
  if ((look.head.up ?? 0) > 2) body.tube([[0, box.high - 2.4, box.front - 2.4, 3], [0, chin + 2, front - look.head.size[2] / 2, 2.4]], look.coat.main);
  if (look.back) paintBack(body, box, look.back);
  parts.push(body.part("body"));
  const hips = { x: box.x - thick / 2 - 0.2, y: up + 2, front: box.front - thick / 2 - 0.6, back: box.back + thick / 2 + 0.6 };
  for (const [name, side, z] of [["legFL", -1, hips.front], ["legFR", 1, hips.front], ["legBL", -1, hips.back], ["legBR", 1, hips.back]] as const) {
    const leg = new Clay(view), x = hips.x * side;
    if (kind === "flipper") leg.solid([x + side * 1 - 2.4, 0, z - 2], [x + side * 2.6 + 2.4, 2, z + 2.6], CUSHION, legColour);
    else leg.solid([x - thick / 2, 0, z - thick / 2], [x + thick / 2, up + 3, z + thick / 2], CUSHION * 2, legColour).solid([x - thick / 2, 0, z - thick / 2], [x + thick / 2, 1.6, z + thick / 2 + 1], CUSHION * 2, foot);
    parts.push(leg.part(name));
  }
  if (look.tail) { const tail = new Clay(view); paintTail(tail, box.high - 1.5, box.back, look.tail); parts.push(tail.part("tail")); }
  if (look.arms) parts.push(...wingsOnBack(look, view, box.high - 1, box.front - 5));
  parts.push(...headParts(new Clay(view), look, chin, front));
  const skeleton: Skeleton<string> = {
    body: { at: [0, up + 1, deep(box.back + 3)], on: null }, head: { at: [0, chin + 2, deep(neck)], on: "body" }, tail: { at: [0, box.high - 1.5, deep(box.back + 1)], on: "body" },
    armL: { at: [-wide(2), box.high - 1, deep(box.front - 5)], on: "body" }, armR: { at: [wide(2), box.high - 1, deep(box.front - 5)], on: "body" },
    legFL: { at: [-wide(hips.x), hips.y, deep(hips.front)], on: "body" }, legFR: { at: [wide(hips.x), hips.y, deep(hips.front)], on: "body" },
    legBL: { at: [-wide(hips.x), hips.y, deep(hips.back)], on: "body" }, legBR: { at: [wide(hips.x), hips.y, deep(hips.back)], on: "body" },
  };
  return { skeleton, parts, up, reach: deep(hips.front) - deep(box.back + 3) };
}

/** Small wings that stand up from the back. */
export function wingsOnBack(look: PetLook, view: PetView, y: number, z: number): FigurePart<PetJoint>[] {
  const { c, tip = tone(c, 0.82), size = 7 } = look.arms!;
  return ([["armL", -1], ["armR", 1]] as const).map(([name, side]) => {
    const wing = new Clay(view);
    for (let i = 0; i < 4; i += 1) wing.tube([[side * 2, y, z, 1], [side * (3 + size * (0.5 + i * 0.16)), y + size * (0.95 - i * 0.3), z - 1.4 - i * 0.7, 1.1]], (t) => (t > 0.76 ? tip : c));
    return wing.part(name);
  });
}
