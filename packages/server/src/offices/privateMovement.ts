import { canWalkAway, isPositionWalkable, type Position, type RoomLayoutZone, type WorldConfig } from "@gammyverse/shared";

const LARGE_WORLD_WIDTH_M = 30;
const LARGE_WORLD_SPAWN_GRID_STEP_M = 2.2;
const SMALL_WORLD_SPAWN_GRID_STEP_M = 0.94;
const SPAWN_BOUNDARY_INSET_M = 1;
const MIN_SPAWN_SEPARATION_M = 0.9;
const MIN_GRID_DIMENSION_CELLS = 1;
/** After this much closed ground, in places of 0.25 m, nobody looks for more: it would hold up every office. */
const MAX_CLOSED_PLACES = 20_000;

export function restrictedZoneWorld(world: WorldConfig, deniedZones: readonly RoomLayoutZone[]): WorldConfig {
  if (deniedZones.length === 0) return world;
  return { ...world, accessOverlay: [...(world.accessOverlay ?? []), ...deniedZones] };
}

function* spawnCandidates(world: WorldConfig, preferred: Position | null): Generator<Position> {
  if (preferred) yield preferred;
  yield* world.spawnPoints;
  const stepM = world.width > LARGE_WORLD_WIDTH_M ? LARGE_WORLD_SPAWN_GRID_STEP_M : SMALL_WORLD_SPAWN_GRID_STEP_M;
  const columns = Math.max(MIN_GRID_DIMENSION_CELLS, Math.floor((world.width - SPAWN_BOUNDARY_INSET_M * 2) / stepM));
  const rows = Math.max(MIN_GRID_DIMENSION_CELLS, Math.floor((world.depth - SPAWN_BOUNDARY_INSET_M * 2) / stepM));
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      yield {
        x: -world.width / 2 + SPAWN_BOUNDARY_INSET_M + column * stepM,
        z: -world.depth / 2 + SPAWN_BOUNDARY_INSET_M + row * stepM,
      };
    }
  }
}

export function isAccessibleSpawn(position: Position, occupied: readonly Position[], world: WorldConfig): boolean {
  return Number.isFinite(position.x) && Number.isFinite(position.z) &&
    isPositionWalkable(position, world) &&
    occupied.every(player => Math.hypot(player.x - position.x, player.z - position.z) >= MIN_SPAWN_SEPARATION_M);
}

/** The first free place from which people can walk away, not a closed hill or an island beside the spawn point. Without any, the first free place. */
export function findAccessibleSpawn(occupied: readonly Position[], world: WorldConfig, preferred: Position | null = null): Position | null {
  const closed = new Set<string>();
  let first: Position | null = null;
  for (const { x, z } of spawnCandidates(world, preferred)) {
    if (!isAccessibleSpawn({ x, z }, occupied, world)) continue;
    first ??= { x, z };
    if (closed.size > MAX_CLOSED_PLACES) break;
    if (canWalkAway({ x, z }, world, closed)) return { x, z };
  }
  return first;
}
