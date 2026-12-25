import * as THREE from "three";
import type { Picture } from "./skyPicture";

/** A painted picture for the graphics card: hard pixels from near, soft from far away. */
export function pictureTexture({ width, height, data }: Picture, { smoothFar = true, repeat = true } = {}): THREE.DataTexture {
  // Pictures start with their top row, textures with their bottom row.
  const upright = new Uint8Array(data.length), line = width * 4;
  for (let y = 0; y < height; y += 1) upright.set(data.subarray(y * line, (y + 1) * line), (height - 1 - y) * line);
  const texture = new THREE.DataTexture(upright, width, height, THREE.RGBAFormat);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = smoothFar ? THREE.LinearMipmapLinearFilter : THREE.NearestFilter;
  texture.generateMipmaps = smoothFar;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  texture.needsUpdate = true;
  return texture;
}
