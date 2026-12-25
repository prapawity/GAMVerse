import { randomUUID } from "node:crypto";
import { MEET_NOTICE_EVENT, MEET_WORDS, isMeetActionCommand, isMeetCreateCommand, isMeetSyncCommand, isValidStatusRequestId, withName, type MeetActionCommand, type MeetCreateCommand, type MeetNotice, type MeetNoticeKind, type MeetOffer, type MeetParty, type MeetProblem } from "@gammyverse/shared";
import type { JourneyAim, JourneyOptions, JourneyOutcome } from "./journeys.js";
import { logServerError } from "../infra/logger.js";
import { getOfficeRole } from "./repository.js";
import { MeetRequests } from "./meetRequests.js";
import { freeMeetingRooms, isBehindLock, meetParticipantAvailable, meetProblem, meetingRoomIsEmpty, type MeetParticipant, type MeetPlace } from "./meetRules.js";

export type MeetState = {
  participant(sessionId: string): MeetParticipant | undefined;
  participants(): readonly MeetParticipant[];
  /** Rooms and locks as they are at this moment. */
  place(): MeetPlace;
  send(sessionId: string, event: string, payload: unknown): void;
  walk(sessionId: string, aim: JourneyAim, options: JourneyOptions): void;
  /** Whether all of them find a way and a free spot in this room. */
  canReachRoom(sessionIds: readonly string[], zoneId: string): Promise<boolean>;
  /** Reserves an empty meeting room for these two. Throws when the room is not free any more. */
  lockForMeeting(zoneId: string, sessionIds: readonly string[]): void;
};
type MeetOptions = { role?: (username: string, officeId: string) => Promise<string | null>; nowMs?: () => number; id?: () => string };
type MeetClient = { sessionId: string };
type MeetRoom = { onMessage(event: string, handler: (client: MeetClient, payload: unknown) => void): unknown };
type AcceptanceSnapshot = { from: MeetParticipant; to: MeetParticipant; fromEpoch: number; toEpoch: number };
/** A way is searched for so many meeting rooms at most, the nearest first. */
const MAX_ROOMS_TRIED = 6;
const MEET_EXPIRY_CHECK_INTERVAL_MS = 500;
const MEET_OFFERS_EVENT_LABEL = "meet-offers";
const MEET_ERROR_EVENT_LABEL = "meet-error";
function commandRequestId(value: unknown) {
  if (typeof value !== "object" || value === null || !("requestId" in value)) return undefined;
  return isValidStatusRequestId(value.requestId) ? value.requestId : undefined;
}
class MeetProblemError extends Error {
  constructor(readonly problem: MeetProblem, name = "") { super(withName(MEET_WORDS.problems[problem], name)); }
}
const nameOf = (participant: MeetParty) => participant.displayName || participant.username;
function party(participant: MeetParticipant): MeetParty {
  return { username: participant.username, sessionId: participant.sessionId, displayName: participant.displayName };
}
export class MeetMessages {
  readonly requests: MeetRequests;
  private readonly epochs = new Map<string, number>();
  private readonly availabilitySessions = new Set<string>();
  private readonly accepting = new Set<string>();
  private readonly role: NonNullable<MeetOptions["role"]>;
  private readonly nowMs: () => number;
  private readonly id: () => string;
  private disposed = false;
  constructor(private readonly officeId: string, private readonly roomIncarnationId: string, private readonly state: MeetState, options: MeetOptions = {}) {
    this.requests = new MeetRequests(officeId, roomIncarnationId);
    this.role = options.role ?? getOfficeRole;
    this.nowMs = options.nowMs ?? Date.now;
    this.id = options.id ?? randomUUID;
  }
  sync(sessionId: string, requestId?: string) {
    if (this.disposed || !this.state.participant(sessionId)?.active) return;
    this.state.send(sessionId, MEET_OFFERS_EVENT_LABEL, { officeId: this.officeId, roomIncarnationId: this.roomIncarnationId, revision: this.requests.revision, offers: this.requests.visible(sessionId), ...(requestId ? { requestId } : {}) });
  }
  private error(sessionId: string, requestId: string | undefined, error: string) {
    if (!this.disposed && requestId) this.state.send(sessionId, MEET_ERROR_EVENT_LABEL, { requestId, error });
  }
  private publish(offers: readonly MeetOffer[]) {
    const sessions = new Set(offers.flatMap(offer => [offer.from.sessionId, offer.to.sessionId]));
    for (const sessionId of sessions) this.sync(sessionId);
  }
  private epoch(sessionId: string) { return this.epochs.get(sessionId) ?? 0; }
  intentChanged(sessionId: string) { this.epochs.set(sessionId, this.epoch(sessionId) + 1); }
  enforceAvailability() {
    for (const sessionId of this.availabilitySessions) {
      const participant = this.state.participant(sessionId);
      if (!participant || !meetParticipantAvailable(participant)) this.removeSession(sessionId);
    }
  }
  removeSession(sessionId: string) {
    this.availabilitySessions.delete(sessionId);
    this.intentChanged(sessionId);
    this.publish(this.requests.removeSession(sessionId));
    this.epochs.delete(sessionId);
  }
  expire() { if (!this.disposed) this.publish(this.requests.expire(this.nowMs())); }
  dispose() { this.disposed = true; this.requests.invalidateAll(); this.epochs.clear(); this.availabilitySessions.clear(); }
  /** Both people as they are now, or why they cannot meet in this way. */
  private snapshot(kind: MeetOffer["kind"], fromId: string, toId: string): AcceptanceSnapshot {
    const from = this.state.participant(fromId); const to = this.state.participant(toId);
    if (!from || !to) throw new MeetProblemError("not-available");
    const problem = meetProblem(kind, from, to, this.state.place(), this.state.participants());
    if (problem) throw new MeetProblemError(problem, nameOf(to));
    this.availabilitySessions.add(fromId); this.availabilitySessions.add(toId);
    return { from: { ...from }, to: { ...to }, fromEpoch: this.epoch(fromId), toEpoch: this.epoch(toId) };
  }
  /** Nobody who went elsewhere meanwhile is moved. Whoever only asks somebody to come may walk about until then. */
  private assertCurrent(kind: MeetOffer["kind"], snapshot: AcceptanceSnapshot) {
    if (this.disposed) throw new MeetProblemError("gone");
    const next = this.snapshot(kind, snapshot.from.sessionId, snapshot.to.sessionId);
    if (next.from.username !== snapshot.from.username || next.to.username !== snapshot.to.username || next.toEpoch !== snapshot.toEpoch
      || kind === "meet" && next.fromEpoch !== snapshot.fromEpoch) throw new MeetProblemError("gone");
  }
  private async authorized(snapshot: AcceptanceSnapshot) {
    const roles = await Promise.all([this.role(snapshot.from.username, this.officeId), this.role(snapshot.to.username, this.officeId)])
      .catch((error: unknown) => { logServerError("realtime", "meet.membership_check.failed", error, { officeId: this.officeId }); throw new MeetProblemError("failed"); });
    if (!roles.every(Boolean)) throw new MeetProblemError("no-membership");
  }
  async create(client: MeetClient, payload: unknown) {
    const requestId = commandRequestId(payload);
    if (!isMeetCreateCommand(payload)) { this.error(client.sessionId, requestId, MEET_WORDS.problems.invalid); return; }
    if (this.disposed) return;
    this.expire();
    if (this.requests.replay(client.sessionId, payload.requestId)) { this.sync(client.sessionId, requestId); return; }
    await this.createOffer(client.sessionId, payload);
  }
  private async createOffer(sessionId: string, command: MeetCreateCommand) {
    let reservation: ReturnType<MeetRequests["reserve"]> | undefined;
    try {
      const snapshot = this.snapshot(command.kind, sessionId, command.targetSessionId);
      if (isBehindLock(snapshot.to, this.state.place())) throw new MeetProblemError("room-locked", nameOf(snapshot.to));
      reservation = this.requests.reserve(sessionId, command, this.nowMs());
      await this.authorized(snapshot);
      if (!reservation.valid) throw new MeetProblemError("gone");
      this.assertCurrent(command.kind, snapshot);
      const offer = this.requests.create(reservation, command, party(snapshot.from), party(snapshot.to), this.nowMs(), this.id());
      this.publish([offer]); this.sync(sessionId, command.requestId);
    } catch (error) { this.error(sessionId, command.requestId, error instanceof Error ? error.message : MEET_WORDS.problems.failed); }
    finally { if (reservation) this.requests.release(reservation); }
  }
  async action(client: MeetClient, payload: unknown) {
    const requestId = commandRequestId(payload);
    if (!isMeetActionCommand(payload)) { this.error(client.sessionId, requestId, MEET_WORDS.problems.invalid); return; }
    if (this.disposed) return;
    this.expire();
    try {
      const offer = this.actionOffer(client.sessionId, payload);
      if (offer.state !== "pending") { this.sync(client.sessionId, requestId); return; }
      if (payload.action === "accept") await this.accept(offer, payload);
      else this.requests.finish(offer, payload.action === "decline" ? "declined" : "cancelled");
      this.publish([offer]); this.sync(client.sessionId, requestId);
    } catch (error) { this.error(client.sessionId, requestId, error instanceof Error ? error.message : MEET_WORDS.problems.failed); }
  }
  private actionOffer(sessionId: string, command: MeetActionCommand) {
    const offer = this.requests.get(command.offerId);
    if (!offer) throw new MeetProblemError("gone");
    const partyId = command.action === "cancel" ? offer.from.sessionId : offer.to.sessionId;
    if (partyId !== sessionId) throw new MeetProblemError("not-yours");
    const terminal = command.action === "accept" ? "accepted" : command.action === "decline" ? "declined" : "cancelled";
    if (offer.state !== "pending") {
      if (offer.state !== terminal) throw new MeetProblemError("gone");
    } else if (offer.revision !== command.expectedRevision) throw new MeetProblemError("changed");
    return offer;
  }
  private async accept(offer: MeetOffer, command: MeetActionCommand) {
    if (this.accepting.has(offer.id)) throw new MeetProblemError("being-accepted");
    this.accepting.add(offer.id);
    try {
      const snapshot = this.snapshot(offer.kind, offer.from.sessionId, offer.to.sessionId);
      await this.authorized(snapshot);
      this.assertAcceptCurrent(offer, command, snapshot);
      if (offer.kind === "join-me") this.comeToCaller(offer);
      else await this.meetInFreeRoom(offer, command, snapshot);
    } catch (error) {
      this.requests.finish(offer, "unavailable"); this.publish([offer]);
      if (!(error instanceof MeetProblemError) || error.problem !== "caller-locked") throw error;
      // The caller hears what they can do about it, the called person what else they can do.
      this.notice(offer, "locked");
      throw new MeetProblemError("room-locked", nameOf(offer.from));
    } finally { this.accepting.delete(offer.id); }
  }
  /** "Ask to come": only the called person walks, to a free spot beside the caller, wherever the caller is by then. */
  private comeToCaller(offer: MeetOffer) {
    this.requests.finish(offer, "accepted");
    this.state.walk(offer.to.sessionId, { kind: "person", sessionId: offer.from.sessionId }, { onStart: () => this.notice(offer, "coming"), onEnd: outcome => this.ended(offer, outcome) });
  }
  /** Both walk to the nearest meeting room in which there is a free way and a free spot for each of them. */
  private async meetInFreeRoom(offer: MeetOffer, command: MeetActionCommand, snapshot: AcceptanceSnapshot) {
    const sessionIds = [offer.from.sessionId, offer.to.sessionId];
    for (const room of freeMeetingRooms(snapshot.from, snapshot.to, this.state.place(), this.state.participants()).slice(0, MAX_ROOMS_TRIED)) {
      if (!await this.state.canReachRoom(sessionIds, room.id)) continue;
      await this.authorized(snapshot);
      this.assertAcceptCurrent(offer, command, snapshot);
      const place = this.state.place(), live = place.zones.find(zone => zone.id === room.id);
      if (!live || place.lockedZoneIds.has(room.id) || !meetingRoomIsEmpty(live, this.state.participants())) continue;
      this.state.lockForMeeting(room.id, sessionIds);
      this.requests.finish(offer, "accepted");
      this.state.walk(offer.from.sessionId, { kind: "room", zoneId: room.id }, { onEnd: outcome => this.ended(offer, outcome, offer.from) });
      this.state.walk(offer.to.sessionId, { kind: "room", zoneId: room.id }, { onEnd: outcome => this.ended(offer, outcome) });
      return;
    }
    throw new MeetProblemError("no-free-room", nameOf(offer.to));
  }
  /** Tells the other one how the walk of `walker` ended. */
  private ended(offer: MeetOffer, outcome: JourneyOutcome, walker: MeetParty = offer.to) {
    if (outcome === "arrived" && offer.kind === "meet") return;
    this.notice(offer, outcome === "arrived" ? "here" : outcome === "cancelled" || outcome === "replaced" || outcome === "person-left" ? "stopped" : outcome === "locked" ? "locked" : "no-way", walker);
  }
  private notice(offer: MeetOffer, kind: MeetNoticeKind, walker: MeetParty = offer.to) {
    const listener = walker === offer.to ? offer.from : offer.to;
    if (!this.disposed) this.state.send(listener.sessionId, MEET_NOTICE_EVENT, { offerId: offer.id, offerKind: offer.kind, kind, sessionId: walker.sessionId, name: nameOf(walker) } satisfies MeetNotice);
  }
  private assertAcceptCurrent(offer: MeetOffer, command: MeetActionCommand, snapshot: AcceptanceSnapshot) {
    if (offer.state !== "pending" || offer.revision !== command.expectedRevision || offer.expiresAtMs <= this.nowMs()) throw new MeetProblemError("gone");
    this.assertCurrent(offer.kind, snapshot);
  }
}
export function registerMeetMessages(room: MeetRoom, messages: MeetMessages) {
  room.onMessage("meet-create", (client, payload) => { void messages.create(client, payload); });
  room.onMessage("meet-action", (client, payload) => { void messages.action(client, payload); });
  room.onMessage("meet-sync", (client, payload) => { if (isMeetSyncCommand(payload)) messages.sync(client.sessionId); });
  const timer = setInterval(() => { messages.enforceAvailability(); messages.expire(); }, MEET_EXPIRY_CHECK_INTERVAL_MS);
  timer.unref();
  return () => { clearInterval(timer); messages.dispose(); };
}
