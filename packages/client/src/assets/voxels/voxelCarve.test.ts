import assert from "node:assert/strict";
import test from "node:test";
import { buildVoxelMesh, carveVoxels, exposedFaceColour, voxelFaceColour } from "./voxelCarve.ts";
import type { RgbaImage } from "../pixelSprites/pixelSpriteCleanup.ts";

function view(width: number, height: number, solid: (col: number, row: number) => boolean, colour: [number, number, number]): RgbaImage {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let row = 0; row < height; row += 1) for (let col = 0; col < width; col += 1) if (solid(col, row)) data.set([...colour, 255], (row * width + col) * 4);
  return { width, height, data };
}

test("a full cube carves solid and shows only its outer faces, coloured per view", () => {
  const d = { nx: 2, ny: 2, nz: 2 };
  const views = { front: view(2, 2, () => true, [255, 0, 0]), side: view(2, 2, () => true, [0, 255, 0]), top: view(2, 2, () => true, [0, 0, 255]) };
  const solid = carveVoxels(views, d);
  assert.equal(solid.reduce((a, b) => a + b, 0), 8);
  const mesh = buildVoxelMesh(views, d, solid, 1);
  assert.equal(mesh.faceCount, 6, "greedy meshing merges each flat side of one colour into a single quad");
  const topFace = [...mesh.normals].findIndex((v, i) => i % 3 === 1 && v === 1);
  assert.deepEqual([...mesh.colors.subarray(topFace - 1, topFace + 2)], [0, 0, 1], "top faces use the top view");
});

test("a gap in the front view carves through (chair legs stay separate)", () => {
  const d = { nx: 3, ny: 2, nz: 1 };
  // Front: two legs on the bottom row with a gap in the middle, solid seat row on top.
  const front = view(3, 2, (col, row) => row === 0 || col !== 1, [200, 120, 60]);
  const views = { front, side: view(1, 2, () => true, [1, 1, 1]), top: view(3, 1, () => true, [1, 1, 1]) };
  const solid = carveVoxels(views, d);
  // y=0 is the bottom row (image row 1): middle column carved out.
  assert.equal(solid[0 * 3 + 1], 0, "gap between the legs");
  assert.equal(solid[1 * 3 + 1], 1, "seat above the gap");
});

test("side view is read with the object's front on the image's left", () => {
  const d = { nx: 1, ny: 1, nz: 2 };
  // Side image: only the left pixel opaque => only the front voxel (z = 1) is solid.
  const views = { front: view(1, 1, () => true, [1, 1, 1]), side: view(2, 1, col => col === 0, [1, 1, 1]), top: view(1, 2, () => true, [1, 1, 1]) };
  const solid = carveVoxels(views, d);
  assert.deepEqual([...solid], [0, 1]);
});

test("greedy quads face outward and keep colour boundaries", () => {
  const d = { nx: 4, ny: 1, nz: 1 };
  // Front view: left half red, right half blue -> two front quads, not one or four.
  const front = view(4, 1, () => true, [0, 0, 0]);
  for (let col = 0; col < 4; col += 1) front.data.set(col < 2 ? [255, 0, 0, 255] : [0, 0, 255, 255], col * 4);
  const views = { front, side: view(1, 1, () => true, [9, 9, 9]), top: view(4, 1, () => true, [9, 9, 9]) };
  const mesh = buildVoxelMesh(views, d, carveVoxels(views, d), 1);
  let frontQuads = 0;
  for (let q = 0; q < mesh.faceCount; q += 1) {
    const i = mesh.indices[q * 6]! * 3;
    const n = [mesh.normals[i]!, mesh.normals[i + 1]!, mesh.normals[i + 2]!];
    if (n[2] === 1) frontQuads += 1;
    const [a, b, c] = [0, 1, 2].map(k => { const v = mesh.indices[q * 6 + k]! * 3; return [mesh.positions[v]!, mesh.positions[v + 1]!, mesh.positions[v + 2]!]; });
    const e1 = b!.map((v, k) => v - a![k]!), e2 = c!.map((v, k) => v - a![k]!);
    const cross = [e1[1]! * e2[2]! - e1[2]! * e2[1]!, e1[2]! * e2[0]! - e1[0]! * e2[2]!, e1[0]! * e2[1]! - e1[1]! * e2[0]!];
    assert.ok(cross[0]! * n[0]! + cross[1]! * n[1]! + cross[2]! * n[2]! > 0, "triangle winds outward");
  }
  assert.equal(frontQuads, 2);
});

test("back faces use the back view, mirrored, when it exists", () => {
  const d = { nx: 2, ny: 1, nz: 1 };
  const back = view(2, 1, () => true, [0, 0, 0]);
  back.data.set([10, 20, 30, 255], 0); // image left = grid right (x = 1) seen from behind
  const views = { front: view(2, 1, () => true, [200, 0, 0]), side: view(1, 1, () => true, [1, 1, 1]), top: view(2, 1, () => true, [1, 1, 1]), back };
  assert.deepEqual(voxelFaceColour(views, d, 1, 0, 0, [0, 0, -1]), [10, 20, 30]);
  assert.deepEqual(voxelFaceColour({ ...views, back: undefined }, d, 1, 0, 0, [0, 0, -1]), [200, 0, 0]);
});

test("a short step on a sloped top takes the top view's colour, a full wall keeps the front view's", () => {
  // Side view: a ramp, 4 voxels tall at the back (z 0) stepping down to 3 at the front (z 1).
  const d = { nx: 1, ny: 4, nz: 2 };
  const views = {
    front: view(1, 4, () => true, [255, 0, 0]),
    side: view(2, 4, (col, row) => col === 0 ? row >= 1 : true, [0, 255, 0]),
    top: view(1, 2, () => true, [0, 0, 255]),
  };
  const solid = carveVoxels(views, d);
  assert.deepEqual(exposedFaceColour(views, d, solid, 0, 3, 0, [0, 0, 1]), [0, 0, 255], "the riser between the two steps blends into the top");
  assert.deepEqual(exposedFaceColour(views, d, solid, 0, 1, 1, [0, 0, 1]), [255, 0, 0], "the front wall keeps the front view");
});

