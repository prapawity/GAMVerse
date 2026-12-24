import { ArtGrid } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import { inFinishes, type ArtModelDef } from "../artModelTypes.js";
import { CORAL, CREAM, INK, METAL, MUSTARD, ROSE, TEAL, WOODS, tone, wood } from "../materials.js";
import { bookPile, deskLamp, keyboard, monitor, mouse, mug, paperSheet, pottedSprout } from "../smallThings.js";

// Desks, meeting furniture and office equipment.

const DESK_TOP = 23;
/** A desk with drawers. `seed` picks what lies on it, so that no two desks of a team look the same. */
function dressedDesk(colour: Rgb, seed: number): ArtGrid {
  const desk = new ArtGrid(50, 42, 28), side = tone(colour, 0.82);
  desk.roundTop(0, DESK_TOP - 2, 1, 50, 2, 26, 1, wood(colour, 9)).box(1, 0, 3, 3, DESK_TOP - 2, 22, wood(side, 9, "y")).box(4, 6, 3, 30, 13, 1, side);
  desk.box(34, 1, 3, 15, DESK_TOP - 3, 22, wood(colour, 20, "y"));
  for (let drawer = 0; drawer < 3; drawer += 1) desk.box(35, 2 + drawer * 6, 25, 13, 5, 1, tone(colour, 1.06)).box(40, 4 + drawer * 6, 26, 3, 1, 1, METAL);
  const twoScreens = seed % 3 === 1;
  desk.add(monitor(seed), twoScreens ? 4 : 13, DESK_TOP, 2);
  if (twoScreens) desk.add(monitor(seed + 2), 25, DESK_TOP, 2);
  desk.add(keyboard(), 14, DESK_TOP, 15).add(mouse(), 32, DESK_TOP, 16);
  const things = [mug(CORAL.colour), bookPile(seed), pottedSprout(CREAM.colour, seed % 2 === 1 ? 1 : 0), paperSheet(), deskLamp([TEAL, CORAL, MUSTARD][seed % 3]!.colour), mug(TEAL.colour)];
  desk.add(things[seed % things.length]!, 38, DESK_TOP, 14);
  if (!twoScreens) desk.add(things[(seed * 2 + 3) % things.length]!, 1, DESK_TOP, 3);
  if (seed % 2 === 1) desk.add(paperSheet(), 2, DESK_TOP, 14);
  if (seed % 3 === 0) desk.add(pottedSprout(CREAM.colour), 38, DESK_TOP, 3);
  if (seed % 4 < 2) desk.box(16, 17, 6, 5, 4, 1, seed % 2 ? ROSE.colour : MUSTARD.colour);
  desk.box(1, 0, 25, 3, 1, 1, INK);
  return desk;
}

export const WORK_MODELS: readonly ArtModelDef[] = [
  ...[0, 1, 2, 3].flatMap((seed) => inFinishes(WOODS, (finish) => ({
    model: `desk-dressed-${seed + 1}`, category: "desks",
    name: { en: `Desk in use ${seed + 1}`, th: `โต๊ะทำงานพร้อมของ ${seed + 1}` }, search: ["computer", "monitor", "คอมพิวเตอร์", "จอ"],
    size: [50, 42, 28], solid: true, top: DESK_TOP,
    build: () => dressedDesk(finish.colour, seed),
  }))),
];
