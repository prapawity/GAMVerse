import { openMicrophoneMeter, type MicrophoneMeter } from "../media/DeviceSettingsAudioMeter";
import type { MicrophoneInUse } from "../media/microphoneCare";
import type { TrialSource } from "./deviceTrial";

type Measure = (track: MediaStreamTrack) => MicrophoneMeter | null;
const measureTrack: Measure = (track) => openMicrophoneMeter(new MediaStream([track]), () => undefined);

/**
 * While my mic is on in a talk, the trial listens to that very mic. Some browsers give a mic to one user only: opened a second time,
 * the talk would lose it. The track belongs to the talk, so it is only measured here and never stopped.
 */
export function besideTalk(source: TrialSource, inUse: () => MicrophoneInUse | null, measure: Measure = measureTrack): TrialSource {
  return { ...source, openMic: async (id) => inUse() ? followTalk(inUse, measure) : source.openMic(id) };
}

function followTalk(inUse: () => MicrophoneInUse | null, measure: Measure) {
  let followed: MediaStreamTrack | null = null, meter: MicrophoneMeter | null = null;
  const follow = () => {
    // Between two devices the talk has no track for a moment; the next one is taken as soon as it is there.
    const track = inUse()?.track ?? null;
    if (track === followed) return;
    meter?.dispose();
    followed = track;
    meter = track && measure(track);
  };
  follow();
  if (followed && !meter) throw new Error("No meter.");
  return { readLevelPercent: () => { follow(); return meter?.readLevelPercent() ?? 0; }, stop: () => { meter?.dispose(); meter = null; } };
}
