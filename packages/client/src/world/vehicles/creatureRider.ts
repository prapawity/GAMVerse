import { isCreatureMount } from "@gammyverse/shared";
/** Creature backs share a 1.04 m saddle top. Avatar seated hips are 0.45 m above its root. */
const CREATURE_RIDER_ROOT_M = 0.59;
export function creatureDriverVisible(id: string | undefined): boolean { return !!id && isCreatureMount(id); }
export function creatureRiderHeightM(id: string | undefined): number { return creatureDriverVisible(id) ? CREATURE_RIDER_ROOT_M : 0; }
