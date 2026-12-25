import { ArtGrid, PERSON_FRONT_LIGHT } from "../voxelArt/artGrid.js";
import { ART_LIFT, bakeSprite, type ArtSprite } from "../voxelArt/spriteBake.js";
import { combine, isUnturned, moved, movedBack, placementOf, STILL, type JointPose, type Placement, type Vec3 } from "./placement.js";

/**
 * People and pets are figures: parts made of cubes that hang on joints. One pose gives both the pixel sprite of the 2D
 * map (`assembled`, `figureSprite`) and the turned bones of the 3D view (client/src/assets/figures/figureRig.ts).
 * Everything is measured in cubes of the standing figure: y from the floor, x and z from its middle, the front toward +z.
 */
export type Skeleton<Joint extends string> = Record<Joint, { at: Vec3; on: Joint | null }>;
export type FigurePart<Joint extends string = string> = {
  joint: Joint;
  /** Shown only in some poses: closed eyes, an open mouth. */
  only?: string;
  grid: ArtGrid;
  /** Place of the grid's first cube. */
  corner: Vec3;
};

/** Where every joint takes its part in a pose. Joints must be listed after the joint they hang on. */
export function placeJoints<Joint extends string>(skeleton: Skeleton<Joint>, poseOf: (joint: Joint) => JointPose | undefined): Record<Joint, Placement> {
  const out = {} as Record<Joint, Placement>;
  for (const joint of Object.keys(skeleton) as Joint[]) {
    const { at, on } = skeleton[joint];
    out[joint] = combine(on ? out[on] : STILL, placementOf(poseOf(joint), at));
  }
  return out;
}

/** A figure in one grid. (x, y, z) is the point between its feet, on the floor, counted from the grid's corner. */
export type Assembled = { grid: ArtGrid; x: number; y: number; z: number };

/** Pictures show three rows for four cubes of height, and lose the same cube of every four counted from the grid's lower edge. */
export const ROWS_REPEAT = 4;
/**
 * Later parts cover earlier ones where they touch. Pictures ask for a lower edge at a multiple of ROWS_REPEAT: then
 * something that hangs below the feet does not change which rows of the face are lost.
 */
export function assembled<Joint extends string>(parts: readonly FigurePart<Joint>[], places: Record<Joint, Placement>, step = 1): Assembled {
  const placed = parts.map((part) => ({ part, place: places[part.joint], box: reach(part, places[part.joint]) }));
  const from = [0, 1, 2].map((i) => Math.min(...placed.map(({ box }) => box[0][i]!))) as unknown as Vec3, to = [0, 1, 2].map((i) => Math.max(...placed.map(({ box }) => box[1][i]!)));
  const [x0, lowest, z0] = from, y0 = Math.floor(lowest / step) * step, grid = new ArtGrid(to[0]! - x0, to[1]! - y0, to[2]! - z0, PERSON_FRONT_LIGHT);
  for (const { part: { grid: source, corner: [cx, cy, cz] }, place, box: [low, high] } of placed) {
    if (isUnturned(place)) { grid.add(source, Math.round(cx + place[9]) - x0, Math.round(cy + place[10]) - y0, Math.round(cz + place[11]) - z0); continue; }
    // Every cube of the result looks back into the part, so a turned limb has no holes.
    for (let y = low[1]; y < high[1]; y += 1) for (let z = low[2]; z < high[2]; z += 1) for (let x = low[0]; x < high[0]; x += 1) {
      const [sx, sy, sz] = movedBack(place, [x + 0.5, y + 0.5, z + 0.5]), cell = source.at(Math.floor(sx - cx), Math.floor(sy - cy), Math.floor(sz - cz));
      if (cell) grid.cells[((y - y0) * grid.nz + z - z0) * grid.nx + x - x0] = cell;
    }
  }
  return { grid, x: -x0, y: -y0, z: -z0 };
}

/** The box of whole cubes that a placed part can touch. */
function reach({ grid, corner: [cx, cy, cz] }: FigurePart, place: Placement): [Vec3, Vec3] {
  const [from, to] = paintedBox(grid), low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity], still = isUnturned(place);
  for (let i = 0; i < 8; i += 1) {
    const corner = moved(place, [cx + (i & 1 ? to : from)[0], cy + (i & 2 ? to : from)[1], cz + (i & 4 ? to : from)[2]]);
    corner.forEach((v, k) => { low[k] = Math.min(low[k]!, v); high[k] = Math.max(high[k]!, v); });
  }
  return [low.map(still ? Math.round : Math.floor) as unknown as Vec3, high.map(still ? Math.round : Math.ceil) as unknown as Vec3];
}

const boxes = new WeakMap<ArtGrid, [Vec3, Vec3]>();
/** First and one past the last painted cube on each axis. */
function paintedBox(grid: ArtGrid): [Vec3, Vec3] {
  const known = boxes.get(grid);
  if (known) return known;
  const { nx, ny, nz, cells } = grid;
  let x0 = nx, y0 = ny, z0 = nz, x1 = 0, y1 = 0, z1 = 0;
  for (let y = 0, row = 0; y < ny; y += 1) for (let z = 0; z < nz; z += 1, row += nx) {
    let first = 0, last = nx - 1;
    while (first < nx && !cells[row + first]) first += 1;
    if (first === nx) continue;
    while (!cells[row + last]) last -= 1;
    x0 = Math.min(x0, first); x1 = Math.max(x1, last + 1); y0 = Math.min(y0, y); y1 = y + 1; z0 = Math.min(z0, z); z1 = Math.max(z1, z + 1);
  }
  const box: [Vec3, Vec3] = x1 ? [[x0, y0, z0], [x1, y1, z1]] : [[0, 0, 0], [1, 1, 1]];
  boxes.set(grid, box);
  return box;
}

/** The same part without the empty space around its cubes, for figures that are kept in memory. */
export function trimmed<Part extends FigurePart>(part: Part): Part {
  const { grid, corner: [x, y, z] } = part, [[x0, y0, z0], [x1, y1, z1]] = paintedBox(grid);
  return { ...part, grid: new ArtGrid(x1 - x0, y1 - y0, z1 - z0, grid.frontLight).add(grid, -x0, -y0, -z0), corner: [x + x0, y + y0, z + z0] };
}

/** 0 = toward the viewer (south), 1 = east, 2 = north, 3 = west: quarter turns like a prop's rotation. */
export type Facing = 0 | 1 | 2 | 3;
/** A rotation of 0 looks south (+z), a quarter turn looks east. */
export const facingOf = (rotationRad: number): Facing => ((((Math.round(rotationRad / (Math.PI / 2)) % 4) + 4) % 4) as Facing);

/** The point between the feet, in the picture and in the grid of its shadow. */
export type FigureSprite = ArtSprite & { footX: number; footY: number; shadowX: number; shadowZ: number };

export function figureSprite({ grid, x, y, z }: Assembled, facing: Facing): FigureSprite {
  const sprite = bakeSprite(grid.turned(facing));
  const [footX, footZ] = facing === 0 ? [x, z] : facing === 1 ? [z, grid.nx - x] : facing === 2 ? [grid.nx - x, grid.nz - z] : [grid.nz - z, x];
  return { ...sprite, footX: sprite.originX + footX, footY: Math.round(sprite.originY + footZ - y * ART_LIFT), shadowX: footX, shadowZ: footZ };
}
