import type { NoiseReductionResult } from "../../audio/noiseFilter";

export type NoiseReductionStatus = "unknown" | "checking" | "enabled" | "fallback" | "disabled";
const NOISE_REDUCTION_STORAGE_KEY = "gammyverse.noiseReductionEnabled";
type NoiseStorage = Pick<Storage, "getItem" | "setItem">;
export function readNoiseReductionPreference(storage: () => NoiseStorage = () => window.localStorage): boolean {
  try { return storage().getItem(NOISE_REDUCTION_STORAGE_KEY) !== "false"; } catch { return true; }
}
export function saveNoiseReductionPreference(enabled: boolean, storage: () => NoiseStorage = () => window.localStorage): void {
  try { storage().setItem(NOISE_REDUCTION_STORAGE_KEY, String(enabled)); } catch { /* Keep this session's preference. */ }
}
export function noiseResultStatus(enabled: boolean, result: NoiseReductionResult): NoiseReductionStatus {
  return !enabled ? "disabled" : result.supported === false ? "fallback" : result.enabled ? "enabled" : "checking";
}
export function noiseResultsStatus(enabled: boolean, results: readonly NoiseReductionResult[]): NoiseReductionStatus {
  return !enabled ? "disabled" : results.some(result => result.supported === false) ? "fallback" : results.some(result => result.enabled) ? "enabled" : "checking";
}
type NoiseRoom<Track> = { localParticipant: { audioTrackPublications: { values(): Iterable<{ source: unknown; audioTrack?: Track }> } } };
type NoiseOptions<Track, Room extends NoiseRoom<Track>> = {
  rooms(): readonly (Room | null)[]; enabled: { current: boolean }; status(value: NoiseReductionStatus): void;
  setNoise(track: Track, enabled: boolean): Promise<NoiseReductionResult>;
  warn?(message: string, cause: unknown): void;
};
/** Per-track callbacks check current room identity; a bulk preference update retains its existing late-result policy. */
export function createNoiseReductionControls<Track, Room extends NoiseRoom<Track>>({ rooms, enabled, status, setNoise,
  warn = (message, cause) => console.warn(message, cause) }: NoiseOptions<Track, Room>) {
  const reportNoiseReductionResult = (result: NoiseReductionResult) => status(noiseResultStatus(enabled.current, result));
  const configureNoiseReductionForTrack = async (room: Room, track: Track) => {
    const requestedEnabled = enabled.current;
    if (requestedEnabled) status("checking");
    try {
      const result = await setNoise(track, requestedEnabled);
      if (!rooms().includes(room)) return;
      reportNoiseReductionResult(result);
    } catch (cause) {
      if (!rooms().includes(room)) return;
      warn("Could not apply microphone noise reduction; keeping browser audio processing enabled.", cause);
      status(enabled.current ? "fallback" : "disabled");
    }
  };
  const applyNoiseReductionToActiveTracks = async (requestedEnabled: boolean) => {
    const currentRooms = rooms(), tracks = new Set<Track>();
    for (const room of currentRooms) {
      if (!room) continue;
      for (const publication of room.localParticipant.audioTrackPublications.values()) {
        if (String(publication.source).toLowerCase() !== "microphone") continue;
        const track = publication.audioTrack;
        if (track) tracks.add(track);
      }
    }
    if (tracks.size === 0) { status(requestedEnabled ? "unknown" : "disabled"); return; }
    if (requestedEnabled) status("checking");
    const results = await Promise.all([...tracks].map(async (track): Promise<NoiseReductionResult> => {
      try { return await setNoise(track, requestedEnabled); }
      catch (cause) { warn("Could not update microphone noise reduction.", cause); return { supported: false, enabled: false }; }
    }));
    status(noiseResultsStatus(enabled.current, results));
  };
  return { reportNoiseReductionResult, configureNoiseReductionForTrack, applyNoiseReductionToActiveTracks };
}
