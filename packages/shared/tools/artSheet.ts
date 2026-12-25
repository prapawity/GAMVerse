import { writeFileSync } from "node:fs";
import { ART_MODELS, type ArtModelDef } from "../src/artLibrary/index.js";
import { bakeSprite, shadeGround, type ArtGrid } from "../src/voxelArt/index.js";
import { png } from "./png.js";

/**
 * Draws a picture of library models as the 2D map shows them, for looking at new models without starting the game.
 *   pnpm --filter @gammyverse/shared art:sheet <out.png> [part of asset or category] [scale] [all|first] [turns]
 * `first` shows one finish per model, `turns` shows all four sides.
 */
const [out = "art-sheet.png", filter = "", scaleText = "2", finishes = "first", sides = ""] = process.argv.slice(2);
const SHEET_WIDTH = 720, GAP = 10, GROUND = 0xdfb98a, scale = Number(scaleText);

const chosen = ART_MODELS.filter((def) => (!filter || filter.split(",").some((part) => def.asset.includes(part) || def.category === part)) && (finishes === "all" || !def.finish || firstOfModel(def)));
function firstOfModel(def: ArtModelDef) { return ART_MODELS.find((other) => other.model === def.model) === def; }

type Placed = { grid: ArtGrid; x: number; row: number };
const placed: Placed[] = [], rowHeights: number[] = [];
let x = GAP, row = 0;
for (const def of chosen) for (const turn of sides ? [0, 1, 2, 3] : [0]) {
  const grid = def.build().turned(turn), room = Math.ceil(grid.ny * 0.75) + grid.nz + 8;
  if (x + grid.nx + 24 > SHEET_WIDTH && x > GAP) { x = GAP; row += 1; }
  placed.push({ grid, x, row });
  rowHeights[row] = Math.max(rowHeights[row] ?? 0, room);
  x += grid.nx + GAP + Math.min(14, Math.ceil(grid.ny * 0.24));
}
const rowEnds = rowHeights.map((_, i) => rowHeights.slice(0, i + 1).reduce((sum, h) => sum + h + GAP, 0));
const height = (rowEnds.at(-1) ?? 0) + GAP * 2, pixels = new Uint32Array(SHEET_WIDTH * height).fill(GROUND);
for (const { grid, x: left, row: r } of placed) {
  const sprite = bakeSprite(grid), back = rowEnds[r]! - grid.nz - 4;
  sprite.shadow.forEach((dark, i) => { const px = left + (i % sprite.shadowWidth), py = back + Math.floor(i / sprite.shadowWidth); if (dark && px < SHEET_WIDTH && py < height) pixels[py * SHEET_WIDTH + px] = shadeGround(GROUND); });
  sprite.pixels.forEach((pixel, i) => { const px = left - sprite.originX + (i % sprite.width), py = back - sprite.originY + Math.floor(i / sprite.width); if (pixel && px >= 0 && px < SHEET_WIDTH && py >= 0 && py < height) pixels[py * SHEET_WIDTH + px] = pixel & 0xffffff; });
}
writeFileSync(out, png(pixels, SHEET_WIDTH, height, scale));
console.log(`${placed.length} pictures, ${SHEET_WIDTH * scale} × ${height * scale} px: ${out}`);
