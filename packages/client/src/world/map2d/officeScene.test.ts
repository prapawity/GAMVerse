import assert from "node:assert/strict";
import test from "node:test";
import { ART_VOXELS_PER_M, inOneGo, type RoomLayout } from "@gammyverse/shared";
import { paintOfficeScene } from "./officeScene";
import { pictureSize } from "./pictureSize";
import { SURROUNDINGS_M } from "./groundBeyond";
import { worldToScreen } from "./map2dProjection";
import { paintSprite } from "./spritePixels";

const crate = { id: "one", asset: "vx-crate-big-oak", x: 11.5, z: -7.25, width: 1, depth: 1, rotation: 0, collision: true };
const layout: RoomLayout = { version: 1, ground: { look: "grass" }, dimensions: { width: 24, depth: 16 }, walls: [], doors: [], zones: [], props: [crate] };

test("the actual sprite stands on its world pixel after adding the border, without a renderer or workers", () => {
  const { projection: p, widthM, depthM } = pictureSize(layout, false);
  const before = { document: globalThis.document, ImageData: globalThis.ImageData };
  const sprites: number[][] = [];
  let groundPixels = 0;
  const canvas = { getContext: () => ({ createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {} }) };
  Object.assign(globalThis, { document: { createElement: () => ({ ...canvas }) }, ImageData: class { constructor(public data: Uint8ClampedArray) {} } });
  const ctx = {
    canvas: { getContext: () => ({ putImageData(image: ImageData) { groundPixels += image.data.length / 4; } }) },
    drawImage(_: unknown, ...args: number[]) { sprites.push(args); },
  } as unknown as CanvasRenderingContext2D;
  try {
    // Use a small backing scale so this test still paints every strip, including the outside.
    const scale = 2;
    const steps = [...paintOfficeScene(ctx, { ...p, widthPx: widthM * scale, heightPx: depthM * scale, pxPerM: scale }, layout)];
    assert.ok(steps.length > 10);
    assert.equal(groundPixels, widthM * depthM * scale ** 2);
    assert.equal(widthM, layout.dimensions!.width + 2 * SURROUNDINGS_M);
    assert.equal(depthM, layout.dimensions!.depth + 2 * SURROUNDINGS_M);
    assert.equal(sprites.length, 2, "shadow, then crate, with no people or labels");
    const { body } = inOneGo(paintSprite({ id: crate.asset, flat: false, quarter: 0 }));
    const [left, top] = sprites[1]!.slice(-4);
    const x = left! + body!.originX * scale / ART_VOXELS_PER_M, y = top! + body!.originY * scale / ART_VOXELS_PER_M;
    assert.ok(Math.abs(x - (SURROUNDINGS_M + 12 + crate.x) * scale) <= 0.5);
    assert.ok(Math.abs(y - (SURROUNDINGS_M + 8 + crate.z) * scale) <= 0.5);
  } finally { Object.assign(globalThis, before); }
});

test("the SVG metre bounds invert the projection at fractional scales, also on phones", () => {
  const village = { ...layout, dimensions: { width: 250, depth: 239 } };
  for (const phone of [false, true]) {
    const { projection: p, widthM, depthM } = pictureSize(village, phone);
    assert.ok(p.widthPx * p.heightPx * 4 <= (phone ? 4_400_000 : 12_000_000));
    for (const point of [crate, { x: -125, z: 119.5 }, { x: 125, z: -119.5 }]) {
      const pixel = worldToScreen(p, point);
      assert.ok(Math.abs((pixel.x / p.widthPx - 0.5) * widthM - point.x) < 1e-10);
      assert.ok(Math.abs((pixel.y / p.heightPx - 0.5) * depthM - point.z) < 1e-10);
    }
  }
});
