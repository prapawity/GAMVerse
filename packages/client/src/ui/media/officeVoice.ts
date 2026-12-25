import { NO_PLACE_CLOSE_CODE, SERVER_RESTART_CLOSE_CODE, SIGN_IN_CHANGED_CLOSE_CODE } from "@gammyverse/shared";
import type { LocalAudioTrack, LocalTrackPublication, RemoteAudioTrack, Room, RoomEvent } from "livekit-client";
import { endOfClose, triesAgain } from "../connection/officeRejoin";
import type { MicrophoneCare } from "./microphoneCare";
import { voiceParticipantUsername } from "./mediaIdentity";
import { createOfficeMediaSession } from "./officeMediaSession";
import type { OfficeVoiceIntent } from "./officeVoiceIntent";
import type { RemoteAudioOutput } from "./remoteAudioOutput";
import { remoteSoundSource } from "./remoteAudioVolume";
import type { VoiceProblemReporter } from "./voiceProblemReport";
import type { VoiceAudience } from "./voiceAudience";
import { PLANNED_RESTART_HOLD_MS, type VoiceHold } from "./voiceHold";
import type { ScreenShare } from "./share/screenShare";
import { bindPageSuspension, bindRetryTriggers, type PageLike } from "./voicePageLifecycle";
import type { VoiceRoomSession } from "./voiceRoomSession";
import type { VoiceSessionDependencies, VoiceSessionListener, VoiceSessionState } from "./voiceRoomTypes";
import { cameraStoppedLabel } from "./voiceSessionNotices";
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
  /** My shared screen goes from room to room by its own rules. */
  share: Pick<ScreenShare, "roomChanged" | "lineChanged" | "tracksChanged">;
  showState(state: VoiceSessionState): void;
  showRoom(room: Room | null, kind: VoiceTarget["kind"] | null): void;
  showSpeakers(room: Room): void;
  showOwnTracks(room: Room): void;
  reportActivity(room: Room | null): void;
  prepareMicrophone(room: Room, track: LocalAudioTrack): void;
  notice(message: string): void;
  /** Watches the person's own microphone. */
  microphone: Pick<MicrophoneCare, "sessionChanged" | "roomChanged" | "trackChanged" | "deviceStopped" | "onDeliveryChanged" | "onNothingSent">;
  /** Counts who has no voice for long. */
  problems: Pick<VoiceProblemReporter, "noConversation">;
}

const ownMicrophone = (room: Room): LocalAudioTrack | null =>
  [...room.localParticipant.audioTrackPublications.values()].find(({ source }) => String(source) === MICROPHONE_SOURCE)?.audioTrack ?? null;

/** Hands on what happens in the voice room to every part of the office that depends on it. */
export function officeVoiceListener(parts: OfficeVoiceParts): VoiceSessionListener<Room> {
  const { audience, viewer, output, share, microphone } = parts;
  let stopReporting = () => {};
  let current: Room | null = null;
  let heard = false;
  return {
    stateChanged: state => {
      parts.showState(state);
      microphone.sessionChanged(state);
      if (!state.target) parts.problems.noConversation();
      share.lineChanged(state.connected);
      if (state.connected === heard) return;
      heard = state.connected;
      // The others must not see a microphone as on while its sound does not reach them.
      if (current) parts.reportActivity(heard ? current : null);
    },
    roomChanged: (room, target) => {
      viewer.roomChanged(room);
      microphone.roomChanged(room);
      microphone.onDeliveryChanged = () => { if (heard) parts.reportActivity(room); };
      audience.enter(room, target);
      share.roomChanged(room, target);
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
      microphone.trackChanged(ownMicrophone(room));
      audience.refresh();
      share.tracksChanged(room, publication);
      if (heard) parts.reportActivity(room);
      if (String(publication?.source) === MICROPHONE_SOURCE && publication?.audioTrack) parts.prepareMicrophone(room, publication.audioTrack);
    },
    trackSubscribed: (_room, track, publication, participant, target) => {
      if (track.kind === AUDIO_KIND) output.attach(track as RemoteAudioTrack, { username: voiceParticipantUsername(participant), kind: target.kind, source: remoteSoundSource(publication.source) });
    },
    trackUnsubscribed: (_room, track) => { if (track.kind === AUDIO_KIND) output.detach(track as RemoteAudioTrack); },
    mediaStopped: reason => parts.notice(cameraStoppedLabel(reason)),
    notice: (message, stopped) => { if (stopped === MICROPHONE_SOURCE) void microphone.deviceStopped(); else parts.notice(message); },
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
  const session = createOfficeMediaSession({ ...dependencies, screenElsewhere: true }, officeVoiceListener(parts));
  parts.microphone.onNothingSent = () => void session.setMuted(true);
  const releases = [
    bindRetryTriggers(session, page),
    bindPageSuspension(() => session.suspend("browser"), () => { askForPlace(); session.resume(currentTarget(), "browser"); }, page),
  ];
  return { session, close: () => { releases.forEach(release => release()); return session.dispose(); } };
}

type HeldSession = Pick<VoiceRoomSession, "suspend" | "resume" | "suppressMedia">;
/** After these the office asks the person or the server anew, so nothing goes on meanwhile. */
const VOICE_ENDS_AT_ONCE: readonly number[] = [SIGN_IN_CHANGED_CLOSE_CODE, NO_PLACE_CLOSE_CODE];

/**
 * What a loss of the office connection means for voice, which has a connection of its own. Call it once the line stands,
 * also after a new entry: a period still running from the line before must not send away somebody who is back.
 */
export function voiceThroughConnection(hold: Pick<VoiceHold, "start" | "back" | "end" | "held">, audience: Pick<VoiceAudience, "keep">, session: () => HeldSession | null, leavePlace: () => void) {
  // The office gives the place away then, so nothing may go on running for it. The microphone is remembered (officeVoiceIntent.ts).
  const letGo = () => { leavePlace(); session()?.suspend("realtime", false); };
  const returned = () => { hold.back(); session()?.resume(null, "realtime"); };
  returned();
  return {
    /** The conversation goes on; only a longer loss ends it. */
    lost(): void { audience.keep(); hold.start(letGo); },
    returned,
    /** Returns whether voice goes on although this connection is over. A planned restart gives everybody time to return. */
    ended(closeCode: number): boolean {
      if (closeCode === SERVER_RESTART_CLOSE_CODE) { audience.keep(); hold.start(letGo, PLANNED_RESTART_HOLD_MS); }
      const again = triesAgain(endOfClose(closeCode));
      if (hold.held && again && !VOICE_ENDS_AT_ONCE.includes(closeCode)) return true;
      hold.end();
      if (!again) session()?.suppressMedia();
      session()?.suspend("realtime", false);
      return false;
    },
  };
}
/** The person is not in the office and a try to return has failed, or none will follow. The session waits for the next entry. */
export function voiceOutsideOffice(hold: Pick<VoiceHold, "held" | "end">, session: HeldSession | null, intent: Pick<OfficeVoiceIntent, "reset">, again: boolean): void {
  if (again && hold.held) return;
  hold.end();
  if (!again) {
    // Opened elsewhere, for one: what the person decides there counts, so no microphone waits here any more.
    intent.reset();
    session?.suppressMedia();
  }
  session?.suspend("realtime", false);
}
/** After a restart the office knows nothing about a conversation that has gone on meanwhile: it is told again who is speaking there. */
export function tellOfficeAgain<R>(session: Pick<VoiceRoomSession, "heard"> | null, rooms: readonly (R | null)[], report: (room: R) => void): void {
  const room = rooms.find(candidate => candidate !== null);
  if (session?.heard && room) report(room);
}
