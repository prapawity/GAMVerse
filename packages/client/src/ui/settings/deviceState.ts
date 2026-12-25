import { mediaControlError } from "../media/mediaControlError";
import { deviceTrouble } from "../office/englishNews";
import type { PlainKey } from "../words/words";

export type DeviceFault = "blocked" | "missing" | "inUse" | "failed";
/** What is wrong with each device; one never hides the other. */
export interface DeviceFaults { readonly mic: DeviceFault | null; readonly camera: DeviceFault | null }
export const NO_FAULTS: DeviceFaults = { mic: null, camera: null };

const PROBLEM: Readonly<Record<keyof DeviceFaults, Readonly<Record<DeviceFault, PlainKey>>>> = {
  mic: { blocked: "mic.blockedHelp", missing: "step.micMissing", inUse: "step.micInUse", failed: "media.micFailed" },
  camera: { blocked: "camera.blockedHelp", missing: "step.cameraMissing", inUse: "step.cameraInUse", failed: "media.cameraFailed" },
};

export const deviceFault = (device: keyof DeviceFaults, cause: unknown): DeviceFault => deviceTrouble(mediaControlError(cause, device === "mic" ? "microphone" : "camera").message)?.why ?? "failed";

/** One sentence for each device that does not work, and how to allow them when the browser blocks one. */
export function deviceNews(faults: DeviceFaults): { readonly problems: readonly PlainKey[]; readonly help: PlainKey | null } {
  const problems = (["mic", "camera"] as const).flatMap((device) => { const fault = faults[device]; return fault ? [PROBLEM[device][fault]] : []; });
  return { problems, help: faults.mic === "blocked" || faults.camera === "blocked" ? "set.blockedHelp" : null };
}

/** What an empty list says. Until it was allowed the browser tells that there are devices, but not which. */
export function emptyListWord(kind: MediaDeviceKind, fault: DeviceFault | null, found: readonly Pick<MediaDeviceInfo, "kind">[]): PlainKey {
  if (fault === "blocked") return "set.blocked";
  return fault !== "missing" && found.some((device) => device.kind === kind) ? "set.notAsked" : "settings.noDevice";
}

/** After the trial sound. "Choose another speaker" helps only where the browser offers another one. */
export function soundWord(played: boolean, speakers: number): PlainKey {
  if (speakers > 1) return played ? "wayIn.soundPlayed" : "wayIn.soundFailed";
  return played ? "wayIn.soundPlayedOne" : "wayIn.soundFailedOne";
}
