import type { RetainedTrack } from "./retainedTrack";
import type { LocalTrack, LocalTrackPublication, TrackPublishOptions } from "livekit-client";

const VOICE_CAMERA_SOURCE = "camera";
const VOICE_SCREEN_SHARE_SOURCE = "screen_share";
const VOICE_SCREEN_SHARE_AUDIO_SOURCE = "screen_share_audio";
export const VOICE_MICROPHONE_SOURCE = "microphone";
/** What a session keeps on the way to the next room, and stops when it is left for good. */
export const SOURCES_WITHOUT_SCREEN: readonly string[] = [VOICE_CAMERA_SOURCE, VOICE_MICROPHONE_SOURCE];
export const RETAINABLE_TRACK_SOURCES: readonly string[] = [...SOURCES_WITHOUT_SCREEN, VOICE_SCREEN_SHARE_SOURCE, VOICE_SCREEN_SHARE_AUDIO_SOURCE];

/** What may be published again in the next room. A microphone that was switched off never is. */
export function retainable(publication: Pick<LocalTrackPublication, "track" | "options" | "isMuted" | "source">, microphoneOff: boolean, sources: readonly string[] = RETAINABLE_TRACK_SOURCES): RetainedTrack | null {
  const { track, options } = publication;
  const source = String(publication.source);
  if (!track || publication.isMuted || !sources.includes(source) || (source === VOICE_MICROPHONE_SOURCE && microphoneOff)) return null;
  return { track, source, ...(options ? { options } : {}) };
}
