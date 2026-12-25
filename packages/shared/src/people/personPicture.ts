import type { Facing, FigurePart } from "../figures/figure.js";
import { ROWS_REPEAT } from "../figures/figure.js";
import { movedTo, type Placement, type Vec3 } from "../figures/placement.js";
import { ArtGrid } from "../voxelArt/artGrid.js";
import { ART_LIFT } from "../voxelArt/spriteBake.js";
import type { Hand, PersonJoint, PersonPose } from "./personPose.js";

// How the pictures of the 2D map show somebody: the same figure and pose as in 3D, with the little cheats that make
// something of 48 x 60 pixels readable.

/** The pose as the picture of one side shows it. */
export const poseInPicture = (pose: PersonPose, facing: Facing): PersonPose => (pose.flat || pose.side ? { ...pose, ...pose.flat, ...(facing % 2 ? pose.side : undefined) } : pose);

/** The way toward the viewer: one cube along it is one pixel down the picture. */
const TOWARD: readonly Vec3[] = [[0, 0, 1], [-1, 0, 0], [0, 0, -1], [1, 0, 0]];
/**
 * A place in whole cubes that looks the same in the picture, but whose cube of height `low` lies on a multiple of
 * ROWS_REPEAT. A picture loses one row of cubes in four; so a face or a written word always loses the same ones, however
 * high it is. What is missing in height is made up by a step to or from the viewer.
 */
export function onFixedRows([x, y, z]: Vec3, facing: Facing, low = 0): Vec3 {
  const height = Math.round((y + low) / ROWS_REPEAT) * ROWS_REPEAT - low, nearer = (height - y) * ART_LIFT, [tx, , tz] = TOWARD[facing]!;
  return [Math.round(x + tx * nearer), height, Math.round(z + tz * nearer)];
}
export const movedOnRows = (place: Placement, facing: Facing, low: number): Placement => movedTo(place, onFixedRows([place[9], place[10], place[11]], facing, low));

/** This row of an arm is plain sleeve, or skin where the sleeves are short: it is repeated when the arm gets longer. Below HAND_ROWS is the hand. */
const SLEEVE_ROW = 5, HAND_ROWS = 3;
/**
 * Arms are too short to reach above such large heads. In 3D the shoulder comes along; a picture stretches the sleeve
 * instead. An arm whose hand is drawn (poses/pictureHands.ts) ends at the wrist.
 */
export function drawnArm<Part extends FigurePart>(part: Part, pose: PersonPose): Part {
  if (part.only || !/^(arm|fore)/.test(part.joint)) return part;
  const shift = pose[part.joint as PersonJoint]?.shift, longer = shift ? Math.round(Math.hypot(...shift)) : 0, handless = part.joint.startsWith("fore") && (pose.pressed || pose.shapes?.[part.joint.slice(-1) as Hand] !== undefined);
  if (longer < 1 && !handless) return part;
  const { grid: arm } = part, layer = arm.nx * arm.nz, grid = new ArtGrid(arm.nx, arm.ny + longer, arm.nz, arm.frontLight);
  for (let y = handless ? HAND_ROWS : 0; y < grid.ny; y += 1) { const from = y < SLEEVE_ROW ? y : Math.max(SLEEVE_ROW, y - longer); grid.cells.set(arm.cells.subarray(from * layer, (from + 1) * layer), y * layer); }
  return { ...part, grid };
}
