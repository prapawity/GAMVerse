import { mediaPublishDefaults, pictureDensity } from "./mediaPublishDefaults";
import type { Room } from "livekit-client";
import { askNoPublicStun } from "./voiceIceServers";
import type { VoicePath } from "./voicePath";
import type { VoiceRoomAdapter } from "./voiceRoomTypes";
import { isVoiceDeniedStatus } from "./voiceToken";
import { mediaDeviceCaptureDefaults, readMediaDevicePreferences } from "./mediaDevicePreferences";

const VOICE_DISCONNECTED_ERROR_LABEL = "Voice disconnected.";
const SIGN_OF_LIFE = new Uint8Array(1);
/** Each question is sent twice, so that a line which loses every fifth packet still gets an answer. */
const SECOND_QUESTION_AFTER_MS = 50;

type Received = Partial<Record<"bytesReceived" | "packetsReceived" | "responsesReceived" | "requestsReceived", number>>;
/**
 * Everything the browser counts as received on the connections of this room, whatever it is: sound, reports, answers.
 * Browsers count in different places. Null when this one counts in none of them.
 */
export function receivedCount(reports: Iterable<Pick<RTCStatsReport, "forEach">>): number | null {
  let count: number | null = null;
  const add = (...values: (number | undefined)[]) => { for (const value of values) if (value !== undefined) count = (count ?? 0) + value; };
  for (const report of reports) report.forEach((entry: { type: string } & Received) => {
    if (entry.type === "transport") add(entry.bytesReceived, entry.packetsReceived);
    else if (entry.type === "candidate-pair") add(entry.bytesReceived, entry.responsesReceived, entry.requestsReceived);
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

export async function createVoiceRoom(everyServer: boolean): Promise<VoiceRoomAdapter<Room>> {
  const { Room, RoomEvent, ConnectionError, ConnectionErrorReason, DisconnectReason, VideoPreset } = await import("livekit-client");
  const devices = readMediaDevicePreferences();
  const room = new Room({
    adaptiveStream: { pixelDensity: pictureDensity(globalThis.devicePixelRatio) }, dynacast: true,
    publishDefaults: mediaPublishDefaults(VideoPreset),
    // Membership rotation disconnects proximity rooms; the session republishes only after a fresh grant.
    stopLocalTrackOnUnpublish: false,
    ...mediaDeviceCaptureDefaults(devices),
  });
  if (!everyServer) askNoPublicStun(room);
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
