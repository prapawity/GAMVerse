import type { Room, RoomEvent } from "livekit-client";
import { VoicePathTrust, VoicePathWatch, type VoicePath } from "./voicePath";
import { browserTimer, type Schedule } from "./voiceRetry";

/** After so long without anything from the voice server nobody hears this person: the page says so and joins again. */
export const VOICE_SILENT_LIMIT_MS = 1_500;
/** The same while the voice server does not answer otherwise either. */
export const VOICE_SILENT_WITHOUT_SIGNAL_LIMIT_MS = 800;
/** The library repairs a lost signal line by itself, usually within a second. After so long without sound we join again. */
export const VOICE_LIBRARY_RESUME_LIMIT_MS = 2_000;
/** The same for its second way, which builds everything new. */
export const VOICE_LIBRARY_REJOIN_LIMIT_MS = 3_000;

export type VoiceLineEvents = Pick<typeof RoomEvent, "Reconnecting" | "SignalReconnecting" | "Reconnected">;
type EventRoom = { on(event: RoomEvent, listener: () => void): unknown; off(event: RoomEvent, listener: () => void): unknown };
export interface VoiceLineListener {
  /** Whether sound gets through. Called on every change, and again when the library has repaired the room. */
  works(works: boolean): void;
  /** Something has really arrived in this room, or nobody can tell and the library is content: old failures no longer count. */
  steady(): void;
  /** It does not come back by itself: join again. */
  lost(): void;
}

/** Watches the line of one joined voice room, so that the page never shows a working microphone that nobody hears. */
export class VoiceRoomLine {
  private works = false;
  private isSteady = false;
  private signalLost = false;
  private rebuilding = false;
  private cancelRebuildLimit: (() => void) | null = null;
  private readonly watch: VoicePathWatch | null;
  private readonly removers: (() => void)[] = [];

  constructor(room: Pick<Room, "on" | "off"> | EventRoom, events: VoiceLineEvents, path: VoicePath | undefined, private readonly listener: VoiceLineListener,
    private readonly schedule: Schedule = browserTimer, private readonly trust = new VoicePathTrust(), /** Voice has just failed: it counts as working again only once something arrives. */ private readonly doubted = false) {
    const bind = (event: RoomEvent, handler: () => void) => {
      (room as EventRoom).on(event, handler);
      this.removers.push(() => { (room as EventRoom).off(event, handler); });
    };
    this.watch = path ? new VoicePathWatch(path, { silentFor: (silentMs, proven) => this.silentFor(silentMs, proven), unreadable: () => this.believeLibrary() }, schedule) : null;
    bind(events.SignalReconnecting, () => { this.signalLost = true; this.watch?.hurry(); });
    bind(events.Reconnecting, () => this.libraryRebuilds());
    bind(events.Reconnected, () => this.libraryIsBack());
  }
  /** The room is joined; from now on something must arrive all the time. */
  joined(): void {
    if (!this.watch || !this.trust.counts) this.believeLibrary();
    else if (!this.doubted) this.show(true);
    this.watch?.start();
  }
  close(): void {
    this.watch?.stop();
    this.endRebuild();
    this.removers.splice(0).forEach(remove => remove());
  }
  private libraryRebuilds(): void {
    if (this.rebuilding) return;
    this.rebuilding = true;
    this.watch?.stop();
    this.show(false);
    this.cancelRebuildLimit = this.schedule(() => { this.cancelRebuildLimit = null; this.listener.lost(); }, VOICE_LIBRARY_REJOIN_LIMIT_MS);
  }
  private libraryIsBack(): void {
    this.endRebuild();
    this.signalLost = false;
    this.watch?.start();
    // The library is content before the sound gets through again. Without a watch its word must do.
    if (this.watch && !this.works) return;
    this.works = true;
    this.listener.works(true);
  }
  private believeLibrary(): void {
    this.show(true);
    this.steady();
  }
  private steady(): void {
    if (this.isSteady) return;
    this.isSteady = true;
    this.listener.steady();
  }
  private endRebuild(): void {
    this.rebuilding = false;
    this.cancelRebuildLimit?.();
    this.cancelRebuildLimit = null;
  }
  private silentFor(silentMs: number, proven: boolean): void {
    if (proven) { this.trust.arrived(); this.steady(); }
    if (!this.trust.counts) { this.believeLibrary(); return; }
    if (proven || this.works) this.show(silentMs < (this.signalLost ? VOICE_SILENT_WITHOUT_SIGNAL_LIMIT_MS : VOICE_SILENT_LIMIT_MS));
    if (silentMs < (this.signalLost ? VOICE_LIBRARY_RESUME_LIMIT_MS : VOICE_SILENT_LIMIT_MS)) return;
    if (!proven) this.trust.silent();
    this.listener.lost();
  }
  private show(works: boolean): void {
    if (works === this.works) return;
    this.works = works;
    this.listener.works(works);
  }
}
