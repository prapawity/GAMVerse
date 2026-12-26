import type { PersonSignals } from "./personSignals";
import type { KenneyBlasterId, KenneyCharacterId, UserStatus } from "@gammyverse/shared";
export type CharacterModelId = KenneyCharacterId | `custom-${string}`;
export type WorldPlayerSnapshot = PersonSignals & { x: number; z: number; rotation: number; username: string; displayName: string; isMaintainer?: boolean; characterId: CharacterModelId; petId?: string; weaponId?: KenneyBlasterId | ""; vehicleId?: string; vehicleMode?: "" | "manual" | "auto"; vehiclePropId?: string; vehiclePropX?: number; vehiclePropZ?: number; vehiclePropRotation?: number; sittingPropId?: string; rollingChair?: boolean; dancing?: boolean; status?: UserStatus; handRaised?: boolean; presence?: "online" | "away"; hasDetailedPosition?: boolean };
