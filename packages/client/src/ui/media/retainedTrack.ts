import type { LocalTrack, TrackPublishOptions } from "livekit-client";

/** A captured microphone, camera or screen that waits for the next room of the same people. */
export type RetainedTrack = { track: LocalTrack; source: string; options?: TrackPublishOptions };

/** Whether the device still delivers. A noise filter or a background effect goes on with an empty picture or silence when its device is gone, so the device itself is asked too. */
export function isStillCaptured({ track }: Pick<RetainedTrack, "track">): boolean {
  const device = track.mediaStream?.getTracks()[0] ?? track.mediaStreamTrack;
  return device.readyState === "live" && track.mediaStreamTrack.readyState === "live";
}
