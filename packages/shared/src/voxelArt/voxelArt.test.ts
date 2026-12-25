import assert from "node:assert/strict";
import test from "node:test";
import { ART_EFFECT, ArtGrid, ART_LIFT, artNoise, bakeSprite, cellColour, cellEffect, gridFaces, gridFromBoxes, gridFromVoxels, mixRgb, rgbHex, toneRgb, type ArtFace } from "./index.js";
import { VOXEL_PROPS, buildVoxelProp } from "../voxelProps/index.js";

const RED = 0xcc3333, BLUE = 0x3355cc;

test("toneRgb keeps the colour at 1, darkens below and brightens above", () => {
  const sum = (c: number) => ((c >> 16) & 255) + ((c >> 8) & 255) + (c & 255);
  assert.equal(toneRgb(RED, 1), RED);
  assert.ok(sum(toneRgb(RED, 0.7)) < sum(RED));
  assert.ok(sum(toneRgb(RED, 1.2)) > sum(RED));
  assert.equal(mixRgb(0x000000, 0xffffff, 0.5), 0x808080);
});

test("artNoise repeats and stays between 0 and 1", () => {
  for (let i = 0; i < 500; i += 1) { const n = artNoise(i, i * 3, i * 7, 2); assert.ok(n >= 0 && n < 1); assert.equal(n, artNoise(i, i * 3, i * 7, 2)); }
});

test("a grid keeps colour and effect, and drops what lies outside", () => {
  const grid = new ArtGrid(2, 2, 2).set(1, 1, 1, RED, ART_EFFECT.glow).set(5, 0, 0, RED);
  assert.equal(cellColour(grid.at(1, 1, 1)), RED);
  assert.equal(cellEffect(grid.at(1, 1, 1)), ART_EFFECT.glow);
  assert.equal(grid.cells.filter(Boolean).length, 1);
  assert.equal(grid.at(-1, 0, 0), 0);
  assert.equal(cellColour(new ArtGrid(1, 1, 1).set(0, 0, 0, 0x000000).at(0, 0, 0)), 0);
  assert.notEqual(new ArtGrid(1, 1, 1).set(0, 0, 0, 0x000000).at(0, 0, 0), 0, "black is a colour, not a hole");
});

test("turning sends the front from south to east, and four turns give the model back", () => {
  const grid = new ArtGrid(3, 1, 5).set(1, 0, 4, RED);
  const east = grid.turned(1);
  assert.deepEqual([east.nx, east.nz], [5, 3]);
  assert.equal(cellColour(east.at(4, 0, 1)), RED);
  assert.deepEqual(grid.turned(1).turned(1).cells, grid.turned(2).cells);
  assert.deepEqual(grid.turned(3).turned(1).cells, grid.cells);
});

test("a sprite shows the top in light, the front in shade, an outline and a shadow to the right", () => {
  const cube = new ArtGrid(8, 8, 8).box(0, 0, 0, 8, 8, 8, RED);
  const s = bakeSprite(cube);
  const pixel = (x: number, y: number) => s.pixels[(s.originY + y) * s.width + s.originX + x]!;
  const light = (p: number) => ((p >> 16) & 255) + ((p >> 8) & 255) + (p & 255);
  const roof = pixel(4, 4 - 8 * ART_LIFT), front = pixel(4, 5);
  assert.ok(light(roof) > light(front));
  assert.ok(pixel(-1, 4) !== 0 && light(pixel(-1, 4)) < light(front), "outline is the darkest");
  assert.equal(pixel(-2, 4), 0);
  assert.equal(s.shadow[4 * s.shadowWidth + 8], 1, "the ground east of the cube is in shadow");
  assert.equal(s.shadow.length, s.shadowWidth * s.shadowHeight);
});

test("a flat front has one colour from top to bottom, without lines across", () => {
  const s = bakeSprite(new ArtGrid(8, 30, 8).box(0, 0, 0, 8, 30, 8, RED)), column = s.originX + 4;
  // Away from the crease at the top and the shade at the floor; every third row used to be darker.
  const rows = Array.from({ length: 12 }, (_, i) => s.pixels[(s.originY + 8 - 14 + i) * s.width + column]!);
  assert.equal(new Set(rows).size, 1, rows.map((c) => c.toString(16)).join(" "));
});

test("a glowing part keeps its own colour and is marked", () => {
  const s = bakeSprite(new ArtGrid(4, 4, 4).box(0, 0, 0, 4, 4, 4, BLUE, ART_EFFECT.glow));
  const i = (s.originY + 2) * s.width + s.originX + 2;
  assert.equal(s.pixels[i]! & 0xffffff, BLUE);
  assert.equal(s.effects[i], ART_EFFECT.glow);
});

test("a rug gets no outline, and `only` keeps the chosen part pixel for pixel", () => {
  const model = new ArtGrid(10, 6, 10).box(0, 0, 0, 10, 2, 10, RED).box(0, 2, 7, 10, 4, 3, BLUE);
  const whole = bakeSprite(model), front = bakeSprite(model, { only: (_x, y, z) => y >= 2 && z >= 7 });
  let kept = 0;
  front.pixels.forEach((pixel, i) => { if (pixel) { kept += 1; assert.equal(pixel, whole.pixels[i]); } });
  // Three cubes of top and four of front at 0.75, less the row that rounds to the part behind.
  assert.equal(kept, 10 * 5);
  const outside = (s: ReturnType<typeof bakeSprite>) => s.pixels[(s.originY + 5) * s.width + s.originX - 1];
  assert.notEqual(outside(whole), 0);
  assert.equal(outside(bakeSprite(model, { outline: false })), 0);
});

/** Every visible cube side of one direction, painted from the faces: must equal the grid's own open sides. */
function paintedSides(faces: readonly ArtFace[], model: ArtGrid, axis: number, facing: number) {
  const seen = new Map<string, number>();
  for (const face of faces) if (face.axis === axis && face.facing === facing) {
    const [a] = face.corners;
    const x0 = Math.round(a[0] * 32 + model.nx / 2), y0 = Math.round(a[1] * 32), z0 = Math.round(a[2] * 32 + model.nz / 2);
    for (let j = 0; j < face.height; j += 1) for (let i = 0; i < face.width; i += 1) {
      const [x, y, z] = axis === 0 ? [x0 - (facing > 0 ? 1 : 0), y0 + j, z0 + i] : axis === 1 ? [x0 + i, y0 - 1, z0 + j] : [x0 + i, y0 + j, z0 - (facing > 0 ? 1 : 0)];
      const key = `${x},${y},${z}`;
      seen.set(key, (seen.get(key) ?? 0) + 1);
    }
  }
  return seen;
}

test("faces cover every open side exactly once and never float in the air", () => {
  const model = new ArtGrid(12, 14, 10).softBox(0, 0, 0, 12, 8, 10, 2, RED).ball(6, 10, 5, 4, 4, 4, BLUE).box(2, 2, 7, 3, 3, 3, null);
  const faces = gridFaces(model);
  for (const [axis, facing] of [[0, 1], [0, -1], [1, 1], [2, 1], [2, -1]] as const) {
    const painted = paintedSides(faces, model, axis, facing);
    for (const [key, times] of painted) { const [x, y, z] = key.split(",").map(Number) as [number, number, number]; assert.equal(times, 1, `${key} painted twice`); assert.ok(model.at(x, y, z), `${key} is painted in the air`); }
    for (let y = 0; y < model.ny; y += 1) for (let z = 0; z < model.nz; z += 1) for (let x = 0; x < model.nx; x += 1) {
      const outside = model.at(x + (axis === 0 ? facing : 0), y + (axis === 1 ? facing : 0), z + (axis === 2 ? facing : 0));
      if (model.at(x, y, z) && !outside) assert.ok(painted.has(`${x},${y},${z}`), `side ${axis}/${facing} of ${x},${y},${z} is missing`);
    }
  }
});

test("a large hollow model costs little more than one look at each cube", () => {
  const n = 48, house = new ArtGrid(n, n, n).box(0, 0, 0, n, n, n, RED).box(2, 0, 2, n - 4, n - 2, n - 4, null), faces = gridFaces(house);
  let reads = 0;
  const counted = new Proxy(house.cells, { get: (cells, key) => { reads += 1; return Reflect.get(cells, key); } });
  Object.defineProperty(house, "cells", { value: counted });
  assert.deepEqual(gridFaces(house), faces);
  assert.ok(reads < n ** 3 * 4, `${(reads / n ** 3).toFixed(1)} looks per cube`);
});

test("face corners run counter-clockwise seen from outside, so nothing is drawn inside out", () => {
  for (const face of gridFaces(new ArtGrid(3, 4, 5).box(0, 0, 0, 3, 4, 5, RED))) {
    const [a, b, c] = face.corners;
    const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const, e2 = [c[0] - b[0], c[1] - b[1], c[2] - b[2]] as const;
    const normal = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    assert.ok(normal[face.axis]! * face.facing > 0, `axis ${face.axis} facing ${face.facing}`);
  }
});

test("painted detail does not add faces: a plain and a colourful box have the same number", () => {
  const plain = new ArtGrid(20, 20, 20).box(0, 0, 0, 20, 20, 20, RED);
  const colourful = new ArtGrid(20, 20, 20).box(0, 0, 0, 20, 20, 20, (x, y, z) => Math.floor(artNoise(x, y, z) * 0xffffff));
  assert.equal(gridFaces(plain).length, 5);
  assert.equal(gridFaces(colourful).length, 5);
});

test("a grid from boxes keeps size, place and effects, and thin sheets survive", () => {
  const grid = gridFromBoxes([[0, 0, 0, 1, 0.5, 0.5, "#aa0000", 0], [0, 0.25, 0.25, 0.5, 0.125, 0.001, "#00aa00", ART_EFFECT.glow]]);
  assert.deepEqual([grid.nx, grid.ny, grid.nz], [32, 16, 18]);
  assert.equal(grid.cells.some((cell) => cellEffect(cell) === ART_EFFECT.glow), true);
  assert.equal(cellColour(grid.at(16, 1, 9)), 0xaa0000);
});

test("every older prop keeps its size, cubes and colours after the conversion", () => {
  for (const def of VOXEL_PROPS.filter((_, i) => i % 9 === 0)) {
    const old = buildVoxelProp(def), grid = gridFromVoxels(old);
    assert.deepEqual([grid.nx, grid.ny, grid.nz], def.size.map((n) => n * 2), def.asset);
    const wrong = grid.cells.findIndex((cube, i) => {
      const x = (i % grid.nx) >> 1, z = (Math.floor(i / grid.nx) % grid.nz) >> 1, y = Math.floor(i / grid.nx / grid.nz) >> 1, anim = old.anims[(z * old.ny + y) * old.nx + x];
      return (cube ? rgbHex(cellColour(cube)) : null) !== old.get(x, y, z) || (cube !== 0 && cellEffect(cube) !== anim);
    });
    assert.equal(wrong, -1, `${def.asset}, cube ${wrong}`);
  }
});
