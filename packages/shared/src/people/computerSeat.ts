import { parseRoomPropSeatReference, roomPropSeatAnchors, type RoomLayoutProp } from "../roomLayout.js";

/** Objects with a screen that somebody works at: desks sold with a computer, and screens that stand on any other table. */
const WITH_SCREEN = /^(?:vx-(?:desk-(?:computer|dual|standing)|gadget-laptop)|gv-(?:desk-(?:dressed|coder|gaming|ledger|(?:standing|corner|bench)-dressed)|monitor|laptop|computer))(?:-|$)/;
export const hasComputerScreen = (asset: string) => WITH_SCREEN.test(asset);

/** From the middle of the seat to the middle of the desk, and how far to the side the desk may stand. */
const REACH_M = 1.4, ASIDE_M = 0.6;

type Room = { screens: readonly RoomLayoutProp[]; seats: Map<string, boolean> };
/** One entry per list of objects: the list is replaced when somebody moves furniture. */
const rooms = new WeakMap<readonly RoomLayoutProp[], Room>();

/** Whether the person on this seat looks at a computer. Asked in every frame, so each seat is worked out once. */
export function isComputerSeat(seatReference: string, props: readonly RoomLayoutProp[]): boolean {
  let room = rooms.get(props);
  if (!room) rooms.set(props, room = { screens: props.filter((prop) => hasComputerScreen(prop.asset)), seats: new Map() });
  let known = room.seats.get(seatReference);
  if (known === undefined) room.seats.set(seatReference, known = facesScreen(seatReference, props, room.screens));
  return known;
}

function facesScreen(seatReference: string, props: readonly RoomLayoutProp[], screens: readonly RoomLayoutProp[]): boolean {
  const { propId, seatIndex } = parseRoomPropSeatReference(seatReference), chair = props.find((prop) => prop.id === propId);
  const seat = chair && roomPropSeatAnchors(chair).find((anchor) => anchor.index === seatIndex);
  if (!seat) return false;
  const sin = Math.sin(seat.facingRad), cos = Math.cos(seat.facingRad);
  return screens.some((screen) => {
    const dx = screen.x - seat.x, dz = screen.z - seat.z, ahead = dx * sin + dz * cos, aside = Math.abs(dx * cos - dz * sin);
    return ahead > 0 && ahead <= REACH_M && aside <= ASIDE_M;
  });
}
