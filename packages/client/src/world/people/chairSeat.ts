import { isRoomPropBed, parseRoomPropSeatReference, roomPropDefinition, roomPropSeatAnchors, type RoomLayoutProp } from "@gammyverse/shared";

export function avatarSeat(sittingPropId: string | undefined, props: readonly RoomLayoutProp[] | undefined, scales: ReadonlyMap<string, number>) {
  const reference = sittingPropId ? parseRoomPropSeatReference(sittingPropId) : undefined;
  const sittingProp = reference && props?.find(prop => prop.id === reference.propId);
  const sittingAnchor = sittingProp && reference
    ? roomPropSeatAnchors(sittingProp, roomPropDefinition(sittingProp.asset), scales.get(sittingProp.id) ?? 1)
      .find(anchor => anchor.index === reference.seatIndex)
    : undefined;
  return { sittingProp, sittingAnchor, lying: Boolean(sittingProp && isRoomPropBed(sittingProp.asset)) };
}
