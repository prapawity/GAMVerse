import { MAP_LIMITS } from "../mapLimits.js";
import { isRoomWallProp } from "../roomWallProps.js";
import { roomPropDefinition, type RoomLayout, type RoomLayoutProp } from "../roomLayout.js";
import type { VillageLanguage } from "./generateVillage.js";

export const VILLAGE_SHELF_NAME = "ของจากออฟฟิศเดิม";
export type VillageState = "original" | "village" | "restored" | "native";
export type VillageAction = "move" | "restore" | "return" | "expand" | "history";
export type VillageProblemCode =
  | "denied"
  | "stale"
  | "disabled"
  | "no-space"
  | "bookings"
  | "desks"
  | "limit"
  | "unavailable"
  | "invalid"
  | "native"
  | "busy"
  | "switch-limit";

/** Every input that decides the layout is checked again when the owner confirms the preview. */
export type VillageVersions = {
  configVersion: number;
  desksVersion: number;
  propsVersion: number;
  transferVersion: number;
  people: number;
  bookedRooms: string[];
  reservations: number;
};
export type VillageStatus = {
  state: VillageState;
  versions: VillageVersions;
  shelfCount: number;
  tenTeams?: boolean;
  /** Complete saved layouts, most recent first. These are not ordinary editor drafts. */
  history?: VillageHistoryEntry[];
  placedProp?: { id: string; x: number; z: number };
};
export type VillageHistoryEntry = { id: string; kind: OfficeLayoutKind; createdAt: string; transferVersion: number };
export type VillageTarget = { action: "expand" } | { action: "history"; archiveId: string };
export type VillageSwitch = {
  action: VillageAction;
  language: VillageLanguage;
  versions: VillageVersions;
  archiveId?: string;
  previewKey?: string;
};
export type VillagePreviewIssue = {
  kind: "people" | "team" | "desk" | "room" | "booking";
  id: string;
  name: string;
  /** Only a current claim blocks restoration. Show the owner which desk needs attention. */
  ownerUsername?: string;
  required?: number;
  available?: number;
};
export type VillagePreview = VillageSwitch & {
  layout: RoomLayout;
  desks: number;
  ownedDesks: number;
  bookings: number;
  placed: number;
  shelfCount: number;
  shelfItems?: { id: string; asset: string }[];
  issues?: VillagePreviewIssue[];
  blocked?: "desks" | "bookings" | "limit";
};
export type VillageShelf = { items: RoomLayoutProp[]; versions: VillageVersions };
export type VillagePlacement = { versions: VillageVersions; propId: string };

const MAX_PROP_ID_LENGTH = 128;
const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
const count = (value: unknown, min: number): value is number => typeof value === "number" && Number.isSafeInteger(value) && value >= min;

export function isVillageLanguage(value: unknown): value is VillageLanguage {
  return value === "th" || value === "en";
}
export function isVillageVersions(versions: unknown): versions is VillageVersions {
  return (
    record(versions) &&
    Object.keys(versions).length === 7 &&
    count(versions.configVersion, 1) &&
    count(versions.desksVersion, 1) &&
    count(versions.propsVersion, 1) &&
    count(versions.transferVersion, 0) &&
    count(versions.people, 1) &&
    count(versions.reservations, 0) &&
    Array.isArray(versions.bookedRooms) &&
    versions.bookedRooms.length <= Math.min(versions.reservations, MAP_LIMITS.zones) &&
    versions.bookedRooms.every(
      (id: unknown, i: number, rooms: unknown[]) => typeof id === "string" && !!id && (!i || String(rooms[i - 1]) < id),
    )
  );
}
/** Archive IDs are PostgreSQL bigint values. Keep them as decimal strings without losing precision. */
export function isVillageArchiveId(value: unknown): value is string {
  return typeof value === "string" && /^[1-9][0-9]{0,18}$/.test(value) && (value.length < 19 || value <= "9223372036854775807");
}
/** A missing selection requests the existing move/restore pair. Reject malformed explicit selections. */
export function readVillageTarget(query: unknown): VillageTarget | undefined | null {
  if (!record(query)) return null;
  const fields = Object.keys(query).filter((key) => key !== "language");
  if (!fields.length) return undefined;
  if (fields.length === 1 && query.action === "expand") return { action: "expand" };
  if (fields.length === 2 && query.action === "history" && isVillageArchiveId(query.archiveId))
    return { action: "history", archiveId: query.archiveId };
  return null;
}
export function isVillageSwitch(value: unknown): value is VillageSwitch {
  if (!record(value) || !isVillageVersions(value.versions) || !isVillageLanguage(value.language)) return false;
  const fields = Object.keys(value).length;
  if (value.action === "expand" || value.action === "history") {
    if (typeof value.previewKey !== "string" || !/^[a-f0-9]{64}$/.test(value.previewKey)) return false;
    return value.action === "expand" ? fields === 4 : fields === 5 && isVillageArchiveId(value.archiveId);
  }
  return fields === 3 && (value.action === "move" || value.action === "restore" || value.action === "return");
}
export function isVillageShelfId(id: unknown): id is string {
  return typeof id === "string" && id.length > 0 && id.length <= MAX_PROP_ID_LENGTH;
}
export function isVillagePlacement(value: unknown): value is VillagePlacement {
  return record(value) && Object.keys(value).length === 2 && isVillageVersions(value.versions) && isVillageShelfId(value.propId);
}

/** A wall or a built-in fitting needs a person to choose its mounting point. It stays on the shelf. */
export function canPlaceFromShelf(prop: RoomLayoutProp): boolean {
  const definition = roomPropDefinition(prop.asset);
  return !!definition && (!definition.editorRole || definition.editorRole === "object") && !definition.wallMounted && !isRoomWallProp(prop);
}

/** Use the same priority for limited desk space and for the first shelf page. Keep ties in the original order. */
export function villageObjectPriority(prop: RoomLayoutProp): number {
  if (prop.interaction) return 0;
  if (prop.id.startsWith("prop-")) return 1;
  return canPlaceFromShelf(prop) ? 2 : 3;
}

/** The first layout of an office (including a native village) owns the legacy draft and revision keys. */
export type OfficeLayoutKind = "original" | "village" | "ten-teams";

/** Older clients can only have edited the original. Invalid explicit values must never fall back to the current layout. */
export function readOfficeLayoutKind(payload: unknown): OfficeLayoutKind | null {
  if (!record(payload)) return null;
  if (!("layoutKind" in payload)) return "original";
  return payload.layoutKind === "original" || payload.layoutKind === "village" || payload.layoutKind === "ten-teams"
    ? payload.layoutKind
    : null;
}
