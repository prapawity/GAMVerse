import assert from "node:assert/strict";
import test from "node:test";
import { FLOOR_LOOKS, generateVillage, groundHeight, groundRelief, planGround, ART_VOXELS_PER_M } from "@gammyverse/shared";
import { boxModelFor } from "../../assets/boxModels/boxModels";
import { edgeLevels, meadowSlopeGeometry, SLOPE_M, slopeHeightM } from "../surfaces/meadowSlopes";
import { brightness } from "./armShape";
import { GrassTufts, TuftField, TUFTS, tuftScale } from "./grassTufts";
import { findHouses, houseAt, houseDoors } from "./houses";
import { stepEdgeGeometry, stepEdges, STEP_EDGE_COLOUR } from "./stepEdges";
import { houseFronts, isGrass, MEADOW, meadowPlants } from "./surroundings";
import { paintTufts, TUFT_SHEET } from "./tuftPicture";

const { layout } = generateVillage({ teamCount: 4, peoplePerTeam: 6, teamNames: ["Design", "Sales", "Finance", "Support"], seed: 7 }), size = layout.dimensions!;
const houses = findHouses(layout), doors = houseDoors(layout, houses), fronts = houseFronts(layout, houses, doors), plan = planGround(layout), relief = groundRelief(plan), heightAt = groundHeight(layout);

test("outer walls have windows where the rooms have them, and something on every long bare stretch", () => {
  assert.ok(fronts.length > houses.length * 2, `${fronts.length}`);
  const windows = fronts.filter((extra) => extra.asset.startsWith("gv-window-"));
  assert.ok(windows.length > houses.length / 2, `${windows.length} windows`);
  for (const extra of fronts) assert.ok(boxModelFor(extra.asset), extra.asset);
  for (const extra of fronts) {
    const way = { x: Math.sin(extra.rotation), z: Math.cos(extra.rotation) };
    assert.equal(houseAt(houses, { x: extra.x + way.x * 0.7, z: extra.z + way.z * 0.7 }), -1, `${extra.asset} looks to the outside`);
  }
});

test("nothing of it stands in front of a door or in the way", () => {
  for (const extra of fronts) for (const door of doors) assert.ok(Math.hypot(extra.x - door.x, extra.z - door.z) > door.widthM / 2 + 0.6, `${extra.asset} at ${door.label}`);
  for (const bush of fronts.filter((extra) => extra.asset.startsWith("gv-bush"))) assert.ok(isGrass(layout, bush.x, bush.z), "bushes grow in the grass");
});

test("every browser puts the same things in the same places", () => {
  assert.deepEqual(houseFronts(layout, houses, doors), fronts);
  assert.deepEqual(meadowPlants(size), meadowPlants(size));
});

test("the meadow around the map has bushes and trees, none of them on the map and no tree close to it", () => {
  const plants = meadowPlants(size, heightAt), away = (x: number, z: number) => Math.hypot(Math.max(0, Math.abs(x) - size.width / 2), Math.max(0, Math.abs(z) - size.depth / 2));
  assert.ok(plants.length > 40, `${plants.length}`);
  for (const { asset, x, z } of plants) { assert.ok(away(x, z) >= MEADOW.fromM && away(x, z) <= MEADOW.toM); if (asset.startsWith("gv-tree")) assert.ok(away(x, z) > 8, asset); assert.ok(boxModelFor(asset), asset); }
});

test("the meadow rises to the edge of the map, so no line is left between them", () => {
  const edge = (["north", "south", "west", "east"] as const).map((side) => edgeLevels(relief, plan.widthPx, plan.depthPx, side));
  const high = Math.max(...edge.flat().map((stretch) => stretch.level));
  assert.ok(high > 0, "this village ends on a terrace");
  const geometry = meadowSlopeGeometry(relief, plan.widthPx, plan.depthPx)!, position = geometry.getAttribute("position"), ys = Array.from({ length: position.count }, (_, i) => position.getY(i));
  assert.ok(Math.abs(Math.max(...ys) - high / ART_VOXELS_PER_M) < 1e-6 && Math.min(...ys) === 0, "from the height of the edge down to the meadow");
  const m = (px: number) => px / ART_VOXELS_PER_M, corners = new Set(Array.from({ length: position.count }, (_, i) => [position.getX(i), position.getY(i), position.getZ(i)].map((value) => value.toFixed(2)).join()));
  edge.forEach((stretches, side) => { for (const { from, to, level } of stretches) if (level > 0) {
    const place = (along: number, away: number, y: number) => [[along, y, -away], [along, y, m(plan.depthPx) + away], [-away, y, along], [m(plan.widthPx) + away, y, along]][side]!.map((value) => (value + 0).toFixed(2)).join().replace(/-0\.00/g, "0.00");
    for (const along of [m(from), m(to)]) assert.ok(corners.has(place(along, 0, m(level))) && corners.has(place(along, SLOPE_M, 0)), `side ${side} at ${along} m: up to the edge and down to the meadow`);
  } });
  geometry.dispose();
  assert.equal(meadowSlopeGeometry({ tops: [{ left: 0, right: 64, top: 0, bottom: 64, level: 0 }] }, 64, 64), null, "a flat map needs none");
  const at = (x: number) => slopeHeightM(x, 10, 20, 20, () => 1.5);
  assert.deepEqual([at(-SLOPE_M), at(-SLOPE_M / 2), at(-1e-9) > 1.49], [0, 0.75, true]);
});

test("every step has a dark edge in front that is at least three times as dark as the stone", () => {
  const edges = stepEdges(plan, relief), flights = layout.floors!.filter((floor) => floor.steps);
  assert.ok(flights.length > 0 && edges.length >= flights.length * 4, `${edges.length} edges of ${flights.length} flights`);
  const linear = (value: number) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4), luminance = (colour: number) => [16, 8, 0].reduce((sum, shift, i) => sum + [0.2126, 0.7152, 0.0722][i]! * linear(((colour >> shift) & 255) / 255), 0);
  for (const { look, color } of flights) { const stone = Number.parseInt((color ?? FLOOR_LOOKS[look].colour).slice(1), 16); assert.ok((luminance(stone) + 0.05) / (luminance(STEP_EDGE_COLOUR) + 0.05) >= 3, `${look}`); }
  const geometry = stepEdgeGeometry(edges), normal = geometry.getAttribute("normal"), position = geometry.getAttribute("position"), index = geometry.index!;
  for (let i = 0; i < index.count; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => index.getX(i + k)) as [number, number, number], of = (n: number) => [position.getX(n), position.getY(n), position.getZ(n)] as const, [p, q, r] = [of(a), of(b), of(c)];
    const u = q.map((v, k) => v - p[k]!), w = r.map((v, k) => v - p[k]!), dot = (u[1]! * w[2]! - u[2]! * w[1]!) * normal.getX(a) + (u[2]! * w[0]! - u[0]! * w[2]!) * normal.getY(a) + (u[0]! * w[1]! - u[1]! * w[0]!) * normal.getZ(a);
    assert.ok(dot > 0, "seen from the front");
  }
  geometry.dispose();
});

test("grass stands on grass only, away from walls and things, and the same place always has the same tuft", () => {
  const field = new TuftField(layout), tufts = [[-size.width / 3, 0], [size.width / 3, 0], [0, -size.depth / 3], [0, size.depth / 3], [0, 0]].flatMap(([x, z]) => field.near(x!, z!));
  assert.ok(tufts.length > 60, `${tufts.length}`);
  for (const { x, z, y } of tufts) {
    assert.ok(isGrass(layout, x, z) && houseAt(houses, { x, z }) === -1);
    assert.ok(Math.abs(y - heightAt(x, z)) < 1e-9);
    assert.ok(!layout.props.some((prop) => Math.hypot(prop.x - x, prop.z - z) < 0.3));
  }
  assert.deepEqual(new TuftField(layout).near(0, 0), field.near(0, 0));
});

test("tufts come up slowly at the end of their circle and stay few", () => {
  assert.deepEqual([tuftScale(0), tuftScale(TUFTS.fullM), tuftScale(TUFTS.endM)], [1, 1, 0]);
  const tufts = new GrassTufts(layout, { x: 30, z: 30 }), mesh = tufts.root.children[0] as unknown as { geometry: { drawRange: { count: number } } };
  tufts.frame({ x: 30, z: 30 });
  const near = mesh.geometry.drawRange.count;
  assert.ok(near > 0 && near <= TUFTS.most * 12);
  tufts.frame({ x: 30.05, z: 30 });
  assert.equal(mesh.geometry.drawRange.count, near);
  tufts.frame({ x: 5000, z: 5000 });
  assert.equal(Number.isFinite(mesh.geometry.drawRange.count), true);
  tufts.dispose();
});

test("every tuft of the sheet is green, stands on the ground and keeps to its own picture", () => {
  const { width, data } = paintTufts(), { columns, rows, widthPx, heightPx } = TUFT_SHEET;
  for (let row = 0; row < rows; row += 1) for (let column = 0; column < columns; column += 1) {
    let feet = 0, green = 0, all = 0;
    for (let y = 0; y < heightPx; y += 1) for (let x = 0; x < widthPx; x += 1) {
      const at = ((row * heightPx + y) * width + column * widthPx + x) * 4;
      if (!data[at + 3]) continue;
      all += 1;
      if (data[at + 1]! > data[at]! && data[at + 1]! > data[at + 2]!) green += 1;
      if (y === heightPx - 1) feet += 1;
      assert.ok(brightness((data[at]! << 16) | (data[at + 1]! << 8) | data[at + 2]!) > 20);
    }
    assert.ok(feet > 2 && green > all * 0.6, `${row}:${column}`);
  }
});
