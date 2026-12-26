import { isRoomPropBed, parseRoomPropSeatReference, roomPropDefinition, roomPropSeatAnchors, type RoomLayoutProp } from "@gammyverse/shared";

// The two views share a model and its real cushion height. The chair is never placed on the map.
export const CHAIR_ASSET = "gv-chair-office-mustard";
export const CHAIR_SEAT_M = roomPropDefinition(CHAIR_ASSET)!.seatHeight!;
// Furniture faces -Z at rest, figures face +Z.
export const chairYawRad = (facingRad: number) => facingRad + Math.PI;

export function avatarSeat(sittingPropId: string | undefined, props: readonly RoomLayoutProp[] | undefined, scales: ReadonlyMap<string, number>) {
  const reference = sittingPropId ? parseRoomPropSeatReference(sittingPropId) : undefined;
  const sittingProp = reference && props?.find(prop => prop.id === reference.propId);
  const sittingAnchor = sittingProp && reference
    ? roomPropSeatAnchors(sittingProp, roomPropDefinition(sittingProp.asset), scales.get(sittingProp.id) ?? 1)
      .find(anchor => anchor.index === reference.seatIndex)
    : undefined;
  return { sittingProp, sittingAnchor, lying: Boolean(sittingProp && isRoomPropBed(sittingProp.asset)) };
}
