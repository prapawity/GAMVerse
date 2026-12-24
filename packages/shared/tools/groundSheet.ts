import { writeFileSync } from "node:fs";
import { FLOOR_LOOKS, GROUND_TILE_PX, hexRgb, paintGroundTile, planGround, ROOM_WALL_FINISHES, SEE_THROUGH, WALL_LOOKS, type FloorLookId } from "../src/index.js";
import { png } from "./png.js";

/** Pictures of every floor (lying on grass, so its edge shows) and every wall:  tsx tools/groundSheet.ts <floors.png> <walls.png> [scale] */
const [floorsOut = "floors.png", wallsOut = "walls.png", scale = "2"] = process.argv.slice(2);
const CELL_M = 4, COLUMNS = 6, ids = Object.keys(FLOOR_LOOKS) as FloorLookId[], rows = Math.ceil(ids.length / COLUMNS), width = 40, depth = 40;
const floors = ids.map((look, i) => ({ id: look, look, width: 3.4, depth: 3.4, x: -width / 2 + (i % COLUMNS) * CELL_M + CELL_M / 2, z: -depth / 2 + Math.floor(i / COLUMNS) * CELL_M + CELL_M / 2, ...(look === "water" ? { shape: "round" as const } : {}) }));
const plan = planGround({ dimensions: { width, depth }, ground: { look: "grass" }, floors, walls: [], doors: [] });
const w = COLUMNS * CELL_M * 32, h = rows * CELL_M * 32, picture = new Uint32Array(w * h);
for (let ty = 0; ty * GROUND_TILE_PX < h; ty += 1) for (let tx = 0; tx * GROUND_TILE_PX < w; tx += 1) paintGroundTile(plan, tx, ty).forEach((colour, i) => {
  const x = tx * GROUND_TILE_PX + (i % GROUND_TILE_PX), y = ty * GROUND_TILE_PX + Math.floor(i / GROUND_TILE_PX);
  if (x < w && y < h) picture[y * w + x] = colour;
});
writeFileSync(floorsOut, png(picture, w, h, Number(scale)));

const WALL_W = 150, WALL_H = 60, GAP = 8, PER_ROW = 5, wallRows = Math.ceil(ROOM_WALL_FINISHES.length / PER_ROW), ww = PER_ROW * (WALL_W + GAP) + GAP, wh = wallRows * (WALL_H + 6 + GAP) + GAP, walls = new Uint32Array(ww * wh).fill(0xdba873);
ROOM_WALL_FINISHES.forEach((finish, n) => {
  const look = WALL_LOOKS[finish], paint = look.paint(hexRgb(look.colour)), left = GAP + (n % PER_ROW) * (WALL_W + GAP), top = GAP + Math.floor(n / PER_ROW) * (WALL_H + 6 + GAP);
  for (let u = 0; u < WALL_W; u += 1) for (let v = 0; v < WALL_H + 6; v += 1) { const colour = v >= WALL_H ? look.cap : paint(u, v, WALL_H); if (colour !== SEE_THROUGH) walls[(top + WALL_H + 5 - v) * ww + left + u] = colour; }
});
writeFileSync(wallsOut, png(walls, ww, wh, Number(scale)));
