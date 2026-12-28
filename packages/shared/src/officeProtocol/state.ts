import { OFFICE_MAX_PEOPLE } from "./constants.js";

/**
 * v1 field order is normative. Do not reorder, or infer it from a class.
 * All integers are unsigned little-endian. f32/f64 are finite IEEE 754,
 * nearest, ties to even. Milliseconds are f64, worldVersion wraps modulo
 * 256. bool is exactly one byte (0/1), str is u16 byte length + UTF-8.
 */
export const OFFICE_FIELDS = {
  x: "f32", z: "f32", rotation: "f32", lastMoveSeq: "u32", markerX: "f32", markerZ: "f32", markerRotation: "f32",
  hasDetailedPosition: "bool", vehiclePropX: "f32", vehiclePropZ: "f32", vehiclePropRotation: "f32",
  worldVersion: "u8", displayName: "str", username: "str", characterId: "str", petId: "str",
  vehicleId: "str", vehicleMode: "str", vehiclePropId: "str", sittingPropId: "str",
  dancing: "bool", handRaised: "bool", weaponId: "str", status: "str", presence: "str",
  microphoneEnabled: "bool", cameraEnabled: "bool", screenShareEnabled: "bool", isMaintainer: "bool",
  customStatusText: "str", customStatusEmoji: "str", customStatusExpiresAtMs: "f64", rollingChair: "bool",
  gestureId: "str", gestureStartedAtMs: "f64", handThingId: "str", ridingHorse: "bool",
} as const;

type Field = keyof typeof OFFICE_FIELDS;
export const FIELD_NAMES = Object.keys(OFFICE_FIELDS) as Field[];
export type OfficePerson = {
  -readonly [K in Field]: typeof OFFICE_FIELDS[K] extends "str" ? string : typeof OFFICE_FIELDS[K] extends "bool" ? boolean : number
};
export const DETAIL_FIELDS = ["x", "z", "rotation", "lastMoveSeq", "vehiclePropX", "vehiclePropZ", "vehiclePropRotation"] as const;
export type StateChange =
  | { op: "remove"; slot: number }
  | { op: "add"; slot: number; sessionId: string; fields: Partial<OfficePerson> }
  | { op: "update"; slot: number; fields: Partial<OfficePerson> };
export type SpotlightState = { epoch: string; usernames: [string, boolean][] };
export type StateFrame = { type: "full" | "patch"; changes: StateChange[]; spotlight?: SpotlightState };
export interface OfficeView {
  players: Map<string, OfficePerson>;
  spotlightEpoch: string;
  spotlightUsernames: Map<string, boolean>;
}

const slots = new WeakMap<OfficeView, Map<number, string>>();
export function createOfficeView(): OfficeView {
  return { players: new Map(), spotlightEpoch: "", spotlightUsernames: new Map() };
}

export function validFields(op: "add" | "update", fields: Partial<OfficePerson>) {
  const detail = fields.hasDetailedPosition;
  if (detail !== undefined && DETAIL_FIELDS.some(key => (fields[key] !== undefined) !== detail)) return false;
  if (op === "add") return detail !== undefined && FIELD_NAMES.every(name =>
    fields[name] !== undefined || (!detail && isDetail(name)));
  return Object.keys(fields).length > 0;
}
function isDetail(name: Field) { return DETAIL_FIELDS.some(key => key === name); }

/** Validate all slot references before publishing any changes. A return replaces the old slot table. */
export function applyOfficeState(view: OfficeView, frame: StateFrame): boolean {
  const full = frame.type === "full";
  const current = full ? new Map<number, string>() : slots.get(view);
  if (!current) return false;
  const next = new Map(current);
  const ids = new Set(current.values());
  for (const change of frame.changes) {
    const id = next.get(change.slot);
    if (change.op === "add") {
      if (id || ids.has(change.sessionId)) return false;
      next.set(change.slot, change.sessionId);
      ids.add(change.sessionId);
    } else {
      if (!id) return false;
      if (change.op === "remove") {
        next.delete(change.slot);
        ids.delete(id);
      } else if (change.fields.hasDetailedPosition === undefined && !view.players.get(id)?.hasDetailedPosition
          && DETAIL_FIELDS.some(key => change.fields[key] !== undefined)) return false;
    }
  }
  if (next.size > OFFICE_MAX_PEOPLE) return false;
  if (full) view.players.clear();
  for (const change of frame.changes) {
    if (change.op === "remove") { view.players.delete(current.get(change.slot)!); continue; }
    const id = next.get(change.slot)!;
    // The decoder requires all public fields on add. Hidden values are cleared even on a downgrade.
    const person = change.op === "add" ? {} as OfficePerson : view.players.get(id)!;
    Object.assign(person, change.fields);
    if (change.fields.hasDetailedPosition === false) for (const key of DETAIL_FIELDS) person[key] = 0;
    if (change.op === "add") view.players.set(id, person);
  }
  slots.set(view, next);
  if (frame.spotlight) {
    view.spotlightEpoch = frame.spotlight.epoch;
    view.spotlightUsernames.clear();
    for (const [name, active] of frame.spotlight.usernames) view.spotlightUsernames.set(name, active);
  }
  return true;
}
