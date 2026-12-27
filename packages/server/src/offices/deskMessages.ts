import { JOURNEY_STATUS_EVENT, isValidReturnToDeskIntent, type JourneyStatus, type PlayerState, type RoomLayoutZone } from "@gammyverse/shared";
import { DeskRepository } from "./deskRepository.js";

const INVALID_DESK_DESTINATION_LABEL = "Invalid desk destination.";
const DESK_ROUTE_UNAVAILABLE_LABEL = "This desk route is unavailable. Try again.";
const DESK_LOOKUP_BUSY_LABEL = "Desk lookup is busy. Try again shortly.";
const DESK_TRAVEL_UNAVAILABLE_LABEL = "Desk travel is unavailable.";
const RETURN_TO_DESK_EVENT_LABEL = "return-to-desk";
type DeskClient = { sessionId: string; send(event: string, payload: unknown): void };
type DeskRoom = { onMessage(event: string, handler: (client: DeskClient, payload: unknown) => void): unknown };
export type DeskTravelState = {
  /** False when the person asks too often. */
  admit?(sessionId: string): boolean;
  navigationIntent?(sessionId: string): void;
  username(sessionId: string): string | undefined;
  player(sessionId: string): PlayerState | undefined;
  /** Starts the walk, which tells the person about itself from then on. False when this desk is not theirs any more. */
  start(sessionId: string, player: PlayerState, zone: RoomLayoutZone, requestId?: string): boolean;
};
export class DeskMessages {
  private readonly pending = new Map<string, { valid: boolean; client: DeskClient; requestId?: string }>();
  constructor(private readonly officeId: string, private readonly state: DeskTravelState, private readonly store: Pick<DeskRepository, "destination"> = new DeskRepository()) {}
  async command(client: DeskClient, payload: unknown) {
    if (!isValidReturnToDeskIntent(payload)) { this.failed(client, undefined, INVALID_DESK_DESTINATION_LABEL); return; }
    const { deskId, requestId } = payload;
    const username = this.state.username(client.sessionId);
    const player = this.state.player(client.sessionId);
    if (!username || !player) return;
    if (this.state.admit?.(client.sessionId) === false) { this.failed(client, requestId, DESK_LOOKUP_BUSY_LABEL); return; }
    this.state.navigationIntent?.(client.sessionId);
    if (this.pending.get(client.sessionId)?.valid) { this.invalidate(client.sessionId); this.failed(client, requestId, DESK_LOOKUP_BUSY_LABEL); return; }
    const request = { valid: true, client, requestId };
    this.pending.set(client.sessionId, request);
    try {
      const { zone } = await this.store.destination(username, this.officeId, deskId);
      if (!request.valid || this.state.player(client.sessionId) !== player || this.state.username(client.sessionId) !== username) return;
      if (!this.state.start(client.sessionId, player, zone, requestId)) this.failed(client, requestId, DESK_ROUTE_UNAVAILABLE_LABEL);
    } catch (error) { if (request.valid) this.failed(client, requestId, error instanceof Error ? error.message : DESK_TRAVEL_UNAVAILABLE_LABEL); }
    finally { if (this.pending.get(client.sessionId) === request) this.pending.delete(client.sessionId); }
  }
  /** The lookup that still runs leads nowhere any more. `answer` tells the person, unless a newer press answers anyway. */
  invalidate(sessionId: string, answer?: JourneyStatus) {
    const request = this.pending.get(sessionId);
    if (!request?.valid) return;
    request.valid = false;
    if (answer) this.tell(request.client, request.requestId, answer);
  }
  invalidateAll(answer?: JourneyStatus) { for (const sessionId of this.pending.keys()) this.invalidate(sessionId, answer); }
  private failed(client: DeskClient, requestId: string | undefined, message: string) { this.tell(client, requestId, { status: "unreachable", message }); }
  private tell(client: DeskClient, requestId: string | undefined, status: JourneyStatus) { client.send(JOURNEY_STATUS_EVENT, requestId ? { ...status, requestId } : status); }
}
export function registerDeskMessages(room: DeskRoom, messages: DeskMessages) {
  room.onMessage(RETURN_TO_DESK_EVENT_LABEL, (client, payload) => { void messages.command(client, payload); });
}
