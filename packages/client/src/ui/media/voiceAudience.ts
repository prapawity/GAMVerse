import type { ConversationKind } from "@gammyverse/shared";
import type { LocalTrackPublication, ParticipantTrackPermission, RoomEvent } from "livekit-client";
import type { VoiceTarget } from "./voiceTarget";

type Listener = { sessionId: string; mediaIdentity: string; username?: string };
type SharedTrack = Pick<LocalTrackPublication, "trackSid" | "kind"> & Partial<Pick<LocalTrackPublication, "source">>;
/** Whether somebody may see my shared screen. */
type ScreenRule = (kind: ConversationKind, username: string | undefined) => boolean;
const everybody: ScreenRule = () => true;
const isScreen = (track: SharedTrack): boolean => String(track.source).startsWith("screen_share");
type AudienceRoom = { state: string; on(event: RoomEvent, listener: () => void): unknown; localParticipant: { trackPublications: ReadonlyMap<string, SharedTrack>; setTrackSubscriptionPermissions(allowAll: boolean, permissions: ParticipantTrackPermission[]): void } };
type KnownConversation = { id?: string; kind: ConversationKind; members: readonly Listener[]; mediaTarget: { id: string } };
type Target = Pick<VoiceTarget, "kind" | "id" | "conversationId">;
/** Everything the list is made of. */
type Known = { conversation: KnownConversation | null; near: ReadonlySet<string>; me: string | null };

/**
 * Who receives what I share. Nobody outside the conversation gets anything, also not somebody who comes back to the
 * media room with an old ticket: the media server enforces this list. In a room every member gets everything. In the
 * open a group is a chain, so a member can be far away: that person may see my camera or screen, but gets no sound.
 * Somebody who has just walked up gets no screen and no sound of it until the presenter agrees (`share/screenShare.ts`).
 */
export function voiceAudience(kind: ConversationKind, members: readonly Listener[], nearbySessionIds: ReadonlySet<string>, localSessionId: string | null, shared: Iterable<SharedTrack>, maySeeScreen: ScreenRule = everybody): ParticipantTrackPermission[] {
  const tracks = [...shared].filter(track => track.trackSid);
  return members.filter(member => member.sessionId !== localSessionId).map(member => {
    const hears = kind !== "proximity" || nearbySessionIds.has(member.sessionId), seesScreen = maySeeScreen(kind, member.username);
    if (hears && seesScreen) return { participantIdentity: member.mediaIdentity, allowAll: true };
    const allowed = tracks.filter(track => (hears || String(track.kind) === "video") && (seesScreen || !isScreen(track)));
    return { participantIdentity: member.mediaIdentity, allowAll: false, allowedTrackSids: allowed.map(track => track.trackSid).sort() };
  });
}

/** Keeps the list at the media server in step with the conversation. It is sent only when it has changed. */
export class VoiceAudience {
  private room: AudienceRoom | null = null;
  private target: Target | null = null;
  private conversation: KnownConversation | null = null;
  private sent = "";
  maySeeScreen: ScreenRule = everybody;
  private kept: (Known & { conversationId: string | undefined }) | null = null;
  constructor(private readonly nearbySessionIds: () => ReadonlySet<string>, private readonly localSessionId: () => string | null) {}

  /** The list can only be sent once connected, which is still before the microphone is published. */
  enter(room: AudienceRoom | null, target: Target | null): void {
    // The same room may be joined again on the way, when the line of the voice itself was cut too.
    if (this.kept && target && target.conversationId !== this.kept.conversationId) this.kept = null;
    this.room = room;
    this.target = target;
    this.sent = "";
    room?.on("connected" as RoomEvent, () => this.refresh());
    // A full reconnect publishes everything again under new track ids, while nothing can be sent.
    room?.on("reconnected" as RoomEvent, () => { if (this.room === room) { this.sent = ""; this.refresh(); } });
  }

  /**
   * The office line is lost and the conversation goes on: until the next one begins exactly these people receive what I
   * share, whatever the office says about new ones meanwhile.
   */
  keep(): void { this.kept ??= { conversation: this.conversation, near: new Set(this.nearbySessionIds()), me: this.localSessionId(), conversationId: this.target?.conversationId }; }
  /** The same conversation goes on with the office line. */
  release(): void { this.kept = null; this.refresh(); }

  /** `null` while the office connection is lost: the last list stays in force. */
  know(conversation: KnownConversation | null): void {
    if (conversation) this.conversation = conversation;
    this.refresh();
  }

  refresh(): void {
    if (this.room?.state !== "connected") return;
    const { target } = this;
    const { conversation, near, me } = this.kept ?? { conversation: this.conversation, near: this.nearbySessionIds(), me: this.localSessionId() };
    const known = conversation && conversation.kind === target?.kind && conversation.mediaTarget.id === target.id
      && (target.conversationId === undefined || conversation.id === undefined || target.conversationId === conversation.id) ? conversation : null;
    // On the way to another conversation the old room keeps its list. A room nothing is known about yet starts with nobody.
    if (!known && this.sent) return;
    const { localParticipant } = this.room;
    const permissions = known ? voiceAudience(known.kind, known.members, near, me, localParticipant.trackPublications.values(), this.maySeeScreen) : [];
    const key = JSON.stringify(permissions);
    if (key === this.sent) return;
    this.sent = key;
    localParticipant.setTrackSubscriptionPermissions(false, permissions);
  }
}
