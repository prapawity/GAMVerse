import { ArtGrid, ART_EFFECT, type ArtPaint } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import { inFinishes, type ArtModelDef } from "../artModelTypes.js";
import { CORAL, FABRICS, INK, METAL, MOSS, MUSTARD, NAVY, TEAL, rgb, tone } from "../materials.js";
import { starFoot } from "./workParts.js";

// Everyday things of the village houses that people have to see on a dark floor and from behind.

const SEAT = 14, PALE = rgb("#f4ead4"), GLOW = rgb("#ffe2a0"), GLOW_DEEP = rgb("#ffc766");

/** A task chair whose back is as colourful as its front. Whoever looks from behind sees a pale rim around the shell, so the chair stands out from any floor. */
function officeChair(base: Rgb): ArtGrid {
  const chair = new ArtGrid(24, 34, 24), seam: ArtPaint = (x) => ((x + 1) % 6 === 0 ? tone(base, 0.84) : base);
  starFoot(chair, 12, 12, 9.5);
  chair.cylinder(12, 3, 12, 2.2, 3, INK).cylinder(12, 5, 12, 1.5, 4, METAL).box(7, 8, 7, 10, 1, 10, INK);
  chair.softBox(4, 9, 5, 16, 5, 16, 2, tone(base, 1.06)).box(10, 9, 2, 4, 8, 2, METAL);
  chair.softBox(4, 15, 1, 16, 19, 3, 3, PALE).softBox(6, 17, 0, 12, 15, 2, 2, seam).softBox(5, 16, 3, 14, 17, 3, 2, seam);
  for (const x of [1, 20]) chair.box(x + 1, SEAT - 4, 10, 1, 9, 3, METAL).roundTop(x, 19, 7, 3, 2, 9, 1, PALE);
  return chair;
}

/** A small square lantern on a short post, for both sides of a front door. */
function pathLantern(colour: Rgb): ArtGrid {
  const lamp = new ArtGrid(12, 34, 12), dark = tone(colour, 0.72);
  lamp.softBox(1, 0, 1, 10, 2, 10, 1, rgb("#a79d90")).box(4, 2, 4, 4, 13, 4, dark).box(1, 15, 1, 10, 2, 10, colour);
  lamp.box(2, 17, 2, 8, 9, 8, (_x, y) => (y < 20 ? GLOW_DEEP : GLOW), ART_EFFECT.glow);
  for (const x of [1, 9]) for (const z of [1, 9]) lamp.box(x, 17, z, 2, 9, 2, dark);
  return lamp.box(0, 26, 0, 12, 2, 12, colour).box(2, 28, 2, 8, 2, 8, tone(colour, 1.12)).box(4, 30, 4, 4, 2, 4, colour).box(5, 32, 5, 2, 2, 2, PALE);
}

export const VILLAGE_DAILY_MODELS: readonly ArtModelDef[] = [
  ...inFinishes(FABRICS, ({ colour }) => ({
    model: "chair-office", category: "seating" as const, name: { en: "Task chair with a pale rim", th: "เก้าอี้ทำงานขอบสีอ่อน" }, search: ["chair", "office", "swivel", "wheels", "เก้าอี้", "ล้อเลื่อน"],
    size: [24, 34, 24] as const, solid: true, seat: SEAT, build: () => officeChair(colour),
  })),
  ...inFinishes([NAVY, CORAL, TEAL, MOSS, MUSTARD], ({ colour }) => ({
    model: "path-lantern", category: "outdoor" as const, name: { en: "Path lantern", th: "โคมไฟทางเดิน" }, search: ["lamp", "light", "lantern", "โคม", "ไฟ"],
    size: [12, 34, 12] as const, light: { radiusM: 1.8, colour: GLOW }, build: () => pathLantern(colour),
  })),
];
