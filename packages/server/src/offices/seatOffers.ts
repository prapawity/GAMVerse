import { SEAT_OFFER_EVENT, isRoomPropBed, parseRoomPropSeatReference, roomPropSeatReference, type PlayerState, type RoomLayoutZone, type SeatOffer, type WorldConfig } from "@gammyverse/shared";
import type { RoomSeatIndex } from "./roomSeatIndex.js";
import { isSeatInReach } from "./seatRoom.js";

const SCAN_INTERVAL_MS = 250;
/** Measured from the edge of the seat, so a long bench is offered along its whole length. */
const OFFER_REACH_M = 1.5;

type OfferRoom = {
  players(): Iterable<PlayerState>;
  seats(): RoomSeatIndex;
  zones(): readonly RoomLayoutZone[];
  world(): WorldConfig;
  send(sessionId: string, event: string, payload: SeatOffer): void;
};

/** Offers a free seat to somebody who stands beside it. Nobody is seated or laid down without having asked for it. */
export class SeatOffers {
  private readonly offered = new Map<string, string>();
  private readonly nextScanAtMs = new Map<string, number>();

  constructor(private readonly room: OfferRoom) {}

  due(sessionId: string, nowMs: number) { return nowMs >= (this.nextScanAtMs.get(sessionId) ?? 0); }

  scan(sessionId: string, player: PlayerState, nowMs: number) {
    this.nextScanAtMs.set(sessionId, nowMs + SCAN_INTERVAL_MS);
    const occupied = new Set([...this.room.players()].filter(other => other !== player && other.presence === "online" && other.sittingPropId).map(other => canonicalSeat(other.sittingPropId)));
    const seat = this.room.seats().nearest(player, OFFER_REACH_M, occupied, place => isSeatInReach(player, place, this.room.zones(), this.room.world()));
    if (!seat) return this.withdraw(sessionId);
    if (this.offered.get(sessionId) === seat.seatId) return;
    this.offered.set(sessionId, seat.seatId);
    this.room.send(sessionId, SEAT_OFFER_EVENT, { seatId: seat.seatId, lie: isRoomPropBed(seat.prop.asset) });
  }

  /** The person walks, sits or drives. The next stop is looked at anew at once. */
  withdraw(sessionId: string) {
    if (this.offered.delete(sessionId)) this.room.send(sessionId, SEAT_OFFER_EVENT, null);
  }
  moving(sessionId: string) { this.nextScanAtMs.delete(sessionId); this.withdraw(sessionId); }
  forget(sessionId: string) { this.nextScanAtMs.delete(sessionId); this.offered.delete(sessionId); }
  seatsChanged() { this.nextScanAtMs.clear(); }
}

function canonicalSeat(reference: string) {
  const seat = parseRoomPropSeatReference(reference);
  return roomPropSeatReference(seat.propId, seat.seatIndex);
}
