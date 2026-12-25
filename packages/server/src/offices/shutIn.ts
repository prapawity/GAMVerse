import { MAX_STEP_M, MOVED_ASIDE_EVENT, isPositionWalkable, type GroundHeight, type MovedAside, type PlayerState, type Position, type RoomLayoutZone, type WorldConfig } from "@gammyverse/shared";
import { PERSON_SPACING_M, SHUT_IN_BELOW_M2 } from "./journeySearch.js";
import { sameRoom } from "./seatRoom.js";

const STEP_M = 0.25;
const REACH_M = 12;
/** On less ground than this nobody can take a step that leads anywhere. */
const POCKET_BELOW_M2 = 4;
const SCAN_INTERVAL_MS = 500;
/** Looking for pockets costs more than looking at one place, so a new map is worked through over some ticks: 100 people in one second. */
const POCKET_CHECKS_PER_TICK = 5;
const STEPS = Math.round(REACH_M / STEP_M);
/** All places around somebody, the nearest first. */
const AROUND = Array.from({ length: (2 * STEPS + 1) ** 2 }, (_, index) => ({ x: (index % (2 * STEPS + 1) - STEPS) * STEP_M, z: (Math.floor(index / (2 * STEPS + 1)) - STEPS) * STEP_M }))
  .filter(({ x, z }) => Math.hypot(x, z) <= REACH_M).sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z));

/** Walks over the ground around a place. Every closed piece of ground is walked once, however many places on it are asked for. */
function groundAround(from: Position, world: WorldConfig) {
  const sizes = new Map<string, number>();
  const at = (column: number, row: number) => ({ x: from.x + column * STEP_M, z: from.z + row * STEP_M });
  return function openM2(offset: Position, limitM2: number): number {
    const start = [Math.round(offset.x / STEP_M), Math.round(offset.z / STEP_M)] as const;
    const known = sizes.get(start.join());
    if (known !== undefined) return known;
    const seen = new Set<string>(), queue: Array<readonly [number, number]> = [], limit = limitM2 / STEP_M ** 2;
    const add = (column: number, row: number) => {
      const key = `${column},${row}`;
      if (seen.has(key) || !isPositionWalkable(at(column, row), world)) return;
      seen.add(key);
      queue.push([column, row]);
    };
    add(...start);
    for (let index = 0; index < queue.length && queue.length < limit; index += 1) {
      const [column, row] = queue[index]!;
      add(column - 1, row); add(column + 1, row); add(column, row - 1); add(column, row + 1);
    }
    const squareM = queue.length * STEP_M ** 2;
    for (const key of seen) sizes.set(key, squareM);
    return squareM;
  };
}

export type FreePlaceSearch = { world: WorldConfig; others: readonly Position[]; zones: readonly RoomLayoutZone[]; heightAt: GroundHeight };
/** The nearest place from which somebody can walk on: in the same room if there is one, and never up or down a cliff if that can be helped. */
export function freePlaceNear(from: Position, { world, others, zones, heightAt }: FreePlaceSearch): Position | null {
  const openM2 = groundAround(from, world), height = heightAt(from.x, from.z);
  const level = (at: Position) => Math.abs(heightAt(at.x, at.z) - height) <= MAX_STEP_M;
  for (const suits of [(at: Position) => sameRoom(from, at, zones) && level(at), level, () => true]) {
    for (const offset of AROUND) {
      const at = { x: from.x + offset.x, z: from.z + offset.z };
      if (suits(at) && isPositionWalkable(at, world) && others.every(other => Math.hypot(other.x - at.x, other.z - at.z) >= PERSON_SPACING_M)
        && openM2(offset, SHUT_IN_BELOW_M2) >= SHUT_IN_BELOW_M2) return at;
    }
  }
  return null;
}

type ShutInRoom = {
  players(): Iterable<readonly [string, PlayerState]>;
  /** The office with everything that stands in it now. */
  world(): WorldConfig;
  search(sessionId: string, player: PlayerState): FreePlaceSearch;
  /** Somebody who walks through things on purpose is left alone. */
  passesThrough(sessionId: string): boolean;
  moved(): void;
  send(sessionId: string, event: string, payload: MovedAside): void;
};

/** Moves people whose place was closed by a new thing or a parked car, so nobody has to leave the office to get free. */
export class ShutIn {
  private readonly unchecked = new Set<string>();
  private nextScanAtMs = 0;

  constructor(private readonly room: ShutInRoom) {}

  mapChanged() { for (const [sessionId] of this.room.players()) this.unchecked.add(sessionId); }

  tick(nowMs: number) {
    if (nowMs >= this.nextScanAtMs) {
      this.nextScanAtMs = nowMs + SCAN_INTERVAL_MS;
      for (const [sessionId, player] of this.room.players()) if (this.applies(sessionId, player) && !isPositionWalkable(player, this.room.world())) this.free(sessionId, player, "placed");
    }
    if (!this.unchecked.size) return;
    const players = new Map(this.room.players());
    for (const sessionId of [...this.unchecked].slice(0, POCKET_CHECKS_PER_TICK)) {
      this.unchecked.delete(sessionId);
      const player = players.get(sessionId);
      if (player && this.applies(sessionId, player) && groundAround(player, this.room.world())({ x: 0, z: 0 }, POCKET_BELOW_M2) < POCKET_BELOW_M2) this.free(sessionId, player, "placed");
    }
  }

  /** Moves this person to open ground. False when there is none near. Whoever sits sees nothing of it and hears nothing about it. */
  free(sessionId: string, player: PlayerState, why: MovedAside["why"] | null): boolean {
    const place = freePlaceNear(player, this.room.search(sessionId, player));
    if (!place) return false;
    player.x = place.x;
    player.z = place.z;
    this.room.moved();
    if (why && !player.sittingPropId) this.room.send(sessionId, MOVED_ASIDE_EVENT, { why });
    return true;
  }

  private applies(sessionId: string, player: PlayerState) { return !player.vehicleId && !this.room.passesThrough(sessionId); }
}
