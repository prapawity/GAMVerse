import { sayNow } from "../words/sayNow";
import type { RemoteAudioTrack, RemoteTrack, RemoteVideoTrack, Room } from "livekit-client";
import { voiceParticipantUsername } from "../media/mediaIdentity";
import { remoteSoundSource, type RemoteSound } from "../media/remoteAudioVolume";
import { mediaTileKey } from "./socialState";

type SpotlightTrack<T extends RemoteTrack> = { key: string; username: string; track: T };
export type SpotlightPicture = SpotlightTrack<RemoteVideoTrack> & { source: "camera" | "screen_share" };
export type SpotlightSound = SpotlightTrack<RemoteAudioTrack> & { source: RemoteSound["source"] };
export type SpotlightMedia = { sounds: SpotlightSound[]; pictures: SpotlightPicture[] };
export type SpotlightSharing = { microphone: boolean; camera: boolean; screen: boolean };
export const NO_SPOTLIGHT_MEDIA: SpotlightMedia = { sounds: [], pictures: [] };
export const NOTHING_SHARED: SpotlightSharing = { microphone: false, camera: false, screen: false };

/** What the audience hears and sees: slides first, then faces. A camera that is off shows nothing instead of its last picture. */
export function spotlightMedia(room: Pick<Room, "name" | "remoteParticipants">): SpotlightMedia {
  const sounds: SpotlightMedia["sounds"] = []; const pictures: SpotlightPicture[] = [];
  for (const participant of room.remoteParticipants.values()) {
    const username = voiceParticipantUsername(participant);
    const key = (source: string) => mediaTileKey(room.name, participant.identity, source);
    for (const { track, source } of participant.audioTrackPublications.values())
      if (track) sounds.push({ key: key(source), username, track: track as RemoteAudioTrack, source: remoteSoundSource(source) });
    for (const { track, source, isMuted } of participant.videoTrackPublications.values())
      if (track && !isMuted) pictures.push({ key: key(source), username, track: track as RemoteVideoTrack, source: String(source) === "screen_share" ? "screen_share" : "camera" });
  }
  pictures.sort((a, b) => Number(b.source === "screen_share") - Number(a.source === "screen_share"));
  return { sounds, pictures };
}

const sameTracks = (a: readonly SpotlightTrack<RemoteTrack>[], b: readonly SpotlightTrack<RemoteTrack>[]) =>
  a.length === b.length && a.every((item, index) => item.key === b[index]!.key && item.track === b[index]!.track);
/** A hundred listeners come and go; only a changed picture or sound is worth drawing again. */
export function sameSpotlightMedia(a: SpotlightMedia, b: SpotlightMedia): boolean {
  return sameTracks(a.sounds, b.sounds) && sameTracks(a.pictures, b.pictures);
}

/** What is really shared, not what was asked for. */
export function spotlightSharing({ localParticipant }: { localParticipant: Pick<Room["localParticipant"], "isMicrophoneEnabled" | "isCameraEnabled" | "isScreenShareEnabled"> }): SpotlightSharing {
  return { microphone: localParticipant.isMicrophoneEnabled, camera: localParticipant.isCameraEnabled, screen: localParticipant.isScreenShareEnabled };
}

export function spotlightSharingLabel({ microphone, camera, screen }: SpotlightSharing): string {
  const shared = [microphone && sayNow("air.mic"), camera && sayNow("air.camera"), screen && sayNow("air.screen")].filter((thing) => thing !== false);
  if (!shared.length) return sayNow("air.nothing");
  return sayNow("air.goesOut", { things: shared.length > 1 ? sayNow("editor.and", { first: shared.slice(0, -1).join(", "), last: shared.at(-1)! }) : shared[0]! });
}
