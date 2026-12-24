import * as THREE from "three";
import type { ArtFace } from "@gammyverse/shared";
import type { ArtTexture } from "./artTexture";

const CORNERS = 4;

/**
 * Builds the geometry of a model from its faces and stores the face pictures in the shared texture.
 * `artTexel` holds (pixel x, pixel y, layer, effect) and `artMean` the average colour, shown instead of single pixels
 * when a face is so far away that they would flicker.
 */
export function artGeometry(faces: readonly ArtFace[], texture: ArtTexture): THREE.BufferGeometry {
  const count = faces.length * CORNERS;
  const position = new Float32Array(count * 3), normal = new Int8Array(count * 4), texel = new Uint16Array(count * 4), mean = new Uint8Array(count * 4);
  const index = new Uint32Array(faces.length * 6);
  // Tall pictures first: the packer then fills its shelves with less waste.
  [...faces].sort((a, b) => b.height - a.height).forEach((face, n) => {
    const place = texture.add(face.width, face.height, face.pixels);
    const average = meanColour(face.pixels);
    for (let c = 0; c < CORNERS; c += 1) {
      const v = n * CORNERS + c;
      position.set(face.corners[c]!, v * 3);
      normal[v * 4 + face.axis] = face.facing * 127;
      texel.set([place.x + face.uvs[c]![0], place.y + face.uvs[c]![1], place.layer, face.effect], v * 4);
      mean.set(average, v * 4);
    }
    const first = n * CORNERS;
    index.set([first, first + 1, first + 2, first, first + 2, first + 3], n * 6);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(position, 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(normal, 4, true));
  geometry.setAttribute("artTexel", new THREE.BufferAttribute(texel, 4));
  geometry.setAttribute("artMean", new THREE.BufferAttribute(mean, 4, true));
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

function meanColour(pixels: Uint32Array): [number, number, number, number] {
  let r = 0, g = 0, b = 0;
  for (const colour of pixels) { r += (colour >> 16) & 255; g += (colour >> 8) & 255; b += colour & 255; }
  const n = Math.max(1, pixels.length);
  return [Math.round(r / n), Math.round(g / n), Math.round(b / n), 255];
}
