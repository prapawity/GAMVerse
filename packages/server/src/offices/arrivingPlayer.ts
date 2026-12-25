import { DEFAULT_CHARACTER_ID, PlayerState, defaultAvailability, type AvailabilityProfile } from "@gammyverse/shared";
import { applyPlayerAvailability } from "./availabilityMessages.js";

export interface ArrivingPerson { username: string; nickname?: string | null; characterId: string | null; officeRole: string; availability?: AvailabilityProfile }

/** Somebody who enters: at this place, with empty hands and everything of theirs off. */
export function arrivingPlayer(person: ArrivingPerson, place: { x: number; z: number }, worldVersion: number): PlayerState {
  const player = new PlayerState();
  Object.assign(player, {
    x: place.x, z: place.z, rotation: 0,
    hasDetailedPosition: true, markerX: place.x, markerZ: place.z, markerRotation: 0, worldVersion,
    username: person.username, displayName: person.nickname?.trim() || person.username,
    isMaintainer: person.officeRole === "maintainer", characterId: person.characterId ?? DEFAULT_CHARACTER_ID,
    petId: "", weaponId: "", sittingPropId: "", dancing: false,
    vehicleId: "", vehicleMode: "", vehiclePropId: "", vehiclePropX: place.x, vehiclePropZ: place.z, vehiclePropRotation: 0,
    presence: "online", microphoneEnabled: false, cameraEnabled: false, screenShareEnabled: false,
  });
  applyPlayerAvailability(player, person.availability ?? defaultAvailability());
  return player;
}
