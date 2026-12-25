import { roomPropDefinition, ROOM_WALL_MODEL_ASSETS, type RoomLayoutProp } from "./roomLayout.js";

const ROOM_WALL_ASSET_SET = new Set<string>(ROOM_WALL_MODEL_ASSETS);
const WALL_STRUCTURE_ASSET = /(?:^|[-\s])wall(?:$|[-\s])|structure-(?:corner|window)(?:-|$)/i;

/** Props that visually form a wall and must remain solid while Ghost mode is active. */
export function isRoomWallProp(prop: Pick<RoomLayoutProp, "asset">) {
  const definition = roomPropDefinition(prop.asset);
  if (definition?.wallMounted) return false;
  return ROOM_WALL_ASSET_SET.has(prop.asset) || WALL_STRUCTURE_ASSET.test(`${prop.asset} ${definition?.label ?? ""}`);
}
