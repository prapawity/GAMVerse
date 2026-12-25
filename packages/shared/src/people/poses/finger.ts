import type { Vec3 } from "../../figures/placement.js";
import { ArtGrid, PERSON_FRONT_LIGHT } from "../../voxelArt/artGrid.js";
import { JOINTS } from "../personBody.js";
import type { PersonLook } from "../personLook.js";

/** Cubes that a stretched finger stands out of the fist. */
const LONG = 4, THICK = 2;
/** One finger per hand, along the forearm: straight ahead it points, with the forearm up it is a thumb. */
export function fingerParts(look: PersonLook) {
  const grid = new ArtGrid(THICK, LONG, THICK, PERSON_FRONT_LIGHT).box(0, 0, 0, THICK, LONG, THICK, look.skin), [x, y] = JOINTS.palm;
  const at = (side: number): Vec3 => [side * x - THICK / 2, y - 2 - LONG, -THICK / 2];
  return [{ joint: "foreL", only: "fingerL", grid, corner: at(-1) }, { joint: "foreR", only: "fingerR", grid, corner: at(1) }] as const;
}
