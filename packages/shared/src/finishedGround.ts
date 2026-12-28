import type { RoomLayout } from "./roomLayout.js";
import { ART_VOXELS_PER_M } from "./voxelArt/artGrid.js";
import { planGround, standRelief, liftsOthers } from "./surfaces/groundPlan.js";

/** Finished levels only. All floor catalogue choices and matching adjoining floors stay in TypeScript. */
export function finishGround(layout: RoomLayout) {
  const { floors, widthPx, depthPx } = planGround({ ...layout, walls: [], doors: [] });
  return { widthPx, depthPx, pixelsPerMetre: ART_VOXELS_PER_M, floors: !layout.ground ? [] : floors.map(f => ({
    left: f.left, right: f.right, top: f.top, bottom: f.bottom, round: f.round,
    rise: f.rise, relief: f.relief, standRelief: standRelief(f), carries: liftsOthers(f),
    shore: f.edge === "shore", from: f.from, steps: f.steps ?? "",
    mates: f.mates.map(mate => floors.indexOf(mate)),
  })) };
}
