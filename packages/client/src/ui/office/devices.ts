import type { DeviceChoice } from "../frame";

type Found = Pick<MediaDeviceInfo, "kind" | "deviceId" | "label">;
export interface DeviceLists { readonly cameras: readonly DeviceChoice[]; readonly mics: readonly DeviceChoice[]; readonly speakers: readonly DeviceChoice[] }

/** The browser tells names only after it was allowed to use a device; until then each has a number. */
export function deviceLists(found: readonly Found[], words: { readonly camera: string; readonly mic: string; readonly speaker: string }, mayChooseSpeaker: boolean): DeviceLists {
  const of = (kind: MediaDeviceKind, word: string) => found.filter((device) => device.kind === kind && device.deviceId).map((device, at): DeviceChoice => ({ id: device.deviceId, name: device.label || `${word} ${at + 1}` }));
  return { cameras: of("videoinput", words.camera), mics: of("audioinput", words.mic), speakers: mayChooseSpeaker ? of("audiooutput", words.speaker) : [] };
}
/** The saved device when it is there, else the one the computer uses. */
export const chosenDevice = (choices: readonly DeviceChoice[], saved: string): string => choices.find((choice) => choice.id === saved)?.id ?? choices[0]?.id ?? "";
