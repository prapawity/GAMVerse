import * as THREE from "three";
import type { ArtTexture } from "./artTexture";
import { CORNERS_PER_FACE, type ModelShape } from "./modelShape";

/**
 * Gives the pictures of a model their place in the texture and wraps its arrays for Three.js; use each shape once.
 * `artTexel` then holds (pixel x, pixel y, layer, effect) and `artMean` the average colour.
 */
export function artGeometry({ position, normal, texel, mean, index, sizes, pixels, bounds }: ModelShape, texture: ArtTexture): THREE.BufferGeometry {
  for (let face = 0, firstPixel = 0; face * 2 < sizes.length; face += 1) {
    const width = sizes[face * 2]!, height = sizes[face * 2 + 1]!, place = texture.add(width, height, pixels.subarray(firstPixel, firstPixel += width * height));
    for (let i = face * CORNERS_PER_FACE * 4; i < (face + 1) * CORNERS_PER_FACE * 4; i += 4) { texel[i]! += place.x; texel[i + 1]! += place.y; texel[i + 2] = place.layer; }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(position, 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(normal, 4, true));
  geometry.setAttribute("artTexel", new THREE.BufferAttribute(texel, 4));
  geometry.setAttribute("artMean", new THREE.BufferAttribute(mean, 4, true));
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  geometry.boundingBox = new THREE.Box3(new THREE.Vector3(bounds[0], bounds[1], bounds[2]), new THREE.Vector3(bounds[3], bounds[4], bounds[5]));
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(bounds[6], bounds[7], bounds[8]), bounds[9]);
  return geometry;
}
