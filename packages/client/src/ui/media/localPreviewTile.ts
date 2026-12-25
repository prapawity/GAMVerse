import type { LocalVideoTrack } from "livekit-client";

/** My camera that goes out now. My screen has its own owner (`share/screenShare.ts`). */
export type LocalPreviewTile = { source: "camera"; track: LocalVideoTrack };
