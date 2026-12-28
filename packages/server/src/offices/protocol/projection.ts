import type { Client } from "@colyseus/core";
import { PLAYER_SPATIAL_VIEW_TAG, type OfficeState, type PlayerState } from "@gammyverse/shared";
import {
  DETAIL_FIELDS, FIELD_NAMES, OFFICE_FIELDS, OFFICE_MAX_PEOPLE, type OfficePerson, type StateChange, type StateFrame,
} from "@gammyverse/shared/officeProtocol";

type Fields = Partial<OfficePerson>;
type PersonImage = { source: PlayerState; marker: Fields; detail: Fields };
const privateFields = new Set<string>(DETAIL_FIELDS);

/** Copy only the protocol's allowlist, once per tick. No room/session metadata, tokens or arbitrary schema properties. */
function image(source: PlayerState): PersonImage {
  const marker: Record<string, unknown> = {};
  for (const key of FIELD_NAMES) {
    if (privateFields.has(key)) continue;
    const value = source[key];
    switch (OFFICE_FIELDS[key]) {
      case "str": marker[key] = value ?? ""; break;
      case "bool": marker[key] = value ?? false; break;
      case "f32": marker[key] = Math.fround(Number(value)); break;
      case "u8": marker[key] = Number(value) & 255; break;
      default: marker[key] = value ?? 0;
    }
  }
  marker.hasDetailedPosition = false;
  const detail: Fields = { ...marker, hasDetailedPosition: true };
  for (const key of DETAIL_FIELDS) detail[key] = key === "lastMoveSeq" ? source[key] : Math.fround(source[key]);
  return { source, marker, detail };
}

export function captureOffice(state: OfficeState) {
  const people = new Map<string, PersonImage>();
  for (const [id, player] of state.players) people.set(id, image(player));
  const spotlight = { epoch: state.spotlightEpoch ?? "", usernames: [...state.spotlightUsernames.entries()] };
  const deltas = new WeakMap<Fields, WeakMap<Fields, Fields | null>>();
  // Most observers share the same pair of successive projections. Compute each difference once.
  function delta(before: Fields, now: Fields) {
    let previous = deltas.get(now);
    if (!previous) deltas.set(now, previous = new WeakMap());
    const cached = previous.get(before);
    if (cached !== undefined) return cached;
    let diff: Record<string, unknown> | null = null;
    for (const key of FIELD_NAMES) {
      if (now[key] !== undefined && now[key] !== before[key]) (diff ??= {})[key] = now[key];
    }
    previous.set(before, diff);
    return diff;
  }
  return { people, spotlight, spotlightKey: JSON.stringify(spotlight), delta };
}

/** One baseline per socket, including a new one after return. Only PlayerSpatialInterest can grant detail. */
export class OfficeProjection {
  private readonly known = new Map<string, { slot: number; fields: Fields }>();
  private readonly free: number[] = [];
  private spotlightKey?: string;
  next(snapshot: ReturnType<typeof captureOffice>, client: Pick<Client, "view">): StateFrame | null {
    const full = this.spotlightKey === undefined;
    const changes: StateChange[] = [];
    if (snapshot.people.size > OFFICE_MAX_PEOPLE) throw new RangeError("Too many people");
    for (const [id, last] of this.known) {
      if (snapshot.people.has(id)) continue;
      changes.push({ op: "remove", slot: last.slot });
      this.free.push(last.slot);
      this.known.delete(id);
    }
    for (const [sessionId, person] of snapshot.people) {
      const visible = person.source.hasDetailedPosition && client.view?.hasTag(person.source, PLAYER_SPATIAL_VIEW_TAG);
      const fields = visible ? person.detail : person.marker;
      const last = this.known.get(sessionId);
      if (!last) {
        const slot = this.free.pop() ?? this.known.size;
        this.known.set(sessionId, { slot, fields });
        changes.push({ op: "add", slot, sessionId, fields });
      } else {
        const diff = snapshot.delta(last.fields, fields);
        if (diff) changes.push({ op: "update", slot: last.slot, fields: diff });
        last.fields = fields;
      }
    }
    const changed = snapshot.spotlightKey !== this.spotlightKey;
    this.spotlightKey = snapshot.spotlightKey;
    if (!changed && !changes.length) return null;
    return { type: full ? "full" : "patch", changes, ...(changed && { spotlight: snapshot.spotlight }) };
  }
}
