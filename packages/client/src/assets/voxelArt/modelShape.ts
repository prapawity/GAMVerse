import type { ArtFace } from "@gammyverse/shared";
import { modelBounds } from "./modelBounds";

export const CORNERS_PER_FACE = 4, INDICES_PER_FACE = 6;

/** A model as plain arrays, which another thread can build and hand over. Its pictures have no place in the texture yet. */
export type ModelShape = {
  position: Float32Array<ArrayBuffer>;
  normal: Int8Array<ArrayBuffer>;
  /** Per corner: pixel x and y in the picture of its face, room for the texture layer, and the effect. */
  texel: Uint16Array<ArrayBuffer>;
  /** The average colour of the face, shown instead of single pixels where they would flicker. */
  mean: Uint8Array<ArrayBuffer>;
  index: Uint32Array<ArrayBuffer>;
  /** Width and height of each picture, then the pictures themselves one after the other, 0xRRGGBB per pixel. */
  sizes: Uint16Array<ArrayBuffer>;
  pixels: Uint32Array<ArrayBuffer>;
  /** Box extrema, sphere centre and radius, computed alongside the model in its worker. */
  bounds: Float64Array<ArrayBuffer>;
};

export function modelShape(faces: readonly ArtFace[]): ModelShape {
  const count = faces.length * CORNERS_PER_FACE;
  const shape: ModelShape = {
    position: new Float32Array(count * 3), normal: new Int8Array(count * 4), texel: new Uint16Array(count * 4), mean: new Uint8Array(count * 4),
    index: new Uint32Array(faces.length * INDICES_PER_FACE), sizes: new Uint16Array(faces.length * 2), pixels: new Uint32Array(faces.reduce((sum, face) => sum + face.pixels.length, 0)),
    bounds: new Float64Array(0),
  };
  let firstPixel = 0;
  // Tall pictures first: the packer then fills its shelves with less waste.
  [...faces].sort((a, b) => b.height - a.height).forEach((face, n) => {
    const average = meanColour(face.pixels), first = n * CORNERS_PER_FACE;
    for (let c = 0; c < CORNERS_PER_FACE; c += 1) {
      const v = first + c;
      shape.position.set(face.corners[c]!, v * 3);
      shape.normal[v * 4 + face.axis] = face.facing * 127;
      shape.texel.set([face.uvs[c]![0], face.uvs[c]![1], 0, face.effect], v * 4);
      shape.mean.set(average, v * 4);
    }
    shape.index.set([first, first + 1, first + 2, first, first + 2, first + 3], n * INDICES_PER_FACE);
    shape.sizes.set([face.width, face.height], n * 2);
    shape.pixels.set(face.pixels, firstPixel);
    firstPixel += face.pixels.length;
  });
  shape.bounds = modelBounds(shape.position);
  return shape;
}

function meanColour(pixels: Uint32Array): [number, number, number, number] {
  let r = 0, g = 0, b = 0;
  for (const colour of pixels) { r += (colour >> 16) & 255; g += (colour >> 8) & 255; b += colour & 255; }
  const n = Math.max(1, pixels.length);
  return [Math.round(r / n), Math.round(g / n), Math.round(b / n), 255];
}
