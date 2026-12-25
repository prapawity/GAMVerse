import type { LocalAudioTrack, LocalTrackPublication, RemoteAudioTrack, Room, RoomEvent } from "livekit-client";
import { endOfClose, triesAgain } from "../connection/officeRejoin";
import { voiceParticipantUsername } from "./mediaIdentity";
import { createOfficeMediaSession } from "./officeMediaSession";
import type { RemoteAudioOutput } from "./remoteAudioOutput";
import { remoteSoundSource } from "./remoteAudioVolume";
import type { VoiceAudience } from "./voiceAudience";
import type { VoiceHold } from "./voiceHold";
import { bindPageSuspension, bindRetryTriggers, type PageLike } from "./voicePageLifecycle";
import type { VoiceRoomSession } from "./voiceRoomSession";
import type { VoiceSessionDependencies, VoiceSessionListener, VoiceSessionState } from "./voiceRoomTypes";
import { voiceMediaStoppedLabel } from "./voiceSessionNotices";
import type { VoiceTarget } from "./voiceTarget";

const AUDIO_KIND = "audio";
const MICROPHONE_SOURCE = "microphone";
/** After any of these the office is told again who has microphone, camera or screen on. */
const ACTIVITY_EVENTS = ["participantConnected", "participantDisconnected", "trackPublished", "trackUnpublished", "trackMuted", "trackUnmuted", "localTrackPublished", "localTrackUnpublished"] as RoomEvent[];

/** The parts of the office that take part in a conversation. */
export interface OfficeVoiceParts {
  audience: Pick<VoiceAudience, "enter" | "refresh">;
  viewer: { roomChanged(room: Room | null): void; participantsChanged(room: Room): void; speakersChanged(room: Room): void };
  output: Pick<RemoteAudioOutput, "attach" | "detach" | "detachAll">;
  showState(state: VoiceSessionState): void;
  showRoom(room: Room | null, kind: VoiceTarget["kind"] | null): void;
  showSpeakers(room: Room): void;
  showOwnTracks(room: Room): void;
  reportActivity(room: Room | null): void;
  prepareMicrophone(room: Room, track: LocalAudioTrack): void;
  notice(message: string): void;
}

/** Hands on what happens in the voice room to every part of the office that depends on it. */
export function officeVoiceListener(parts: OfficeVoiceParts): VoiceSessionListener<Room> {
  const { audience, viewer, output } = parts;
  let stopReporting = () => {};
  let current: Room | null = null;
  let heard = false;
  return {
    stateChanged: state => {
      parts.showState(state);
      if (state.connected === heard) return;
      heard = state.connected;
      // The others must not see a microphone as on while its sound does not reach them.
      if (current) parts.reportActivity(heard ? current : null);
    },
    roomChanged: (room, target) => {
      viewer.roomChanged(room);
      audience.enter(room, target);
      stopReporting();
      stopReporting = () => {};
      output.detachAll(sound => sound.kind !== "spotlight");
      parts.showRoom(room, target?.kind ?? null);
      current = room;
      if (room) {
        const report = () => { if (heard) parts.reportActivity(room); };
        for (const event of ACTIVITY_EVENTS) room.on(event, report);
        stopReporting = () => { for (const event of ACTIVITY_EVENTS) room.off(event, report); };
      }
      if (!room) parts.reportActivity(null);
    },
    participantsChanged: room => viewer.participantsChanged(room),
    speakersChanged: room => { parts.showSpeakers(room); viewer.speakersChanged(room); },
    localTracksChanged: (room, publication?: LocalTrackPublication) => {
      parts.showOwnTracks(room);
      audience.refresh();
      if (heard) parts.reportActivity(room);
      if (String(publication?.source) === MICROPHONE_SOURCE && publication?.audioTrack) parts.prepareMicrophone(room, publication.audioTrack);
    },
    trackSubscribed: (_room, track, publication, participant, target) => {
      if (track.kind === AUDIO_KIND) output.attach(track as RemoteAudioTrack, { username: voiceParticipantUsername(participant), kind: target.kind, source: remoteSoundSource(publication.source) });
    },
    trackUnsubscribed: (_room, track) => { if (track.kind === AUDIO_KIND) output.detach(track as RemoteAudioTrack); },
    mediaStopped: reason => parts.notice(voiceMediaStoppedLabel(reason)),
    notice: message => parts.notice(message),
  };
}

/** One voice session for one stay in the office. */
export function openOfficeVoice({ parts, dependencies, askForPlace, currentTarget, page }: {
  parts: OfficeVoiceParts;
  dependencies: VoiceSessionDependencies<Room>;
  /** While the browser had put the page away the person may have been moved. */
  askForPlace(): void;
  currentTarget(): VoiceTarget | null;
  page?: PageLike;
}): { session: VoiceRoomSession<Room>; close(): Promise<void> } {
  const session = createOfficeMediaSession(dependencies, officeVoiceListener(parts));
  const releases = [
    bindRetryTriggers(session, page),
    bindPageSuspension(() => session.suspend("browser"), () => { askForPlace(); session.resume(currentTarget(), "browser"); }, page),
  ];
  return { session, close: () => { releases.forEach(release => release()); return session.dispose(); } };
}

/** What a loss of the office connection means for voice, which has a connection of its own. */
export function voiceThroughConnection(hold: Pick<VoiceHold, "start" | "end">, session: () => Pick<VoiceRoomSession, "suspend" | "resume" | "dispose"> | null, leavePlace: () => void) {
  return {
    /** The conversation goes on; only a longer loss ends it. */
    lost(): void { hold.start(() => { leavePlace(); session()?.suspend("realtime"); }); },
    returned(): void { session()?.resume(null, "realtime"); },
    ended(closeCode: number): void {
      hold.end();
      if (triesAgain(endOfClose(closeCode))) session()?.suspend("realtime");
      else void session()?.dispose();
    },
  };
}
