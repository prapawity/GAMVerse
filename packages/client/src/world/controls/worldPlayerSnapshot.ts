import type {
  KenneyCharacterId,
  KenneyBlasterId,
  UserStatus,
} from "@gammyverse/shared";
export type CharacterModelId = KenneyCharacterId | `custom-${string}`;
type PlayerStatus = UserStatus;
export type PlayerSnapshot = {
  x: number;
  z: number;
  rotation: number;
  username: string;
  displayName: string;
  isMaintainer?: boolean;
  characterId: CharacterModelId;
  petId?: string;
  weaponId?: KenneyBlasterId | "";
  vehicleId?: string;
  vehicleMode?: "" | "manual" | "auto";
  vehiclePropId?: string;
  vehiclePropX?: number;
  vehiclePropZ?: number;
  vehiclePropRotation?: number;
  sittingPropId?: string;
  lastMoveSeq?: number;
  manualMoving?: boolean;
  dancing?: boolean;
  status?: PlayerStatus;
  handRaised?: boolean;
  presence?: "online" | "away";
  hasDetailedPosition?: boolean;
};
