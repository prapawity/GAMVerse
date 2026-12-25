export type MeetingAudioStatus = "connecting" | "connected" | "reconnecting" | "unavailable";

export function meetingAudioStatus(input: { connected: boolean; reconnecting: boolean; error: boolean }): MeetingAudioStatus {
  if (input.connected) return "connected";
  if (input.reconnecting) return "reconnecting";
  if (input.error) return "unavailable";
  return "connecting";
}

export function meetingAudioStatusLabel(status: MeetingAudioStatus) {
  switch (status) {
    case "connected": return "Audio connected";
    case "reconnecting": return "Reconnecting audio";
    case "unavailable": return "Audio unavailable";
    case "connecting": return "Connecting audio";
  }
}
