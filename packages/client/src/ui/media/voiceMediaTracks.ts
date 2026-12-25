import type { LocalTrack, LocalTrackPublication, TrackPublishOptions } from "livekit-client";

export const VOICE_CAMERA_SOURCE = "camera";
export const VOICE_SCREEN_SHARE_SOURCE = "screen_share";
const VOICE_SCREEN_SHARE_AUDIO_SOURCE = "screen_share_audio";
export const VOICE_MICROPHONE_SOURCE = "microphone";
const RETAINABLE_TRACK_SOURCES = [VOICE_CAMERA_SOURCE, VOICE_SCREEN_SHARE_SOURCE, VOICE_SCREEN_SHARE_AUDIO_SOURCE, VOICE_MICROPHONE_SOURCE];

export type RetainedTrack = { track: LocalTrack; source: string; options?: TrackPublishOptions };

/** What may be published again in the next room. A microphone that was switched off never is. */
export function retainable(publication: Pick<LocalTrackPublication, "track" | "options" | "isMuted" | "source">, microphoneOff: boolean): RetainedTrack | null {
  const { track, options } = publication;
  const source = String(publication.source);
  if (!track || publication.isMuted || !RETAINABLE_TRACK_SOURCES.includes(source) || (source === VOICE_MICROPHONE_SOURCE && microphoneOff)) return null;
  return { track, source, ...(options ? { options } : {}) };
}
