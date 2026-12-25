import type { Vec3 } from "../../figures/placement.js";
import { hexRgb } from "../../voxelArt/artColour.js";
import { ArtGrid, PERSON_FRONT_LIGHT } from "../../voxelArt/artGrid.js";
import type { HoldId } from "../personHolds.js";
import type { PoseClipId } from "../personPoses.js";

/** A model and the point in it that lies in the right palm. Its front looks where the person looks. */
export type ThingModel = { grid: ArtGrid; grip: Vec3 };
export const THING_GROUPS = ["drinks", "food", "work", "tools", "music", "party", "signs"] as const;
export type ThingGroup = (typeof THING_GROUPS)[number];
export type ThingName = { en: string; th: string };

export type HandThingShape = {
  id: string; name: ThingName; group: ThingGroup; hold: HoldId;
  model: () => ThingModel;
  /** While the thing does its work: water flows, the camera flashes. */
  inUse?: () => ThingModel;
  /** The gesture that uses it; the menu can offer it as soon as the thing is in the hand. */
  use?: PoseClipId;
  /** Has writing on it, which must never be shown mirrored. */
  written?: boolean;
  /** The side by which it is known. Pictures turn that side to the viewer; "front-aside" does so only in the view from the side. In 3D things stay as they are held. */
  shows?: "front" | "front-aside" | "side";
};
export const thing = <Id extends string>(id: Id, en: string, th: string, group: ThingGroup, hold: HoldId, model: () => ThingModel, more: Pick<HandThingShape, "inUse" | "use" | "written" | "shows"> = {}): HandThingShape & { id: Id } => ({ id, name: { en, th }, group, hold, model, ...more });

export const block = (nx: number, ny: number, nz: number) => new ArtGrid(nx, ny, nz, PERSON_FRONT_LIGHT);
const named = { cream: "#fff3d6", white: "#fffdf4", ink: "#3a2438", red: "#d8392f", wine: "#8f2036", orange: "#ee8130", gold: "#f6b92f", amber: "#c67a1c", leaf: "#3f9e43", moss: "#23673a", teal: "#168f8a", sky: "#3f9fe0", blue: "#2a5cb8", navy: "#263a75", violet: "#7a46b8", pink: "#ef6f95", rose: "#c93b6b", wood: "#a9642f", bark: "#6d3b20", steel: "#a9b6c8", slate: "#55607a", coffee: "#4a2616" } as const;
export const PAINT = Object.fromEntries(Object.entries(named).map(([name, hex]) => [name, hexRgb(hex)])) as Record<keyof typeof named, number>;

/** Paints a flat picture of letters into a grid, first row on top. A dot leaves the cube as it is. */
export function picture(grid: ArtGrid, x: number, top: number, z: number, rows: readonly string[], colours: Readonly<Record<string, number>>, depth = 1): ArtGrid {
  rows.forEach((row, v) => [...row].forEach((letter, u) => { const colour = colours[letter]; if (colour !== undefined) grid.box(x + u, top - v, z, 1, 1, depth, colour); }));
  return grid;
}
