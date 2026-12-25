import type { Position, RoomLayoutProp, RoomLayoutZone, WorldConfig } from "@gammyverse/shared";
import { isStraightWayFree } from "./straightWay.js";

/** True when a seat's approach point lies inside the seat's room with room for the player's body, so a bed against a
 * shared wall is never reached (and sat on) from the neighbouring room. */
export function approachInsideRoom(point: Position, zone: RoomLayoutZone, playerRadius: number) {
  return Math.abs(point.x - zone.x) <= zone.width / 2 - playerRadius && Math.abs(point.z - zone.z) <= zone.depth / 2 - playerRadius;
}

type Point = { x: number; z: number };
const roomAt = (point: Point, zones: readonly RoomLayoutZone[]) =>
  zones.find((zone) => Math.abs(point.x - zone.x) <= zone.width / 2 && Math.abs(point.z - zone.z) <= zone.depth / 2);

/** True when the player and the seat are in the same room (or both outside every room): walls stop auto-sitting. */
export function sameRoom(player: Point, seat: Point, zones: readonly RoomLayoutZone[]) {
  return roomAt(player, zones)?.id === roomAt(seat, zones)?.id;
}

/** True when a person can sit down there from where they stand: in the same room, and without a wall, water or a cliff in between. */
export function isSeatInReach(player: Point, seat: Point & { prop: RoomLayoutProp }, zones: readonly RoomLayoutZone[], world: WorldConfig) {
  return sameRoom(player, seat.prop, zones) && isStraightWayFree(player, seat, world);
}
