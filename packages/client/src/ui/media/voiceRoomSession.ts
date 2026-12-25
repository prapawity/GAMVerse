import { enableDevice } from "./deviceFallback";
import { mediaControlError, type MediaControlSource } from "./mediaControlError";
import type { DisconnectReason, RoomConnectOptions, RoomEvent, LocalParticipant, LocalTrack, LocalTrackPublication, RemoteParticipant, RemoteTrack, RemoteTrackPublication, RoomEventCallbacks, TrackEvent, TrackPublishOptions } from "livekit-client";
import { isVoiceAuthorizationDenied, isVoiceSignInEnded } from "./voiceToken";
import { voiceTargetKey, type VoiceTarget } from "./voiceTarget";

export const VOICE_RETRY_BASE_MS = 500;
export const VOICE_RETRY_MAX_DELAY_MS = 8_000;
/** Share of the delay that is random, so that everybody does not return in the same moment after an outage. */
const VOICE_RETRY_JITTER_RATIO = 0.3;
/** After this many failed attempts captured camera and screen are released. Retrying goes on for as long as the target is valid. */
export const VOICE_MEDIA_RELEASE_ATTEMPTS = 5;
/** How long captured camera/screen waits for the same audience to return after the target goes null. */
export const VOICE_MEDIA_HOLD_MS = 30_000;
const VOICE_RETRY_MULTIPLIER = 2;
const VOICE_CONNECTION_ERROR_LABEL = "Could not connect to voice.";
const VOICE_CAMERA_SOURCE = "camera";
const VOICE_SCREEN_SHARE_SOURCE = "screen_share";
const VOICE_SCREEN_SHARE_AUDIO_SOURCE = "screen_share_audio";
const VOICE_MICROPHONE_SOURCE = "microphone";
const RETAINABLE_TRACK_SOURCES = [VOICE_CAMERA_SOURCE, VOICE_SCREEN_SHARE_SOURCE, VOICE_SCREEN_SHARE_AUDIO_SOURCE, VOICE_MICROPHONE_SOURCE];
export type VoiceMediaStopReason = "target-changed" | "left" | "unavailable" | "connection-lost";
const VOICE_MEDIA_STOPPED_LABELS: Record<VoiceMediaStopReason, string> = {
  "target-changed": "Camera and screen sharing stopped because you moved to a different voice room. Turn them on again there.",
  left: "Camera and screen sharing stopped because you left voice.",
  unavailable: "Camera and screen sharing stopped because voice is not available here.",
  "connection-lost": "Camera and screen sharing stopped because voice could not reconnect. Turn them on again when it does.",
};
export const VOICE_MEDIA_STOPPED_LABEL = VOICE_MEDIA_STOPPED_LABELS["connection-lost"];
export function voiceMediaStoppedLabel(reason: VoiceMediaStopReason = "connection-lost"): string { return VOICE_MEDIA_STOPPED_LABELS[reason]; }
const MUTED_BY_COLLEAGUE_LABELS: Record<MediaControlSource, string> = {
  microphone: "Your microphone was muted by a colleague.",
  camera: "Your camera was turned off by a colleague.",
  screen_share: "Your screen share was stopped by a colleague.",
};
const DEVICE_STOPPED_LABELS: Record<MediaControlSource, string> = {
  microphone: "Your microphone stopped working. Check the device, then turn it on again.",
  camera: "Your camera stopped working. Check the device, then turn it on again.",
  screen_share: "Your screen share ended.",
};
export const VOICE_AUDIO_CAPTURE_OPTIONS = { autoGainControl: true, echoCancellation: true, noiseSuppression: true, voiceIsolation: true };

/** Small SDK seam: tests replace only the room and token transport. */
export interface VoiceRoom {
  connect(url: string, token: string, options?: RoomConnectOptions): Promise<void>;
  disconnect(stopTracks?: boolean): Promise<void>;
  localParticipant: Pick<LocalParticipant, "setMicrophoneEnabled" | "setCameraEnabled" | "setScreenShareEnabled"> & Partial<Pick<LocalParticipant, "isCameraEnabled" | "isScreenShareEnabled" | "audioTrackPublications" | "videoTrackPublications" | "publishTrack" | "unpublishTrack">>;
  remoteParticipants?: ReadonlyMap<string, RemoteParticipant>;
  on<E extends keyof RoomEventCallbacks>(event: E, listener: RoomEventCallbacks[E]): this;
  off<E extends keyof RoomEventCallbacks>(event: E, listener: RoomEventCallbacks[E]): this;
}
export interface VoiceSessionState {
  target: VoiceTarget | null;
  connected: boolean;
  muted: boolean;
  busy: boolean;
  /** Voice was lost and is being retried. */
  reconnecting: boolean;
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
  /** Something the person did not do themselves, in words for the person. */
  notice?(message: string): void;
}
export interface VoiceRoomAdapter<R extends VoiceRoom> {
  room: R;
  events: typeof RoomEvent;
  disconnectError(reason?: DisconnectReason): Error;
  authorizationDenied(error: Error): boolean;
}
export interface VoiceSessionDependencies<R extends VoiceRoom> {
  initialMuted?: boolean;
  /** Pictures too, not only sound. The office view chooses its pictures itself. */
  subscribeToVideo?: boolean;
  previousTeardown?: Promise<void>;
  createRoom(): Promise<VoiceRoomAdapter<R>>;
  fetchToken(target: VoiceTarget, signal: AbortSignal): Promise<{ url: string; token: string } | null>;
  schedule?(callback: () => void, delayMs: number): () => void;
  random?(): number;
}
type QueuedControl<R> = { generation: number; run: (room: R) => Promise<unknown>; finish: () => void; muted?: boolean; source?: MediaControlSource };
type RetainedTrack = { track: LocalTrack; options?: TrackPublishOptions };

/**
 * Whether switching `previous` to `next` keeps the same place for local media.
 * A proximity group is one audience per session, and so is the spotlight; a meeting or private zone is one audience per zone,
 * even when a conversation generation or room incarnation churns because someone else left.
 */
function keepsAudience(previous: VoiceTarget | null, next: VoiceTarget | null): boolean {
  if (!previous || !next) return false;
  if (voiceTargetKey(previous) === voiceTargetKey(next)) return true;
  if (previous.officeId !== next.officeId || previous.sessionKey !== next.sessionKey || previous.kind !== next.kind) return false;
  return previous.kind === "proximity" || previous.kind === "spotlight" || ((previous.kind === "meeting" || previous.kind === "private") && previous.id === next.id);
}

function scheduleRetry(callback: () => void, delayMs: number): () => void {
  const timer = setTimeout(callback, delayMs);
  return () => clearTimeout(timer);
}

export class VoiceRoomSession<R extends VoiceRoom = VoiceRoom> {
  private target: VoiceTarget | null = null;
  private room: R | null = null;
  private pendingRoom: Promise<VoiceRoomAdapter<R>> | null = null;
  private authorizationDenied: ((error: Error) => boolean) | null = null;
  private generation = 0;
  private disposed = false;
  private suspended = false;
  private suspensionReasons = new Set<"browser" | "realtime">();
  private retries = 0;
  private abort: AbortController | null = null;
  private cancelRetry: (() => void) | null = null;
  private teardown: Promise<void> = Promise.resolve();
  private detachListeners: (() => void) | null = null;
  private controls: QueuedControl<R>[] = [];
  private drainingGeneration: number | null = null;
  private runningControl: QueuedControl<R> | null = null;
  /** Tracks whose device went away; LiveKit mutes them itself. */
  private readonly endedTracks = new WeakSet<LocalTrack>();
  private localVideoActive = false;
  private retainedTracks: RetainedTrack[] = [];
  private heldTarget: VoiceTarget | null = null;
  private cancelHold: (() => void) | null = null;
  private state: VoiceSessionState = { target: null, connected: false, muted: true, busy: false, reconnecting: false, error: null };

  /** Diagnostic trail for unexplained media drops; read it in the browser console. */
  private log(event: string, detail: Record<string, unknown> = {}): void {
    // Stringified so the detail stays readable when the console collapses objects.
    console.info(`[voice] ${event}`, JSON.stringify({
      at: new Date().toISOString(), target: this.target ? `${this.target.kind}:${this.target.id}` : null,
      key: voiceTargetKey(this.target), generation: this.generation, cameraOrScreenLive: this.localVideoActive, ...detail,
    }));
  }

  isProximityTarget(): boolean { return this.target?.kind === "proximity"; }

  constructor(private readonly dependencies: VoiceSessionDependencies<R>, private readonly listener: VoiceSessionListener<R>) {
    this.state.muted = dependencies.initialMuted ?? true;
    this.teardown = dependencies.previousTeardown ?? Promise.resolve();
  }

  /** `holdMedia: false` is an explicit leave; a null target is otherwise treated as transient and held briefly. */
  setTarget(target: VoiceTarget | null, options: { holdMedia?: boolean } = {}): void {
    if (this.disposed || voiceTargetKey(this.target) === voiceTargetKey(target)) return;
    const keepMedia = this.transitionKeepsMedia(target, options.holdMedia ?? true);
    this.log("target change", { next: target ? `${target.kind}:${target.id}` : null, keepMedia });
    this.invalidate(keepMedia, target ? "target-changed" : "left");
    this.updateHold(target, keepMedia);
    this.target = target;
    this.retries = 0;
    this.publish({ target, error: null, reconnecting: false });
    this.start();
  }
  leave(): void { this.setTarget(null, { holdMedia: false }); }
  suppressMedia(): void {
    if (this.disposed) return;
    this.publish({ muted: true });
    this.leave();
  }
  /** Held media survives only a move to the same audience; a null target keeps it on hold until the timer lapses. */
  private transitionKeepsMedia(next: VoiceTarget | null, holdMedia: boolean): boolean {
    const previous = this.target ?? this.heldTarget;
    return next ? keepsAudience(previous, next) : holdMedia && previous !== null;
  }
  private updateHold(next: VoiceTarget | null, keepMedia: boolean): void {
    this.cancelHold?.();
    this.cancelHold = null;
    const previous = this.target ?? this.heldTarget;
    this.heldTarget = next === null && keepMedia ? previous : null;
    if (!this.heldTarget || !this.retainedTracks.length) return;
    this.cancelHold = (this.dependencies.schedule ?? scheduleRetry)(() => {
      this.cancelHold = null;
      if (this.target || this.disposed) return;
      this.heldTarget = null;
      this.localVideoActive = false;
      this.discardRetainedMedia("left");
    }, VOICE_MEDIA_HOLD_MS);
  }
  dispose(): Promise<void> {
    if (this.disposed) return this.teardown;
    this.disposed = true;
    this.cancelHold?.();
    this.cancelHold = null;
    this.heldTarget = null;
    this.invalidate();
    this.target = null;
    this.publish({ target: null });
    return this.teardown;
  }
  suspend(reason: "browser" | "realtime" = "browser"): void {
    if (this.disposed) return;
    this.suspensionReasons.add(reason);
    this.log("suspend", { reason });
    if (this.suspended) return;
    this.suspended = true;
    // The audience is unchanged until resume proves otherwise, so keep captured tracks on hold.
    this.invalidate(true, "connection-lost");
  }
  resume(target: VoiceTarget | null, reason: "browser" | "realtime" = "browser"): void {
    if (this.disposed) return;
    if (!this.suspensionReasons.delete(reason)) return;
    if (this.suspensionReasons.size) return;
    this.log("resume", { reason });
    this.suspended = false;
    this.revalidate(target);
  }
  private revalidate(target: VoiceTarget | null): void {
    const keepMedia = this.transitionKeepsMedia(target, true);
    this.invalidate(keepMedia, target ? "target-changed" : "left");
    this.updateHold(target, keepMedia);
    this.target = target;
    this.retries = 0;
    this.publish({ target, error: null, reconnecting: false });
    this.start();
  }
  reconnect(): void {
    if (!this.target || this.disposed || this.suspended) return;
    this.revalidate(this.target);
  }

  /** The person belongs here again after being away: a ticket refused meanwhile must not end voice for good. */
  recover(): void {
    if (!this.state.connected && !this.state.busy) this.reconnect();
  }

  /** The network is back or the tab is looked at again: do not wait for the next scheduled attempt. */
  retryNow(): void {
    if (!this.cancelRetry || this.disposed || this.suspended) return;
    this.cancelRetry();
    this.cancelRetry = null;
    this.start();
  }

  private publish(update: Partial<VoiceSessionState>): void {
    this.state = { ...this.state, ...update };
    this.listener.stateChanged({ ...this.state });
  }
  private current(generation: number, room: R | null): boolean {
    return !this.disposed && !this.suspended && generation === this.generation && room === this.room;
  }
  /** `preserveMedia` holds captured camera/screen tracks for republish; only pass it when the audience is unchanged. */
  private invalidate(preserveMedia = false, reason: VoiceMediaStopReason = "left"): void {
    this.generation++;
    this.abort?.abort();
    this.abort = null;
    this.cancelRetry?.();
    this.cancelRetry = null;
    this.detachListeners?.();
    this.detachListeners = null;
    const pendingRoom = this.pendingRoom;
    this.pendingRoom = null;
    if (pendingRoom) this.settleTeardown(pendingRoom.then(adapter => adapter.room.disconnect()));
    const room = this.room;
    this.room = null;
    let retainedNoticeSent = false;
    if (this.controls.length) this.log("dropping queued media controls", { count: this.controls.length });
    this.controls.splice(0).forEach(control => control.finish());
    this.listener.roomChanged?.(null, null);
    this.publish({ connected: false, busy: false });
    if (room && preserveMedia && room.localParticipant.audioTrackPublications && room.localParticipant.videoTrackPublications
      && room.localParticipant.publishTrack && room.localParticipant.unpublishTrack) {
      this.retainedTracks = this.retainedTracks.filter(({ track }) => track.mediaStreamTrack.readyState === "live");
      const publications = [...room.localParticipant.audioTrackPublications.values(), ...room.localParticipant.videoTrackPublications.values()];
      const retained = new Map(this.retainedTracks.map(item => [item.track, item]));
      for (const publication of publications) if (publication.track && !publication.isMuted
        && RETAINABLE_TRACK_SOURCES.includes(String(publication.source))) {
        retained.set(publication.track, { track: publication.track, ...(publication.options ? { options: publication.options } : {}) });
      }
      this.retainedTracks = [...retained.values()];
      const tracks = this.retainedTracks.map(({ track }) => track);
      this.settleTeardown(Promise.all(tracks.map(track => room.localParticipant.unpublishTrack!(track, false)))
        .then(() => room.disconnect(false)));
      this.localVideoActive = this.retainedTracks.some(({ track }) => track.kind === "video");
    } else {
      if (room) {
        if (this.localVideoActive || room.localParticipant.isCameraEnabled || room.localParticipant.isScreenShareEnabled) {
          this.listener.mediaStopped?.(reason);
          retainedNoticeSent = true;
        }
        this.localVideoActive = false;
        this.disconnect(room);
      }
      if (!preserveMedia) {
        if (!retainedNoticeSent && this.hasLiveRetainedVideo()) this.listener.mediaStopped?.(reason);
        this.stopRetainedTracks();
      }
    }
  }
  private disconnect(room: R): void {
    // Start immediately to cancel pending connect, but join waits for teardown.
    this.settleTeardown(room.disconnect());
  }
  private settleTeardown(disconnect: Promise<void>): void {
    const generation = this.generation;
    this.teardown = Promise.allSettled([this.teardown, disconnect]).then(results => {
      const failure = results.find(result => result.status === "rejected");
      if (failure?.status !== "rejected" || !this.current(generation, null)) return;
      const error = failure.reason instanceof Error ? failure.reason : new Error(VOICE_CONNECTION_ERROR_LABEL);
      if (this.target) console.warn(error);
      else this.publish({ error, busy: false });
    });
  }
  private start(): void {
    if (!this.target || this.suspended || this.disposed) return;
    const generation = this.generation;
    const target = this.target;
    this.publish({ busy: true });
    void this.join(generation, target);
  }
  private async join(generation: number, target: VoiceTarget): Promise<void> {
    let room: R | null = null;
    try {
      await this.teardown;
      if (!this.current(generation, null)) return;
      const abort = new AbortController();
      this.abort = abort;
      const token = await this.dependencies.fetchToken(target, abort.signal);
      if (!this.current(generation, null)) return;
      if (!token) {
        this.discardRetainedMedia("unavailable");
        this.localVideoActive = false;
        this.publish({ muted: true, busy: false, reconnecting: false });
        return;
      }
      const pendingRoom = this.dependencies.createRoom();
      this.pendingRoom = pendingRoom;
      const adapter = await pendingRoom;
      if (!this.current(generation, null)) return;
      this.pendingRoom = null;
      room = adapter.room;
      this.room = room;
      this.authorizationDenied = adapter.authorizationDenied;
      this.bindRoom(adapter, generation, target);
      this.listener.roomChanged?.(room, target);
      await room.connect(token.url, token.token, { autoSubscribe: false });
      if (!this.current(generation, room)) return;
      this.subscribeRemoteTracks(room);
      let mediaError: Error | null = null;
      if (this.retainedTracks.length) await this.restoreRetainedTracks(room, generation);
      else mediaError = await this.resetMedia(room, generation);
      if (!this.current(generation, room)) return;
      this.listener.localTracksChanged?.(room);
      this.retries = 0;
      this.listener.speakersChanged?.(room);
      this.listener.participantsChanged?.(room);
      this.publish({ connected: true, busy: false, reconnecting: false, error: mediaError });
      void this.drainControls();
    } catch (cause) {
      if (!this.current(generation, room)) return;
      this.pendingRoom = null;
      // Cancelled/CLIENT_INITIATED on the current generation is a real failure.
      const error = cause instanceof Error ? cause : new Error(VOICE_CONNECTION_ERROR_LABEL);
      this.log("join failed", { message: error.message, retries: this.retries });
      this.fail(error);
    }
  }
  /** With `autoSubscribe: false`, tracks published before this client joined raise no TrackPublished, so subscribe to them explicitly. */
  private subscribeRemoteTracks(room: R): void {
    for (const participant of room.remoteParticipants?.values() ?? [])
      for (const publication of [...participant.audioTrackPublications.values(), ...(this.dependencies.subscribeToVideo ? participant.videoTrackPublications.values() : [])])
        if (!publication.isDesired) publication.setSubscribed(true);
  }
  private async restoreRetainedTracks(room: R, generation: number): Promise<void> {
    const tracks = this.retainedTracks.filter(({ track }) => track.mediaStreamTrack.readyState === "live");
    this.retainedTracks = [];
    try {
      for (const { track, options } of tracks) {
        if (!this.current(generation, room)) { track.stop(); continue; }
        await room.localParticipant.publishTrack!(track, options);
      }
    } catch (cause) {
      tracks.forEach(({ track }) => track.stop());
      this.localVideoActive = false;
      this.publish({ muted: true });
      this.listener.mediaStopped?.("connection-lost");
      throw cause;
    }
  }
  // A track the user switched off is already ended, so it must not be announced as "stopped".
  private hasLiveRetainedVideo(): boolean {
    return this.retainedTracks.some(({ track }) => track.kind === "video" && track.mediaStreamTrack.readyState === "live");
  }
  private discardRetainedMedia(reason: VoiceMediaStopReason): void {
    const hadVideo = this.hasLiveRetainedVideo();
    this.stopRetainedTracks();
    if (hadVideo) this.listener.mediaStopped?.(reason);
  }
  private stopRetainedTracks(): void {
    this.retainedTracks.forEach(({ track }) => track.stop());
    this.retainedTracks = [];
  }
  private async resetMedia(room: R, generation: number): Promise<Error | null> {
    // Joining voice is receive-only by default. A missing or denied microphone
    // permission must not prevent the participant from hearing the room.
    const muted = this.state.muted;
    let error: Error | null = null;
    this.publish({ muted, error: null });
    try {
      if (muted) await room.localParticipant.setMicrophoneEnabled(false);
      else await this.enableMicrophone(room);
    } catch (cause) {
      if (!this.current(generation, room)) return null;
      if (muted) throw cause;
      error = mediaControlError(cause, "microphone");
      this.publish({ muted: true });
    }
    if (!this.current(generation, room)) return null;
    await room.localParticipant.setCameraEnabled(false);
    if (!this.current(generation, room)) return null;
    await room.localParticipant.setScreenShareEnabled(false);
    return error;
  }
  private async enableMicrophone(room: R): Promise<void> {
    const fallback = await enableDevice("microphone", device => room.localParticipant.setMicrophoneEnabled(true, { ...VOICE_AUDIO_CAPTURE_OPTIONS, ...device }));
    if (fallback && this.current(this.generation, room)) this.listener.notice?.(fallback);
  }
  private fail(error: Error): void {
    // The target is unchanged, so the audience is too: hold captured media for the recovery join.
    this.invalidate(true, "connection-lost");
    if (isVoiceAuthorizationDenied(error) || this.authorizationDenied?.(error)) {
      this.discardRetainedMedia("connection-lost");
      // Nobody can hear this person from here on, so the microphone must not look switched on.
      this.publish({ error, busy: false, reconnecting: false, ...(isVoiceSignInEnded(error) ? { muted: true } : {}) }); return;
    }
    if (this.retries >= VOICE_MEDIA_RELEASE_ATTEMPTS) this.discardRetainedMedia("connection-lost");
    this.publish({ error: null, busy: true, reconnecting: true });
    const jitter = 1 + ((this.dependencies.random ?? Math.random)() * 2 - 1) * VOICE_RETRY_JITTER_RATIO;
    const delayMs = Math.min(VOICE_RETRY_BASE_MS * VOICE_RETRY_MULTIPLIER ** this.retries, VOICE_RETRY_MAX_DELAY_MS) * jitter;
    this.retries++;
    const generation = this.generation;
    this.cancelRetry = (this.dependencies.schedule ?? scheduleRetry)(() => {
      if (!this.current(generation, null)) return;
      this.cancelRetry = null;
      this.start();
    }, delayMs);
  }
  private bindRoom(adapter: VoiceRoomAdapter<R>, generation: number, target: VoiceTarget): void {
    const { room, events } = adapter;
    const removers: Array<() => void> = [];
    const bind = <E extends keyof RoomEventCallbacks>(event: E, callback: RoomEventCallbacks[E]) => {
      room.on(event, callback);
      removers.push(() => { room.off(event, callback); });
    };
    bind(events.Disconnected, reason => {
      if (!this.current(generation, room)) return;
      this.log("room disconnected", { reason, retries: this.retries });
      this.fail(adapter.disconnectError(reason));
    });
    bind(events.Reconnecting, () => { if (this.current(generation, room)) this.publish({ connected: false, busy: true, reconnecting: true }); });
    bind(events.Reconnected, () => {
      if (!this.current(generation, room)) return;
      this.publish({ connected: true, busy: false, reconnecting: false });
      this.subscribeRemoteTracks(room);
      this.listener.participantsChanged?.(room);
      void this.drainControls();
    });
    this.bindMediaEvents(bind, room, events, generation, target);
    this.detachListeners = () => removers.forEach(remove => remove());
  }
  private bindMediaEvents(bind: <E extends keyof RoomEventCallbacks>(event: E, callback: RoomEventCallbacks[E]) => void, room: R, events: typeof RoomEvent, generation: number, target: VoiceTarget): void {
    bind(events.ActiveSpeakersChanged, () => { if (this.current(generation, room)) this.listener.speakersChanged?.(room); });
    bind(events.LocalTrackPublished, publication => {
      if (!this.current(generation, room)) return;
      const track = publication.track;
      track?.on?.("ended" as TrackEvent.Ended, () => this.endedTracks.add(track));
      track?.on?.("restarted" as TrackEvent.Restarted, () => this.endedTracks.delete(track));
      if (String(publication.source) === VOICE_CAMERA_SOURCE || String(publication.source) === VOICE_SCREEN_SHARE_SOURCE) this.localVideoActive = true;
      this.listener.localTracksChanged?.(room, publication);
    });
    bind(events.LocalTrackUnpublished, publication => {
      if (!this.current(generation, room)) return;
      const track = publication.track;
      if (track && !publication.isMuted
        && RETAINABLE_TRACK_SOURCES.includes(String(publication.source))
        && track.mediaStreamTrack.readyState === "live") {
        this.retainedTracks = [...this.retainedTracks.filter(item => item.track !== track), {
          track, ...(publication.options ? { options: publication.options } : {}),
        }];
      }
      this.listener.localTracksChanged?.(room);
    });
    bind(events.TrackSubscribed, (track, publication, participant) => {
      if (this.current(generation, room)) {
        this.listener.trackSubscribed?.(room, track, publication, participant, target);
        this.listener.participantsChanged?.(room);
      }
    });
    bind(events.TrackUnsubscribed, (track, _publication, participant) => {
      if (this.current(generation, room)) {
        this.listener.trackUnsubscribed?.(room, track, participant);
        this.listener.participantsChanged?.(room);
      }
    });
    bind(events.TrackPublished, (publication) => {
      if (!this.current(generation, room)) return;
      if (publication.kind === "audio" || this.dependencies.subscribeToVideo) publication.setSubscribed(true);
      this.listener.participantsChanged?.(room);
    });
    for (const event of [events.ParticipantConnected, events.ParticipantDisconnected, events.TrackUnpublished]) {
      bind(event, () => {
        if (!this.current(generation, room)) return;
        this.subscribeRemoteTracks(room);
        this.listener.participantsChanged?.(room);
      });
    }
    const muteChanged = () => {
      this.listener.participantsChanged?.(room);
      this.listener.localTracksChanged?.(room);
    };
    bind(events.TrackMuted, (publication, participant) => {
      if (!this.current(generation, room)) return;
      if ((participant as unknown) === room.localParticipant) this.localTrackMuted(publication as LocalTrackPublication);
      muteChanged();
    });
    bind(events.TrackUnmuted, () => { if (this.current(generation, room)) muteChanged(); });
  }
  /** LiveKit switched off something the person had on: a colleague's moderation, or a device that went away. */
  private localTrackMuted(publication: LocalTrackPublication): void {
    const source = String(publication.source) as MediaControlSource;
    const own = this.runningControl;
    if (own && (source === VOICE_MICROPHONE_SOURCE ? own.muted === true : own.source === source)) return;
    if (!(source in MUTED_BY_COLLEAGUE_LABELS) || (source === VOICE_MICROPHONE_SOURCE && this.state.muted)) return;
    if (source === VOICE_MICROPHONE_SOURCE) this.publish({ muted: true });
    const labels = publication.track && this.endedTracks.has(publication.track) ? DEVICE_STOPPED_LABELS : MUTED_BY_COLLEAGUE_LABELS;
    this.listener.notice?.(labels[source]);
  }
  control(run: (room: R) => Promise<unknown>, source?: MediaControlSource): Promise<void> {
    return this.enqueueControl(run, undefined, source);
  }
  private enqueueControl(run: (room: R) => Promise<unknown>, muted?: boolean, source?: MediaControlSource): Promise<void> {
    if (!this.target || this.suspended || this.disposed) return Promise.resolve();
    return new Promise(resolve => {
      this.controls.push({ generation: this.generation, run, finish: resolve, muted, source });
      void this.drainControls();
    });
  }
  setMuted(muted: boolean): Promise<void> {
    return this.enqueueControl(room => muted ? room.localParticipant.setMicrophoneEnabled(false) : this.enableMicrophone(room), muted, VOICE_MICROPHONE_SOURCE);
  }
  private async drainControls(): Promise<void> {
    const generation = this.generation;
    if (this.drainingGeneration === generation) return;
    this.drainingGeneration = generation;
    try { await this.runControls(generation); }
    finally {
      // A browser permission prompt in an old room may remain pending after
      // disconnect. It must neither block nor unlock the new room's controls.
      if (this.drainingGeneration === generation) {
        this.drainingGeneration = null;
        if (this.controls.length && this.state.connected) void this.drainControls();
      }
    }
  }
  private async runControls(generation: number): Promise<void> {
    while (generation === this.generation && this.state.connected && this.room && this.controls.length) {
      await this.executeControl(this.controls.shift()!, this.room);
    }
  }
  private async executeControl(control: QueuedControl<R>, room: R): Promise<void> {
    this.runningControl = control;
    try {
      await control.run(room);
      if (!this.current(control.generation, room)) return;
      this.publish({ error: null, ...(control.muted !== undefined ? { muted: control.muted } : {}) });
      this.localVideoActive = Boolean(room.localParticipant.isCameraEnabled || room.localParticipant.isScreenShareEnabled);
      this.listener.localTracksChanged?.(room);
    } catch (cause) {
      this.log("media control failed", { source: control.source, stale: !this.current(control.generation, room), cause: cause instanceof Error ? `${cause.name}: ${cause.message}` : String(cause) });
      if (this.current(control.generation, room)) this.publish({ ...(control.muted === false ? { muted: true } : {}), error: mediaControlError(cause, control.source) });
    } finally {
      if (this.runningControl === control) this.runningControl = null;
      control.finish();
    }
  }
}
