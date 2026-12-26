import * as THREE from "three";
import { PaintedLight } from "../surfaces/paintedLight";

/** Scene-level light is added before the campus root, exactly as in WorldCanvas. */
export function addWorldLighting(renderer: THREE.WebGLRenderer, scene: THREE.Scene, painted: boolean) {
  const paintedLight = painted ? new PaintedLight(renderer, scene) : null;
  if (paintedLight) scene.add(paintedLight.root); else scene.add(new THREE.HemisphereLight(0xe9f5ff, 0x8b7964, 2.1));
  const sunlight = new THREE.DirectionalLight(0xfff4df, 2.4);
  sunlight.position.set(-7, 14, 8);
  // The campus sun below casts every shadow; a second caster only re-rendered the scene into another map each frame.
  sunlight.castShadow = false;
  if (!paintedLight) scene.add(sunlight);

  return paintedLight;
}

/** The legacy campus sun remains after the rooms, separate from the earlier world fill. */
export function addCampusLighting(campusRoot: THREE.Group, paintedLight: PaintedLight | null) {
  const campusSun = new THREE.DirectionalLight(0xfff0d5, 2.3);
  campusSun.position.set(-60, 100, 70);
  campusSun.castShadow = true;
  campusSun.shadow.mapSize.set(2048, 2048);
  campusSun.shadow.camera.left = -125;
  campusSun.shadow.camera.right = 125;
  campusSun.shadow.camera.top = 125;
  campusSun.shadow.camera.bottom = -125;
  campusSun.shadow.camera.far = 280;
  if (!paintedLight) campusRoot.add(new THREE.HemisphereLight(0xe4ecff, 0x5a6478, 1.25), campusSun);
}
