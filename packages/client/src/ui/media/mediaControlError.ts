export type MediaControlSource = "microphone" | "camera" | "screen_share";
const MEDIA_CONTROL_ERROR_LABEL = "Could not change media state. Try again.";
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

/** Browsers often give a code word or an empty text; the person always gets a sentence that says what to do. */
export function mediaControlError(cause: unknown, source?: MediaControlSource): Error {
  const error = cause instanceof Error ? cause : new Error(MEDIA_CONTROL_ERROR_LABEL);
  if (source === "screen_share" && (error.name === "NotAllowedError" || error.name === "PermissionDeniedError"))
    return new Error("Screen sharing was cancelled or denied. Try again and select a screen or window. If blocked, allow screen recording for this browser in system settings, then restart the browser.", { cause: error });
  const message = source && source !== "screen_share" ? deviceMessage(error.name, source) : null;
  if (message) return new Error(message, { cause: error });
  return error.message.trim() ? error : new Error(MEDIA_CONTROL_ERROR_LABEL, { cause: error });
}
