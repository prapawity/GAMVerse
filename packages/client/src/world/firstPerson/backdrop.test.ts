import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { cloudGeometry, ringGeometry } from "./backdrop";
import { FAR_RINGS, paintHills, paintMountains, paintTreeRow, ringPath } from "./farLand";
import { MOODS } from "./skyMood";
import { CLOUD_SHEET, paintCloudSheet, paintSky, type Picture } from "./skyPicture";

const solid = ({ data }: Picture, at: number) => data[at * 4 + 3] === 255;
const light = ({ data }: Picture, at: number) => data[at * 4]! * 0.3 + data[at * 4 + 1]! * 0.59 + data[at * 4 + 2]! * 0.11;

test("land closes the horizon on every side: no column of trees or hills has a hole at its foot", () => {
  for (const mood of ["day", "evening"] as const) for (const picture of [paintTreeRow(MOODS[mood].trees), paintHills(MOODS[mood].hills), paintMountains(MOODS[mood].mountains)]) {
    for (let x = 0; x < picture.width; x += 1) for (let up = 0; up < picture.height * 0.12; up += 1) assert.ok(solid(picture, (picture.height - 1 - up) * picture.width + x), `${mood} column ${x}`);
    let sky = 0;
    for (let x = 0; x < picture.width; x += 1) if (!solid(picture, x)) sky += 1;
    assert.ok(sky > picture.width * 0.9, "and hardly anything is cut off on top");
  }
});

test("each layer rises over the one before it, seen from the middle of the map and from its edge", () => {
  const top = ({ distanceM, heightM, bottomM }: { distanceM: number; heightM: number; bottomM: number }, share: number, extra: number) => (bottomM + heightM * share - 1.3) / (distanceM + extra);
  for (const extra of [0, 40]) {
    assert.ok(top(FAR_RINGS.hills, 0.75, extra) > top(FAR_RINGS.trees, 0.6, extra), `${extra}`);
    assert.ok(top(FAR_RINGS.mountains, 0.8, extra) > top(FAR_RINGS.hills, 0.7, extra), `${extra}`);
  }
  // The meadow around the map is 48 m wide; the trees stand on it.
  assert.ok(FAR_RINGS.trees.distanceM < 48);
});

test("the farther away, the lighter the land", () => {
  for (const mood of ["day"] as const) { const tone = (colour: number) => ((colour >> 16) & 255) * 0.3 + ((colour >> 8) & 255) * 0.59 + (colour & 255) * 0.11, { trees, hills, mountains } = MOODS[mood]; assert.ok(tone(trees.middle) < tone(hills.middle) && tone(hills.middle) < tone(mountains.middle)); }
});

test("the sky is light at the horizon and deep above, without rough steps", () => {
  for (const mood of ["day", "evening"] as const) {
    const sky = paintSky(MOODS[mood]), rows = Array.from({ length: sky.height }, (_, y) => light(sky, y * sky.width));
    assert.ok(rows.at(-1)! > rows[0]! + 60, mood);
    for (let y = 1; y < rows.length; y += 1) assert.ok(Math.abs(rows[y]! - rows[y - 1]!) < 14, `${mood} row ${y}: ${rows[y]! - rows[y - 1]!}`);
  }
});

test("every cloud of the sheet has a shape of its own and air around it", () => {
  const sheet = paintCloudSheet(MOODS.day), shapes = new Set<number>();
  for (let shape = 0; shape < CLOUD_SHEET.columns * CLOUD_SHEET.rows; shape += 1) {
    const left = (shape % CLOUD_SHEET.columns) * CLOUD_SHEET.widthPx, top = Math.floor(shape / CLOUD_SHEET.columns) * CLOUD_SHEET.heightPx;
    let filled = 0;
    for (let y = 0; y < CLOUD_SHEET.heightPx; y += 1) for (let x = 0; x < CLOUD_SHEET.widthPx; x += 1) if (solid(sheet, (top + y) * sheet.width + left + x)) { filled += 1; assert.ok(x > 0 && x < CLOUD_SHEET.widthPx - 1 && y < CLOUD_SHEET.heightPx - 1, `cloud ${shape} touches its neighbour`); }
    assert.ok(filled > 400, `cloud ${shape}: ${filled}`);
    shapes.add(filled);
  }
  assert.ok(shapes.size >= 6);
});

test("the rings close around the map and their pictures meet", () => {
  const path = ringPath(76, 84, 38), first = path[0]!, last = path.at(-1)!;
  assert.deepEqual([first.x, first.z], [last.x, last.z]);
  for (const { x, z } of path) assert.ok(Math.abs(Math.hypot(Math.max(0, Math.abs(x) - 38), Math.max(0, Math.abs(z) - 42)) - 38) < 1e-6);
  const uv = ringGeometry(FAR_RINGS.trees, 76, 84).getAttribute("uv");
  assert.equal(uv.getX(uv.count - 1) % 1, 0);
});

test("clouds stand upright over the hills and face the eyes", () => {
  const position = cloudGeometry().getAttribute("position"), at = (i: number) => new THREE.Vector3().fromBufferAttribute(position, i);
  for (let i = 0; i < position.count; i += 4) {
    const [a, b, , d] = [at(i), at(i + 1), at(i + 2), at(i + 3)], middle = at(i).add(at(i + 2)).multiplyScalar(0.5);
    assert.ok(a.y > 0 && Math.abs(a.y - b!.y) < 1e-3 && d!.y > a.y, "flat bottom below");
    assert.ok(Math.abs(b!.clone().sub(a).normalize().dot(middle.normalize())) < 1e-3);
  }
});
