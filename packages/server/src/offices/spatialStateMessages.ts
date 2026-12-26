import { signalTimestampMs } from "./signalTimestamp.js";
import type { Client } from "@colyseus/core";
import { MAP_REVISION_EVENT, SIGNAL_TIME_EVENT } from "@gammyverse/shared";

type SpatialSnapshot = {
  spotlight: unknown;
  sessionIds: string[];
  groupId: string | null;
  meetingId: string;
  meetingActive: boolean;
  zoneIds: string[];
  editorUsername: string | null;
  revision: number;
};
type SpatialRoom = {
  onMessage(event: string, handler: (client: Client) => void): unknown;
};

/** A browser asks once on joining or returning. No clock traffic is added to the room tick. */
export function registerSpatialStateMessages(
  room: SpatialRoom,
  snapshot: (id: string) => SpatialSnapshot,
  sendMediaZone: (client: Client) => void,
) {
  room.onMessage("request-spatial-state", (client) => {
    const state = snapshot(client.sessionId);
    client.send("spotlight-state", state.spotlight);
    client.send("proximity", { sessionIds: state.sessionIds });
    client.send("proximity-group", { groupId: state.groupId });
    client.send("meeting-zone", { meetingId: state.meetingId, active: state.meetingActive });
    sendMediaZone(client);
    client.send("zone-locks", { zoneIds: state.zoneIds });
    client.send("map-edit-lock", { editorUsername: state.editorUsername });
    client.send(MAP_REVISION_EVENT, { revision: state.revision });
    client.send(SIGNAL_TIME_EVENT, { nowMs: signalTimestampMs() });
  });
}
