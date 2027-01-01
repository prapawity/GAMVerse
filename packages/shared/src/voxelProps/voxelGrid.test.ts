import assert from "node:assert/strict";
import test from "node:test";
import { VOXEL_ANIM, VOXELS_PER_M, VoxelGrid, voxelBoxes } from "./voxelGrid.js";

test("a solid one-colour block merges into a single box at real size, centred on x/z", () => {
  const grid = new VoxelGrid(16, 8, 32).box(0, 0, 0, 16, 8, 32, "#AABBCC");
  assert.deepEqual(voxelBoxes(grid), [[0, 0, 0, 1, 0.5, 2, "#aabbcc", 0]]);
});

test("colours and animation channels never merge across each other", () => {
  const grid = new VoxelGrid(4, 1, 1).box(0, 0, 0, 2, 1, 1, "#111111").box(2, 0, 0, 3, 1, 1, "#222222").set(3, 0, 0, "#222222", VOXEL_ANIM.glow);
  const boxes = voxelBoxes(grid);
  assert.equal(boxes.length, 3);
  assert.deepEqual(boxes.map((b) => [b[3] * VOXELS_PER_M, b[6], b[7]]), [[2, "#111111", 0], [1, "#222222", 0], [1, "#222222", VOXEL_ANIM.glow]]);
});

test("every filled voxel is covered exactly once by the boxes", () => {
  const grid = new VoxelGrid(10, 10, 10).blob(5, 5, 5, 4.5, 4.5, 4.5, (x, y) => (y % 2 ? "#ff0000" : "#00ff00"));
  const filled = grid.cells.reduce((n, c) => n + (c ? 1 : 0), 0);
  const volume = voxelBoxes(grid).reduce((n, b) => n + Math.round(b[3] * b[4] * b[5] * VOXELS_PER_M ** 3), 0);
  assert.equal(volume, filled);
});

test("voxel props enter the catalog at real size; seats offer sit and are turned to face -z", async () => {
  const { VOXEL_PROPS, voxelPropBoxes, voxelPropCatalogEntry, buildVoxelProp } = await import("./index.js");
  const chair = VOXEL_PROPS.find((def) => def.seat !== undefined)!;
  const entry = voxelPropCatalogEntry(chair);
  assert.equal(entry.width, chair.size[0] / VOXELS_PER_M);
  assert.equal(entry.interaction, "sit");
  const drawn = voxelPropBoxes(chair), raw = voxelBoxes(buildVoxelProp(chair));
  assert.deepEqual(drawn.map((b) => [b[0], b[2]]), raw.map((b) => [-b[0], -b[2]]));
  assert.equal(new Set(VOXEL_PROPS.map((def) => def.asset)).size, VOXEL_PROPS.length, "asset ids are unique");
});

test("a range with equal ends draws a one-voxel sheet, kept inside the grid", () => {
  const grid = new VoxelGrid(4, 4, 4).box(0, 0, 4, 4, 4, 4, "#ffffff");
  assert.equal(grid.get(2, 2, 3), "#ffffff");
  assert.equal(grid.get(2, 2, 2), null);
});

test("the catalog holds about 1,000 voxel props; every one draws boxes inside its footprint", async () => {
  const { VOXEL_PROPS, voxelPropBoxes } = await import("./index.js");
  assert.ok(VOXEL_PROPS.length >= 1000, `${VOXEL_PROPS.length} props`);
  for (const def of VOXEL_PROPS) {
    const boxes = voxelPropBoxes(def);
    assert.ok(boxes.length > 0, `${def.asset} draws something`);
    const [nx, ny, nz] = def.size.map((v) => v / VOXELS_PER_M) as [number, number, number];
    for (const [x, y, z, w, h, d] of boxes) assert.ok(Math.abs(x) + w / 2 <= nx / 2 + 1e-9 && y + h <= ny + 1e-9 && Math.abs(z) + d / 2 <= nz / 2 + 1e-9, `${def.asset} stays in its footprint`);
  }
});

test("a box of one colour is the same box as voxel by voxel, also across the edges, between voxels and as a hole", () => {
  for (const [from, to] of [[1, 5], [-3, 4], [2, 20], [0.5, 3.25], [5, 2], [9, 12], [3, 3]] as const) for (const paint of ["#AB1234", null]) {
    const filled = () => new VoxelGrid(6, 6, 6).box(0, 0, 0, 6, 6, 6, "#00ff00", VOXEL_ANIM.glow), byVoxel = filled();
    // A paint function cannot make holes, so the expected ones are made with set.
    byVoxel.box(from, from, from, to, to, to, (x, y, z) => { byVoxel.set(x, y, z, paint, VOXEL_ANIM.sway); return null; });
    const { cells, anims, palette } = filled().box(from, from, from, to, to, to, paint, VOXEL_ANIM.sway);
    assert.deepEqual({ cells, anims, palette }, { cells: byVoxel.cells, anims: byVoxel.anims, palette: byVoxel.palette }, `${from} to ${to} in ${paint}`);
  }
});

test("badminton net strands stay thin enough to see the other player at eye level", async () => {
  const { BADMINTON_COURT } = await import("./badmintonCourt.js");
  const { voxelPropBoxes } = await import("./voxelPropTypes.js");
  const strands = voxelPropBoxes(BADMINTON_COURT).filter(([, y, , , , , color]) => y > 0.7 && color === "#203646");
  assert.ok(strands.some(([, , , w]) => w > 5));
  assert.ok(strands.some(([, , , , h]) => h > 0.5));
  assert.ok(strands.every(([, , , w, h, d]) => d < 0.02 && Math.min(w, h) < 0.02));
});

test("both 3v3 rims are open and match the scoring planes on the court", async () => {
  const { BASKETBALL_COURT } = await import("./basketballCourt.js");
  const rules = await import("../basketball.js");
  const { buildVoxelProp, VOXELS_PER_M } = await import("./index.js");
  const grid = buildVoxelProp(BASKETBALL_COURT);
  assert.equal(grid.nx, rules.BASKETBALL_COURT_WIDTH_M * VOXELS_PER_M);
  assert.equal(grid.nz, rules.BASKETBALL_COURT_DEPTH_M * VOXELS_PER_M);
  for (const side of [-1, 1]) {
    const z = grid.nz / 2 + side * rules.BASKETBALL_HOOP_DISTANCE_M * VOXELS_PER_M;
    const y = Math.round(rules.BASKETBALL_HOOP_HEIGHT_M * VOXELS_PER_M);
    const radius = Math.round(rules.BASKETBALL_HOOP_RADIUS_M * VOXELS_PER_M);
    assert.equal(grid.get(grid.nx / 2, y, z), null);
    assert.equal(grid.get(grid.nx / 2 + radius, y, z), "#ff502c");
    assert.equal(grid.get(grid.nx / 2 - radius, y, z), "#ff502c");
  }
});
