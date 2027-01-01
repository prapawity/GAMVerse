import type { ComponentType, MutableRefObject } from "react";
import type { KenneyBlasterId, KenneyVehicleId, RoomLayout, RoomLayoutProp, UserStatus } from "@gammyverse/shared";
import type { OfficeMapControls, MapLook } from "./controls/mapControls";
import type { FreeBox } from "./controls/freeMiddle";
import type { Map2dLocateRequest } from "./map2d/map2dInput";
import type { Map2dDecoration } from "./map2d/map2dDynamicLayer";
import type { PreviewSet } from "./setPreview";

import type { WorldPlayerSnapshot as PlayerSnapshot, CharacterModelId } from "./people/worldPlayerSnapshot";
import type { ManualMovement } from "./manualMovement";
export type { CharacterModelId, WorldPlayerSnapshot as PlayerSnapshot } from "./people/worldPlayerSnapshot";
export type PlayerStatus = UserStatus;
export type RoomPortalVisual = { roomKey: string; name: string; x: number; z: number; isLocked: boolean };
export type BlasterVector = { x: number; y: number; z: number };
export type BlasterShotEvent = { shooterSessionId: string; weaponId?: string; start: BlasterVector; end: BlasterVector };

export interface WorldProps {
  activityInteractionRef?: import("./activities/activityInteraction").ActivityInteractionRef;
  activityCommandRef?: import("./activities/activityInteraction").ActivityCommandRef;
  activityStatesRef?: { current: import("@gammyverse/shared").ActivitySnapshot[] };
  activityClockOffsetMsRef?: { current: number };
  golfAimRef?: { current: import("./activities/golfVisual").GolfAim | null };
  activityAimRef?: { current: {propId:string;yawRad:number;elevationRad:number;assisted:boolean;targetChargeFraction?:number} | null };
  manualMovementRef?: { current: ManualMovement };
  activeRoomKey: string;
  cameraRoomKey?: string;
  playersRef: MutableRefObject<Map<string, PlayerSnapshot>>;
  localSessionIdRef: MutableRefObject<string | null>;
  localPetIdRef?: MutableRefObject<string>;
  speakingUsernamesRef?: MutableRefObject<Set<string>>;
  proximityGroupIdRef?: MutableRefObject<string | null>;
  headingIntentRef?: MutableRefObject<number | null>;
  heldKeysRef?: MutableRefObject<Set<string>>;
  cameraYawRef: MutableRefObject<number>;
  /** Horizontal bearing of the camera pose actually drawn, including smoothing. */
  displayedCameraYawRef?: MutableRefObject<number>;
  cameraBehindCharacterRef: MutableRefObject<boolean>;
  firstPersonViewRef: MutableRefObject<boolean>;
  map2dDecorationsRef?: MutableRefObject<Map2dDecoration[]>;
  map2dViewRef?: MutableRefObject<boolean>;
  /** The map fills this in for the buttons that stand around it. */
  controlsRef?: MutableRefObject<OfficeMapControls>;
  /** What nothing covers; the own person stands in its middle. */
  freeBoxRef?: MutableRefObject<FreeBox | null>;
  /** Server-reported members whose figures should fit together while following in 2D. */
  mapFocusSessionIdsRef?: MutableRefObject<readonly string[]>;
  locateRequestRef?: MutableRefObject<Map2dLocateRequest | null>;
  propsConfigVersion?: number;
  /** Where the own walk leads, for the mark on the ground. */
  travelDestination?: { x: number; z: number } | null;
  roomPortals?: RoomPortalVisual[];
  roomLayout: RoomLayout | null;
  currentPrivateZoneId?: string | null;
  inboundAudioMuted?: boolean;
  appPaused?: boolean;
  idleAnimationsEnabled?: boolean;
  powerSaverEnabled?: boolean;
  ghostSessionIds?: ReadonlySet<string>;
  mapEditMode?: boolean;
  spawnPlacementMode?: boolean;
  onMoveSpawnPoint?: (position: { x: number; z: number }) => void;
  buildMode?: boolean;
  buildTool?: "select" | "place" | "zone";
  selectedAsset?: RoomLayoutProp["asset"] | null;
  /** Set while a ready-made set is in hand: what it would look like at a place. */
  previewSet?: PreviewSet;
  onPlaceProp?: (asset: RoomLayoutProp["asset"], position: { x: number; z: number; elevation?: number }) => void;
  onPlacementComplete?: () => void;
  onMoveProp?: (id: string, position: { x: number; z: number; elevation?: number }) => void;
  onRotateProp?: (id: string) => void;
  onDeleteProp?: (id: string) => void;
  onSelectMapItem?: (id: string | null, options?: { additive?: boolean }) => void;
  onSelectMapItems?: (ids: readonly string[], options?: { additive?: boolean }) => void;
  selectedMapItemId?: string | null;
  /** Props picked in addition to the primary one (Shift-click), highlighted too. */
  selectedMapItemIds?: readonly string[];
  onDrawPrivateZone?: (first: { x: number; z: number }, second: { x: number; z: number }) => void;
  zoneDrawing?: boolean;
  onZoneAreaDrawn?: (area: { x: number; z: number; width: number; depth: number }) => void;
  onSelectDeskZone?: (zoneId: string | null) => void;
  onSelectMapZone?: (zoneId: string | null) => void;
  selectedMapZoneId?: string | null;
  lockedZoneIds?: string[];
  onClaimDeskZone?: (zoneId: string) => void;
  canClaimDesk?: boolean;
  deskClaimingZoneId?: string | null;
  onAutoMove?: (destination: { x: number; z: number }) => void;
  onSelectPlayer?: (sessionId: string, screenX: number, screenY: number) => void;
  onGhostModeChange?: (enabled: boolean) => void;
  onBlasterShot?: (shot: { start: BlasterVector; end: BlasterVector; targetSessionId?: string }) => void;
  onWeaponEquip?: (weaponId: KenneyBlasterId | "") => void;
  blasterEventsRef?: MutableRefObject<BlasterShotEvent[]>;
  jumpStartedAtRef?: MutableRefObject<Map<string, number>>;
  onJump?: () => void;
  onVehicleInteract?: (vehicleId: KenneyVehicleId | "", propId?: string) => void;
  recordingLocally?: boolean;
  SceneRecovery?: ComponentType<{ retryFailed: boolean; stay(): void }>;
  onLookChange?: (look: MapLook) => void;
  onFirstPersonChange?: (on: boolean) => void;
  /** Whose card is open; at eye level their name gets a frame. */
  selectedPlayerId?: string | null;
}
