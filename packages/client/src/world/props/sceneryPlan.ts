import { ROOM_PROP_CATALOG, type RoomLayoutProp, type RoomLayoutZone } from "@gammyverse/shared";
import { isInstancedScenery } from "../instancedScenery";
import { isInsideZone } from "../zoneVisibility";

/** An asset needs at least this many outdoor placements before it is drawn as one instanced batch. */
export const SCENERY_INSTANCING_MIN_COUNT = 4;

const catalogByAsset = new Map<string, (typeof ROOM_PROP_CATALOG)[number]>();
for (const definition of ROOM_PROP_CATALOG) if (!catalogByAsset.has(definition.asset)) catalogByAsset.set(definition.asset, definition);

export type SceneryGroup<Sprite> =
  | { key: string; kind: "sprite"; entry: Sprite; props: RoomLayoutProp[] }
  | { key: string; kind: "model"; asset: string; props: RoomLayoutProp[] };

export type SceneryPlan<Sprite> = { groups: Map<string, SceneryGroup<Sprite>>; instancedIds: Set<string> };

/**
 * Which outdoor scenery props are drawn as instanced batches, grouped by batch.
 * Sprite scenery is batched by sprite file (every variant sharing one image is one draw call);
 * model scenery is batched per asset once it has enough placements.
 */
export function planScenery<Sprite extends { file: string }>(
  props: readonly RoomLayoutProp[],
  zones: readonly RoomLayoutZone[],
  spriteFor: (asset: string) => Sprite | null | undefined,
): SceneryPlan<Sprite> {
  const byAsset = new Map<string, RoomLayoutProp[]>();
  for (const prop of props) {
    const catalog = catalogByAsset.get(prop.asset);
    // Vehicles are drawn only by the vehicle layer; batching them as scenery drew every car twice.
    if (!isInstancedScenery(catalog) || catalog?.vehicleId || zones.some((zone) => isInsideZone(prop, zone))) continue;
    const list = byAsset.get(prop.asset) ?? [];
    list.push(prop);
    byAsset.set(prop.asset, list);
  }
  const groups = new Map<string, SceneryGroup<Sprite>>();
  const instancedIds = new Set<string>();
  for (const [asset, list] of byAsset) {
    const entry = spriteFor(asset);
    if (entry) {
      const key = `sprite:${entry.file}`;
      const group = groups.get(key) ?? { key, kind: "sprite" as const, entry, props: [] };
      group.props.push(...list);
      groups.set(key, group);
    } else if (list.length >= SCENERY_INSTANCING_MIN_COUNT) {
      groups.set(`model:${asset}`, { key: `model:${asset}`, kind: "model", asset, props: list });
    } else continue;
    for (const prop of list) instancedIds.add(prop.id);
  }
  return { groups, instancedIds };
}

const groupSignature = (group: SceneryGroup<unknown> | undefined) =>
  group ? group.props.map((prop) => `${prop.id}:${prop.x}:${prop.z}:${prop.rotation}:${prop.elevation ?? 0}`).sort().join("|") : "";

/** Batch keys whose placements differ between two plans; only these batches are rebuilt. */
export function changedSceneryGroups(previous: SceneryPlan<unknown>, next: SceneryPlan<unknown>): Set<string> {
  const keys = new Set([...previous.groups.keys(), ...next.groups.keys()]);
  return new Set([...keys].filter((key) => groupSignature(previous.groups.get(key)) !== groupSignature(next.groups.get(key))));
}
