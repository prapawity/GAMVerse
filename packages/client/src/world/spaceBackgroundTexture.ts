import * as THREE from "three";
import { paintSpacePanorama } from "./spaceBackdrop";

let backgroundTexture: THREE.CanvasTexture | null = null;
/** Shared equirectangular background; never disposed with a scene. */
export function spaceBackgroundTexture(): THREE.Texture {
  if (backgroundTexture) return backgroundTexture;
  backgroundTexture = new THREE.CanvasTexture(paintSpacePanorama(document.createElement("canvas")));
  backgroundTexture.mapping = THREE.EquirectangularReflectionMapping;
  backgroundTexture.colorSpace = THREE.SRGBColorSpace;
  return backgroundTexture;
}
