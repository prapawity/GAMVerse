import type { LocalParticipant, LocalTrack, TrackPublishOptions } from "livekit-client";
import type { MediaControlSource } from "./mediaControlError";

export type CaptureParticipant = Partial<Pick<LocalParticipant,
  "createTracks" | "createScreenTracks" | "publishTrack" | "audioTrackPublications" | "videoTrackPublications"
>>;

/**
 * The browser can leave a permission prompt open after sign-out. For a new capture, check the same
 * connection again before handing tracks to LiveKit. Existing publications keep their ordinary unmute path.
 */
export async function enableForCall(participant: CaptureParticipant, source: MediaControlSource, signal: AbortSignal | undefined, actions: {
  capture(): Promise<LocalTrack[]> | undefined;
  enable(): Promise<unknown>;
  publish?: TrackPublishOptions;
}): Promise<void> {
  signal?.throwIfAborted();
  const publications = source === "microphone" ? participant.audioTrackPublications : participant.videoTrackPublications;
  const existing = [...(publications?.values() ?? [])].some(item => String(item.source) === source);
  const opening = signal && !existing && participant.publishTrack ? actions.capture() : undefined;
  if (!opening || !signal) {
    await actions.enable();
    return;
  }
  const tracks = await opening;
  let stopped = false;
  const stop = () => {
    if (stopped) return;
    stopped = true;
    for (const track of tracks) track.stop();
  };
  try {
    signal.throwIfAborted();
    signal.addEventListener("abort", stop, { once: true });
    await Promise.all(tracks.map(track => participant.publishTrack!(track, actions.publish)));
    signal.throwIfAborted();
  } catch (cause) {
    stop();
    throw cause;
  } finally {
    signal.removeEventListener("abort", stop);
  }
}
