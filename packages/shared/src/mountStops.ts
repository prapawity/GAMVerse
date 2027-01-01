import { MAP_LIMITS } from "./mapLimits.js";
import { createPropPlacementIndex, propPlacementIssue } from "./propPlacementRules.js";
import { roomPropDefinition, type RoomLayout } from "./roomLayout.js";
import { TRANSPORTERS, transporterKind } from "./transporters.js";
import { isVillagePathFloor } from "./village/pathFloor.js";
import { seededPick } from "./village/seededPick.js";
import { groundHeight } from "./surfaces/groundPlan.js";

const PICKUP_DENSITY_MULTIPLIER = 1.3;
const PREVIOUS_MAX_STOPS = 15;
export const MAX_MOUNT_STOPS = Math.ceil(PREVIOUS_MAX_STOPS * PICKUP_DENSITY_MULTIPLIER);
const MIN_STOPS = 5, TEAM_COUNT_PER_STOP = 2;
const MIN_GAP_M = 8, EDGE_M = 3, SAMPLE_PITCH_M = 5, CLEARANCE_M = 2;
const OUTDOOR_SAMPLE_PITCH_M = 12;
const FLAT_FOOTPRINT_RADIUS_M = 2;
type Point = { x: number; z: number };
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);

/** New layouts only. Start near the entrance, then cover public paths and flat outdoor ground. */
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
  // The central street alone cannot distribute pickups across wide city blocks.
  // Safe open ground contributes candidates too. Exclude raised edges so every
  // pickup remains on the server's existing ground collision plane.
  if (layout.ground) {
    const heightAt = groundHeight(layout);
    const known = new Set(candidates.map(p => `${p.x},${p.z}`));
    for (let z = -depth / 2 + EDGE_M; z <= depth / 2 - EDGE_M; z += OUTDOOR_SAMPLE_PITCH_M) {
      for (let x = -width / 2 + EDGE_M; x <= width / 2 - EDGE_M; x += OUTDOOR_SAMPLE_PITCH_M) {
        if (known.has(`${x},${z}`) || distance(spawn, { x, z }) < EDGE_M) continue;
        if (excluded.some(rect => Math.abs(rect.x - x) < rect.width / 2 + CLEARANCE_M && Math.abs(rect.z - z) < rect.depth / 2 + CLEARANCE_M)) continue;
        if ([-1, 0, 1].some(dx => [-1, 0, 1].some(dz => heightAt(x + dx * FLAT_FOOTPRINT_RADIUS_M, z + dz * FLAT_FOOTPRINT_RADIUS_M) !== 0))) continue;
        candidates.push({ x, z, rotation: Math.abs(x) > Math.abs(z) ? 0 : Math.PI / 2, gap: -distance(spawn, { x, z }) });
      }
    }
  }
  const index = createPropPlacementIndex(layout);
  const random = seededPick(seed);
  // Even the smallest office exposes animals, road vehicles and flight pickups.
  const variety = (["car", "motorcycle", "aircraft"] as const).map(kind => random.shuffled(TRANSPORTERS.filter(t => transporterKind(t.id) === kind))[0]!);
  const first = [TRANSPORTERS[0], TRANSPORTERS[1], ...variety];
  const chosen = new Set(first.map(t => t.id));
  const types = [...first, ...random.shuffled(TRANSPORTERS.filter(t => !chosen.has(t.id)))];
  const previousCount = Math.min(PREVIOUS_MAX_STOPS, MIN_STOPS + Math.floor(teams / TEAM_COUNT_PER_STOP));
  const count = Math.min(MAX_MOUNT_STOPS, Math.ceil(previousCount * PICKUP_DENSITY_MULTIPLIER), MAP_LIMITS.props - layout.props.length);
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
