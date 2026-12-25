import type { LocalTrack } from "livekit-client";

type Channel = Pick<RTCRtpTransceiver, "sender" | "stop">;
/** The parts of a LiveKit room that are needed to close a sending channel. `engine` is not part of its public interface. */
export interface PublishingRoom {
  readonly localParticipant: { unpublishTrack(track: LocalTrack, stop?: boolean): Promise<unknown> };
  readonly engine?: { readonly pcManager?: { readonly publisher: { getTransceivers(): Channel[] } } };
}

/**
 * Takes a track out of the room and closes the channel it was sent on. LiveKit leaves the channel behind, and Chrome keeps
 * the memory of its VP8 encoder: about 75 MB for every share, until the page is closed. A closed channel is used again.
 */
export async function unpublishScreen(room: PublishingRoom, track: LocalTrack): Promise<void> {
  const { sender } = track;
  await room.localParticipant.unpublishTrack(track, true);
  if (sender) room.engine?.pcManager?.publisher.getTransceivers().find(channel => channel.sender === sender)?.stop();
}
