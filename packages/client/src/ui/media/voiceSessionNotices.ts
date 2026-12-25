import type { MediaControlSource } from "./mediaControlError";

export type VoiceMediaStopReason = "target-changed" | "left" | "unavailable" | "connection-lost";
const VOICE_MEDIA_STOPPED_LABELS: Record<VoiceMediaStopReason, string> = {
  "target-changed": "Camera and screen sharing stopped because you moved to a different voice room. Turn them on again there.",
  left: "Camera and screen sharing stopped because you left voice.",
  unavailable: "Camera and screen sharing stopped because voice is not available here.",
  "connection-lost": "Camera and screen sharing stopped because voice could not reconnect. Turn them on again when it does.",
};
export const VOICE_MEDIA_STOPPED_LABEL = VOICE_MEDIA_STOPPED_LABELS["connection-lost"];
export function voiceMediaStoppedLabel(reason: VoiceMediaStopReason = "connection-lost"): string { return VOICE_MEDIA_STOPPED_LABELS[reason]; }
const CAMERA_STOPPED_LABELS: Record<VoiceMediaStopReason, string> = {
  "target-changed": "Your camera is off because you moved to another place. Turn it on again here if you like.",
  left: "Your camera is off because you left the conversation.",
  unavailable: "Your camera is off because there is no voice here.",
  "connection-lost": "Your camera is off because the connection was lost. Turn it on again when voice is back.",
};
/** In a conversation the shared screen speaks for itself (`share/shareView.ts`). */
export function cameraStoppedLabel(reason: VoiceMediaStopReason = "connection-lost"): string { return CAMERA_STOPPED_LABELS[reason]; }
export const MUTED_BY_COLLEAGUE_LABELS: Record<MediaControlSource, string> = {
  microphone: "Your microphone was muted by a colleague.",
  camera: "Your camera was turned off by a colleague.",
  screen_share: "Your screen share was stopped by a colleague.",
};
export const DEVICE_STOPPED_LABELS: Record<MediaControlSource, string> = {
  microphone: "Your microphone stopped working. Check the device, then turn it on again.",
  camera: "Your camera stopped working. Check the device, then turn it on again.",
  screen_share: "Your screen share ended.",
};
