import { hexRgb as rgb } from "../../voxelArt/artColour.js";
import type { FigurePart } from "../../figures/figure.js";
import { Clay, CUSHION, type PetView } from "../clay.js";
import { armParts } from "../petArms.js";
import { headParts } from "../petHead.js";
import type { PetLook } from "../petLook.js";
import type { PetJoint } from "../petPose.js";
import { paintTail } from "../petTail.js";
import { boxOf, neckPaint, paintBack, paintBody } from "../petTorso.js";
import type { PetShape } from "./shape.js";

const ORANGE = rgb("#f08a24"), BODY_MIDDLE = -1.5;
/** How far the head reaches beyond the breast. From the front it sits farther back, so that the feet are seen. */
const HEAD_AHEAD = { round: 2.4, side: 2.4, front: 1.6, back: 2.4 } as const;
/** From the side the feet stand one before the other, or a bird would balance on a tip. They are as broad as the body, so that both are seen. */
const STEP = 2.4;

/** An egg on two thin legs: everything with feathers that walks. */
export function bird(look: PetLook, view: PetView): PetShape {
  const { h: up = 3, w: thick = 1.6, c: legColour = ORANGE, foot = legColour } = look.legs ?? { h: 3 }, [w, h, l] = look.body!;
  const box = boxOf([w, h, l], up, BODY_MIDDLE), body = new Clay(view), { wide, deep } = body, parts: FigurePart<PetJoint>[] = [];
  const chin = Math.round(up + h * 0.62 + (look.head.up ?? 0)), front = box.front + HEAD_AHEAD[view] + (look.head.ahead ?? 0), neck = box.front - 3, shoulder = [w / 2 - 0.4, box.high - 2, BODY_MIDDLE + 1] as const;
  const flank = view === "side", hip = flank ? 0 : w / 4 + 0.3, half = flank ? w / 2 : 1.6, legZ = view === "back" ? box.back + 1.4 : -0.6;
  paintBody(body, box, look.coat, 2.6);
  if ((look.head.up ?? 0) > 2) { const { neck: r = 2 } = look.head; body.tube([[0, box.high - 3, box.front - 3, r + 0.6], [0, (box.high + chin) / 2, box.front - 1.6, r], [0, chin + 2, front - look.head.size[2] / 2, r]], neckPaint(look.coat)); }
  if (look.back) paintBack(body, box, look.back);
  parts.push(body.part("body"));
  for (const [name, side] of [["legBL", -1], ["legBR", 1]] as const) {
    const leg = new Clay(view), x = hip * side, z = legZ + (flank ? STEP * side : 0), shin = flank ? half : thick / 2;
    leg.solid([x - shin, 0, z - thick / 2], [x + shin, up + 2, z + thick / 2], CUSHION * 2, legColour).solid([x - half, 0, z - 1.4], [x + half, 1, z + (flank ? 2.4 : 3)], CUSHION, foot);
    parts.push(leg.part(name));
  }
  if (look.tail) { const tail = new Clay(view); paintTail(tail, box.low + h * 0.6, box.back + 1, look.tail); parts.push(tail.part("tail")); }
  if (look.arms) parts.push(...armParts(view, look.arms, shoulder, box.back));
  parts.push(...headParts(new Clay(view), look, chin, front));
  return {
    parts, up, reach: 0, skeleton: {
      body: { at: [0, up, 0], on: null }, head: { at: [0, chin + 1, deep(neck)], on: "body" }, tail: { at: [0, box.low + h * 0.6, deep(box.back + 1)], on: "body" },
      armL: { at: [-wide(shoulder[0]), shoulder[1], deep(shoulder[2])], on: "body" }, armR: { at: [wide(shoulder[0]), shoulder[1], deep(shoulder[2])], on: "body" },
      legBL: { at: [-wide(hip), up + 1, deep(legZ)], on: "body" }, legBR: { at: [wide(hip), up + 1, deep(legZ)], on: "body" },
    },
  };
}
