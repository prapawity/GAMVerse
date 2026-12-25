import * as THREE from "three";
import { CAST } from "@gammyverse/shared";
import { loadGltfAsset } from "./loaders";
import { prepareStaticAvatarRig } from "./staticAvatarRig";
import { buildInTurn } from "./figures/buildInTurn";
import { buildPresetCharacter } from "./figures/presetCharacter";
import { VOXEL_PET_URL_PREFIX } from "./voxelAvatars";

export type LoadedCharacterAsset = { scene: THREE.Group; animations: THREE.AnimationClip[] };

// Preset characters are GAMVerse's own figures (figures/), pets its own voxel models (voxelAvatars.ts).
const NAMES = ["Ava", "Ben", "Cleo", "Dev", "Eli", "Fay", "Gus", "Hana", "Ivo", "Jun", "Kai", "Lena", "Milo", "Nia", "Omar", "Pia",
  "Quin", "Rae", "Sol", "Tess", "Uma", "Vic", "Wren", "Xia", "Yuri", "Zoe"] as const;
const THEMED_LABELS: Record<string, string> = {
  "character-zombie-matt": "Matt · Survivor", "character-kaykit-barbarian": "Barbarian", "character-kaykit-knight": "Knight",
  "character-kaykit-mage": "Mage", "character-kaykit-ranger": "Ranger", "character-kaykit-rogue": "Rogue", "character-kaykit-rogue-hooded": "Rogue · Hooded",
};
const titleCase = (text: string) => text.replaceAll("-", " ").replace(/\b[a-z]/g, (letter) => letter.toUpperCase());

export function characterLabel(id: string, index = 0): string {
  const member = CAST[id];
  if (member) return member.name;
  if (THEMED_LABELS[id]) return THEMED_LABELS[id]!;
  const pm = /^character-pm-(.+)$/.exec(id);
  if (pm) return titleCase(pm[1]!);
  return NAMES[index % NAMES.length] ?? titleCase(id.replace(/^character-/, ""));
}

export function petLabel(id: string): string {
  return titleCase(id.replace(/^(animal-|quaternius-monster-|gobkit-pet-(?:animal006-|animalb-|animal-|dino-|bird-|farm-)?)/, ""));
}

export function petModelUrl(id: string) {
  return `${VOXEL_PET_URL_PREFIX}${id}`;
}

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
