import { propPlacementIssue, PROP_SETS, rotatedPropSetItems, roomPropCollisionFootprint, roomPropDefinition, roomPropPlacementSupport, type RoomLayout, type RoomLayoutProp } from "@gammyverse/shared";
import { propName } from "./mapMerge";

/** Nothing of a set may stand this close to where people come in. Metres. */
export const ENTRANCE_FREE_M = 2;

export const SET_WORDS = {
  hint: (set: string) => `Press the floor where "${set}" should stand. Esc puts it away.`,
  entrance: "People come in here. Keep this place free.",
  noRoom: (set: string, thing: string, reason: string) => `"${set}" does not fit here: ${thing} ${reason}. Choose a more open spot.`,
  reasons: { overlap: "stands in something else", door: "blocks a door", wall: "stands in a wall", outside: "sticks out of the room", person: "stands where somebody is" },
} as const;

/** What the furniture editor puts down with the next press. One value, so that nothing of it can be left behind. */
export type InHand = { asset: RoomLayoutProp["asset"] | null; set: { id: string; quarter: number } | null; hint: string | null };
export const EMPTY_HAND: InHand = { asset: null, set: null, hint: null };
export const thingInHand = (asset: RoomLayoutProp["asset"] | null): InHand => (asset ? { ...EMPTY_HAND, asset } : EMPTY_HAND);
export function readySetInHand(id: string, quarter: number): InHand {
  const set = PROP_SETS.find((item) => item.id === id);
  return set ? { asset: set.items[0]?.asset ?? null, set: { id, quarter }, hint: SET_WORDS.hint(set.label) } : EMPTY_HAND;
}

export type SetPlan = { label: string; props: RoomLayoutProp[]; refused: string | null };

/** The things of a ready-made set around a place on the floor, and why it cannot stand there. A set is placed whole or not at all. */
export function planSet(setId: string, quarter: number, at: { x: number; z: number }, layout: Pick<RoomLayout, "props" | "walls" | "doors" | "zones" | "spawnPoint">, newId: () => string): SetPlan | null {
  const set = PROP_SETS.find((item) => item.id === setId);
  if (!set) return null;
  const center = { x: Math.round(at.x), z: Math.round(at.z) }, props: RoomLayoutProp[] = [];
  let refused: string | null = null;
  for (const item of rotatedPropSetItems(set, quarter)) {
    const definition = roomPropDefinition(item.asset);
    if (!definition) continue;
    const prop: RoomLayoutProp = { id: newId(), asset: item.asset, x: center.x + item.dx, z: center.z + item.dz, rotation: item.rotation ?? 0, collision: definition.collision, width: definition.width, depth: definition.depth };
    const around = { ...layout, props: [...layout.props, ...props] };
    if (item.onSurface) {
      const support = roomPropPlacementSupport(around.props, item.asset, prop.x, prop.z, prop.rotation);
      if (!support) continue;
      prop.elevation = support.elevation;
    }
    const issue = propPlacementIssue(prop, around);
    if (issue) refused ??= SET_WORDS.noRoom(set.label, propName(prop), SET_WORDS.reasons[issue]);
    const { spawnPoint } = layout, size = roomPropCollisionFootprint(prop);
    if (spawnPoint && prop.collision && Math.abs(prop.x - spawnPoint.x) < size.width / 2 + ENTRANCE_FREE_M && Math.abs(prop.z - spawnPoint.z) < size.depth / 2 + ENTRANCE_FREE_M) refused = SET_WORDS.entrance;
    props.push(prop);
  }
  return { label: set.label, props, refused };
}
