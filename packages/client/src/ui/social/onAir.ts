import type { LocalParticipant, LocalVideoTrack } from "livekit-client";

export type AirSource = "mic" | "camera" | "share";
/** What of mine really goes to the whole office now. null: I do not speak to everybody. */
export interface OnAir { readonly mic: boolean; readonly camera: boolean; readonly share: boolean; readonly cameraTrack: LocalVideoTrack | null; readonly screenTrack: LocalVideoTrack | null }
export type AirSwitch = (source: AirSource, on: boolean) => void;

type Me = Pick<LocalParticipant, "isMicrophoneEnabled" | "isCameraEnabled" | "isScreenShareEnabled"> & { getTrackPublication(source: string): { readonly videoTrack?: LocalVideoTrack } | undefined };
export function onAirOf(me: Me): OnAir {
  const pictureOf = (source: string, on: boolean) => on ? me.getTrackPublication(source)?.videoTrack ?? null : null;
  return { mic: me.isMicrophoneEnabled, camera: me.isCameraEnabled, share: me.isScreenShareEnabled, cameraTrack: pictureOf("camera", me.isCameraEnabled), screenTrack: pictureOf("screen_share", me.isScreenShareEnabled) };
}
export const sameAir = (a: OnAir | null, b: OnAir | null): boolean => a === b || (a !== null && b !== null && (Object.keys(a) as (keyof OnAir)[]).every((key) => a[key] === b[key]));

/**
 * There are two lines, one to my talk and one to everybody, but only one button for each device. So a device is on when anything of it
 * goes out, "off" ends all of it, and "on" sends to everybody while I speak to everybody.
 */
export const goesOut = (talk: boolean, air: boolean | undefined): boolean => talk || air === true;
export function switchDevice(source: AirSource, on: boolean, air: AirSwitch | null, talk: (on: boolean) => void): void {
  if (air) air(source, on);
  if (!air || !on) talk(on);
}
