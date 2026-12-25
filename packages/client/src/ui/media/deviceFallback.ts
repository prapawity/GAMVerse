import type { MediaControlSource } from "./mediaControlError";
import { DEFAULT_MEDIA_DEVICE_ID } from "./mediaDevicePreferences";

const MISSING_DEVICE_ERROR_NAMES = ["OverconstrainedError", "NotFoundError", "DevicesNotFoundError"];
export const DEFAULT_DEVICE = { deviceId: { ideal: DEFAULT_MEDIA_DEVICE_ID } };
const FALLBACK_LABELS = {
  microphone: "Your saved microphone is not connected. The default microphone is used instead.",
  camera: "Your saved camera is not connected. The default camera is used instead.",
};
export type FallbackSource = Exclude<MediaControlSource, "screen_share">;

export function isMissingDevice(cause: unknown): boolean {
  return cause instanceof Error && MISSING_DEVICE_ERROR_NAMES.includes(cause.name);
}

/** Switches a device on. When the saved one is not plugged in today, the default one is used; returns what to tell the person. */
export async function enableDevice(source: FallbackSource, enable: (device?: typeof DEFAULT_DEVICE) => Promise<unknown>): Promise<string | null> {
  try { await enable(); return null; }
  catch (cause) {
    if (!isMissingDevice(cause)) throw cause;
    await enable(DEFAULT_DEVICE);
    return FALLBACK_LABELS[source];
  }
}
