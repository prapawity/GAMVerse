import type { ConversationKind } from "@gammyverse/shared";
import type { LocalTrackPublication, ParticipantTrackPermission, RoomEvent } from "livekit-client";
import type { VoiceTarget } from "./voiceTarget";

type Listener = { sessionId: string; mediaIdentity: string };
type SharedTrack = Pick<LocalTrackPublication, "trackSid" | "kind">;
type AudienceRoom = { state: string; on(event: RoomEvent, listener: () => void): unknown; localParticipant: { trackPublications: ReadonlyMap<string, SharedTrack>; setTrackSubscriptionPermissions(allowAll: boolean, permissions: ParticipantTrackPermission[]): void } };
type KnownConversation = { kind: ConversationKind; members: readonly Listener[]; mediaTarget: { id: string } };

/**
 * Who receives what I share. Nobody outside the conversation gets anything, also not somebody who comes back to the
 * media room with an old ticket: the media server enforces this list. In a room every member gets everything. In the
 * open a group is a chain, so a member can be far away: that person may see my camera or screen, but gets no sound.
 */
export function voiceAudience(kind: ConversationKind, members: readonly Listener[], nearbySessionIds: ReadonlySet<string>, localSessionId: string | null, shared: Iterable<SharedTrack>): ParticipantTrackPermission[] {
  const pictures = [...shared].filter(track => String(track.kind) === "video" && track.trackSid).map(track => track.trackSid).sort();
  return members.filter(member => member.sessionId !== localSessionId)
    .map(member => kind !== "proximity" || nearbySessionIds.has(member.sessionId)
      ? { participantIdentity: member.mediaIdentity, allowAll: true }
      : { participantIdentity: member.mediaIdentity, allowAll: false, allowedTrackSids: pictures });
}

/** Keeps the list at the media server in step with the conversation. It is sent only when it has changed. */
export class VoiceAudience {
  private room: AudienceRoom | null = null;
  private target: Pick<VoiceTarget, "kind" | "id"> | null = null;
  private conversation: KnownConversation | null = null;
  private sent = "";
  constructor(private readonly nearbySessionIds: () => ReadonlySet<string>, private readonly localSessionId: () => string | null) {}

  /** The list can only be sent once connected, which is still before the microphone is published. */
  enter(room: AudienceRoom | null, target: Pick<VoiceTarget, "kind" | "id"> | null): void {
    this.room = room;
    this.target = target;
    this.sent = "";
    room?.on("connected" as RoomEvent, () => this.refresh());
    // A full reconnect publishes everything again under new track ids, while nothing can be sent.
    room?.on("reconnected" as RoomEvent, () => { if (this.room === room) { this.sent = ""; this.refresh(); } });
  }

  /** `null` while the office connection is lost: the last list stays in force. */
  know(conversation: KnownConversation | null): void {
    if (conversation) this.conversation = conversation;
    this.refresh();
  }

  refresh(): void {
    if (this.room?.state !== "connected") return;
    const { conversation, target } = this;
    const known = conversation && conversation.kind === target?.kind && conversation.mediaTarget.id === target.id ? conversation : null;
    // On the way to another conversation the old room keeps its list. A room nothing is known about yet starts with nobody.
    if (!known && this.sent) return;
    const { localParticipant } = this.room;
    const permissions = known ? voiceAudience(known.kind, known.members, this.nearbySessionIds(), this.localSessionId(), localParticipant.trackPublications.values()) : [];
    const key = JSON.stringify(permissions);
    if (key === this.sent) return;
    this.sent = key;
    localParticipant.setTrackSubscriptionPermissions(false, permissions);
  }
}
