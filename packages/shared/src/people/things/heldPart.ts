import type { Facing, FigurePart } from "../../figures/figure.js";
import type { Vec3 } from "../../figures/placement.js";
import type { ArtGrid } from "../../voxelArt/artGrid.js";
import { HOLDS } from "../personHolds.js";
import { flipped, lined, turned, turnedBox, type Block } from "../pictureBlock.js";
import { handThing, type HandThingId } from "./index.js";
import { drawnThing } from "./thingDrawings.js";
import type { HandThingShape, ThingModel } from "./thing.js";

/** A thing as a part of the figure, hanging on the palm. */
export type HeldPart = Omit<FigurePart<"held">, "only"> & Partial<Pick<HandThingShape, "written" | "shows">> & {
  /** Other models for the pictures: seen from the front and the back, and from the side. */
  front?: ThingModel; side?: ThingModel;
  /** From the right palm to the left one, when both hold it. */
  otherPalm?: number;
};

const parts = new Map<string, HeldPart>();
export function heldPart(id: HandThingId, inUse = false): HeldPart {
  const key = `${id}${inUse ? "!" : ""}`;
  let part = parts.get(key);
  if (!part) {
    const thing = handThing(id)!, working = inUse && thing.inUse !== undefined, { grid, grip } = (working ? thing.inUse! : thing.model)(), { hands, palm } = HOLDS[thing.hold];
    parts.set(key, part = { joint: "held", grid, corner: cornerOf(grip), written: thing.written, shows: thing.shows, ...drawnThing(id, inUse), ...(hands.length > 1 && { otherPalm: palm[0] * -2 }) });
  }
  return part;
}
const cornerOf = ([x, y, z]: Vec3): Vec3 => [-x, -y, -z];

/** A thing as the picture of one side needs it, and where the fingers lie over it. */
export type HeldView = { part: HeldPart; fingers: readonly { corner: Vec3; size: Vec3 }[] };
const views = new WeakMap<HeldPart, HeldView[]>();
export function heldInView(part: HeldPart, facing: Facing): HeldView {
  const known = views.get(part) ?? views.set(part, []).get(part)!;
  return known[facing] ??= prepared(part, facing);
}

/**
 * The thing as it lies in the picture: x to the right, z toward the viewer. Pictures cheat a little so that it is known
 * at a glance: a sign always shows its writing, a bag its broad side.
 */
function inPicture(part: HeldPart, facing: Facing): Block {
  const { shows, written, front, side } = part, sideways = facing % 2 === 1, own = sideways ? side : front, model: Block = own ? { grid: own.grid, corner: cornerOf(own.grip) } : part;
  // A drawing has its right end away from the body, or ahead of it.
  if (own) return facing > 1 && !written ? flipped(model) : model;
  if (shows === "side") return turned(model, sideways ? facing : facing + 1);
  if (shows === "front" || (shows === "front-aside" && facing !== 2)) return !written && facing > 1 ? flipped(model) : model;
  // Seen from the east the figure has exchanged its hands.
  return turned(facing === 1 ? flipped(model) : model, facing);
}
function prepared(part: HeldPart, facing: Facing): HeldView {
  const { grid, corner } = inPicture(part, facing), palms = part.otherPalm !== undefined && facing % 2 === 0 ? [0, part.otherPalm] : [0], back = -facing;
  return {
    part: { ...part, ...turned({ grid: lined(grid), corner }, back) },
    fingers: palms.flatMap((aside) => { const over = fingersOver(grid, aside - corner[0], -corner[1]); return over ? [turnedBox(over.from.map((v, i) => v + corner[i]!) as unknown as Vec3, over.size, back)] : []; }),
  };
}

const FINGERS_WIDE = 3, FINGERS_HIGH = 3, THIN = 4;
/** Fingers around a pole, or over the edge of something larger, at the point where the hand is. */
function fingersOver(grid: ArtGrid, gripX: number, gripY: number): { from: Vec3; size: Vec3 } | null {
  const y = Math.max(0, Math.round(gripY) - 1), at = Math.round(gripX - 0.5), depth = (x: number) => { let near = -1, far = -1; for (let z = 0; z < grid.nz; z += 1) if (grid.at(x, y + 1, z)) { if (far < 0) far = z; near = z; } return [far, near] as const; };
  let left = at, right = at;
  if (depth(at)[1] < 0) return null;
  while (at - left < THIN && depth(left - 1)[1] >= 0) left -= 1;
  while (right - at < THIN && depth(right + 1)[1] >= 0) right += 1;
  const thin = right - left < THIN, [far, near] = depth(at);
  return thin ? { from: [left - 1, y, far], size: [right - left + 3, FINGERS_HIGH, near - far + 2] } : { from: [Math.max(left, Math.min(at - 1, right - FINGERS_WIDE + 1)), y, near], size: [FINGERS_WIDE, FINGERS_HIGH, 2] };
}

/** A thing that was turned by a quarter tips over the same edge as before. */
export const tippedInView = (part: HeldPart, facing: Facing, held: Vec3 | undefined): Vec3 | undefined => (held && part.shows === "side" && facing % 2 === 0 ? [held[2], held[1], -held[0]] : held);
