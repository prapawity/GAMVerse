import type { MediaDeviceEntry } from "./mediaDevices";

/** Names of the browser for "whatever the computer uses", not for a microphone of their own. */
const ROLE_DEVICE_IDS = ["", "default", "communications"];
const microphones = (devices: readonly MediaDeviceEntry[]) => devices.filter(device => device.kind === "audioinput");
const named = (devices: readonly MediaDeviceEntry[]) => microphones(devices).filter(device => !ROLE_DEVICE_IDS.includes(device.deviceId));

/** There are microphones, but the browser does not tell which ones. */
export const namesHidden = (devices: readonly MediaDeviceEntry[]): boolean => microphones(devices).length > 0 && !named(devices).length;

/** What changed for the microphones. Before the person allows the microphone the browser names none, so the first named list is no arrival. */
export function microphoneArrivals(before: readonly MediaDeviceEntry[], now: readonly MediaDeviceEntry[]): MediaDeviceEntry[] {
  if (namesHidden(before)) return [];
  const known = new Set(named(before).map(device => device.deviceId));
  return named(now).filter(device => !known.has(device.deviceId));
}
export const isPluggedIn = (devices: readonly MediaDeviceEntry[], deviceId: string): boolean => microphones(devices).some(device => device.deviceId === deviceId);
