import type { CaptureParticipant } from "./captureForCall";
import type { SessionMediaAccess } from "./sessionMediaAccess";
import type { DisconnectReason, LocalParticipant, LocalTrackPublication, RemoteParticipant, RemoteTrack, RemoteTrackPublication, RoomConnectOptions, RoomEvent, RoomEventCallbacks } from "livekit-client";
import type { MediaControlSource } from "./mediaControlError";
import type { VoicePath } from "./voicePath";
import type { VoiceProblem } from "./voiceProblem";
import type { Schedule } from "./voiceRetry";
import type { VoiceMediaStopReason } from "./voiceSessionNotices";
import type { VoiceTarget } from "./voiceTarget";

/** Small SDK seam: tests replace only the room and token transport. */
export interface VoiceRoom {
  connect(url: string, token: string, options?: RoomConnectOptions): Promise<void>;
  disconnect(stopTracks?: boolean): Promise<void>;
  localParticipant: CaptureParticipant & Pick<LocalParticipant, "setMicrophoneEnabled" | "setCameraEnabled" | "setScreenShareEnabled"> & Partial<Pick<LocalParticipant, "isCameraEnabled" | "isScreenShareEnabled" | "unpublishTrack">>;
  remoteParticipants?: ReadonlyMap<string, RemoteParticipant>;
  on<E extends keyof RoomEventCallbacks>(event: E, listener: RoomEventCallbacks[E]): this;
  off<E extends keyof RoomEventCallbacks>(event: E, listener: RoomEventCallbacks[E]): this;
}
export interface VoiceSessionState {
  target: VoiceTarget | null;
  /** Sound gets through: true only while this person can be heard and can hear. */
  connected: boolean;
  muted: boolean;
  busy: boolean;
  /** Voice was lost and is being retried. */
  reconnecting: boolean;
  /** Why the last try did not work, until voice is back. */
  problem: VoiceProblem | null;
  error: Error | null;
}
export interface VoiceSessionListener<R extends VoiceRoom> {
  stateChanged(state: VoiceSessionState): void;
  roomChanged?(room: R | null, target: VoiceTarget | null): void;
  speakersChanged?(room: R): void;
  participantsChanged?(room: R): void;
  localTracksChanged?(room: R, publication?: LocalTrackPublication): void;
  trackSubscribed?(room: R, track: RemoteTrack, publication: RemoteTrackPublication, participant: RemoteParticipant, target: VoiceTarget): void;
  trackUnsubscribed?(room: R, track: RemoteTrack, participant: RemoteParticipant): void;
  mediaStopped?(reason?: VoiceMediaStopReason): void;
  /** Something the person did not do themselves, in words for the person. `stopped`: this device went away by itself. */
  notice?(message: string, stopped?: MediaControlSource): void;
}
/** Is told whether sound really gets through in this room. Being connected proves nothing yet. */
export interface VoiceLineWitness {
  proven(): void;
  lost(): void;
}
export interface VoiceRoomAdapter<R extends VoiceRoom> {
  room: R;
  events: typeof RoomEvent;
  disconnectError(reason?: DisconnectReason): Error;
  authorizationDenied(error: Error): boolean;
  /** The voice server answered, but no way for the sound opened in time. */
  pathTimedOut?(error: Error): boolean;
  path?: VoicePath;
  witness?: VoiceLineWitness;
}
export interface VoiceSessionDependencies<R extends VoiceRoom> {
  /** Confirmed sign-in loss ends devices even while realtime is reconnecting. */
  sessionAccess?: SessionMediaAccess;
  initialMuted?: boolean;
  /** Pictures too, not only sound. The office view chooses its pictures itself. */
  subscribeToVideo?: boolean;
  /** Somebody else owns the shared screen (`share/screenShare.ts`): the session never keeps, stops or announces it. */
  screenElsewhere?: boolean;
  previousTeardown?: Promise<void>;
  /** `everyServer`: also ask the public servers that tell a browser its own address (see `voiceIceServers.ts`). */
  createRoom(everyServer: boolean): Promise<VoiceRoomAdapter<R>>;
  fetchToken(target: VoiceTarget, signal: AbortSignal): Promise<{ url: string; token: string } | null>;
  schedule?: Schedule;
  random?(): number;
}
