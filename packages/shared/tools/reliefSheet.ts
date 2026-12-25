import { writeFileSync } from "node:fs";
import { GROUND_TILE_PX, paintGroundTile, planGround, type GroundView, type RoomLayout } from "../src/index.js";
import { png } from "./png.js";

/** A piece of ground with paths, a pond, a deck, a hill and steps:  tsx tools/reliefSheet.ts <out.png> [map|above] [scale] */
const [out = "relief.png", view = "map", scale = "2"] = process.argv.slice(2), WIDTH_M = 24, DEPTH_M = 16;
const floor = (id: string, x: number, z: number, width: number, depth: number, look: string, extra = {}) => ({ id, x, z, width, depth, look, ...extra });
const layout = {
  version: 1, dimensions: { width: WIDTH_M, depth: DEPTH_M }, ground: { look: "grass" }, props: [], zones: [], doors: [],
  floors: [
    floor("hill", -6.5, -4, 9, 6, "grass", { rise: 1 }), floor("up", -5, -0.5, 2.4, 1.4, "slabs", { rise: 1, steps: "north" }), floor("hilltop", -8, -5, 4, 2.6, "flowers"),
    floor("path", 0, 2, 24, 2.2, "paving"), floor("path2", 1, 0, 2, 16, "paving"), floor("pond", 7, -3, 7, 5.4, "water", { shape: "round" }),
    floor("bridge", 7, -3, 1.6, 6.6, "deck"), floor("terrace", 7.5, 5.8, 7, 3.4, "deck"), floor("rug", 7.5, 5.8, 3, 1.8, "plush"),
    floor("bed", -4.5, 5.6, 5, 1.6, "soil"), floor("stage", -9, 5.6, 3, 3, "slabs", { rise: 0.6 }), floor("side", -7, 5.6, 1, 1.6, "slabs", { rise: 0.6, steps: "west" }),
  ],
  walls: [{ id: "w", axis: "horizontal", x: 9, z: 3.6, length: 5, thickness: 0.2, height: 2.6 }],
} as unknown as RoomLayout;
const plan = planGround(layout), width = WIDTH_M * 32, height = DEPTH_M * 32, picture = new Uint32Array(width * height), startedAt = performance.now();
let tiles = 0;
for (let row = 0; row * GROUND_TILE_PX < height; row += 1) for (let column = 0; column * GROUND_TILE_PX < width; column += 1) {
  tiles += 1;
  paintGroundTile(plan, column, row, view as GroundView).forEach((colour, i) => {
    const x = column * GROUND_TILE_PX + (i % GROUND_TILE_PX), y = row * GROUND_TILE_PX + Math.floor(i / GROUND_TILE_PX);
    if (x < width && y < height) picture[y * width + x] = colour;
  });
}
console.log(`${((performance.now() - startedAt) / tiles).toFixed(1)} ms per picture of 8 × 8 m`);
writeFileSync(out, png(picture, width, height, Number(scale)));
