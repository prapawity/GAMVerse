import { JOURNEY_STATUS_EVENT, APPROACH_CONVERSATION_EVENT, APPROACH_CONVERSATION_RESULT_EVENT, CONVERSATION_ACTION_MIN_INTERVAL_MS, PUBLIC_CONVERSATIONS_EVENT, PUBLIC_CONVERSATIONS_REQUEST_EVENT, isApproachConversationIntent, isConversationSnapshotRequest, type ApproachConversationIntent, type PublicConversationSummary } from "@gammyverse/shared";
import type { JourneyAim, JourneyOptions } from "./journeys.js";
import type { MeetParticipant } from "./meetRules.js";
import type { PublicConversations } from "./publicConversations.js";
type Client = {sessionId: string; send(event: string, payload: unknown): void};
type Room = {onMessage(event: string, handler: (client: Client, payload: unknown) => void): unknown};
export type PublicConversationState = {
  participant(sessionId: string): MeetParticipant | undefined;
  authorize(sessionId: string, username: string): Promise<boolean>;
  conversation(id: string): {summary: PublicConversationSummary; meetingZoneId?: string} | undefined;
  walk(sessionId: string, aim: JourneyAim, options: JourneyOptions): void;
  navigationIntent(sessionId: string): void;
};
const APPROACH_UNAVAILABLE_LABEL = "This conversation is no longer available to approach.";
const APPROACH_BUSY_LABEL = "Wait a moment before approaching another conversation.";
const APPROACH_FAILED_LABEL = "A walking route to this conversation is unavailable.";
export class PublicConversationMessages {
  private readonly pending = new Map<string, {valid: boolean}>();
  private readonly lastSyncAt = new Map<string, number>();
  private readonly lastAcceptedAt = new Map<string, number>();
  constructor(private readonly state: PublicConversationState, private readonly discovery: PublicConversations, private readonly nowMs: () => number = Date.now) {}
  sync(client: Client, payload: unknown) {
    if (!isConversationSnapshotRequest(payload) || !this.state.participant(client.sessionId)?.active) return;
    const nowMs = this.nowMs();
    const previousMs = this.lastSyncAt.get(client.sessionId);
    if (previousMs !== undefined && nowMs - previousMs < CONVERSATION_ACTION_MIN_INTERVAL_MS) return;
    this.lastSyncAt.set(client.sessionId,nowMs);
    client.send(PUBLIC_CONVERSATIONS_EVENT, this.discovery.snapshot());
  }
  invalidate(sessionId: string) { const pending = this.pending.get(sessionId); if (pending) pending.valid = false; }
  removeSession(sessionId: string) {this.invalidate(sessionId);this.lastAcceptedAt.delete(sessionId);this.lastSyncAt.delete(sessionId);}
  async approach(client: Client, payload: unknown) {
    if (!isApproachConversationIntent(payload)) return;
    const participant = this.state.participant(client.sessionId);
    if (!participant?.active) return;
    const nowMs = this.nowMs();
    const previousMs = this.lastAcceptedAt.get(client.sessionId);
    if (this.pending.has(client.sessionId) || (previousMs !== undefined && nowMs - previousMs < CONVERSATION_ACTION_MIN_INTERVAL_MS)) {this.failed(client,payload.requestId,APPROACH_BUSY_LABEL);return;}
    this.state.navigationIntent(client.sessionId);
    const pending = {valid: true};
    this.pending.set(client.sessionId,pending);
    this.lastAcceptedAt.set(client.sessionId,nowMs);
    try { await this.executeApproach(client,payload,participant,pending);
    } catch {if (pending.valid) this.failed(client,payload.requestId,APPROACH_FAILED_LABEL);}
    finally {if (this.pending.get(client.sessionId) === pending) this.pending.delete(client.sessionId);}
  }
  private async executeApproach(client: Client, payload: ApproachConversationIntent, participant: MeetParticipant, pending: {valid: boolean}) {
      const authorized = await this.state.authorize(client.sessionId,participant.username);
      const current = this.state.participant(client.sessionId);
      if (!pending.valid) return;
      if (!authorized || !current?.active || current.username !== participant.username || current.presence !== "online") {this.failed(client,payload.requestId,APPROACH_UNAVAILABLE_LABEL);return;}
      const conversation = this.state.conversation(payload.conversationId);
      if (!conversation) {this.failed(client,payload.requestId,APPROACH_UNAVAILABLE_LABEL);return;}
      let started = false;
      this.state.walk(client.sessionId, conversation.meetingZoneId ? { kind: "room", zoneId: conversation.meetingZoneId } : { kind: "place", at: conversation.summary.location }, {
        requestId: payload.requestId,
        onStart: () => { started = true; this.result(client, payload.requestId, "started"); },
        onEnd: outcome => { if (!started && outcome !== "arrived") this.result(client, payload.requestId, "unreachable", APPROACH_FAILED_LABEL); },
      });
  }
  private result(client: Client, requestId: string, status: "started" | "unreachable", message?: string) {client.send(APPROACH_CONVERSATION_RESULT_EVENT,{requestId,status,...(message ? {message} : {})});}
  private failed(client: Client, requestId: string, message: string) {client.send(JOURNEY_STATUS_EVENT,{status:"unreachable",requestId,message});this.result(client,requestId,"unreachable",message);}
}
export function registerPublicConversationMessages(room: Room, messages: PublicConversationMessages) {
  room.onMessage(PUBLIC_CONVERSATIONS_REQUEST_EVENT,(client,payload) => messages.sync(client,payload));
  room.onMessage(APPROACH_CONVERSATION_EVENT,(client,payload) => {void messages.approach(client,payload);});
}
