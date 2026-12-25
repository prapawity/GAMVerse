import type { Facing, FigurePart } from "../../figures/figure.js";
import type { Vec3 } from "../../figures/placement.js";
import { ArtGrid, LINED } from "../../voxelArt/artGrid.js";
import { HOLDS, type Hold } from "../personHolds.js";
import { handThing, type HandThingId } from "./index.js";
import type { HandThingShape } from "./thing.js";

/** A thing as a part of the figure, hanging on the palm. */
export type HeldPart = FigurePart<"held"> & Partial<Pick<HandThingShape, "written" | "shows">> & { /** In pictures from the side it is in the hand away from the viewer. */ farHand?: boolean };

const parts = new Map<string, HeldPart>();
export function heldPart(id: HandThingId, inUse = false): HeldPart {
  const key = `${id}${inUse ? "!" : ""}`;
  let part = parts.get(key);
  if (!part) {
    const thing = handThing(id)!, { grid, grip: [x, y, z] } = (inUse && thing.inUse ? thing.inUse : thing.model)();
    parts.set(key, part = { joint: "held", grid, corner: [-x, -y, -z], written: thing.written, shows: thing.shows, farHand: (HOLDS[thing.hold] as Hold).farHand });
  }
  return part;
}

/** Whether the figure swaps its hands in the picture of one side: seen from the east the right hand is behind the body, from the west before it. */
export const swapsHands = (facing: Facing, farHand = false): boolean => facing === (farHand ? 3 : 1);

/**
 * Pictures cheat a little so that a thing is known at a glance: a sign always shows its writing, a bag its broad side.
 * `turns` are the quarter turns of the thing against the figure, `flips` exchanges its left and right.
 */
function towardViewer({ shows, written }: HeldPart, facing: Facing, swapped: boolean): { turns: number; flips: boolean } {
  if (shows === "side") return { turns: facing % 2 ? 0 : 1, flips: false };
  if (shows === "front" || (shows === "front-aside" && facing !== 2)) return { turns: -facing, flips: !written && (facing === 1 || facing === 2) };
  return { turns: 0, flips: swapped && !written };
}

const views = new WeakMap<HeldPart, HeldPart[]>();
/** The thing as the picture of one side needs it, with a line of its own, so that it stands out from clothes of any colour. */
export function heldInView(part: HeldPart, facing: Facing): HeldPart {
  const known = views.get(part) ?? views.set(part, []).get(part)!;
  return known[facing] ??= prepared(part, facing);
}
function prepared(part: HeldPart, facing: Facing): HeldPart {
  const swapped = swapsHands(facing, part.farHand), { turns, flips } = towardViewer(part, facing, swapped), quarters = ((turns % 4) + 4) % 4;
  let { grid, corner: [x, y, z] } = part;
  if (flips) { grid = flipped(grid); x = -x - grid.nx; }
  const turned = grid.turned(quarters), out = new ArtGrid(turned.nx, turned.ny, turned.nz, turned.frontLight), far = [x + grid.nx, z + grid.nz] as const;
  turned.cells.forEach((cell, i) => { out.cells[i] = cell && cell | LINED; });
  const corner: Vec3 = quarters === 1 ? [z, y, -far[0]] : quarters === 2 ? [-far[0], y, -far[1]] : quarters === 3 ? [-far[1], y, x] : [x, y, z];
  return { ...part, grid: out, corner };
}
function flipped(source: ArtGrid): ArtGrid {
  const { nx, ny, nz, frontLight } = source, grid = new ArtGrid(nx, ny, nz, frontLight);
  for (let i = 0; i < source.cells.length; i += 1) grid.cells[i] = source.cells[i - (i % nx) + nx - 1 - (i % nx)]!;
  return grid;
}
/** A thing that was turned by a quarter tips over the same edge as before. */
export const tippedInView = (part: HeldPart, facing: Facing, held: Vec3 | undefined): Vec3 | undefined => (held && part.shows === "side" && facing % 2 === 0 ? [held[2], held[1], -held[0]] : held);
