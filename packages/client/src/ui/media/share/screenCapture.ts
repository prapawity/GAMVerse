import type { LocalTrack, TrackPublishOptions } from "livekit-client";
import { SCREEN_CAPTURE_1080P30, SCREEN_PUBLISH_OPTIONS } from "../localMediaControls";

/** Up to this size a screen is sent as it is, so that small text stays readable. */
const SCREEN_MAX_WIDTH_PX = 2560;
const SCREEN_MAX_HEIGHT_PX = 1440;
/** A picture wider than this is a large one: fewer pictures a second, so that the computer has less work than with a small one. */
const LARGE_SCREEN_OVER_WIDTH_PX = 1920;
const LARGE_SCREEN_FRAMERATE_FPS = 15;
const LARGE_SCREEN_MAX_BITRATE_BPS = 6_000_000;

const SCREEN_CAPTURE = { ...SCREEN_CAPTURE_1080P30, resolution: { ...SCREEN_CAPTURE_1080P30.resolution, width: SCREEN_MAX_WIDTH_PX, height: SCREEN_MAX_HEIGHT_PX } };

type Picture = Pick<LocalTrack, "mediaStreamTrack">;
const isLarge = ({ mediaStreamTrack }: Picture) => (mediaStreamTrack.getSettings().width ?? 0) > LARGE_SCREEN_OVER_WIDTH_PX;

/** What this picture may use once the line is known. */
export function fullScreenEncoding(picture: Picture): NonNullable<TrackPublishOptions["screenShareEncoding"]> {
  return isLarge(picture) ? { maxBitrate: LARGE_SCREEN_MAX_BITRATE_BPS, maxFramerate: LARGE_SCREEN_FRAMERATE_FPS } : SCREEN_PUBLISH_OPTIONS.screenShareEncoding!;
}

/** Opens the window picker of the browser. The picture comes first, then the sound of a shared tab if there is one. */
export async function captureScreen(open?: (options: typeof SCREEN_CAPTURE) => Promise<LocalTrack[]>): Promise<readonly LocalTrack[]> {
  const tracks = await (open ?? (await import("livekit-client")).createLocalScreenTracks)(SCREEN_CAPTURE);
  const picture = tracks[0]!, { mediaStreamTrack } = picture;
  mediaStreamTrack.contentHint = SCREEN_CAPTURE.contentHint;
  // A browser that refuses sends more pictures a second than needed, which is no reason not to share.
  if (isLarge(picture)) await mediaStreamTrack.applyConstraints({ ...mediaStreamTrack.getConstraints(), frameRate: LARGE_SCREEN_FRAMERATE_FPS }).catch(cause => console.warn("[share] the frame rate could not be lowered", cause));
  return tracks;
}
