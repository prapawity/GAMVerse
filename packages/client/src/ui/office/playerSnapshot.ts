import {
  KENNEY_BLASTER_IDS,
  USER_STATUSES,
  type KenneyBlasterId,
  type KenneyPetId,
  type KenneyVehicleId,
  type UserStatus,
} from "@gammyverse/shared";
import type { OfficePerson } from "@gammyverse/shared/officeProtocol";
import type { SignalClock } from "../../world/people/signalClock";
import type { FigureId } from "../characters/figureDetails";

export type PlayerSnapshot = {
  x: number;
  z: number;
  rotation: number;
  username: string;
  displayName: string;
  isMaintainer: boolean;
  characterId: FigureId;
  petId: KenneyPetId | "";
  weaponId: KenneyBlasterId | "";
  vehicleId: KenneyVehicleId | "";
  vehicleMode: "" | "manual" | "auto";
  vehiclePropId: string;
  vehiclePropX: number;
  vehiclePropZ: number;
  vehiclePropRotation: number;
  sittingPropId: string;
  rollingChair: boolean;
  ridingHorse: boolean;
  lastMoveSeq: number;
  gestureId: string;
  gestureStartedAtMs: number;
  gestureLocalStartedAtMs?: number;
  handThingId: string;
  dancing: boolean;
  status: UserStatus;
  customStatusText: string;
  customStatusEmoji: string;
  customStatusExpiresAtMs: number;
  presence: "online" | "away";
  nearby: boolean;
  hasDetailedPosition: boolean;
  handRaised: boolean;
  microphoneEnabled: boolean;
  cameraEnabled: boolean;
  screenShareEnabled: boolean;
};

/** Keep incomplete schema updates out of React and use coarse markers outside detailed visibility. */
export function playerSnapshot(entry: OfficePerson, nearby: boolean, clock: SignalClock): PlayerSnapshot | null {
  const hasDetailedPosition = entry.hasDetailedPosition === true;
  const x = hasDetailedPosition ? entry.x : entry.markerX;
  const z = hasDetailedPosition ? entry.z : entry.markerZ;
  const rotation = hasDetailedPosition ? entry.rotation : entry.markerRotation;
  // A stale/mismatched Colyseus schema can temporarily expose incomplete
  // records during development HMR. Never publish those into React state.
  if (
    typeof entry.username !== "string" ||
    typeof entry.displayName !== "string" ||
    !Number.isFinite(x) ||
    !Number.isFinite(z) ||
    !Number.isFinite(rotation)
  )
    return null;
  return {
    x,
    z,
    rotation,
    username: entry.username,
    displayName: entry.displayName,
    isMaintainer: entry.isMaintainer === true,
    characterId: entry.characterId as FigureId,
    petId: (entry.petId || "") as KenneyPetId | "",
    weaponId: KENNEY_BLASTER_IDS.includes(entry.weaponId as KenneyBlasterId) ? (entry.weaponId as KenneyBlasterId) : "",
    vehicleId: (entry.vehicleId || "") as KenneyVehicleId | "",
    vehicleMode: entry.vehicleMode === "manual" || entry.vehicleMode === "auto" ? entry.vehicleMode : "",
    vehiclePropId: entry.vehiclePropId || "",
    vehiclePropX: hasDetailedPosition ? entry.vehiclePropX : x,
    vehiclePropZ: hasDetailedPosition ? entry.vehiclePropZ : z,
    vehiclePropRotation: hasDetailedPosition ? entry.vehiclePropRotation : rotation,
    sittingPropId: entry.sittingPropId || "",
    rollingChair: Boolean(entry.rollingChair),
    ridingHorse: entry.ridingHorse === true,
    lastMoveSeq: entry.lastMoveSeq,
    gestureId: entry.gestureId,
    gestureStartedAtMs: entry.gestureStartedAtMs,
    gestureLocalStartedAtMs: clock.localStart(entry.gestureStartedAtMs),
    handThingId: entry.handThingId,
    dancing: Boolean(entry.dancing),
    handRaised: Boolean(entry.handRaised),
    status: USER_STATUSES.includes(entry.status as UserStatus) ? (entry.status as UserStatus) : "available",
    customStatusText: entry.customStatusText,
    customStatusEmoji: entry.customStatusEmoji,
    customStatusExpiresAtMs: entry.customStatusExpiresAtMs,
    presence: entry.presence === "away" ? "away" : "online",
    nearby: nearby && entry.presence === "online",
    hasDetailedPosition,
    microphoneEnabled: Boolean(entry.microphoneEnabled),
    cameraEnabled: Boolean(entry.cameraEnabled),
    screenShareEnabled: Boolean(entry.screenShareEnabled),
  };
}

/** Read one schema update together, preserving the local-player gate for nearby metadata. */
export function playerSnapshots(
  players: Iterable<[string, OfficePerson]> & { get(sessionId: string): OfficePerson | undefined },
  localSessionId: string | null,
  nearbySessionIds: ReadonlySet<string>,
  clock: SignalClock,
): Map<string, PlayerSnapshot> {
  const snapshot = new Map<string, PlayerSnapshot>();
  const localPlayer = localSessionId ? players.get(localSessionId) : undefined;
  for (const [sessionId, player] of players) {
    const nearby = Boolean(localPlayer && sessionId !== localSessionId && nearbySessionIds.has(sessionId));
    const seen = playerSnapshot(player, nearby, clock);
    if (seen) snapshot.set(sessionId, seen);
  }
  return snapshot;
}
