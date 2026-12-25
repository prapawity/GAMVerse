import type { RemoteAudioTrack } from "livekit-client";
import { DEFAULT_MEDIA_DEVICE_ID } from "./mediaDevicePreferences";
import type { RemoteSound } from "./remoteAudioVolume";

export type OutputTrack = Pick<RemoteAudioTrack, "setAudioContext" | "attach" | "detach" | "setVolume" | "isMuted" | "attachedElements">;
export type SpeakerSupport = "context" | "element" | null;
type Sinkable = { setSinkId?(deviceId: string): Promise<void> };
export type AudioOutputEnvironment = {
  /** Null in a browser without Web Audio; the audio elements then play by themselves. */
  createContext(): AudioContext | null;
  createSpeaker(): HTMLAudioElement;
  place(element: HTMLMediaElement): void;
};
type Volume = (sound: RemoteSound, all: RemoteSound[]) => number;

/** The system default is the empty id, also where it was saved by name. */
const speakerId = (choice: string) => choice === DEFAULT_MEDIA_DEVICE_ID ? "" : choice;

/** How this browser can send sound to a chosen speaker, if at all. */
export function speakerSupport(browser: { AudioContext?: { prototype: object }; HTMLMediaElement?: { prototype: object } } = globalThis as never): SpeakerSupport {
  if (browser.AudioContext && "setSinkId" in browser.AudioContext.prototype) return "context";
  return browser.HTMLMediaElement && "setSinkId" in browser.HTMLMediaElement.prototype ? "element" : null;
}

/** Plays everybody's sound through one mixer: one place to mute, to choose the speaker, and to notice that the browser holds sound back. */
export class RemoteAudioOutput {
  private context: AudioContext | null = null;
  private mixer: GainNode | null = null;
  /** Carries the mix to a chosen speaker in browsers whose AudioContext cannot do it. */
  private element: HTMLAudioElement | null = null;
  private muted = false;
  private deviceId = "";
  private readonly sounds = new Map<OutputTrack, Omit<RemoteSound, "muted">>();
  private readonly listeners = new Set<() => void>();

  constructor(private readonly environment: AudioOutputEnvironment, private readonly volumeOf: Volume) {}

  attach(track: OutputTrack, sound: Omit<RemoteSound, "muted">): void {
    const context = this.open();
    if (context) track.setAudioContext(context);
    const element = track.attach();
    element.autoplay = true;
    if (!context) this.prepareElement(element);
    this.environment.place(element);
    this.sounds.set(track, sound);
    // After attaching, and for everybody: a voice may now be on the spotlight as well.
    this.refreshVolumes();
    this.changed();
  }
  detach(track: OutputTrack): void {
    if (!this.sounds.delete(track)) return;
    track.detach().forEach(element => element.remove());
    this.refreshVolumes();
    this.changed();
  }
  detachAll(matches: (sound: RemoteSound) => boolean = () => true): void {
    for (const [track, sound] of [...this.sounds]) if (matches(sound)) this.detach(track);
  }
  /** Distances, levels and mutes change all the time; the tracks do not know. */
  refreshVolumes(): void {
    const all = [...this.sounds].map(([track, sound]) => ({ ...sound, muted: track.isMuted }));
    [...this.sounds.keys()].forEach((track, index) => track.setVolume(this.volumeOf(all[index]!, all)));
  }

  setMuted(muted: boolean): void {
    if (this.muted === muted) return;
    this.muted = muted;
    if (this.mixer) this.mixer.gain.value = muted ? 0 : 1;
    else this.eachElement(element => { element.muted = muted; });
    this.changed();
  }
  /** Throws when the speaker cannot be used; the sound then stays where it was. */
  async setSpeaker(choice: string): Promise<void> {
    const deviceId = speakerId(choice);
    const context = this.open();
    if (!context) {
      await Promise.all(this.eachElement(element => (element as Sinkable).setSinkId?.(deviceId)));
    } else if ((context as Sinkable).setSinkId) await (context as Sinkable).setSinkId!(deviceId);
    else if (deviceId || this.element) await this.playThroughElement(context, deviceId);
    this.deviceId = deviceId;
  }

  /** The browser holds sound back until the person clicks somewhere. */
  get blocked(): boolean { return !this.muted && this.sounds.size > 0 && this.context !== null && (this.context.state !== "running" || this.element?.paused === true); }
  /** Call from a click or a key press. */
  unlock(): void {
    if (this.context && this.context.state !== "running") void this.context.resume().catch(() => undefined);
    if (this.element?.paused) this.startElement(this.element);
  }
  subscribe(listener: () => void): () => void { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; }

  private open(): AudioContext | null {
    if (this.context) return this.context;
    const context = this.environment.createContext();
    if (!context) return null;
    this.context = context;
    this.mixer = context.createGain();
    this.mixer.gain.value = this.muted ? 0 : 1;
    this.mixer.connect(context.destination);
    // LiveKit plays every person into `context.destination`; here that is the mixer.
    Object.defineProperty(context, "destination", { configurable: true, value: this.mixer });
    context.addEventListener("statechange", this.changed);
    void context.resume().catch(() => undefined);
    const saved = this.deviceId;
    if (saved) void this.setSpeaker(saved).catch(cause => console.warn("Could not select the saved speaker.", cause));
    return context;
  }
  /** The speaker to start with; it is opened together with the first sound. */
  prefer(deviceId: string): void { if (!this.context) this.deviceId = speakerId(deviceId); }
  private async playThroughElement(context: AudioContext, deviceId: string): Promise<void> {
    if (!this.element) {
      const element = this.environment.createSpeaker();
      if (!(element as Sinkable).setSinkId) throw new Error("This browser cannot choose a speaker. Choose it in the sound settings of your computer.");
      await (element as Sinkable).setSinkId!(deviceId);
      const carrier = context.createMediaStreamDestination();
      element.srcObject = carrier.stream;
      this.mixer!.disconnect();
      this.mixer!.connect(carrier);
      this.element = element;
      this.startElement(element);
    } else await (this.element as Sinkable).setSinkId!(deviceId);
  }
  private startElement(element: HTMLAudioElement): void { void element.play().catch(() => undefined).finally(this.changed); }
  private prepareElement(element: HTMLMediaElement): void {
    element.muted = this.muted;
    if (this.deviceId) void (element as Sinkable).setSinkId?.(this.deviceId).catch(cause => console.warn("Could not select the saved speaker.", cause));
  }
  private eachElement<T>(use: (element: HTMLMediaElement) => T): T[] {
    return [...this.sounds.keys()].flatMap(track => track.attachedElements).map(use);
  }
  private readonly changed = () => { this.listeners.forEach(listener => listener()); };
}
