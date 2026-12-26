import assert from "node:assert/strict";
import test from "node:test";
import { LinearFilter, LinearMipmapLinearFilter, SRGBColorSpace } from "three";
import { makeRoadSurfaceTexture } from "./roadSurface.js";

test("road texture preserves canvas dimensions, colour space, mipmaps and filters even without a drawing context", () => {
  const before = Object.getOwnPropertyDescriptor(globalThis, "document");
  const canvas = { width: 0, height: 0, getContext: () => null };
  Object.defineProperty(globalThis, "document", { configurable: true, value: { createElement: () => canvas } });
  try {
    const texture = makeRoadSurfaceTexture([], 20, 10);
    assert.equal(texture.image, canvas);
    assert.deepEqual([canvas.width, canvas.height], [160, 80]);
    assert.equal(texture.colorSpace, SRGBColorSpace);
    assert.equal(texture.generateMipmaps, true);
    assert.equal(texture.minFilter, LinearMipmapLinearFilter);
    assert.equal(texture.magFilter, LinearFilter);
    texture.dispose();
  } finally {
    if (before) Object.defineProperty(globalThis, "document", before); else Reflect.deleteProperty(globalThis, "document");
  }
});
