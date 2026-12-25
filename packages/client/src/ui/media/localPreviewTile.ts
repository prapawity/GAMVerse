import type { LocalVideoTrack } from "livekit-client";

/** A picture of my own that goes out now. */
export type LocalPreviewTile = { source: "camera" | "screen_share"; track: LocalVideoTrack };
