import { VoiceTokenError } from "./voiceToken";

export type MediaControlSource = "microphone" | "camera" | "screen_share";
const UNKNOWN_FAILURE_LABELS = {
  microphone: "Your microphone could not be switched. Everything else still works. Wait a moment, then try again.",
  camera: "Your camera could not be switched. Everything else still works. Wait a moment, then try again.",
  screen_share: "Your screen could not be shared. Everything else still works. Try again and choose another window or screen.",
  any: "This did not work. Everything else still works. Wait a moment, then try again.",
};
export const VOICE_CONNECTION_ERROR_LABEL = "Could not connect to voice. Wait a moment, then try again.";
const DEVICE_LABELS = { microphone: "microphone", camera: "camera" };

function deviceMessage(name: string, source: "microphone" | "camera"): string | null {
  const device = DEVICE_LABELS[source];
  switch (name) {
    case "NotAllowedError": case "PermissionDeniedError":
      return `${source === "camera" ? "Camera" : "Microphone"} access was denied. Allow ${device} access for this site in browser permissions, then try again.`;
    case "OverconstrainedError": case "NotFoundError": case "DevicesNotFoundError":
      return `No ${device} was found. Connect one, or choose another in the settings, then try again.`;
    case "NotReadableError": case "TrackStartError":
      return `Your ${device} could not be started. Close other apps that use it, then try again.`;
    default: return null;
  }
}

/** The person always reads a sentence of ours that says what to do. The text of the browser or of LiveKit stays in `cause`, for the log. */
export function mediaControlError(cause: unknown, source?: MediaControlSource): Error {
  const name = cause instanceof Error ? cause.name : "";
  if (source === "screen_share" && (name === "NotAllowedError" || name === "PermissionDeniedError"))
    return new Error("Screen sharing was cancelled or denied. Try again and select a screen or window. If blocked, allow screen recording for this browser in system settings, then restart the browser.", { cause });
  const message = source && source !== "screen_share" ? deviceMessage(name, source) : null;
  return new Error(message ?? UNKNOWN_FAILURE_LABELS[source ?? "any"], { cause });
}

/** Why there is no voice. Our own refusals keep their sentence and their number. */
export const voiceConnectionError = (cause: unknown): Error => cause instanceof VoiceTokenError ? cause : new Error(VOICE_CONNECTION_ERROR_LABEL, { cause });
