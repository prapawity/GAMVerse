import type { LocalAudioTrack, Room } from "livekit-client";
import type { MediaDeviceEntry } from "./mediaDevices";
import { DEFAULT_MEDIA_DEVICE_ID } from "./mediaDevicePreferences";
import { isPluggedIn, microphoneArrivals, namesHidden } from "./microphoneArrivals";
import { capturedTrack, type MicrophoneLevel } from "./microphoneLevel";
import { SilenceWatch } from "./silenceWatch";
import type { VoiceSessionState } from "./voiceRoomTypes";

/** How often a switched-on microphone is looked at. */
export const MICROPHONE_LOOK_MS = 250;
/** A new microphone is offered this long. */
export const FOUND_SHOWN_MS = 30_000;
/** A microphone that is on may be without a device this long, for example while the voice line changes to another one. */
export const NO_SOUND_SOURCE_MS = 2_000;

/** What is true about the person's own microphone now, as plain state for every screen. */
export interface MicrophoneFacts {
  /** The person has it on, and voice is connected. */
  readonly on: boolean;
  /** The person's mic belongs to a talk and is not off, also while the voice line is being repaired: nothing else may open it. */
  readonly held: boolean;
  /** A press would switch it on now: voice is connected, and the person may speak here. */
  readonly canTurnOn: boolean;
  /** The computer has taken it away, for example for a phone call. Nobody hears the person; it comes back by itself. */
  readonly interrupted: boolean;
  /** It is on and delivers nothing at all. */
  readonly silent: boolean;
  /** It went off by itself: the browser no longer allows it, or the device is gone. */
  readonly stopped: "blocked" | "gone" | null;
  /** A microphone that was plugged in and is not used. */
  readonly found: { readonly id: string; readonly name: string } | null;
  /** The person had it on, came to another group, and it is off there. */
  readonly offInNewGroup: boolean;
}
/** The mic that a talk has open. track null: it changes to another device at this moment. */
export interface MicrophoneInUse { readonly track: MediaStreamTrack | null }
export type MicrophoneSaying = "back";
export const NO_MICROPHONE_FACTS: MicrophoneFacts = { on: false, held: false, canTurnOn: false, interrupted: false, silent: false, stopped: null, found: null, offInNewGroup: false };

export interface MicrophoneCareDependencies {
  listDevices(): Promise<MediaDeviceEntry[]>;
  onDevicesChanged(listener: () => void): () => void;
  /** null: this browser does not tell. */
  permission(): Promise<PermissionState | null>;
  onPermissionChanged(listener: () => void): () => void;
  openLevel(track: MediaStreamTrack): MicrophoneLevel | null;
  savedMicrophone(): string;
  now(): number;
  every(run: () => void, ms: number): () => void;
}
type CareRoom = Pick<Room, "switchActiveDevice">;

/**
 * Watches the person's own microphone and says what is wrong with it. It never switches a microphone on:
 * it only goes back to the saved device while the microphone is on already.
 */
export class MicrophoneCare {
  private state = NO_MICROPHONE_FACTS;
  private readonly listeners = new Set<() => void>();
  /** null until the browser has answered once. */
  private devices: MediaDeviceEntry[] | null = null;
  private deviceReads = 0;
  private room: CareRoom | null = null;
  private track: LocalAudioTrack | null = null;
  private measured: { source: MediaStreamTrack; level: MicrophoneLevel | null } | null = null;
  private silence = new SilenceWatch();
  private stopLooking: (() => void) | null = null;
  private stopListening: (() => void) | null = null;
  private stopOffering: (() => void) | null = null;
  /** The person switched it on and has not switched it off again. */
  private wanted = false;
  private muted = true;
  private connected = false;
  private maySpeak = false;
  /** Since when it is on without any device behind it. */
  private emptySinceMs: number | null = null;
  /** The person has left a conversation, or was let into a new one, and has not arrived anywhere since. */
  private elsewhere = false;
  /** Told when what the others are shown about this microphone is no longer right. */
  onDeliveryChanged: () => void = () => {};
  /** It is shown as on, but no device is behind it. The voice session has to switch it off. */
  onNothingSent: () => void = () => {};
  /** Something good that happened by itself. */
  onSaid: (saying: MicrophoneSaying) => void = () => {};

  constructor(private readonly dependencies: MicrophoneCareDependencies) {}

  readonly facts = (): MicrophoneFacts => this.state;
  /** null: my mic is off, or I am in no talk. While the line is being repaired it stays with the talk. */
  readonly inUse = (): MicrophoneInUse | null => {
    if (!this.state.held) return null;
    const track = this.track && capturedTrack(this.track);
    return { track: track?.readyState === "live" ? track : null };
  };
  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };
  private publish(update: Partial<MicrophoneFacts>): void {
    const before = this.state;
    if ((Object.keys(update) as (keyof MicrophoneFacts)[]).every(key => before[key] === update[key])) return;
    this.state = { ...before, ...update };
    this.listeners.forEach(listener => listener());
    if (before.interrupted !== this.state.interrupted) this.onDeliveryChanged();
  }

  start(): () => void {
    const stops = [this.dependencies.onDevicesChanged(() => void this.devicesChanged()), this.dependencies.onPermissionChanged(() => void this.permissionChanged())];
    this.stopListening = () => stops.forEach(stop => stop());
    void this.devicesChanged();
    return () => { this.stopListening?.(); this.stopListening = null; this.endOffer(); this.roomChanged(null); };
  }

  // What the voice session says.
  sessionChanged({ muted, connected, target = null }: Pick<VoiceSessionState, "muted" | "connected"> & Partial<Pick<VoiceSessionState, "target">>): void {
    this.muted = muted;
    this.connected = connected;
    if (!muted) this.wanted = true;
    this.publish({ on: !muted && connected, held: !muted && (connected || target !== null), canTurnOn: connected && this.maySpeak, ...(muted ? {} : { stopped: null, offInNewGroup: false }) });
    this.look();
  }
  roomChanged(room: CareRoom | null): void {
    this.room = room;
    if (!room) this.trackChanged(null);
  }
  trackChanged(track: LocalAudioTrack | null): void {
    this.track = track;
    this.look();
  }
  /** The microphone went off because its track ended. The permission tells whether to look at the browser or at the cable. */
  async deviceStopped(): Promise<void> {
    const permission = await this.dependencies.permission();
    if (this.muted) this.publish({ stopped: permission === null || permission === "granted" ? "gone" : "blocked" });
  }
  private async permissionChanged(): Promise<void> {
    // Together with the permission the browser tells the names of the microphones.
    void this.devicesChanged();
    if (this.state.stopped === "blocked" && await this.dependencies.permission() === "granted") this.publish({ stopped: null });
  }
  /** Entering a conversation switches the microphone off, so that nobody is heard by people they did not expect. Whoever had it on is told. */
  arrived(admission: { known: boolean; admitted: boolean; newLease: boolean }, maySpeak: boolean): void {
    if (!admission.known) return;
    this.maySpeak = admission.admitted && maySpeak;
    this.publish({ canTurnOn: this.connected && this.maySpeak });
    // Only guests of a locked room get a lease. Everybody else comes to the next group by way of having nobody near.
    if (!admission.admitted || admission.newLease) this.elsewhere = true;
    if (!admission.admitted || !maySpeak) { this.publish({ offInNewGroup: false }); return; }
    if (this.elsewhere && this.wanted && this.muted && !this.state.stopped) this.publish({ offInNewGroup: true });
    this.elsewhere = false;
  }
  /** After a loss the same people are together again: this is no new group, whatever it looked like on the way. */
  sameAgain(): void { this.elsewhere = false; this.publish({ offInNewGroup: false }); }

  // What the person does.
  pressedOff(): void { this.wanted = false; this.publish({ offInNewGroup: false, stopped: null }); }
  endOffer = (): void => {
    this.stopOffering?.();
    this.stopOffering = null;
    this.publish({ found: null });
  };

  private look = (): void => {
    if (!this.state.on) { this.rest(); return; }
    this.stopLooking ??= this.dependencies.every(this.look, MICROPHONE_LOOK_MS);
    const source = this.track ? capturedTrack(this.track) : null;
    if (!source || source.readyState === "ended") { this.lookForSource(); return; }
    this.emptySinceMs = null;
    if (this.measured?.source !== source) {
      // The browser tells the names of the microphones only once one of them is open.
      void this.devicesChanged();
      this.measured?.level?.close();
      this.measured = { source, level: this.dependencies.openLevel(source) };
      this.silence = new SilenceWatch();
    }
    const interrupted = source.muted, peak = interrupted ? null : this.measured.level?.peak() ?? null;
    if (interrupted) this.silence.pause();
    this.publish({ interrupted, silent: peak === null ? !interrupted && this.state.silent : this.silence.feed(peak, this.dependencies.now()) });
    if (this.state.found && this.uses(source, this.state.found.id)) this.endOffer();
  };
  /** On, connected and without a device: whatever the reason, it must not stay green. */
  private lookForSource(): void {
    this.forgetLevel();
    const nowMs = this.dependencies.now();
    this.emptySinceMs ??= nowMs;
    if (nowMs - this.emptySinceMs < NO_SOUND_SOURCE_MS) return;
    this.emptySinceMs = null;
    this.onNothingSent();
    void this.deviceStopped();
  }
  private rest(): void {
    this.stopLooking?.();
    this.stopLooking = null;
    this.emptySinceMs = null;
    this.forgetLevel();
  }
  private forgetLevel(): void {
    this.measured?.level?.close();
    this.measured = null;
    this.publish({ interrupted: false, silent: false });
  }

  private uses(source: MediaStreamTrack, deviceId: string): boolean {
    const { deviceId: used, groupId } = source.getSettings();
    if (used === deviceId) return true;
    // "default" is a name for one of the others; the group tells which.
    return used === DEFAULT_MEDIA_DEVICE_ID && Boolean(groupId) && (this.devices?.find(device => device.deviceId === deviceId) as MediaDeviceInfo | undefined)?.groupId === groupId;
  }

  private async devicesChanged(): Promise<void> {
    const read = ++this.deviceReads;
    let now: MediaDeviceEntry[];
    try { now = await this.dependencies.listDevices(); }
    catch (cause) { console.warn("Could not list the microphones.", cause); return; }
    if (read !== this.deviceReads || !this.stopListening) return;
    const before = this.devices;
    // Some browsers hide the names again when no microphone is open. That is no news about the microphones.
    if (before && namesHidden(now) && !namesHidden(before)) return;
    this.devices = now;
    if (this.state.found && !isPluggedIn(now, this.state.found.id)) this.endOffer();
    const savedId = this.dependencies.savedMicrophone();
    if (!this.state.on && before && isPluggedIn(before, savedId) && !isPluggedIn(now, savedId)) await this.openAnyNext();
    const arrived = before ? microphoneArrivals(before, now) : [];
    if (!arrived.length) return;
    const saved = arrived.find(device => device.deviceId === savedId);
    // A microphone that is off stays off; it only remembers which device it opens next.
    if (saved && await this.useAgain(saved.deviceId) && !this.state.stopped) return;
    this.offer(saved ?? arrived[0]!);
  }
  /** A microphone that is off keeps asking for exactly the device it used last. When that one is gone, the next press takes whatever is there. */
  private async openAnyNext(): Promise<void> {
    try { await this.room?.switchActiveDevice("audioinput", DEFAULT_MEDIA_DEVICE_ID, false); }
    catch (cause) { console.warn("Could not prepare the default microphone.", cause); }
  }
  /** The person chose this device once, so going back to it is what they asked for. */
  private async useAgain(deviceId: string): Promise<boolean> {
    const { room, track } = this;
    if (!room) return false;
    if (this.state.on && track && this.uses(capturedTrack(track), deviceId)) return true;
    try {
      if (!await room.switchActiveDevice("audioinput", deviceId)) return false;
      if (this.state.on) this.onSaid("back");
      return true;
    } catch (cause) { console.warn("Could not go back to the saved microphone.", cause); return false; }
  }
  private offer(device: MediaDeviceEntry): void {
    if (this.state.on && this.track && this.uses(capturedTrack(this.track), device.deviceId)) return;
    this.endOffer();
    this.publish({ found: { id: device.deviceId, name: device.label } });
    this.stopOffering = this.dependencies.every(this.endOffer, FOUND_SHOWN_MS);
  }
}
