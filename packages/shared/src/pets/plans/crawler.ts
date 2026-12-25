import { toneRgb as tone } from "../../voxelArt/artColour.js";
import type { FigurePart, Skeleton } from "../../figures/figure.js";
import { Clay, CUSHION, SOFT, type PetView } from "../clay.js";
import { armParts } from "../petArms.js";
import { headParts } from "../petHead.js";
import type { PetLook } from "../petLook.js";
import type { PetJoint } from "../petPose.js";
import { paintTail } from "../petTail.js";
import { boxOf, coatPaint, paintBack, paintBody } from "../petTorso.js";
import type { PetShape } from "./shape.js";

/** Close to the floor: crabs on many legs, seals on their belly, and caterpillars made of rings. */
export function crawler(look: PetLook, view: PetView): PetShape {
  if (look.arms?.kind === "claw") return crab(look, view);
  return look.arms ? seal(look, view) : caterpillar(look, view);
}

/** From the side a shell is a little shorter than it is wide. */
const SHELL_LONG = 0.85;
function crab(look: PetLook, view: PetView): PetShape {
  const { h: up, c = look.coat.main } = look.legs!, [w, h, deepest] = look.head.size, d = view === "side" ? w * SHELL_LONG : deepest, shell = new Clay(view), { wide, deep } = shell, front = d / 2 + 0.6, shoulder = [w / 2 - 1, up + h * 0.4, front - 3] as const, hip = w / 2 - 2;
  if (look.back) paintBack(shell, { x: w / 2, low: up, high: up + h, back: front - d, front }, look.back);
  const parts: FigurePart<PetJoint>[] = [...headParts(shell, { ...look, head: { ...look.head, size: [w, h, d] } }, up, front, "body"), ...armParts(view, look.arms!, shoulder)];
  // Two legs hang on every hip.
  for (const [name, side, z] of [["legFL", -1, 1.6], ["legFR", 1, 1.6], ["legBL", -1, -2.4], ["legBR", 1, -2.4]] as const) {
    const legs = new Clay(view);
    if (view === "side") { for (const step of [-1, 1]) legs.tube([[side * 5, up + 1, z * 1.3 + step * 1.6, 1], [side * 8.6, 0.6, z * 1.7 + step * 2, 0.8]], (t) => (t > 0.7 ? tone(c, 0.7) : c)); }
    else for (const step of [-1, 1]) legs.tube([[hip * side, up + 1, z + step, 1], [(hip + 3.6) * side, up + 1.4, z + step * 1.2, 0.9], [(hip + 5) * side, 0.5, z + step * 1.6, 0.7]], (t) => (t > 0.8 ? tone(c, 0.7) : c));
    parts.push(legs.part(name));
  }
  const at = (x: number, y: number, z: number) => ({ at: [wide(x), y, deep(z)] as const, on: "body" });
  return { parts, up, reach: 0, skeleton: { body: { at: [0, up + 1, 0], on: null }, armL: at(-shoulder[0], shoulder[1], shoulder[2]), armR: at(...shoulder), legFL: at(-hip, up + 1, 1.6), legFR: at(hip, up + 1, 1.6), legBL: at(-hip, up + 1, -2.4), legBR: at(hip, up + 1, -2.4) } };
}

function seal(look: PetLook, view: PetView): PetShape {
  const box = boxOf(look.body!, 0, -3), body = new Clay(view), { wide, deep } = body, parts: FigurePart<PetJoint>[] = [], chin = Math.round(look.body![1] * 0.62), front = box.front + (view === "front" ? 1.6 : view === "back" ? 3 : 4), shoulder = [box.x - 1, 3, box.front - 3] as const;
  paintBody(body, box, look.coat, 2.6);
  body.tube([[0, box.high - 3, box.front - 4, box.x - 0.6], [0, chin + 3, box.front - 3, box.x - 1.6]], look.coat.main);
  parts.push(body.part("body"));
  for (const [name, side] of [["armL", -1], ["armR", 1]] as const) { const arm = new Clay(view); arm.tube([[shoulder[0] * side, shoulder[1], shoulder[2], 1.4], [(shoulder[0] + 3) * side, 0.7, shoulder[2] + 0.6, 1.7, 0.8]], look.arms!.c); parts.push(arm.part(name)); }
  if (look.tail) { const tail = new Clay(view); paintTail(tail, 1.6, box.back + 1, look.tail); parts.push(tail.part("tail")); }
  parts.push(...headParts(new Clay(view), look, chin, front));
  const skeleton: Skeleton<string> = { body: { at: [0, 0, 0], on: null }, head: { at: [0, chin + 2, deep(box.front - 2)], on: "body" }, tail: { at: [0, 1.6, deep(box.back + 1)], on: "body" }, armL: { at: [-wide(shoulder[0]), shoulder[1], deep(shoulder[2])], on: "body" }, armR: { at: [wide(shoulder[0]), shoulder[1], deep(shoulder[2])], on: "body" } };
  return { parts, up: 0, reach: 0, skeleton };
}

const RINGS = ["ring1", "ring2", "ring3"] as const;
/** Seen from the front or behind, the rings lie one after the other up the picture, so they are drawn at nearly full length there. */
const STRETCH = 1.5;
function caterpillar(look: PetLook, view: PetView): PetShape {
  const [w, h, l] = look.body!, head = new Clay(view), { deep } = head, facing = view === "front" || view === "back", long = facing ? l * STRETCH : l, front = 10, first = front - look.head.size[2] + 2.4, foot = look.legs?.foot ?? tone(look.coat.main, 0.7), parts: FigurePart<PetJoint>[] = [], skeleton: Skeleton<string> = { body: { at: [0, 0, 0], on: null }, head: { at: [0, 2, 0], on: "body" } };
  RINGS.forEach((name, i) => {
    const ring = new Clay(view), shrink = i * 0.6, z = first - i * (long - 1), up = facing ? 0 : [1, 2, 0][i]!;
    for (const side of [-1, 1]) ring.solid([side * (w / 4) - 1.6, 0, z - long + 1.6], [side * (w / 4) + 1.6, 2 + up, z - 1], CUSHION, foot);
    ring.solid([-w / 2 + shrink, 1 + up, z - long], [w / 2 - shrink, 1 + up + h - shrink, z], SOFT, coatPaint(i & 1 ? { ...look.coat, main: look.coat.belly ?? look.coat.main, belly: look.coat.main } : look.coat));
    if (i === 2 && look.tail) ring.tube([[0, h - 1.4, z - long + 2, 0.9], [0, h + 2, z - long + 0.6, 0.7]], look.tail.c);
    parts.push(ring.part(name));
    skeleton[name] = { at: [0, 0, deep(z)], on: "body" };
  });
  parts.push(...headParts(head, look, 1, front));
  const stem = new Clay(view); stem.solid([-2, 0, front - 6], [2, 3, front - 3], CUSHION, foot); parts.unshift(stem.part("body"));
  return { parts, up: 0, reach: 0, skeleton };
}
