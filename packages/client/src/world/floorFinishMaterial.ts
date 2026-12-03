import * as THREE from "three";
import type { RoomLayoutZone } from "@gammyverse/shared";
import { floorFinishCanvas, floorFinishFor, FLOOR_TILE_M } from "./floorFinish";

/** Pixel floor material for a generated room; the texture repeats every FLOOR_TILE_M metres. */
export function createFloorFinishMaterial(zone: RoomLayoutZone, floorColour: number): THREE.MeshStandardMaterial {
  const hex = `#${floorColour.toString(16).padStart(6, "0")}`;
  const canvas = floorFinishCanvas(floorFinishFor(zone), hex);
  if (!canvas) return new THREE.MeshStandardMaterial({ color: floorColour, roughness: 0.96 });
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(zone.width / FLOOR_TILE_M, zone.depth / FLOOR_TILE_M);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestMipmapLinearFilter;
  texture.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map: texture, roughness: 0.96 });
}
