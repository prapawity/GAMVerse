import { roomPropDefinition, type RoomLayout, type RoomLayoutProp, type RoomLayoutZone } from "@gammyverse/shared";
import { thingNameNow } from "../office/thingNames";
import { sayNow } from "../words/sayNow";
import { diffProps } from "../../world/props/incrementalProps";

const THING = "thing:";
/** Two rooms may share an edge; anything more is standing in each other. Metres. */
const ROOM_TOUCH_TOLERANCE_M = 0.01;

export const propName = (prop: Pick<RoomLayoutProp, "asset">) => { const item = roomPropDefinition(prop.asset); return item ? thingNameNow({ asset: prop.asset, label: item.label }) : sayNow("editor.aThing"); };
export const roomName = (zone: Pick<RoomLayoutZone, "kind" | "name" | "ownerUsername">) => (zone.kind === "private" ? zone.ownerUsername ? sayNow("place.deskOf", { name: zone.ownerUsername }) : sayNow("place.freeDesk") : zone.kind === "restroom" ? sayNow("editor.theRestroom") : zone.name);

/** Everything that belongs to one room moves together: its area, the walls drawn for it and their doors. Their ids begin with the id of the room. */
type Piece = { name: string } & Pick<Partial<RoomLayout>, "spawnPoint" | "dimensions" | "ground" | "floors" | "roadways"> & Pick<RoomLayout, "zones" | "walls" | "doors" | "props">;
const empty = (name: string): Piece => ({ name, zones: [], walls: [], doors: [], props: [] });

/** The layout as named pieces. Two layouts are compared and joined piece by piece. */
export function mapPieces(layout: RoomLayout): Map<string, Piece> {
  const pieces = new Map<string, Piece>();
  const at = (key: string, name: string) => { let piece = pieces.get(key); if (!piece) pieces.set(key, piece = empty(name)); return piece; };
  const rooms = layout.zones.map((zone) => ({ prefix: `${zone.id}-`, key: `room:${zone.id}` }));
  const roomOf = (id: string) => rooms.find((room) => id.startsWith(room.prefix))?.key;
  for (const zone of layout.zones) {
    const { ownerUsername: _owner, ...area } = zone; // Owners are nobody's edit; see takeDeskOwners.
    void _owner;
    at(`room:${zone.id}`, roomName(zone)).zones.push(area);
  }
  for (const wall of layout.walls) at(roomOf(wall.id) ?? `wall:${wall.id}`, "a wall").walls.push(wall);
  for (const door of layout.doors) at(roomOf(door.id) ?? roomOf(door.wallId) ?? `wall:${door.wallId}`, "a door").doors.push(door);
  for (const prop of layout.props) at(`${THING}${prop.id}`, propName(prop)).props.push(prop);
  if (layout.floors?.length) at("floors", "the floors").floors = layout.floors;
  if (layout.roadways?.length) at("roads", "the roads").roadways = layout.roadways;
  if (layout.spawnPoint) at("start", "the place where people come in").spawnPoint = layout.spawnPoint;
  if (layout.dimensions) at("size", "the size of the map").dimensions = layout.dimensions;
  if (layout.ground) at("ground", "the ground").ground = layout.ground;
  return pieces;
}

/** Deep comparison that is quick for drafts: what nobody touched is the same object in both. A missing field equals undefined. */
export function sameContent(first: unknown, second: unknown): boolean {
  if (first === second) return true;
  if (typeof first !== "object" || typeof second !== "object" || !first || !second || Array.isArray(first) !== Array.isArray(second)) return false;
  const a = first as Record<string, unknown>, b = second as Record<string, unknown>;
  return Object.keys(a).every((key) => sameContent(a[key], b[key])) && Object.keys(b).every((key) => b[key] === undefined || a[key] !== undefined);
}

/** The name of a room is part of its area, so the name of the piece does not count. */
const same = (first: Piece | undefined, second: Piece | undefined) => first === second || Boolean(first && second && sameContent({ ...first, name: "" }, { ...second, name: "" }));

export type PieceChange = { key: string; name: string; kind: "added" | "changed" | "removed" };
export function changedPieces(before: RoomLayout, after: RoomLayout): PieceChange[] {
  const old = mapPieces(before), now = mapPieces(after), changes: PieceChange[] = [];
  for (const [key, piece] of now) if (!old.has(key)) changes.push({ key, name: piece.name, kind: "added" }); else if (!same(old.get(key), piece)) changes.push({ key, name: piece.name, kind: "changed" });
  for (const [key, piece] of old) if (!now.has(key)) changes.push({ key, name: piece.name, kind: "removed" });
  return changes;
}

function overlaps(first: Piece, second: Piece) {
  return first.zones.some((a) => second.zones.some((b) => Math.abs(a.x - b.x) < (a.width + b.width) / 2 - ROOM_TOUCH_TOLERANCE_M && Math.abs(a.z - b.z) < (a.depth + b.depth) / 2 - ROOM_TOUCH_TOLERANCE_M));
}

function assemble(pieces: Map<string, Piece>, newest: RoomLayout): RoomLayout {
  const all = [...pieces.values()];
  const owners = new Map(newest.zones.map((zone) => [zone.id, zone.ownerUsername]));
  const floors = all.flatMap((piece) => piece.floors ?? []), roadways = all.flatMap((piece) => piece.roadways ?? []);
  const single = <Key extends "spawnPoint" | "dimensions" | "ground">(key: Key) => { const value = all.find((piece) => piece[key])?.[key]; return value ? { [key]: value } as Pick<RoomLayout, Key> : {}; };
  return {
    version: 1, ...single("ground"), ...(newest.floors || floors.length ? { floors } : {}),
    props: all.flatMap((piece) => piece.props),
    zones: all.flatMap((piece) => piece.zones).map((zone) => { const owner = owners.get(zone.id); return owner ? { ...zone, ownerUsername: owner } : zone; }),
    walls: all.flatMap((piece) => piece.walls), doors: all.flatMap((piece) => piece.doors),
    ...(newest.roadways || roadways.length ? { roadways } : {}), ...single("dimensions"), ...single("spawnPoint"),
  };
}

/**
 * Puts the changes of one person on top of the newest map. `base` is the map that person started from.
 * Where both changed the same thing, or both built on the same ground, the newest stays; `newestKept` names those places.
 * When the newest map has everything already, it is returned as the same object, so nothing is drawn again.
 */
export function joinMaps(base: RoomLayout, mine: RoomLayout, newest: RoomLayout): { layout: RoomLayout; newestKept: string[] } {
  const before = mapPieces(base), my = mapPieces(mine), now = mapPieces(newest);
  const joined = new Map(now), newestKept: string[] = [];
  let added = false;
  const changedByOthers = [...now].filter(([key, piece]) => !same(before.get(key), piece));
  for (const key of new Set([...before.keys(), ...my.keys()])) {
    const wanted = my.get(key), old = before.get(key), current = now.get(key);
    if (same(wanted, old) || same(wanted, current)) continue;
    const touched = !same(current, old) || Boolean(wanted && changedByOthers.some(([other, piece]) => other !== key && overlaps(wanted, piece)));
    if (touched) { newestKept.push((wanted ?? current ?? old)!.name); continue; }
    if (wanted) joined.set(key, wanted); else joined.delete(key);
    added = true;
  }
  return { layout: added ? assemble(joined, newest) : newest, newestKept };
}

/** The same for furniture alone. */
export function joinProps(base: readonly RoomLayoutProp[], mine: readonly RoomLayoutProp[], newest: RoomLayoutProp[]): { props: RoomLayoutProp[]; newestKept: string[] } {
  const { added, changed, removed } = diffProps(base, mine), before = new Map(base.map((prop) => [prop.id, prop])), joined = new Map(newest.map((prop) => [prop.id, prop]));
  const newestKept: string[] = [];
  let taken = false;
  for (const [id, wanted] of [...[...added, ...changed].map((prop) => [prop.id, prop] as const), ...removed.map((id) => [id, undefined] as const)]) {
    const current = joined.get(id), old = before.get(id);
    if (sameContent(wanted, current)) continue;
    if (!sameContent(current, old)) { newestKept.push(propName((wanted ?? current ?? old)!)); continue; }
    if (wanted) joined.set(id, wanted); else joined.delete(id);
    taken = true;
  }
  return { props: taken ? [...joined.values()] : newest, newestKept };
}

/**
 * A save is answered while the person went on building: what was changed since `sent` is put on top of what the server has
 * now. A thing where the server kept the change of somebody else stays theirs, otherwise the next save would undo it.
 */
export function replayMap(sent: RoomLayout, later: RoomLayout, saved: RoomLayout): RoomLayout {
  const before = mapPieces(sent), my = mapPieces(later), joined = mapPieces(saved);
  let changed = false;
  for (const key of new Set([...before.keys(), ...my.keys()])) {
    const wanted = my.get(key), old = before.get(key);
    // The server may write a room a little differently than it was sent, so only furniture can tell of somebody else here.
    if (same(wanted, old) || key.startsWith(THING) && !same(joined.get(key), old)) continue;
    if (wanted) joined.set(key, wanted); else joined.delete(key);
    changed = true;
  }
  return changed ? assemble(joined, saved) : saved;
}

/** True when only furniture differs. Owners of desks do not count. */
export const sameRooms = (first: RoomLayout, second: RoomLayout) => first === second || changedPieces(first, second).every((change) => change.key.startsWith(THING));

/** True when nothing differs that somebody drew. */
export const sameMap = (first: RoomLayout, second: RoomLayout) => first === second || changedPieces(first, second).length === 0;

/** What would be lost, in words: "Quiet room, Park bench and 3 more". */
export const changeNames = (before: RoomLayout, after: RoomLayout) => changedPieces(before, after).map((change) => change.name);
