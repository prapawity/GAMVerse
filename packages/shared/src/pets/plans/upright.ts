import { toneRgb as tone } from "../../voxelArt/artColour.js";
import type { FigurePart } from "../../figures/figure.js";
import { Clay, CUSHION, type PetView } from "../clay.js";
import { armParts } from "../petArms.js";
import { headParts } from "../petHead.js";
import type { PetLook } from "../petLook.js";
import type { PetJoint } from "../petPose.js";
import { boxOf, paintBack, paintBody, paintTail } from "../petTorso.js";
import type { PetShape } from "./shape.js";

type Build = { middle: number; chin: number; ahead: Record<PetView, number>; legForward: number };
/** Dinosaurs lean forward over strong legs, a long tail behind them. */
export const dino = (look: PetLook, view: PetView) => upright(look, view, { middle: -2, chin: 0.62, ahead: { round: 5, side: 5, front: 2.4 }, legForward: 0 });
/** Little monsters stand straight like small people. */
export const imp = (look: PetLook, view: PetView) => upright(look, view, { middle: 0, chin: 0.76, ahead: { round: 2.6, side: 2.6, front: 1.8 }, legForward: 0.4 });

function upright(look: PetLook, view: PetView, build: Build): PetShape {
  const { h: up = 3, w: thick = 3.4, c: legColour = look.coat.main, foot = tone(legColour, 0.8) } = look.legs ?? { h: 3 }, box = boxOf(look.body!, up, build.middle), [w, h] = look.body!, body = new Clay(view), { wide, deep } = body, parts: FigurePart<PetJoint>[] = [];
  const chin = Math.round(up + h * build.chin + (look.head.up ?? 0)), front = box.front + build.ahead[view] + (look.head.ahead ?? 0), hip = w / 2 - thick / 2 + 0.2, legZ = build.middle + build.legForward, shoulder = [w / 2 - 0.4, box.high - 1.6, build.middle + (look.plan === "dino" ? 3 : 0.6)] as const, tailY = up + h * 0.4;
  paintBody(body, box, look.coat, view === "round" ? 3 : 4);
  if (look.back) paintBack(body, box, look.back);
  parts.push(body.part("body"));
  for (const [name, side] of [["legBL", -1], ["legBR", 1]] as const) {
    const leg = new Clay(view), x = hip * side;
    leg.solid([x - thick / 2, 0, legZ - thick / 2], [x + thick / 2, up + 2.6, legZ + thick / 2], CUSHION * 1.5, legColour).solid([x - thick / 2, 0, legZ - thick / 2], [x + thick / 2, 1.6, legZ + thick / 2 + 1.6], CUSHION * 1.5, foot);
    parts.push(leg.part(name));
  }
  if (look.tail) { const tail = new Clay(view); paintTail(tail, tailY + 1, box.back + 1, look.tail); parts.push(tail.part("tail")); }
  if (look.arms) parts.push(...armParts(view, look.arms, shoulder));
  parts.push(...headParts(new Clay(view), look, chin, front));
  return {
    parts, up, reach: 0, skeleton: {
      body: { at: [0, up, deep(build.middle)], on: null }, head: { at: [0, chin + 2, deep(box.front - 2)], on: "body" }, tail: { at: [0, tailY, deep(box.back + 1.6)], on: "body" },
      armL: { at: [-wide(shoulder[0]), shoulder[1], deep(shoulder[2])], on: "body" }, armR: { at: [wide(shoulder[0]), shoulder[1], deep(shoulder[2])], on: "body" },
      legBL: { at: [-wide(hip), up + 1, deep(legZ)], on: "body" }, legBR: { at: [wide(hip), up + 1, deep(legZ)], on: "body" },
    },
  };
}
