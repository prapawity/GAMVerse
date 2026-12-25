import type { Facing } from "../../figures/figure.js";
import { ArtGrid, cellColour } from "../../voxelArt/artGrid.js";
import { colourDistance } from "../colours.js";
import { personSprite, personSpriteParts, type PersonPart, type PersonSpriteParts } from "../personFigure.js";
import type { PersonLook } from "../personLook.js";
import type { PersonPose } from "../personPose.js";
import type { HeldPart } from "../things/heldPart.js";

// For tests only: what a person's picture shows, and how much of it.

/** Colours of a picture by their place, counted from the point between the feet. */
export type Dots = ReadonlyMap<number, number>;
const ROW = 1000, HALF = 200;
export const placeOf = (dot: number) => ({ x: (dot % ROW) - HALF, y: Math.floor(dot / ROW) - HALF });
export function dotsOf(parts: PersonSpriteParts, pose: PersonPose, facing: Facing, held?: HeldPart): Dots {
  const { pixels, width, footX, footY } = personSprite(parts, pose, facing, held), dots = new Map<number, number>();
  pixels.forEach((pixel, i) => { if (pixel) dots.set((Math.floor(i / width) - footY + HALF) * ROW + (i % width) - footX + HALF, pixel & 0xffffff); });
  return dots;
}

/** Two pixels this far apart are told from each other on the map. */
const VISIBLY = 60;
/** The share of the pixels of `a` that look different in `b`. */
export function differingShare(a: Dots, b: Dots): number {
  let differ = 0;
  for (const [place, colour] of a) { const other = b.get(place); if (other === undefined || colourDistance(colour, other) > VISIBLY) differ += 1; }
  return differ / a.size;
}

/** A fringe or a brim lays some shade over an eye that is still seen. */
const SHADE = 52;
/** The share of the open eyes that hair, hat and glasses leave free in the picture of a standing person. */
export function shownEyes(look: PersonLook, facing: Facing): number {
  const plain = personSpriteParts({ ...look, hairStyle: "bald", hat: undefined, face: undefined }), bare = dotsOf(plain, {}, facing),
    blind = dotsOf(plain, { eyes: "closed" }, facing), full = dotsOf(personSpriteParts(look), {}, facing);
  let eyes = 0, seen = 0;
  for (const [place, colour] of bare) {
    if (blind.get(place) === colour || colourDistance(colour, look.skin) < SHADE) continue;
    eyes += 1;
    const now = full.get(place);
    if (now !== undefined && colourDistance(now, colour) < SHADE) seen += 1;
  }
  return seen / eyes;
}

/** The same person with shut eyes that have no lashes: what differs in a picture are the lashes. */
export function withoutLashes({ front, side }: PersonSpriteParts, { skin }: PersonLook): PersonSpriteParts {
  const bare = (part: PersonPart): PersonPart => {
    if (part.only !== "closed" && part.only !== "happy") return part;
    const { nx, ny, nz, frontLight, cells } = part.grid, grid = new ArtGrid(nx, ny, nz, frontLight), plain = new ArtGrid(1, 1, 1).set(0, 0, 0, skin).cells[0]!;
    cells.forEach((cell, i) => { grid.cells[i] = cell && cellColour(cell) !== skin ? plain : cell; });
    return { ...part, grid };
  };
  return { front: front.map(bare), side: side.map(bare) };
}
