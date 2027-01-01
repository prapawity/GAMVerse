import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { ArtGrid, gridFaces } from "@gammyverse/shared";
import { artGeometry } from "./artGeometry";
import { ArtTexture } from "./artTexture";
import { modelShape } from "./modelShape";
import { modelBounds } from "./modelBounds";
import { ART_LAYER_PX, FacePacker, type PackedPlace } from "./facePacker";

test("the packer never lets two pictures overlap, on one layer or across layers", () => {
  const packer = new FacePacker();
  const taken = new Map<number, Uint8Array>();
  let seed = 9;
  const next = (max: number) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return 1 + ((seed >> 8) % max); };
  for (let n = 0; n < 1500; n += 1) {
    const w = next(90), h = next(60), place: PackedPlace = packer.place(w, h);
    assert.ok(place.x + w <= ART_LAYER_PX && place.y + h <= ART_LAYER_PX);
    let layer = taken.get(place.layer);
    if (!layer) taken.set(place.layer, layer = new Uint8Array(ART_LAYER_PX * ART_LAYER_PX));
    for (let y = place.y; y < place.y + h; y += 1) for (let x = place.x; x < place.x + w; x += 1) { assert.equal(layer[y * ART_LAYER_PX + x], 0); layer[y * ART_LAYER_PX + x] = 1; }
  }
  assert.ok(packer.layers >= 2);
  assert.equal(packer.layers, taken.size);
  assert.throws(() => packer.place(ART_LAYER_PX + 1, 1));
});

test("pictures keep their colours when the texture grows", () => {
  const texture = new ArtTexture();
  const first = texture.add(2, 1, new Uint32Array([0x112233, 0xaabbcc]));
  const before = texture.texture.image.depth;
  for (let i = 0; i < before; i += 1) texture.add(ART_LAYER_PX, ART_LAYER_PX, new Uint32Array(ART_LAYER_PX * ART_LAYER_PX).fill(0x445566));
  assert.ok(texture.texture.image.depth > before);
  const data = texture.texture.image.data as Uint8Array, at = (first.layer * ART_LAYER_PX * ART_LAYER_PX + first.y * ART_LAYER_PX + first.x) * 4;
  assert.deepEqual([...data.slice(at, at + 8)], [0x11, 0x22, 0x33, 255, 0xaa, 0xbb, 0xcc, 255]);
});

test("every corner of a model points at its own picture and carries its effect and mean colour", () => {
  const texture = new ArtTexture();
  const faces = gridFaces(new ArtGrid(4, 4, 4).box(0, 0, 0, 4, 4, 4, 0x204060, 2));
  const geometry = artGeometry(modelShape(faces), texture);
  const texel = geometry.getAttribute("artTexel"), mean = geometry.getAttribute("artMean");
  assert.equal(texel.count, faces.length * 4);
  assert.equal(geometry.index!.count, faces.length * 6);
  const data = texture.texture.image.data as Uint8Array;
  for (let face = 0; face < faces.length; face += 1) {
    const corners = [0, 1, 2, 3].map((c) => face * 4 + c), left = Math.min(...corners.map((v) => texel.getX(v))), top = Math.min(...corners.map((v) => texel.getY(v)));
    const i = ((texel.getZ(face * 4) * ART_LAYER_PX + top) * ART_LAYER_PX + left) * 4;
    assert.deepEqual([...data.slice(i, i + 3)], [0x20, 0x40, 0x60]);
    assert.equal(texel.getW(face * 4), 2);
    assert.ok(Math.abs(mean.getZ(face * 4) - 0x60 / 255) < 0.01);
  }
});

test("worker shapes carry exact bounds so geometry assembly does not scan vertices again", () => {
  const shape = modelShape(gridFaces(new ArtGrid(7, 5, 9).box(0, 0, 0, 2, 5, 3, 0x204060).box(0, 0, 0, 7, 1, 9, 0x406080)));
  const reference = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(shape.position, 3));
  reference.computeBoundingBox();
  reference.computeBoundingSphere();
  const box = THREE.BufferGeometry.prototype.computeBoundingBox, sphere = THREE.BufferGeometry.prototype.computeBoundingSphere;
  THREE.BufferGeometry.prototype.computeBoundingBox = () => { throw new Error("Bounding box must be computed before worker delivery"); };
  THREE.BufferGeometry.prototype.computeBoundingSphere = () => { throw new Error("Bounding sphere must be computed before worker delivery"); };
  try {
    const geometry = artGeometry(shape, new ArtTexture());
    assert.deepEqual(geometry.boundingBox, reference.boundingBox);
    assert.deepEqual(geometry.boundingSphere, reference.boundingSphere);
  } finally {
    THREE.BufferGeometry.prototype.computeBoundingBox = box;
    THREE.BufferGeometry.prototype.computeBoundingSphere = sphere;
  }
});

test("transferable bounds preserve fractional coordinates and empty geometry", () => {
  for (const position of [new Float32Array(), new Float32Array([0.12345, -2.718, 1000.99, -3.14159, 0, -0.00001, 8, 7, 6])]) {
    const reference = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(position, 3));
    reference.computeBoundingBox();
    reference.computeBoundingSphere();
    const bounds = modelBounds(position);
    assert.equal(bounds.byteLength, 10 * Float64Array.BYTES_PER_ELEMENT);
    assert.deepEqual([...bounds], [...reference.boundingBox!.min.toArray(), ...reference.boundingBox!.max.toArray(), ...reference.boundingSphere!.center.toArray(), reference.boundingSphere!.radius]);
  }
});
