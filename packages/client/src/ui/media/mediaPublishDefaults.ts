// What every published track asks LiveKit for (applied as the Room's publishDefaults in voiceRoomSdk.ts).
// - Video prefers VP9 (sharper text and faces at the same bitrate) with VP8 as the backup for browsers or receivers
//   that cannot decode it.
// - Camera simulcast publishes 180p and 360p beside the full 720p layer, so people watching small map tiles pull a
//   small layer (VP9 itself uses SVC layers instead; LiveKit picks the right one).
// - A screen share is VP8 in two sizes. With VP9 LiveKit replaces the hint "detail" by "motion", and Chrome then sent text
//   in half the size (measured: 960x540 on a free line; VP8 arrived in 1920x1080 within 2 s).
// - Audio keeps RED (redundant packets survive loss) and DTX (no packets while silent) on explicitly.
export const VIDEO_CODEC = "vp9" as const;
export const VIDEO_BACKUP_CODEC = "vp8" as const;
export const SCREEN_VIDEO_CODEC = "vp8" as const;
/**
 * The small picture of a shared screen, for tiles and weak lines. It must stay cheap, or it takes the line from the full one.
 * The server sends it whenever the picture is shown no larger than this, so it is small: text shown 940 px wide needs the full one.
 */
export const SCREEN_SIMULCAST_LAYERS = [{ width: 640, height: 360, maxBitrate: 200_000, maxFramerate: 5 }] as const;
/** Camera layers below the 720p top layer: width, height, max bitrate (bps), max framerate. */
export const CAMERA_SIMULCAST_LAYERS = [
  { width: 320, height: 180, maxBitrate: 160_000, maxFramerate: 15 },
  { width: 640, height: 360, maxBitrate: 500_000, maxFramerate: 24 },
] as const;
/** Cameras drop sharpness before smoothness on a weak network; screen shares keep sharpness (text). */
export const CAMERA_DEGRADATION_PREFERENCE = "balanced" as const;
export const SCREEN_DEGRADATION_PREFERENCE = "maintain-resolution" as const;

type VideoPresetCtor<T> = new (width: number, height: number, maxBitrate: number, maxFramerate: number) => T;

/** Room publishDefaults; `VideoPreset` is livekit-client's class, passed in so this module stays SDK-free for tests. */
export function mediaPublishDefaults<T>(VideoPreset: VideoPresetCtor<T>) {
  return {
    videoCodec: VIDEO_CODEC,
    backupCodec: { codec: VIDEO_BACKUP_CODEC },
    videoSimulcastLayers: CAMERA_SIMULCAST_LAYERS.map((layer) => new VideoPreset(layer.width, layer.height, layer.maxBitrate, layer.maxFramerate)),
    screenShareSimulcastLayers: SCREEN_SIMULCAST_LAYERS.map((layer) => new VideoPreset(layer.width, layer.height, layer.maxBitrate, layer.maxFramerate)),
    red: true,
    dtx: true,
  };
}
