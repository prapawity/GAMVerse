import * as THREE from "three";
import { loadGltfAsset } from "./loaders";
import { prepareStaticAvatarRig } from "./staticAvatarRig";
import { buildInTurn } from "./figures/buildInTurn";
import { buildPresetCharacter } from "./figures/presetCharacter";

export type LoadedCharacterAsset = { scene: THREE.Group; animations: THREE.AnimationClip[] };

export { characterLabel } from "./characterNames";

const cache = new Map<string, Promise<LoadedCharacterAsset>>();
const VRM0_FORWARD_CORRECTION_RAD = Math.PI;

export function loadCharacterAsset(characterId: string, customEndpoint: string): Promise<LoadedCharacterAsset> {
  const isCustom = characterId.startsWith("custom-");
  if (!isCustom) {
    const key = `voxel:${characterId}`;
    let preset = cache.get(key);
    if (!preset) cache.set(key, preset = buildInTurn(() => buildPresetCharacter(characterId)));
    return preset;
  }
  const url = `${customEndpoint}/auth/models/${encodeURIComponent(characterId)}/model`;
  let loaded = cache.get(url);
  if (!loaded) {
    loaded = loadGltfAsset(url).then((gltf) => {
      const scene = new THREE.Group();
      // VRM 0 avatars face -Z; the world, picker and sprite directions use +Z.
      if (gltf.userData.gltfExtensions?.VRM) gltf.scene.rotation.y += VRM0_FORWARD_CORRECTION_RAD;
      scene.add(gltf.scene);
      return (isCustom && !gltf.animations.length ? prepareStaticAvatarRig(scene) : null)
        ?? { scene, animations: gltf.animations };
    });
    cache.set(url, loaded);
    void loaded.catch(() => cache.delete(url));
  }
  return loaded;
}
