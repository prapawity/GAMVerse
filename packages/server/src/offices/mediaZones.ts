import {
  isMeetingRecordingMessage,
  shouldClearHandRaise,
  zoneAtWithExitMargin,
  type PlayerState,
  type RoomLayoutZone,
} from "@gammyverse/shared";
import type { OfficeActivityType } from "./activity.js";
import { MeetingRecordingConsent } from "./meetingRecording.js";

interface MediaZoneClient {
  sessionId: string;
  send(event: string, payload: unknown): void;
}
type MediaZonePlayer = Pick<PlayerState, "x" | "z" | "presence" | "handRaised" | "displayName">;
interface MediaZoneRoom {
  players(): Iterable<[string, MediaZonePlayer]>;
  player(sessionId: string): MediaZonePlayer | undefined;
  zones(): RoomLayoutZone[];
  readonly meetingMembers: Set<string>;
  readonly privateZones: Map<string, string>;
  readonly mediaZones: Map<string, RoomLayoutZone>;
  client(sessionId: string): MediaZoneClient | undefined;
  username(sessionId: string): string | undefined;
  locked(zoneId: string): boolean;
  recordActivity(username: string, activity: OfficeActivityType, name: string): void;
}
interface MessageRoom {
  onMessage(event: string, handler: (client: MediaZoneClient, payload: unknown) => void): unknown;
}
type MediaZoneTransition = { sessionId: string; zone: RoomLayoutZone; direction: "enter" | "exit" };

/** Reconciles room-owned memberships before delivering peer presence notifications. */
export class MediaZones {
  private readonly recording: MeetingRecordingConsent;

  constructor(private readonly room: MediaZoneRoom) {
    this.recording = new MeetingRecordingConsent(
      (zoneId) =>
        [...room.mediaZones]
          .filter(([, zone]) => zone.kind === "meeting" && zone.id === zoneId)
          .map(([sessionId]) => ({ sessionId, displayName: room.player(sessionId)?.displayName ?? "Participant" })),
      (sessionId, event, payload) => room.client(sessionId)?.send(event, payload),
    );
  }

  registerMessages(room: MessageRoom) {
    room.onMessage("meeting-recording-control", (client, payload) => this.recordingControl(client, payload));
  }

  disconnect(sessionId: string) {
    this.recording.disconnect(sessionId);
  }
  dispose() {
    this.recording.dispose();
  }

  reconcile() {
    const roomTransitions: MediaZoneTransition[] = [];
    for (const [sessionId, player] of this.room.players()) {
      roomTransitions.push(...this.updatePlayerMediaZone(sessionId, player));
    }
    for (const transition of roomTransitions) this.notifyMediaZoneTransition(transition);
  }

  private updatePlayerMediaZone(sessionId: string, player: MediaZonePlayer): MediaZoneTransition[] {
    const previous = this.room.mediaZones.get(sessionId) ?? null;
    const current = player.presence === "online" ? zoneAtWithExitMargin({ x: player.x, z: player.z }, this.room.zones(), previous?.id) : null;
    if (previous?.id === current?.id) return [];
    if (shouldClearHandRaise(previous?.id ?? "", current?.id ?? "", player.presence === "online")) player.handRaised = false;
    const transitions: MediaZoneTransition[] = [];
    if (previous) {
      transitions.push({ sessionId, zone: previous, direction: "exit" });
      this.recordMediaZoneActivity(sessionId, previous, "exit");
    }
    this.room.meetingMembers.delete(sessionId);
    this.room.privateZones.delete(sessionId);
    if (current) {
      transitions.push({ sessionId, zone: current, direction: "enter" });
      this.room.mediaZones.set(sessionId, current);
      if (current.kind === "meeting") this.room.meetingMembers.add(sessionId);
      else this.room.privateZones.set(sessionId, current.id);
      this.recordMediaZoneActivity(sessionId, current, "enter");
    } else this.room.mediaZones.delete(sessionId);
    if (previous?.kind === "meeting") this.recording.left(sessionId, previous.id);
    if (current?.kind === "meeting") this.recording.arrived(sessionId, current.id, player.displayName);
    const client = this.room.client(sessionId);
    if (client) this.sendSnapshot(client, sessionId);
    return transitions;
  }

  private recordingControl(client: MediaZoneClient, payload: unknown) {
    if (!isMeetingRecordingMessage(payload)) return;
    if (payload.action === "status") {
      this.recording.report(client.sessionId, payload.zoneId, payload.requestId);
      return;
    }
    const zone = this.room.mediaZones.get(client.sessionId);
    if (!zone || zone.kind !== "meeting" || zone.id !== payload.zoneId || !this.room.meetingMembers.has(client.sessionId)) {
      client.send("meeting-recording-state", {
        zoneId: payload.zoneId,
        requestId: payload.requestId,
        status: "error",
        message: "Join the meeting room before recording.",
      });
      return;
    }
    const coordinator = this.recording;
    let accepted = false;
    if (payload.action === "request") accepted = coordinator.request(client.sessionId, payload.zoneId, payload.requestId);
    else if (payload.action === "consent")
      accepted = coordinator.consent(client.sessionId, payload.zoneId, payload.requestId, payload.accepted!);
    else if (payload.action === "started") accepted = coordinator.started(client.sessionId, payload.zoneId, payload.requestId);
    else accepted = coordinator.stop(client.sessionId, payload.zoneId, payload.requestId);
    if (!accepted)
      client.send("meeting-recording-state", {
        zoneId: payload.zoneId,
        requestId: payload.requestId,
        status: "error",
        message: "This recording request is no longer available.",
      });
  }

  private recordMediaZoneActivity(sessionId: string, zone: RoomLayoutZone, direction: "enter" | "exit") {
    const username = this.room.username(sessionId);
    if (!username) return;
    const activityType =
      zone.kind === "meeting"
        ? direction === "enter"
          ? "meeting.enter"
          : "meeting.leave"
        : direction === "enter"
          ? "private.enter"
          : "private.leave";
    this.room.recordActivity(username, activityType, zone.name);
  }

  private notifyMediaZoneTransition(transition: MediaZoneTransition) {
    // Notify after membership updates. Entrants hear their own arrival too.
    if (transition.direction === "enter") {
      this.room.client(transition.sessionId)?.send("room-presence", {
        direction: "enter",
        displayName: this.room.player(transition.sessionId)?.displayName ?? "Someone",
        zoneId: transition.zone.id,
      });
    }
    for (const [occupantSessionId, occupantZone] of this.room.mediaZones) {
      if (occupantSessionId === transition.sessionId || occupantZone.id !== transition.zone.id) continue;
      this.room.client(occupantSessionId)?.send("room-presence", {
        direction: transition.direction,
        displayName: this.room.player(transition.sessionId)?.displayName ?? "Someone",
        zoneId: transition.zone.id,
      });
    }
  }

  sendSnapshot(client: MediaZoneClient, sessionId: string) {
    const zone = this.room.mediaZones.get(sessionId);
    client.send(
      "media-zone",
      zone
        ? { zoneId: zone.id, kind: zone.kind, name: zone.name, locked: this.room.locked(zone.id) }
        : { zoneId: null, kind: "public", name: "Public", locked: false },
    );
  }
}
