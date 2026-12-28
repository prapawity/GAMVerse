import { enableForCall } from "./captureForCall";
import { enableDevice } from "./deviceFallback";
import { mediaControlError, voiceConnectionError, type MediaControlSource } from "./mediaControlError";
import type { RoomEvent, LocalTrack, LocalTrackPublication, RoomEventCallbacks, TrackEvent } from "livekit-client";
import { isVoiceAuthorizationDenied, isVoiceSignInEnded } from "./voiceToken";
import { isStillCaptured, type RetainedTrack } from "./retainedTrack";
import { keepsAudience, voiceTargetKey, type VoiceTarget } from "./voiceTarget";
import { VoicePathTrust } from "./voicePath";
import { retainable, RETAINABLE_TRACK_SOURCES, SOURCES_WITHOUT_SCREEN, VOICE_MICROPHONE_SOURCE } from "./voiceMediaTracks";
import { VoiceTries } from "./voiceProblem";
import { browserTimer, leftInTime, VOICE_CONNECT_LIMITS, VOICE_FAILURE_REASON_LIMIT_MS, VOICE_MEDIA_RELEASE_ATTEMPTS, VOICE_REPAIR_SPREAD_MS, voiceRetryDelayMs, voiceTicketLimitMs, type Schedule } from "./voiceRetry";
import { VoiceRoomLine } from "./voiceRoomLine";
import type { VoiceRoom, VoiceRoomAdapter, VoiceSessionDependencies, VoiceSessionListener, VoiceSessionState } from "./voiceRoomTypes";
import { DEVICE_STOPPED_LABELS, MUTED_BY_COLLEAGUE_LABELS, type VoiceMediaStopReason } from "./voiceSessionNotices";

/** How long captured camera/screen waits for the same audience to return after the target goes null. */
export const VOICE_MEDIA_HOLD_MS = 30_000;
export const VOICE_AUDIO_CAPTURE_OPTIONS = { autoGainControl: true, echoCancellation: true, noiseSuppression: true, voiceIsolation: true };

type QueuedControl<R> = { generation: number; run: (room: R, signal: AbortSignal) => Promise<unknown>; finish: () => void; source?: MediaControlSource };

export class VoiceRoomSession<R extends VoiceRoom = VoiceRoom> {
  private target: VoiceTarget | null = null;
  private room: R | null = null;
  private pendingRoom: Promise<VoiceRoomAdapter<R>> | null = null;
  private adapter: VoiceRoomAdapter<R> | null = null;
  private line: VoiceRoomLine | null = null;
  private readonly tries = new VoiceTries();
  private readonly pathTrust = new VoicePathTrust();
  private readonly schedule: Schedule;
  /** What this session keeps on the way to the next room, and stops when it is left for good. */
  private readonly ownSources: readonly string[];
  private generation = 0;
  private disposed = false;
  private releaseSessionAccess: (() => void) | null = null;
  private suspended = false;
  private suspensionReasons = new Set<"browser" | "realtime" | "signIn">();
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
  /** Counts how often the microphone was switched off, so that switching it on, which takes a while, can be overruled. */
  private muteRequests = 0;
  private retainedTracks: RetainedTrack[] = [];
  private heldTarget: VoiceTarget | null = null;
  private cancelHold: (() => void) | null = null;
  private state: VoiceSessionState = { target: null, connected: false, muted: true, busy: false, reconnecting: false, problem: null, error: null };

  /** Diagnostic trail for unexplained media drops; read it in the browser console. */
  private log(event: string, detail: Record<string, unknown> = {}): void {
    // Stringified so the detail stays readable when the console collapses objects.
    console.info(`[voice] ${event}`, JSON.stringify({
      at: new Date().toISOString(), target: this.target ? `${this.target.kind}:${this.target.id}` : null,
      key: voiceTargetKey(this.target), generation: this.generation, cameraOrScreenLive: this.localVideoActive, ...detail,
    }));
  }

  isProximityTarget(): boolean { return this.target?.kind === "proximity"; }
  /** The person wants to be heard here, whether or not sound gets through at the moment. */
  get microphoneWanted(): boolean { return !this.state.muted; }
  /** Sound gets through at this moment. */
  get heard(): boolean { return this.state.connected; }

  constructor(private readonly dependencies: VoiceSessionDependencies<R>, private readonly listener: VoiceSessionListener<R>) {
    this.schedule = dependencies.schedule ?? browserTimer;
    this.ownSources = dependencies.screenElsewhere ? SOURCES_WITHOUT_SCREEN : RETAINABLE_TRACK_SOURCES;
    this.state.muted = dependencies.initialMuted ?? true;
    this.teardown = dependencies.previousTeardown ?? Promise.resolve();
    this.releaseSessionAccess = dependencies.sessionAccess?.subscribe(allowed => {
      if (!allowed) {
        this.forgetMicrophone();
        this.suspend("signIn", false);
      } else this.resume(this.target, "signIn");
    }) ?? null;
  }

  /**
   * `holdMedia: false` is an explicit leave; a null target is otherwise treated as transient and held briefly.
   * `sameConversation`: the same people in the same place under a new name, after a restart of the office.
   */
  setTarget(target: VoiceTarget | null, options: { holdMedia?: boolean; sameConversation?: boolean } = {}): void {
    if (this.disposed || voiceTargetKey(this.target) === voiceTargetKey(target)) return;
    const keepMedia = Boolean(options.sameConversation && target) || this.transitionKeepsMedia(target, options.holdMedia ?? true);
    this.log("target change", { next: target ? `${target.kind}:${target.id}` : null, keepMedia });
    this.invalidate(keepMedia, target ? "target-changed" : "left");
    this.updateHold(target, keepMedia);
    this.target = target;
    this.retries = 0;
    this.publish({ target, error: null, reconnecting: false, problem: null });
    this.start();
  }
  leave(): void { this.setTarget(null, { holdMedia: false }); }
  suppressMedia(): void {
    if (this.disposed) return;
    this.forgetMicrophone();
    if (this.target) { this.leave(); return; }
    // Already on the way out: what waits for the same people to return must not come back by itself.
    this.cancelHold?.();
    this.cancelHold = null;
    this.heldTarget = null;
    this.localVideoActive = false;
    this.discardRetainedMedia("left");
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
    this.cancelHold = this.schedule(() => {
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
    this.releaseSessionAccess?.();
    this.releaseSessionAccess = null;
    this.cancelHold?.();
    this.cancelHold = null;
    this.heldTarget = null;
    this.invalidate();
    this.target = null;
    this.publish({ target: null });
    return this.teardown;
  }
  /** keepMedia false: these people cannot come back to the same place, so camera, screen and microphone stop at once. */
  suspend(reason: "browser" | "realtime" | "signIn" = "browser", keepMedia = true): void {
    if (this.disposed) return;
    this.suspensionReasons.add(reason);
    this.log("suspend", { reason });
    if (!this.suspended) {
      this.suspended = true;
      // The audience is unchanged until resume proves otherwise, so keep captured tracks on hold.
      this.invalidate(true, "connection-lost");
    }
    if (keepMedia) return;
    this.localVideoActive = false;
    this.discardRetainedMedia("connection-lost");
  }
  resume(target: VoiceTarget | null, reason: "browser" | "realtime" | "signIn" = "browser"): void {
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
    this.publish({ target, error: null, reconnecting: false, problem: null });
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
  private random(): number { return (this.dependencies.random ?? Math.random)(); }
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
    this.line?.close();
    this.line = null;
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
      this.retainedTracks = this.retainedTracks.filter(isStillCaptured);
      const publications = [...room.localParticipant.audioTrackPublications.values(), ...room.localParticipant.videoTrackPublications.values()];
      const retained = new Map(this.retainedTracks.map(item => [item.track, item]));
      for (const publication of publications) {
        const item = retainable(publication, this.state.muted, this.ownSources);
        if (item) retained.set(item.track, item);
        // Switched off while it was still being published.
        else if (this.state.muted && String(publication.source) === VOICE_MICROPHONE_SOURCE) publication.track?.stop();
      }
      this.retainedTracks = [...retained.values()];
      // Leaving takes the tracks out of the room without stopping them. Taking them out one by one first would wait for
      // an answer of the voice server, on a dead line for 15 seconds, and the library would bring the old room back meanwhile.
      this.settleTeardown(room.disconnect(false));
      this.localVideoActive = this.retainedTracks.some(({ track }) => track.kind === "video");
    } else {
      if (room) {
        if (this.localVideoActive || this.sendsVideo(room)) {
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
    if (!this.dependencies.screenElsewhere) { this.settleTeardown(room.disconnect()); return; }
    for (const publications of [room.localParticipant.audioTrackPublications, room.localParticipant.videoTrackPublications])
      for (const { source, track } of publications?.values() ?? []) if (this.ownSources.includes(String(source))) track?.stop();
    this.settleTeardown(room.disconnect(false));
  }
  private sendsVideo(room: R): boolean {
    return Boolean(room.localParticipant.isCameraEnabled || (!this.dependencies.screenElsewhere && room.localParticipant.isScreenShareEnabled));
  }
  private settleTeardown(disconnect: Promise<void>): void {
    const generation = this.generation;
    this.teardown = Promise.allSettled([this.teardown, leftInTime(disconnect)]).then(results => {
      const failure = results.find(result => result.status === "rejected");
      if (failure?.status !== "rejected" || !this.current(generation, null)) return;
      if (this.target) console.warn(failure.reason);
      else this.publish({ error: voiceConnectionError(failure.reason), busy: false });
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
      this.tries.reached("ticket");
      const cancelLimit = this.schedule(() => abort.abort(), voiceTicketLimitMs(this.retries));
      const token = await this.dependencies.fetchToken(target, abort.signal).finally(cancelLimit);
      if (!this.current(generation, null)) return;
      if (!token) {
        this.discardRetainedMedia("unavailable");
        this.localVideoActive = false;
        this.publish({ muted: true, busy: false, reconnecting: false });
        return;
      }
      const pendingRoom = this.dependencies.createRoom(this.tries.needsEveryServer);
      this.pendingRoom = pendingRoom;
      const adapter = await pendingRoom;
      if (!this.current(generation, null)) return;
      this.pendingRoom = null;
      room = adapter.room;
      this.room = room;
      this.adapter = adapter;
      this.tries.reached("server");
      this.bindRoom(adapter, generation, target);
      this.listener.roomChanged?.(room, target);
      await room.connect(token.url, token.token, { autoSubscribe: false, ...VOICE_CONNECT_LIMITS });
      if (!this.current(generation, room)) return;
      this.subscribeRemoteTracks(room);
      const mediaError = this.retainedTracks.length ? await this.restoreRetainedTracks(room, generation) : await this.resetMedia(room, generation);
      if (!this.current(generation, room)) return;
      this.listener.localTracksChanged?.(room);
      this.listener.speakersChanged?.(room);
      this.listener.participantsChanged?.(room);
      this.tries.reached("joined");
      this.publish({ error: mediaError });
      this.line?.joined();
    } catch (cause) {
      if (!this.current(generation, room)) return;
      this.pendingRoom = null;
      // Cancelled/CLIENT_INITIATED on the current generation is a real failure.
      const error = cause instanceof Error ? cause : voiceConnectionError(cause);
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
  private async restoreRetainedTracks(room: R, generation: number): Promise<Error | null> {
    const tracks = this.retainedTracks.filter(isStillCaptured);
    this.retainedTracks = [];
    try {
      for (const { track, source, options } of tracks) {
        const microphone = source === VOICE_MICROPHONE_SOURCE;
        if (!this.current(generation, room) || (microphone && this.state.muted)) { track.stop(); continue; }
        const publish = () => room.localParticipant.publishTrack!(track, options);
        await (microphone ? this.publishMicrophone(room, publish) : publish());
      }
    } catch (cause) {
      tracks.forEach(({ track }) => track.stop());
      this.localVideoActive = false;
      this.publish({ muted: true });
      this.listener.mediaStopped?.("connection-lost");
      throw cause;
    }
    // Only the camera could be kept, or the microphone died on the way: it must not look on while nothing is sent.
    return tracks.some(({ source }) => source === VOICE_MICROPHONE_SOURCE) || this.state.muted ? null : this.resetMicrophone(room, generation);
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
    const error = await this.resetMicrophone(room, generation);
    if (!this.current(generation, room)) return null;
    await room.localParticipant.setCameraEnabled(false);
    if (!this.current(generation, room)) return null;
    await room.localParticipant.setScreenShareEnabled(false);
    return error;
  }
  private async resetMicrophone(room: R, generation: number): Promise<Error | null> {
    // Joining voice is receive-only by default. A missing or denied microphone
    // permission must not prevent the participant from hearing the room.
    const muted = this.state.muted;
    let error: Error | null = null;
    this.publish({ muted, error: null });
    try {
      if (muted) await room.localParticipant.setMicrophoneEnabled(false);
      else await this.enableMicrophone(room, generation);
    } catch (cause) {
      if (!this.current(generation, room)) return null;
      if (muted) throw cause;
      error = mediaControlError(cause, "microphone");
      this.publish({ muted: true });
    }
    return error;
  }
  private async enableMicrophone(room: R, generation: number): Promise<void> {
    let fallback: string | null = null;
    const stillWanted = await this.publishMicrophone(room, async () => {
      const participant = room.localParticipant, signal = this.abort?.signal;
      fallback = await enableDevice("microphone", device => {
        const audio = { ...VOICE_AUDIO_CAPTURE_OPTIONS, ...device };
        return enableForCall(participant, "microphone", signal, {
          capture: () => participant.createTracks?.({ audio }),
          enable: () => participant.setMicrophoneEnabled(true, audio),
        });
      });
    });
    if (!stillWanted || !this.current(generation, room)) return;
    this.publish({ muted: false });
    if (fallback) this.listener.notice?.(fallback);
  }
  /** Returns false when the person switched the microphone off while it was being published; it is off again then. */
  private async publishMicrophone(room: R, publish: () => Promise<unknown>): Promise<boolean> {
    const { muteRequests } = this;
    await publish();
    if (muteRequests === this.muteRequests) return true;
    await room.localParticipant.setMicrophoneEnabled(false);
    return false;
  }
  /** Whatever comes back later comes back with the microphone off. */
  private forgetMicrophone(): void {
    this.muteRequests++;
    const queued = this.controls.filter(control => control.source === VOICE_MICROPHONE_SOURCE);
    this.controls = this.controls.filter(control => control.source !== VOICE_MICROPHONE_SOURCE);
    queued.forEach(control => control.finish());
    for (const { track, source } of this.retainedTracks) if (source === VOICE_MICROPHONE_SOURCE) {
      // LiveKit publishes the same track again while it reconnects a room, so there it is only silenced.
      if (this.room) void track.mute();
      else track.stop();
    }
    this.retainedTracks = this.retainedTracks.filter(({ source }) => source !== VOICE_MICROPHONE_SOURCE);
    this.publish({ muted: true });
  }
  private fail(error: Error, firstDelayMs?: number): void {
    // The target is unchanged, so the audience is too: hold captured media for the recovery join.
    this.invalidate(true, "connection-lost");
    if (isVoiceAuthorizationDenied(error) || this.adapter?.authorizationDenied(error)) {
      this.discardRetainedMedia("connection-lost");
      // Nobody can hear this person from here on, so the microphone must not look switched on.
      this.publish({ error: voiceConnectionError(error), busy: false, reconnecting: false, problem: null, ...(isVoiceSignInEnded(error) ? { muted: true } : {}) }); return;
    }
    if (this.retries >= VOICE_MEDIA_RELEASE_ATTEMPTS) this.discardRetainedMedia("connection-lost");
    const problem = this.tries.failed(this.adapter?.pathTimedOut?.(error) ?? false);
    this.publish({ error: null, busy: true, reconnecting: true, problem });
    const waitMs = this.retries === 0 && firstDelayMs !== undefined ? firstDelayMs : voiceRetryDelayMs(this.retries, this.random(), problem);
    this.retries++;
    const generation = this.generation;
    this.cancelRetry = this.schedule(() => {
      if (!this.current(generation, null)) return;
      this.cancelRetry = null;
      this.start();
    }, waitMs);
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
      const fail = () => { if (this.current(generation, room)) this.fail(adapter.disconnectError(reason)); };
      // While joining, `connect` itself rejects in a moment, and only it says why.
      if (this.tries.joined) fail(); else this.schedule(fail, VOICE_FAILURE_REASON_LIMIT_MS);
    });
    bind(events.SignalConnected, () => { if (this.current(generation, room)) this.tries.reached("path"); });
    this.line = new VoiceRoomLine(room, events, adapter.path, {
      works: works => { if (this.current(generation, room)) this.lineWorks(room, works); },
      steady: () => {
        if (!this.current(generation, room)) return;
        this.retries = 0;
        adapter.witness?.proven();
      },
      lost: () => {
        if (!this.current(generation, room)) return;
        this.log("line lost, joining again");
        adapter.witness?.lost();
        this.fail(new Error("Nothing arrives from the voice server any more."), this.random() * VOICE_REPAIR_SPREAD_MS);
      },
    }, this.schedule, this.pathTrust, this.retries > 0);
    this.bindMediaEvents(bind, room, events, generation, target);
    this.detachListeners = () => removers.forEach(remove => remove());
  }
  private lineWorks(room: R, works: boolean): void {
    this.log(works ? "line works" : "line does not work");
    this.publish({ connected: works, busy: !works, reconnecting: !works, ...(works ? { problem: null } : {}) });
    if (!works) return;
    this.subscribeRemoteTracks(room);
    this.listener.participantsChanged?.(room);
    void this.drainControls();
  }
  private bindMediaEvents(bind: <E extends keyof RoomEventCallbacks>(event: E, callback: RoomEventCallbacks[E]) => void, room: R, events: typeof RoomEvent, generation: number, target: VoiceTarget): void {
    bind(events.ActiveSpeakersChanged, () => { if (this.current(generation, room)) this.listener.speakersChanged?.(room); });
    bind(events.LocalTrackPublished, publication => {
      if (!this.current(generation, room)) return;
      const track = publication.track;
      track?.on?.("ended" as TrackEvent.Ended, () => this.endedTracks.add(track));
      track?.on?.("restarted" as TrackEvent.Restarted, () => this.endedTracks.delete(track));
      if (track?.kind === "video" && this.ownSources.includes(String(publication.source))) this.localVideoActive = true;
      this.listener.localTracksChanged?.(room, publication);
    });
    bind(events.LocalTrackUnpublished, publication => {
      if (!this.current(generation, room)) return;
      const item = retainable(publication, this.state.muted, this.ownSources);
      if (item && isStillCaptured(item)) this.retainedTracks = [...this.retainedTracks.filter(({ track }) => track !== item.track), item];
      // Ended by the person or by the browser's own button: that is no news when the room is left later.
      this.localVideoActive = this.sendsVideo(room);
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
    // The person's own click: "off" is noted before the microphone goes off, the others are still running.
    if (source === VOICE_MICROPHONE_SOURCE ? this.state.muted : this.runningControl?.source === source) return;
    if (!(source in MUTED_BY_COLLEAGUE_LABELS)) return;
    if (source === VOICE_MICROPHONE_SOURCE) this.publish({ muted: true });
    const stopped = publication.track && this.endedTracks.has(publication.track) ? source : undefined;
    this.listener.notice?.((stopped ? DEVICE_STOPPED_LABELS : MUTED_BY_COLLEAGUE_LABELS)[source], stopped);
  }
  control(run: (room: R, signal: AbortSignal) => Promise<unknown>, source?: MediaControlSource): Promise<void> {
    if (!this.target || this.suspended || this.disposed) return Promise.resolve();
    return new Promise(resolve => {
      this.controls.push({ generation: this.generation, run, finish: resolve, source });
      void this.drainControls();
    });
  }
  /** "Off" counts at once, also while voice is away or another control is busy. "On" counts once it has worked. */
  setMuted(muted: boolean): Promise<void> {
    return muted ? this.mute() : this.control(room => this.enableMicrophone(room, this.generation), VOICE_MICROPHONE_SOURCE);
  }
  /** The microphone was on in this very conversation before the office line was lost, and only the loss has switched it off. */
  restoreMicrophone(): void {
    if (this.suspensionReasons.has("signIn")) return;
    if (this.room) void this.setMuted(false);
    else if (this.target) this.publish({ muted: false });
  }
  private async mute(): Promise<void> {
    this.forgetMicrophone();
    const { room, generation } = this;
    if (!room) return;
    try {
      await room.localParticipant.setMicrophoneEnabled(false);
      if (!this.current(generation, room)) return;
      this.publish({ error: null });
      this.listener.localTracksChanged?.(room);
    } catch (cause) {
      if (this.current(generation, room)) this.publish({ muted: false, error: mediaControlError(cause, VOICE_MICROPHONE_SOURCE) });
    }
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
      if (!this.abort) return;
      await control.run(room, this.abort.signal);
      if (!this.current(control.generation, room)) return;
      this.publish({ error: null });
      this.localVideoActive = this.sendsVideo(room);
      this.listener.localTracksChanged?.(room);
    } catch (cause) {
      this.log("media control failed", { source: control.source, stale: !this.current(control.generation, room), cause: cause instanceof Error ? `${cause.name}: ${cause.message}` : String(cause) });
      if (this.current(control.generation, room)) this.publish({ ...(control.source === VOICE_MICROPHONE_SOURCE ? { muted: true } : {}), error: mediaControlError(cause, control.source) });
    } finally {
      if (this.runningControl === control) this.runningControl = null;
      control.finish();
    }
  }
}
