import { ArtGrid } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import { inFinishes, type ArtModelDef } from "../artModelTypes.js";
import { BIRCH, CORAL, CREAM, FABRICS, HONEY, MUSTARD, NAVY, PAPER, TEAL, rgb, tone, wood } from "../materials.js";
import { STICKY_NOTES, frontPicture, type Palette } from "./workParts.js";

// The tall screen for an open office. Low screens, glass walls, pillars and ropes are in wallsStructure.ts.

const WIDTH = 64, HEIGHT = 62;

const POSTCARD = [
  "wwwwwwwwwww", "wssssssyysw", "wssssssyysw", "wsmsssssssw", "wmmmssmsssw", "wmmmmmmmmmw", "wggggggggmw",
  "wwwwwwwwwww",
];
const POSTCARD_COLOURS: Palette = { w: PAPER, s: rgb("#bfe9ff"), y: rgb("#ffd76a"), m: rgb("#8f8fe0"), g: rgb("#7fd08f") };

/** Wooden frame on two feet, filled with plain felt. */
function feltScreen(colour: Rgb): ArtGrid {
  const screen = new ArtGrid(WIDTH, HEIGHT, 14), frame = HONEY.colour;
  for (const x of [4, WIDTH - 9]) screen.roundTop(x, 0, 0, 5, 3, 14, 1, tone(frame, 0.8));
  screen.box(0, 3, 5, WIDTH, HEIGHT - 3, 4, wood(frame, 9)).box(3, 7, 4, WIDTH - 6, HEIGHT - 11, 6, colour);
  screen.softBox(0, HEIGHT - 4, 4, WIDTH, 4, 6, 1, wood(tone(frame, 1.08), 9));
  return screen.box(WIDTH / 2 - 1, 5, 4, 2, HEIGHT - 8, 6, tone(colour, 0.72));
}
/** Letter pocket on the back, seen from there on the right. */
function backPocket(colour: Rgb): ArtGrid {
  const pocket = new ArtGrid(WIDTH, 38, 4);
  pocket.box(8, 14, 2, 16, 14, 2, PAPER).box(12, 16, 1, 10, 14, 1, rgb("#bcd9ff")).box(7, 9, 0, 18, 12, 2, tone(colour, 0.8))
    .box(7, 20, 0, 18, 1, 2, tone(colour, 1.15));
  return pocket.box(40, 18, 3, 9, 9, 1, MUSTARD.colour).box(42, 20, 3, 5, 1, 1, tone(MUSTARD.colour, 0.6))
    .box(42, 23, 3, 4, 1, 1, tone(MUSTARD.colour, 0.6));
}
const TEAM_PLAN = [
  "pppppppppppppppp", "ptttppcccppmmmpp", "pppppppppppppppp", "ptttttpppppppppp", "ppppcccccppppppp",
  "pppppppmmmmmpppp", "ppppppppptttttpp", "pppppppppppppppp",
];
function tallScreen(colour: Rgb): ArtGrid {
  const screen = feltScreen(colour);
  frontPicture(screen, TEAM_PLAN, { p: PAPER, t: TEAL.colour, c: CORAL.colour, m: MUSTARD.colour }, 7, 42, 10);
  frontPicture(screen, POSTCARD, POSTCARD_COLOURS, 42, 44, 10);
  for (const [i, [x, y]] of ([[8, 24], [18, 28]] as const).entries()) screen.box(x, y, 10, 8, 10, 1, STICKY_NOTES[i]!)
    .box(x + 2, y + 6, 10, 4, 2, 1, tone(STICKY_NOTES[i]!, 0.65));
  // A little shelf with books and a plant.
  screen.box(35, 24, 10, 24, 2, 4, wood(BIRCH.colour, 9)).box(37, 26, 11, 4, 8, 3, CORAL.colour)
    .box(41, 26, 11, 3, 10, 3, NAVY.colour)
    .box(44, 26, 11, 4, 7, 3, MUSTARD.colour);
  screen.box(51, 26, 11, 6, 4, 3, CREAM.colour).ball(54, 33, 12, 4, 4, 2, rgb("#55ad57"));
  return screen.add(backPocket(colour), 0, 12, 0);
}





export const DIVIDER_MODELS: readonly ArtModelDef[] = inFinishes(FABRICS, ({ colour }) => ({
  model: "partition-tall", category: "dividers", name: { en: "Tall felt screen with a shelf", th: "ฉากกั้นผ้าสูงมีชั้นวาง" },
  search: ["divider", "partition", "notes", "กั้น", "พาร์ทิชัน"], size: [WIDTH, HEIGHT, 14], solid: true,
    build: () => tallScreen(colour),
}));
