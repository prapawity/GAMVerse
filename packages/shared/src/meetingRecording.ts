/** `status` asks whether the room is being recorded right now, for somebody who comes back or reloads. */
export const MEETING_RECORDING_ACTIONS = ["request", "consent", "started", "stop", "status"] as const;
export type MeetingRecordingMessage = { action: (typeof MEETING_RECORDING_ACTIONS)[number]; zoneId: string; requestId: string; accepted?: boolean };
const ZONE_ID_MAX_CHARACTERS = 128;

export function isMeetingRecordingMessage(value: unknown): value is MeetingRecordingMessage {
  if (!value || typeof value !== "object") return false;
  const data = value as Record<string, unknown>;
  if (typeof data.zoneId !== "string" || data.zoneId.length > ZONE_ID_MAX_CHARACTERS || /[\u0000-\u001f\u007f]/.test(data.zoneId)
    || typeof data.requestId !== "string" || !/^[a-zA-Z0-9-]{16,64}$/.test(data.requestId)) return false;
  if (!MEETING_RECORDING_ACTIONS.some(action => action === data.action)) return false;
  if (data.action === "consent" && typeof data.accepted !== "boolean") return false;
  return Object.keys(data).every(key => ["action", "zoneId", "requestId", ...(data.action === "consent" ? ["accepted"] : [])].includes(key));
}
