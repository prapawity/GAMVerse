import * as THREE from "three";
import { characterLook } from "@gammyverse/shared";
import { HERO_DANCE_S, heroFor } from "../heroAvatars";
import { buildPersonRig } from "./personRig";

export const SIGNATURE_CLIP = "Dance";

/** One of the ready-made characters in 3D. Its only clip is its signature move, when it has one. */
export function buildPresetCharacter(id: string): { scene: THREE.Group; animations: THREE.AnimationClip[] } {
  const hero = heroFor(id);
  if (!hero) return { scene: buildPersonRig(characterLook(id)), animations: [] };
  // The last field of an effect box names its bone, which is known here.
  const effects = Object.fromEntries(Object.entries(hero.fx).map(([bone, fx]) => [bone, { pivot: fx.pivot, solid: fx.solid, boxes: fx.boxes.map(([x, y, z, w, h, d, colour]) => [x, y, z, w, h, d, colour] as const) }]));
  return { scene: buildPersonRig(characterLook(id), effects), animations: [new THREE.AnimationClip(SIGNATURE_CLIP, HERO_DANCE_S, hero.dance())] };
}
