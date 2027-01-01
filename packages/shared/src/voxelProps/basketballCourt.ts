import {
  BACKBOARD_OFFSET_M, BACKBOARD_HALF_WIDTH_M,
  BASKETBALL_COURT_WIDTH_M,
  BASKETBALL_COURT_DEPTH_M,
  BASKETBALL_HOOP_DISTANCE_M,
  BASKETBALL_HOOP_HEIGHT_M,
  BASKETBALL_HOOP_RADIUS_M,
  BASKETBALL_THREE_POINT_DISTANCE_M,
} from "../basketball.js";
import { VOXELS_PER_M as V, type VoxelGrid } from "./voxelGrid.js";
import type { VoxelPropDef } from "./voxelPropTypes.js";

const WIDTH = BASKETBALL_COURT_WIDTH_M * V,
  DEPTH = BASKETBALL_COURT_DEPTH_M * V;
const MID = WIDTH / 2,
  HALF = DEPTH / 2;
const RIM_Z = HALF - BASKETBALL_HOOP_DISTANCE_M * V;
const RIM_Y = Math.round(BASKETBALL_HOOP_HEIGHT_M * V);
const RADIUS = Math.round(BASKETBALL_HOOP_RADIUS_M * V);
const ARC = BASKETBALL_THREE_POINT_DISTANCE_M * V;
const LINE = "#fff4d8",
  FRAME = "#142941",
  RED = "#ff502c";
const BLUE = "#2171bf",
  ORANGE = "#e26632";
const PLANKS = ["#e2ae74", "#e8b77f", "#e5b379", "#dba76d"];

// Mirror each basket including its padding, backboard target, open rim and hanging net.
function basket(g: VoxelGrid, end: -1 | 1, paint: string) {
  const part = (x: number, y: number, z: number, w: number, h: number, d: number, colour: string) => {
    const start = end === -1 ? RIM_Z + z : DEPTH - RIM_Z - z - d;
    g.box(MID + x, y, start, MID + x + w, y + h, start + d, colour);
  };
  part(-5, 1, -24, 10, 5, 12, FRAME);
  part(-2, 5, -21, 4, RIM_Y, 4, FRAME);
  part(-4, 4, -23, 8, 24, 8, paint);
  part(-2, RIM_Y + 1, -20, 4, 3, 11, FRAME);
  const boardHalf = BACKBOARD_HALF_WIDTH_M * V, faceZ = -BACKBOARD_OFFSET_M * V;
  part(-boardHalf, RIM_Y - 3, faceZ - 2, 2 * boardHalf, 19, 2, FRAME);
  part(-15, RIM_Y - 2, -11, 30, 17, 2, "#f5fbff");
  part(-6, RIM_Y, -9, 12, 9, 1, RED);
  part(-5, RIM_Y + 1, -9, 10, 7, 1, "#f5fbff");
  part(-16, RIM_Y - 4, -11, 32, 2, 3, paint);
  part(-2, RIM_Y, -9, 4, 1, 5, RED);
  for (let x = -RADIUS - 1; x <= RADIUS; x++) {
    for (let z = -RADIUS - 1; z <= RADIUS; z++) {
      const distance = Math.hypot(x + 0.5, z + 0.5);
      if (Math.abs(distance - RADIUS) <= 0.65) {
        part(x, RIM_Y, z, 1, 1, 1, RED);
        if ((x + z) % 2 === 0) part(x, RIM_Y - 6, z, 1, 6, 1, "#eff7fa");
      }
      if (Math.abs(distance - RADIUS) < 0.55) part(x, RIM_Y - 6, z, 1, 1, 1, LINE);
    }
  }
}

export const BASKETBALL_COURT: VoxelPropDef = {
  asset: "activity-basketball",
  label: "3v3 basketball court",
  group: "Activities",
  size: [WIDTH, RIM_Y + 16, DEPTH],
  collision: false,
  editorRole: "map-component",
  build(g) {
    // Paint flush with the floor so the lines never flicker or float above the ball.
    g.box(0, 0, 0, WIDTH, 1, DEPTH, (x, _, z) => {
      const dx = Math.abs(x + 0.5 - MID),
        dz = Math.abs(z + 0.5 - HALF);
      const fromEnd = HALF - dz,
        colour = z < HALF ? BLUE : ORANGE;
      if (dx > MID - 2 || fromEnd < 2 || dz < 1) return LINE;
      const center = Math.hypot(dx, dz);
      if (center < 27) return center > 24 ? LINE : center < 10 ? colour : FRAME;
      if (Math.abs(Math.hypot(dx, fromEnd - RIM_Z) - ARC) < 1) return LINE;
      if (Math.abs(Math.hypot(dx, fromEnd - 94) - 26) < 1) return LINE;
      if (dx < 38 && fromEnd < 95) {
        if (dx > 36 || fromEnd > 93 || Math.abs(Math.hypot(dx, fromEnd - RIM_Z) - 20) < 1) return LINE;
        return colour;
      }
      if (dx > 38 && dx < 44 && fromEnd < 89 && fromEnd % 16 < 2) return LINE;
      return PLANKS[Math.floor(x / 8) % PLANKS.length]!;
    });
    basket(g, -1, BLUE);
    basket(g, 1, ORANGE);
  },
};
