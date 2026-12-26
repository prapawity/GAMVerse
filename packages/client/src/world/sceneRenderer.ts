import * as THREE from "three";
import { uploadModelPictures } from "../assets/boxModels/boxModels";
import type { RenderQualitySettings } from "./renderQuality";

/** The renderer of one 3D scene. */
export function createSceneRenderer({ pixelRatio, shadows }: RenderQualitySettings, create = () => new THREE.WebGLRenderer({ antialias: true, alpha: false })): THREE.WebGLRenderer {
  const renderer = create();
  renderer.setPixelRatio(pixelRatio);
  renderer.shadowMap.enabled = shadows;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  uploadModelPictures(renderer);
  return renderer;
}

/** Models, their material and their pictures live as long as the page and would hold on to the graphics memory of every finished scene. */
export function releaseSceneRenderer(renderer: THREE.WebGLRenderer): void {
  renderer.dispose();
  renderer.forceContextLoss();
}

/** A 3D editor must not take a shared editing lock on a device with no WebGL2. */
export function supportsScene(): boolean {
  try {
    const context = document.createElement("canvas").getContext("webgl2");
    context?.getExtension("WEBGL_lose_context")?.loseContext();
    return !!context;
  } catch { return false; }
}
