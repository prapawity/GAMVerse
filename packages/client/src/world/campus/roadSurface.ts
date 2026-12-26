import * as THREE from "three";
import type { RoomLayout } from "@gammyverse/shared";
import { roadSurfaceTextureSize } from "./roadGeometry";
import { paintRoadSurface } from "./roadArtwork";

/** Draw the same 2D road artwork to one texture for a single 3D ground plane. */
export function makeRoadSurfaceTexture(roadways: NonNullable<RoomLayout["roadways"]>, mapWidth: number, mapDepth: number) {
  const canvas = document.createElement("canvas"), size = roadSurfaceTextureSize(mapWidth, mapDepth);
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext("2d");
  if (context) paintRoadSurface(context, roadways, mapWidth, mapDepth, canvas.width, canvas.height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  return texture;
}
