import { KART_TRACK } from "./kartTrack.js";
import { TENNIS_COURT } from "./tennisCourt.js";
import { FOOTBALL_PITCH } from "./footballPitch.js";
import { GOLF_COURSE } from "./golfCourse.js";
import { PINGPONG_TABLE } from "./pingpongTable.js";
import { BADMINTON_COURT } from "./badmintonCourt.js";
import { BASKETBALL_COURT } from "./basketballCourt.js";
import type { VoxelPropDef } from "./voxelPropTypes.js";

/** Activity surfaces stay walkable. Game rules own the usable area. */
export const ACTIVITY_VOXEL_PROPS: readonly VoxelPropDef[] = [
  { asset: "activity-race", label: "Running track", group: "Activities", size: [96, 40, 384], collision: false, editorRole: "map-component", build(g) {
    g.box(0, 0, 0, 96, 1, 384, "#b85c49");
    for (let x = 0; x < 96; x += 24) g.box(x, 1, 0, x + 1, 2, 384, "#fff4da");
    for (const z of [48, 336]) for (let x = 0; x < 96; x += 8) g.box(x, 1, z, x + 8, 2, z + 2, x % 16 ? "#16243b" : "#fff4da");
    g.box(0, 1, 336, 3, 38, 339, "#183456").box(93, 1, 336, 96, 38, 339, "#183456").box(0, 35, 336, 96, 40, 339, "#3469dd");
  } },
  { asset: "activity-chess", label: "3D chess table", group: "Activities", size: [32, 16, 32], collision: true, editorRole: "map-component", build(g) {
    g.box(0, 12, 0, 32, 14, 32, "#925e3d");
    for (const x of [2, 27]) for (const z of [2, 27]) g.box(x, 0, z, x + 3, 12, z + 3, "#69422f");
    for (let x = 0; x < 8; x++) for (let z = 0; z < 8; z++) g.box(4 + x * 3, 14, 4 + z * 3, 7 + x * 3, 15, 7 + z * 3, (x + z) % 2 ? "#48615d" : "#f4e9d0");
  } },
  BASKETBALL_COURT,
  BADMINTON_COURT,
  KART_TRACK,
  TENNIS_COURT,
  PINGPONG_TABLE,
  GOLF_COURSE,
  FOOTBALL_PITCH,
];
