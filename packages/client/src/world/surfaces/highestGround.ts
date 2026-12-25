import { ART_VOXELS_PER_M, changesHeight, WALL_REACH_M, type GroundHeight, type RoomLayout } from "@gammyverse/shared";

export type MapArea = { x: number; z: number; width: number; depth: number };
export type GroundUnder = (area: MapArea) => number;
/** Where an area and each floor in it are looked at: in the middle and in the corners, because steps are highest at one end. */
const PLACES = [[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]] as const;
/** A corner is looked at this far inside, in the middle of its cube. */
const INSIDE_M = 0.5 / ART_VOXELS_PER_M;

const edgesOf = ({ x, z, width, depth }: MapArea) => ({ left: x - width / 2, right: x + width / 2, far: z - depth / 2, near: z + depth / 2 });

/** The highest ground under a rectangle of the map, for things that lie on it as a whole, like the frame of a room. */
export function highestGround(layout: Pick<RoomLayout, "ground" | "floors"> | null, heightAt: GroundHeight): GroundUnder {
  const floors = ((layout?.ground && layout.floors) || []).filter(changesHeight).map(edgesOf);
  return (area) => {
    const all = edgesOf(area), parts = floors
      .map(({ left, right, far, near }) => ({ left: Math.max(all.left, left), right: Math.min(all.right, right), far: Math.max(all.far, far), near: Math.min(all.near, near) }))
      .filter(({ left, right, far, near }) => left < right && far < near);
    if (!parts.length) return 0;
    // The area itself counts too: around a pond in the middle of a room lies higher ground.
    return Math.max(...[all, ...parts].flatMap(({ left, right, far, near }) => PLACES.map(([u, v]) => heightAt((left + right) / 2 + u * ((right - left) / 2 - INSIDE_M), (far + near) / 2 + v * ((near - far) / 2 - INSIDE_M)))));
  };
}

/** The ground under the far, right, near and left side of a room, as wide as its walls look for theirs. */
export const sidesOf = ({ x, z, width, depth }: MapArea): MapArea[] => ([[0, -1], [1, 0], [0, 1], [-1, 0]] as const).map(([u, v]) => ({
  x: x + (u * width) / 2, z: z + (v * depth) / 2, width: (u ? 0 : width) + WALL_REACH_M * 2, depth: (v ? 0 : depth) + WALL_REACH_M * 2,
}));
