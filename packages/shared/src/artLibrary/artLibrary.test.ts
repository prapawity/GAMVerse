import assert from "node:assert/strict";
import test from "node:test";
import { cellEffect, ART_EFFECT, gridFaces } from "../voxelArt/index.js";
import { ART_CATEGORIES, ART_MODELS, artModelDef } from "./index.js";
import { artCatalogEntry } from "./artModelTypes.js";

/** Faces are half the triangles: more than this for one object and a full office gets slow on weak computers. */
const MAX_FACES = 1600;
const MAX_SIZE_CUBES = 32 * 8;

test("asset ids are unique and follow the naming rule, and every text exists in both languages", () => {
  const seen = new Set<string>();
  for (const def of ART_MODELS) {
    assert.ok(!seen.has(def.asset), `${def.asset} exists twice`);
    seen.add(def.asset);
    assert.match(def.asset, /^gv-[a-z0-9]+(-[a-z0-9]+)*$/);
    assert.equal(def.asset, def.finish ? `gv-${def.model}-${def.finish.id}` : `gv-${def.model}`);
    for (const text of [def.name, ...(def.finish ? [def.finish.name] : [])]) { assert.ok(text.en.trim(), def.asset); assert.match(text.th, /[\u0E00-\u0E7F0-9]/, `${def.asset} needs a Thai name`); }
    assert.ok(def.category in ART_CATEGORIES, def.asset);
    assert.equal(artModelDef(def.asset), def);
  }
});

// Building is the slow part, so each model is built once here and all its rules are checked on that grid.
test("every model has its stated size, stands on the floor, is light enough to draw and has a usable seat or top", () => {
  for (const def of ART_MODELS) {
    const grid = def.build(), [nx, ny, nz] = def.size;
    assert.deepEqual([grid.nx, grid.ny, grid.nz], [nx, ny, nz], `${def.asset} size`);
    assert.ok(Math.max(nx, ny, nz) <= MAX_SIZE_CUBES, `${def.asset} is larger than 8 m`);
    const layer = (y: number) => { let n = 0; for (let z = 0; z < nz; z += 1) for (let x = 0; x < nx; x += 1) if (grid.at(x, y, z)) n += 1; return n; };
    assert.ok(def.wall !== undefined || layer(0) > 0, `${def.asset} floats above the floor`);
    assert.ok(layer(ny - 1) > 0, `${def.asset} is stated taller than it is`);
    if (def.top !== undefined) assert.ok(layer(def.top - 1) > nx * nz * 0.3, `${def.asset}: no top at ${def.top}`);
    if (def.seat !== undefined) assert.ok(layer(def.seat - 1) > 20, `${def.asset}: no seat at ${def.seat}`);
    if (def.flat) assert.ok(ny <= 2, `${def.asset} is flat but ${ny} cubes high`);
    if (def.blocks) assert.ok(def.solid && def.blocks[0] <= nx && def.blocks[1] <= nz, `${def.asset} blocks more ground than it covers`);
    if (def.light) assert.ok(def.wall !== undefined || grid.cells.some((cell) => cellEffect(cell) === ART_EFFECT.glow), `${def.asset} throws light but nothing in it glows`);
    const faces = gridFaces(grid).length;
    assert.ok(faces <= MAX_FACES, `${def.asset} has ${faces} faces, more than ${MAX_FACES}`);
  }
});

test("the catalog entry carries size in metres, blocking, seat and placement", () => {
  const entry = artCatalogEntry({ asset: "gv-x", model: "x", name: { en: "X", th: "เอ็กซ์" }, category: "seating", size: [32, 32, 16], solid: true, blocks: [16, 8], seat: 14, build: () => { throw new Error("the catalog must not build models"); } });
  assert.deepEqual([entry.width, entry.height, entry.depth, entry.collisionWidth, entry.collisionDepth], [1, 1, 0.5, 0.5, 0.25]);
  assert.equal(entry.interaction, "sit");
  assert.equal(entry.seatHeight, 14 / 32);
  assert.equal(entry.collision, true);
});
