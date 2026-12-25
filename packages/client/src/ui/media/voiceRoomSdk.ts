import { mediaPublishDefaults } from "./mediaPublishDefaults";
import type { Room } from "livekit-client";
import type { VoicePath } from "./voicePath";
import type { VoiceRoomAdapter } from "./voiceRoomTypes";
import { isVoiceDeniedStatus } from "./voiceToken";
import { mediaDeviceCaptureDefaults, readMediaDevicePreferences } from "./mediaDevicePreferences";

const VOICE_DISCONNECTED_ERROR_LABEL = "Voice disconnected.";
const SIGN_OF_LIFE = new Uint8Array(1);
/** Each question is sent twice, so that a line which loses every fifth packet still gets an answer. */
const SECOND_QUESTION_AFTER_MS = 50;

/** Everything the browser counts as received on the connections of this room, whatever it is: sound, reports, answers. */
export function receivedCount(reports: Iterable<RTCStatsReport>): number {
  let count = 0;
  for (const report of reports) report.forEach((entry: { type: string; bytesReceived?: number; packetsReceived?: number; responsesReceived?: number; requestsReceived?: number }) => {
    if (entry.type === "transport") count += (entry.bytesReceived ?? 0) + (entry.packetsReceived ?? 0);
    else if (entry.type === "candidate-pair") count += (entry.bytesReceived ?? 0) + (entry.responsesReceived ?? 0) + (entry.requestsReceived ?? 0);
  });
  return count;
}

function voicePath(room: Room): VoicePath {
  return {
    received: async () => {
      const connections = room.engine?.pcManager;
      if (!connections) return null;
      const reports = await Promise.all([connections.publisher.getStats(), connections.subscriber?.getStats()]);
      return receivedCount(reports.filter(report => report !== undefined));
    },
    // The voice server confirms that it has received the packet and drops it: nobody may send data to others here.
    ask: () => {
      const send = () => { if (room.engine?.pcManager) void room.localParticipant.publishData(SIGN_OF_LIFE, { reliable: false }).catch(() => {}); };
      send();
      setTimeout(send, SECOND_QUESTION_AFTER_MS);
    },
  };
}

export async function createVoiceRoom(): Promise<VoiceRoomAdapter<Room>> {
  const { Room, RoomEvent, ConnectionError, ConnectionErrorReason, DisconnectReason, VideoPreset } = await import("livekit-client");
  const devices = readMediaDevicePreferences();
  const room = new Room({
    adaptiveStream: true, dynacast: true,
    publishDefaults: mediaPublishDefaults(VideoPreset),
    // Membership rotation disconnects proximity rooms; the session republishes only after a fresh grant.
    stopLocalTrackOnUnpublish: false,
    ...mediaDeviceCaptureDefaults(devices),
  });
  return {
    room,
    path: voicePath(room),
    pathTimedOut: error => error instanceof ConnectionError && error.reason === ConnectionErrorReason.InternalError,
    events: RoomEvent,
    disconnectError: reason => reason === DisconnectReason.CLIENT_INITIATED
      ? ConnectionError.cancelled(VOICE_DISCONNECTED_ERROR_LABEL)
      : ConnectionError.leaveRequest(VOICE_DISCONNECTED_ERROR_LABEL, reason ?? DisconnectReason.UNKNOWN_REASON),
    authorizationDenied: error => error instanceof ConnectionError
      && isVoiceDeniedStatus(error.status),
  };
}
