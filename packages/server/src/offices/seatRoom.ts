import { propDefinitionByAsset } from "./roomSeatIndex.js";
import { parseRoomPropSeatReference, roomPropSeatReference, roomPropSeatAnchors, type PlayerState, type Position, type RoomLayoutProp, type RoomLayoutZone, type WorldConfig } from "@gammyverse/shared";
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

export function takeSeat(player: PlayerState, seatReference: string, props: readonly RoomLayoutProp[], people: Iterable<PlayerState>) {
  const seat = parseRoomPropSeatReference(seatReference);
  const prop = props.find((item) => item.id === seat.propId);
  const definition = prop && propDefinitionByAsset.get(prop.asset);
  const canonicalSeatId = roomPropSeatReference(seat.propId, seat.seatIndex);
  const seatExists = Boolean(prop && roomPropSeatAnchors(prop, definition).some((anchor) => anchor.index === seat.seatIndex));
  const occupied = [...people].some((other) => {
    if (other === player || other.presence !== "online" || !other.sittingPropId) return false;
    const otherSeat = parseRoomPropSeatReference(other.sittingPropId);
    return roomPropSeatReference(otherSeat.propId, otherSeat.seatIndex) === canonicalSeatId;
  });
  if (!prop || definition?.interaction !== "sit" || !seatExists || occupied) return false;
  // Keep authoritative coordinates at the walkable approach point; only the
  // renderer anchors the avatar to the seat itself.
  player.rotation = Math.atan2(prop.x - player.x, prop.z - player.z);
  player.rollingChair = false;
  player.ridingHorse = false;
  player.sittingPropId = canonicalSeatId;
  return true;
}
