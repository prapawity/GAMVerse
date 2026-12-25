import type { LocalTrackPublication, ParticipantTrackPermission, RoomEvent } from "livekit-client";

type Listener = { sessionId: string; mediaIdentity: string };
type SharedTrack = Pick<LocalTrackPublication, "trackSid" | "kind">;
type AudienceRoom = { state: string; on(event: RoomEvent.Connected, listener: () => void): unknown; localParticipant: { trackPublications: ReadonlyMap<string, SharedTrack>; setTrackSubscriptionPermissions(allowAll: boolean, permissions: ParticipantTrackPermission[]): void } };

/**
 * Who receives what I share in the open. A group is a chain, so somebody in it can be far away from me: that person
 * may see my camera or screen like everybody in the group, but gets no sound. Nobody outside the group gets anything.
 * The media server enforces this list, so a listener cannot get around it.
 */
export function proximityAudience(members: readonly Listener[], nearbySessionIds: ReadonlySet<string>, localSessionId: string | null, shared: Iterable<SharedTrack>): ParticipantTrackPermission[] {
  const pictures = [...shared].filter(track => String(track.kind) === "video" && track.trackSid).map(track => track.trackSid).sort();
  return members.filter(member => member.sessionId !== localSessionId)
    .map(member => nearbySessionIds.has(member.sessionId)
      ? { participantIdentity: member.mediaIdentity, allowAll: true }
      : { participantIdentity: member.mediaIdentity, allowAll: false, allowedTrackSids: pictures });
}

/** Tells the media server only when the list has changed. */
export class ProximityAudience {
  private room: AudienceRoom | null = null;
  private sent = "";
  /** The list can only be sent once connected; `refresh` then runs before the microphone is published. */
  enter(room: AudienceRoom | null, refresh: () => void = () => {}): void {
    this.room = room;
    this.sent = "";
    room?.on("connected" as RoomEvent.Connected, refresh);
  }
  update(members: readonly Listener[], nearbySessionIds: ReadonlySet<string>, localSessionId: string | null): void {
    if (this.room?.state !== "connected") return;
    const { localParticipant } = this.room;
    const permissions = proximityAudience(members, nearbySessionIds, localSessionId, localParticipant.trackPublications.values());
    const key = JSON.stringify(permissions);
    if (key === this.sent) return;
    this.sent = key;
    localParticipant.setTrackSubscriptionPermissions(false, permissions);
  }
}
