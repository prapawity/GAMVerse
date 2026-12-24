import { writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { ART_MODELS, type ArtModelDef } from "../src/artLibrary/index.js";
import { bakeSprite, shadeGround, type ArtGrid } from "../src/voxelArt/index.js";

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

/** A PNG file from 0xRRGGBB pixels, every pixel enlarged `k` times. */
function png(source: Uint32Array, width: number, rows: number, k: number): Buffer {
  const w = width * k, h = rows * k, raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y += 1) for (let px = 0; px < w; px += 1) raw.writeUIntBE(source[Math.floor(y / k) * width + Math.floor(px / k)]!, y * (w * 3 + 1) + 1 + px * 3, 3);
  const chunk = (type: string, data: Buffer) => {
    const body = Buffer.concat([Buffer.from(type), data]), head = Buffer.alloc(4), tail = Buffer.alloc(4);
    head.writeUInt32BE(data.length); tail.writeUInt32BE(crc(body));
    return Buffer.concat([head, body, tail]);
  };
  const header = Buffer.alloc(13); header.writeUInt32BE(w, 0); header.writeUInt32BE(h, 4); header.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", header), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}
function crc(data: Buffer): number {
  let value = ~0;
  for (const byte of data) { value ^= byte; for (let bit = 0; bit < 8; bit += 1) value = value & 1 ? (value >>> 1) ^ 0xedb88320 : value >>> 1; }
  return ~value >>> 0;
}
