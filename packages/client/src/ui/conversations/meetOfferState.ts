import { availabilityPolicy, isMeetOfferSnapshot, type MeetActionCommand, type MeetOffer, type MeetOfferSnapshot, type UserStatus } from "@gammyverse/shared";

export type MeetOfferAction = { action: MeetActionCommand["action"]; disabled: boolean };
export class MeetOfferState {
  snapshot: MeetOfferSnapshot | null = null;
  constructor(readonly officeId: string, readonly sessionId: string, readonly roomIncarnationId?: string) {}
  acceptsContext(payload: unknown): payload is MeetOfferSnapshot {
    if (!isMeetOfferSnapshot(payload) || payload.officeId !== this.officeId) return false;
    const incarnation = this.roomIncarnationId ?? this.snapshot?.roomIncarnationId;
    return (!incarnation || incarnation === payload.roomIncarnationId)
      && payload.offers.every(offer => offer.from.sessionId === this.sessionId || offer.to.sessionId === this.sessionId);
  }
  receive(payload: unknown): boolean {
    if (!this.acceptsContext(payload)) return false;
    if (this.snapshot && payload.revision <= this.snapshot.revision) return false;
    if (payload.offers.some(offer => {
      const previous = this.snapshot?.offers.find(existing => existing.id === offer.id);
      return previous && offer.revision < previous.revision;
    })) return false;
    this.snapshot = payload;
    return true;
  }
}
export function meetOfferActions(offer: MeetOffer, sessionId: string, status: UserStatus, nowMs: number, pending: boolean): MeetOfferAction[] {
  if (offer.from.sessionId !== sessionId && offer.to.sessionId !== sessionId) return [];
  const over = offer.state !== "pending" || nowMs >= offer.expiresAtMs || pending;
  if (offer.from.sessionId === sessionId) return [{ action: "cancel", disabled: over }];
  return [{ action: "accept", disabled: over || availabilityPolicy(status).suppressInterruptions }, { action: "decline", disabled: over }];
}
