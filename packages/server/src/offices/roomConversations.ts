import { DEFAULT_CHARACTER_ID, type ConversationSnapshot, type PlayerState, type RoomLayoutZone } from "@gammyverse/shared";
import type { ZoneMediaDescriptor } from "../media/zoneMediaDescriptor.js";
import type { PrivateConversations } from "./privateConversations.js";
import type { SessionSecurity } from "./sessionSecurity.js";
import type { SpatialConversationMember } from "./spatialConversations.js";

type VoiceState = {
  players: ReadonlyMap<string, PlayerState>;
  usernames: ReadonlyMap<string, string>;
  identities: ReadonlyMap<string, string>;
  zones: ReadonlyMap<string, RoomLayoutZone>;
  meetings: ReadonlySet<string>;
  privateZones: ReadonlyMap<string, string>;
  security: Pick<SessionSecurity, "activeSession" | "isRevoked">;
  privacy(): PrivateConversations | undefined;
  group(id: string): string | undefined;
  groupName(groupId: string): string;
  spotlight(username: string): string | undefined;
  refresh(): void;
  snapshot(id: string): ConversationSnapshot | undefined;
};
type Grant = { snapshot: ConversationSnapshot; descriptor: ZoneMediaDescriptor | null };

/** Derive the participants and the corresponding voice grants from the same live session maps. */
export class RoomConversations {
  constructor(private readonly state: VoiceState) {}

  private active(id: string, username: string) {
    return !this.state.security.isRevoked(id) && this.state.security.activeSession(username) === id;
  }

  activeId(username: string, identity: string) {
    const id = this.state.security.activeSession(username);
    return id && !this.state.security.isRevoked(id) && this.state.identities.get(id) === identity ? id : undefined;
  }

  members() {
    const members: SpatialConversationMember[] = [];
    const privacy = this.state.privacy();
    for (const [sessionId, player] of this.state.players) {
      if (player.presence !== "online" || !this.active(sessionId, player.username)) continue;
      const mediaIdentity = this.state.identities.get(sessionId);
      const zone = this.state.zones.get(sessionId);
      if (zone && privacy && !privacy.mayHear(sessionId, zone.id)) continue;
      const descriptor = zone ? privacy?.descriptor(zone.id) : undefined;
      const targetId = zone?.id ?? this.state.group(sessionId);
      if (!targetId || !mediaIdentity) continue;
      members.push({
        id: player.username, sessionId, username: player.username, displayName: player.displayName || player.username,
        characterId: player.characterId || DEFAULT_CHARACTER_ID, mediaIdentity,
        mediaTarget: descriptor ? { id: targetId, generation: descriptor.generation, available: descriptor.available } : undefined,
        admissionLeaseId: zone ? privacy?.admissionLeaseId(sessionId, zone.id) : undefined,
        kind: zone?.kind === "meeting" ? "meeting" : zone ? "private" : "proximity", targetId,
      });
    }
    return members;
  }

  addAudiences(admit: (name: string | undefined, identity: string) => void) {
    const privacy = this.state.privacy();
    for (const [id, username] of this.state.usernames) {
      const identity = this.state.identities.get(id);
      if (!identity || !this.active(id, username)) continue;
      admit(this.state.spotlight(username), identity);
      const zone = this.state.zones.get(id)?.id;
      const group = this.state.group(id);
      if (zone) {
        if (privacy?.mayHear(id, zone)) admit(privacy.descriptor(zone).roomName, identity);
      } else if (group) admit(this.state.groupName(group), identity);
    }
  }

  async grant(id: string, username: string): Promise<Grant | null> {
    this.state.refresh();
    const zone = this.state.zones.get(id)?.id;
    if (zone && !(await this.state.privacy()?.authorizeMedia(id))) return null;
    // A membership or session can disappear while the database answers.
    this.state.refresh();
    const snapshot = this.state.snapshot(id);
    if (!snapshot?.conversation || !this.active(id, username)) return null;
    return { snapshot, descriptor: zone ? this.state.privacy()?.descriptor(zone) ?? null : null };
  }

  snapshot(username: string, identity: string) {
    const id = this.activeId(username, identity);
    if (!id) return null;
    this.state.refresh();
    const snapshot = this.state.snapshot(id);
    return snapshot?.conversation ? snapshot : null;
  }

  isMeetingMember(username: string, identity: string, roomKey: string) {
    const privacy = this.state.privacy();
    for (const [id, name] of this.state.usernames) {
      if (name !== username || this.state.identities.get(id) !== identity || !this.state.meetings.has(id)) continue;
      const zone = this.state.zones.get(id)?.id;
      if ((!privacy || privacy.mayHear(id, zone ?? "")) && zone === roomKey && this.active(id, username)) return true;
    }
    return false;
  }

  proximityGroup(username: string, identity: string) {
    for (const [id, name] of this.state.usernames) {
      if (name !== username || this.state.identities.get(id) !== identity) continue;
      const group = this.state.group(id);
      if (group) return group;
    }
    return null;
  }

  /** Undefined means the identity is elsewhere. Null means it is here but has no private audio. */
  privateZone(username: string, identity: string) {
    for (const [id, name] of this.state.usernames) {
      if (name !== username || this.state.identities.get(id) !== identity) continue;
      const zone = this.state.privateZones.get(id);
      const privacy = this.state.privacy();
      return zone && (!privacy || privacy.mayHear(id, zone)) ? zone : null;
    }
    return undefined;
  }
}

export function moderationAudience(grant: Grant | null, actorIdentity: string, groupName: (id: string) => string, targetUsername?: string) {
  const conversation = grant?.snapshot.conversation;
  if (!grant || !conversation || conversation.mediaTarget.available === false) return null;
  const participantIdentities = conversation.members
    .filter(member => !targetUsername || member.username === targetUsername && member.mediaIdentity !== actorIdentity)
    .map(member => member.mediaIdentity);
  return { kind: conversation.kind, id: conversation.mediaTarget.id,
    roomName: grant.descriptor?.roomName ?? groupName(conversation.mediaTarget.id), participantIdentities };
}
