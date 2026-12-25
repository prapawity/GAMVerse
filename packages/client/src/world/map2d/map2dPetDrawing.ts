import type { PetCompanion, PetCompanions } from "../pets/petCompanion";
import type { Map2dRenderedPlayer } from "./map2dAvatarVisual";
import type { Map2dSceneActor } from "./map2dDynamicLayer";
import { worldToScreen } from "./map2dProjection";
import { propAnimationPhase } from "./map2dPropAnimation";
import { drawPet } from "./petSprites";
import { markMoving } from "./spriteCanvas";

const MS_PER_S = 1000;

/** Lets the pets of everybody on the map live one frame. @returns whether the map has to be drawn again */
export function updateMap2dPets(pets: PetCompanions, players: ReadonlyMap<string, Map2dRenderedPlayer>, deltaS: number, heightAt?: (x: number, z: number) => number): boolean {
  let changed = pets.keepOnly(players);
  for (const [id, player] of players) {
    if (!player.petId && !pets.get(id)) continue;
    const owner = { x: player.x, z: player.z, rotation: player.rotation, resting: Boolean(player.sittingPropId) && !player.vehicleId, dancing: player.visual.danceElapsedS !== undefined };
    changed = pets.update(id, player.petId, owner, deltaS, heightAt) || changed;
  }
  return changed;
}

/**
 * A pet as somebody on the map: it stands on the ground where it is and is sorted by depth like people.
 * @param nowMs the clock of idle movement; without it a resting pet keeps still
 */
export function map2dPetActor(ownerId: string, pet: PetCompanion, nowMs?: number): Map2dSceneActor {
  return {
    x: pet.x, z: pet.z, elevation: 0, local: false,
    draw(ctx, projection) {
      // The map adds the height of the ground; while the pet climbs a step it lacks a part of it.
      const lackingM = projection.heightAt ? pet.groundM - projection.heightAt(pet.x, pet.z) : 0, { x, y } = worldToScreen(projection, pet, lackingM);
      if (nowMs !== undefined && pet.clip !== "walk" && pet.clip !== "run") markMoving();
      drawPet(ctx, pet.petId, pet, (nowMs ?? 0) / MS_PER_S, nowMs === undefined ? 0 : propAnimationPhase(ownerId), pet.rotation, { x, y, pxPerM: projection.pxPerM, dpr: projection.dpr });
    },
  };
}
