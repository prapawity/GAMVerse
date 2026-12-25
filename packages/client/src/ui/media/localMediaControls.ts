import type { LocalParticipant, LocalTrack, LocalVideoTrack, TrackPublishOptions } from "livekit-client";
import { applyCameraBackgroundMode, type CameraBackgroundMode } from "./cameraBackground";
import { enableDevice } from "./deviceFallback";
import { CAMERA_DEGRADATION_PREFERENCE, SCREEN_DEGRADATION_PREFERENCE, SCREEN_VIDEO_CODEC } from "./mediaPublishDefaults";
import { ownText } from "../entry/plainRequest";

const CAMERA_CAPTURE_720P30 = { resolution: { width: 1280, height: 720, frameRate: 30 }, frameRate: { ideal: 30, max: 30 } };
export const SCREEN_CAPTURE_1080P30 = {
  resolution: { width: 1920, height: 1080, frameRate: 30 }, contentHint: "detail" as const,
  // The sound of a shared tab as it is, not cleaned up like a voice.
  audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
  // The whole computer's sound, or the office's own tab, would play the others' voices back to them.
  systemAudio: "exclude" as const, selfBrowserSurface: "exclude" as const,
};
const CAMERA_MAX_BITRATE_BPS = 1_500_000;
const SCREEN_MAX_BITRATE_BPS = 4_000_000;
const MEDIA_MAX_FRAMERATE_FPS = 30;
export const SCREEN_PUBLISH_OPTIONS: TrackPublishOptions = {
  videoCodec: SCREEN_VIDEO_CODEC,
  screenShareEncoding: { maxBitrate: SCREEN_MAX_BITRATE_BPS, maxFramerate: MEDIA_MAX_FRAMERATE_FPS },
  degradationPreference: SCREEN_DEGRADATION_PREFERENCE,
};
const SCREEN_AUDIO_SOURCE = "screen_share_audio";
const SCREEN_SOURCES = ["screen_share", SCREEN_AUDIO_SOURCE];
const BACKGROUND_FAILED_LABEL = "Could not apply the camera background effect.";
type CameraRoom = { localParticipant: Pick<LocalParticipant, "setCameraEnabled" | "videoTrackPublications"> };
type ScreenRoom = { localParticipant: Pick<LocalParticipant, "setScreenShareEnabled" | "videoTrackPublications" | "audioTrackPublications"> };

/** Returns what to tell the person, if anything. */
export async function setCamera(room: CameraRoom, enabled: boolean, background: CameraBackgroundMode, applyBackground = applyCameraBackgroundMode): Promise<string | null> {
  if (!enabled) { await room.localParticipant.setCameraEnabled(false); return null; }
  const notice = await enableDevice("camera", device => room.localParticipant.setCameraEnabled(true, { ...CAMERA_CAPTURE_720P30, ...device }, {
    videoEncoding: { maxBitrate: CAMERA_MAX_BITRATE_BPS, maxFramerate: MEDIA_MAX_FRAMERATE_FPS },
    degradationPreference: CAMERA_DEGRADATION_PREFERENCE,
  }));
  if (background === "off") return notice;
  const track = [...room.localParticipant.videoTrackPublications.values()].find(publication => String(publication.source) === "camera")?.track;
  try { if (track) await applyBackground(track as LocalVideoTrack, background); }
  catch (cause) { return ownText(cause, BACKGROUND_FAILED_LABEL); }
  return notice;
}

/** Opens the window picker of the browser. The picture comes first, then the sound of a shared tab if there is one. */
export async function captureScreen(): Promise<readonly LocalTrack[]> {
  const { createLocalScreenTracks } = await import("livekit-client");
  const tracks = await createLocalScreenTracks(SCREEN_CAPTURE_1080P30);
  tracks[0]!.mediaStreamTrack.contentHint = SCREEN_CAPTURE_1080P30.contentHint;
  return tracks;
}

/** For the talk to the whole office. In a conversation the screen belongs to `share/screenShare.ts`. */
export async function setScreenShare(room: ScreenRoom, enabled: boolean): Promise<void> {
  const { localParticipant } = room;
  // LiveKit keeps unpublished tracks alive for room changes, so the capture is ended here.
  const tracks = enabled ? [] : [...localParticipant.videoTrackPublications.values(), ...localParticipant.audioTrackPublications.values()]
    .filter(publication => SCREEN_SOURCES.includes(String(publication.source))).flatMap(publication => publication.track ?? []);
  await localParticipant.setScreenShareEnabled(enabled, SCREEN_CAPTURE_1080P30, SCREEN_PUBLISH_OPTIONS);
  tracks.forEach(track => track.stop());
  // A colleague's "stop" mutes picture and sound; LiveKit turns only the picture on again.
  if (enabled) for (const publication of localParticipant.audioTrackPublications.values())
    if (String(publication.source) === SCREEN_AUDIO_SOURCE && publication.isMuted) await publication.unmute();
}
