import { MAP_LIMITS } from "./mapLimits.js";
import { createPropPlacementIndex, propPlacementIssue } from "./propPlacementRules.js";
import { roomPropDefinition, type RoomLayout } from "./roomLayout.js";
import { TRANSPORTERS } from "./transporters.js";
import { isVillagePathFloor } from "./village/pathFloor.js";
import { seededPick } from "./village/seededPick.js";

export const MAX_MOUNT_STOPS = 15;
const MIN_STOPS = 5, TEAM_COUNT_PER_STOP = 2;
const MIN_GAP_M = 8, EDGE_M = 3, SAMPLE_PITCH_M = 5, CLEARANCE_M = 2;
type Point = { x: number; z: number };
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);

/** New layouts only. Start near the entrance and spread subsequent stops along public ways. */
export function addMountStops(layout: RoomLayout, seed: number, teams: number) {
  const { width, depth } = layout.dimensions!, spawn = layout.spawnPoint!;
  const paths = layout.floors?.filter(f => f.id.startsWith("ground-") && !f.steps
    && (isVillagePathFloor(f) || f.look === "concrete") && Math.min(f.width, f.depth) >= 2) ?? [];
  const excluded = [...layout.zones, ...(layout.floors ?? []).filter(f => f.look === "water" || f.steps)];
  const candidates: (Point & { rotation: number; gap: number })[] = [];
  for (const road of paths) {
    const horizontal = road.width > road.depth;
    const half = Math.max(road.width, road.depth) / 2;
    const offset = Math.max(0, Math.min(road.width, road.depth) / 2 - 0.85);
    for (let along = -half + EDGE_M; along < half - EDGE_M; along += SAMPLE_PITCH_M) {
      for (const side of [1, -1]) {
        const x = Math.round(road.x + (horizontal ? along : side * offset));
        const z = Math.round(road.z + (horizontal ? side * offset : along));
        if (Math.abs(x) > width / 2 - EDGE_M || Math.abs(z) > depth / 2 - EDGE_M || distance(spawn, { x, z }) < EDGE_M) continue;
        candidates.push({ x, z, rotation: horizontal ? Math.PI / 2 : 0, gap: -distance(spawn, { x, z }) });
      }
    }
  }
  const index = createPropPlacementIndex(layout);
  const types = [TRANSPORTERS[0], TRANSPORTERS[1], ...seededPick(seed).shuffled(TRANSPORTERS.slice(2))];
  const count = Math.min(MAX_MOUNT_STOPS, MIN_STOPS + Math.floor(teams / TEAM_COUNT_PER_STOP), MAP_LIMITS.props - layout.props.length);
  for (let i = 0; i < count; i++) {
    const asset = types[i]!.id, def = roomPropDefinition(asset)!;
    candidates.sort((a, b) => a.gap - b.gap);
    while (candidates.length) {
      const { x, z, rotation, gap } = candidates.pop()!;
      if (i && gap < MIN_GAP_M) return;
      if (excluded.some(rect => Math.abs(rect.x - x) < rect.width / 2 + CLEARANCE_M && Math.abs(rect.z - z) < rect.depth / 2 + CLEARANCE_M)) continue;
      const prop = { id: "mount-stop-" + (i + 1), asset, x, z, rotation, width: def.width, depth: def.depth, collision: true };
      if (propPlacementIssue(prop, layout, index)) continue;
      layout.props.push(prop);
      for (const p of candidates) p.gap = Math.min(i ? p.gap : Infinity, distance(p, prop));
      break;
    }
  }
}
