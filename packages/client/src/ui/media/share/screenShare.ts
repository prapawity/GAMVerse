import type { LocalTrack, LocalTrackPublication, TrackPublishOptions } from "livekit-client";
import type { ConversationListeningMode, ConversationSnapshot } from "@gammyverse/shared";
import { mediaControlError } from "../mediaControlError";
import { browserTimer, type Schedule } from "../voiceRetry";
import type { VoiceTarget } from "../voiceTarget";
import { shareCourse, shareTalk, strangers, usernamesOf, type ShareTalk } from "./shareTalk";
import { NO_SHARE, shareSurface, type ShareSurface, type ShareView } from "./shareView";

/** A paused screen waits this long for the same people or for a word of the presenter. Then the browser lets go of it. */
export const SHARE_PAUSE_LIMIT_MS = 120_000;
/** While the screen is shown the time is noted this often, so that the page knows after a sleep how long nobody has seen it. */
export const SHARE_ALIVE_NOTE_MS = 5_000;
/** The voice server refused the picture although the line stands: try again after this time. */
export const SHARE_PUBLISH_RETRY_MS = 2_000;

type Participant = { publishTrack(track: LocalTrack, options?: TrackPublishOptions): Promise<unknown>; unpublishTrack(track: LocalTrack, stop?: boolean): Promise<unknown>; readonly videoTrackPublications: ReadonlyMap<string, Pick<LocalTrackPublication, "track" | "isMuted">> };
export interface ShareRoom { readonly localParticipant: Participant }
export interface ShareFacts {
  /** Null while the office line is lost and until the server has said where the person belongs. */
  readonly snapshot: ConversationSnapshot | null;
  readonly mode: ConversationListeningMode;
  /** The person's status switches voice off. */
  readonly voiceOff: boolean;
  readonly me: string | null;
}
export interface ShareDependencies {
  /** Lets the person choose a screen. The first track is the picture. */
  capture(): Promise<readonly LocalTrack[]>;
  publish(room: ShareRoom, track: LocalTrack): Promise<unknown>;
  /** The capture has ended already. */
  unpublish(room: ShareRoom, track: LocalTrack): Promise<unknown>;
  /** The picture goes out in a room, for the first time or again after a repair. */
  published?(track: LocalTrack): void;
  unpublished?(): void;
  show(view: ShareView, picture: LocalTrack | null): void;
  /** Tell the voice server again who may see the screen. */
  audienceChanged(): void;
  failed(error: Error): void;
  schedule?: Schedule;
  nowMs?(): number;
}
interface Capture { readonly tracks: readonly LocalTrack[]; readonly surface: ShareSurface; readonly release: () => void }
/** Where the picture goes out now. */
interface Live { readonly room: ShareRoom; readonly talkId: string }

/**
 * Owns the shared screen from the choice of the window until it ends, through every room, outage and restart in between.
 * The voice session never touches it. Nobody ever sees it who was not there when the presenter pressed Share or let them in later,
 * whatever kind of conversation it is and whoever has left meanwhile (`shareTalk.ts`).
 */
export class ScreenShare {
  view: ShareView = NO_SHARE;
  private readonly schedule: Schedule;
  private readonly nowMs: () => number;
  private facts: ShareFacts = { snapshot: null, mode: "off", voiceOff: false, me: null };
  private capture: Capture | null = null;
  /** One opened window picker of the browser. */
  private choosing: object | null = null;
  private room: ShareRoom | null = null;
  private target: Pick<VoiceTarget, "conversationId"> | null = null;
  /** The line of the voice room works. */
  private works = false;
  private live: Live | null = null;
  private publishing: ShareRoom | null = null;
  /** Who may see this screen, by sign-in name: who was there when Share was pressed, and whom the presenter let in later. */
  private allowed: ReadonlySet<string> = new Set();
  private shownBefore = false;
  /** Since when nobody sees it. */
  private pausedAtMs: number | null = null;
  private aliveAtMs = 0;
  private cancelLimit: (() => void) | null = null;
  private cancelNote: (() => void) | null = null;
  private cancelRetry: (() => void) | null = null;
  private cancelSoundRetry: (() => void) | null = null;

  constructor(private readonly dependencies: ShareDependencies) {
    this.schedule = dependencies.schedule ?? browserTimer;
    this.nowMs = dependencies.nowMs ?? Date.now;
  }

  /** The voice server lets only these people see it, also when somebody joins at this very moment. */
  maySee(username: string | undefined): boolean {
    return !this.capture || (username !== undefined && this.allowed.has(username));
  }

  async start(): Promise<void> {
    if (this.capture || this.choosing) return;
    // Choosing can take minutes. Who comes meanwhile is not among those for whom Share was pressed.
    const choice = this.choosing = {}, audience = usernamesOf(this.talk());
    try {
      const tracks = await this.dependencies.capture();
      if (this.choosing === choice) this.take(tracks, audience); else tracks.forEach(track => track.stop());
    } catch (cause) { if (this.choosing === choice) this.dependencies.failed(mediaControlError(cause, "screen_share")); }
    finally { if (this.choosing === choice) this.choosing = null; }
  }
  private take(tracks: readonly LocalTrack[], audience: readonly string[]): void {
    const { mediaStreamTrack } = tracks[0]!, ended = () => this.stop();
    // The browser's own "Stop sharing", or the shared window was closed.
    mediaStreamTrack.addEventListener("ended", ended);
    this.capture = { tracks, surface: shareSurface(mediaStreamTrack), release: () => mediaStreamTrack.removeEventListener("ended", ended) };
    this.allowed = new Set(audience);
    this.shownBefore = false;
    this.dependencies.audienceChanged();
    if (mediaStreamTrack.readyState === "ended") this.stop(); else this.update();
  }
  /** Works at every moment, also without a line. */
  stop(): void { this.choosing = null; this.end(NO_SHARE); }
  /** The presenter wants the people who are here now to see it too. */
  showToAll(): void {
    const talk = this.talk();
    if (!this.capture || !talk) return;
    this.allowed = new Set([...this.allowed, ...usernamesOf(talk)]);
    this.dependencies.audienceChanged();
    this.update();
  }
  /** The person has read that it ended. */
  dismiss(): void { if (this.view.state === "ended") this.show(NO_SHARE); }

  know(facts: ShareFacts): void { this.facts = facts; this.update(); }
  roomChanged(room: ShareRoom | null, target: Pick<VoiceTarget, "conversationId"> | null): void {
    this.room = room;
    this.target = target;
    this.works = false;
    this.publishing = null;
    this.cancelRetry?.();
    this.cancelRetry = null;
    this.leaveLive();
    this.update();
  }
  lineChanged(works: boolean): void {
    if (works === this.works) return;
    this.works = works;
    this.update();
  }
  /** Something of mine was published, or switched off by a colleague. */
  tracksChanged(room: ShareRoom, publication?: Pick<LocalTrackPublication, "track">): void {
    const picture = this.capture?.tracks[0];
    if (!picture || room !== this.room) return;
    if (publication?.track === picture) this.dependencies.published?.(picture);
    for (const own of room.localParticipant.videoTrackPublications.values()) if (own.track === picture && own.isMuted) { this.stop(); return; }
  }

  private talk(): ShareTalk | null { return shareTalk(this.facts.snapshot, this.facts.me); }

  private update(): void {
    if (!this.capture) return;
    const talk = this.talk();
    // The person's own word: a status without voice, or only listening in the conversation in which the screen is shown.
    if (this.facts.voiceOff || (this.live && talk?.id === this.live.talkId && this.facts.mode !== "join")) { this.stop(); return; }
    if (this.live) this.updateLive(this.live, talk); else this.updatePaused(talk);
  }
  /** The picture stands ready in a room. The voice server gives it only to those who may see it (`maySee`). */
  private updateLive(live: Live, talk: ShareTalk | null): void {
    const { surface } = this.capture!;
    // While the office line is lost the old conversation goes on in its room, whatever the office says about the next one.
    const here = talk?.id === live.talkId ? talk : null;
    // Alone already when the office line went: nobody has come back by that.
    if (!here && this.pausedAtMs !== null) { this.waitsOn(); return; }
    const unseenBy = here ? strangers(here, this.allowed) : [];
    // Everybody from before has left, so nobody sees it: that is a pause, with its time limit and its question.
    if (here && unseenBy.length === here.others.length) {
      if (!this.waitsOn()) return;
      this.show(!this.works ? { state: "paused", why: "line", surface } : unseenBy.length ? { state: "asking", surface, people: unseenBy } : { state: "paused", why: "alone", surface });
      return;
    }
    this.pauseOver();
    this.show(this.works ? { state: "on", surface, unseenBy } : { state: "paused", why: "line", surface });
  }
  private updatePaused(talk: ShareTalk | null): void {
    if (!this.waitsOn()) return;
    const { surface } = this.capture!, takesPart = this.facts.mode === "join";
    const course = takesPart || !talk ? shareCourse(talk, this.allowed) : "wait";
    if (course === "ask") { this.show({ state: "asking", surface, people: strangers(talk!, this.allowed) }); return; }
    if (course === "wait") { this.show({ state: "paused", why: !this.facts.snapshot ? "line" : !takesPart && talk?.others.length ? "outside" : "alone", surface }); return; }
    this.show(this.shownBefore ? { state: "paused", why: "line", surface } : { state: "starting", surface });
    if (this.room && this.works && this.target?.conversationId === talk!.id) void this.publish(this.room, talk!);
  }
  /** Nobody sees the screen. False when that has lasted for too long: then it has ended. */
  private waitsOn(): boolean {
    this.pausedAtMs ??= this.nowMs();
    const leftMs = this.pausedAtMs + SHARE_PAUSE_LIMIT_MS - this.nowMs();
    if (leftMs <= 0) { this.end({ state: "ended" }); return false; }
    this.cancelLimit ??= this.schedule(() => { this.cancelLimit = null; this.update(); }, leftMs);
    return true;
  }
  private pauseOver(): void {
    this.pausedAtMs = null;
    this.cancelLimit?.();
    this.cancelLimit = null;
  }

  private async publish(room: ShareRoom, talk: ShareTalk): Promise<void> {
    if (this.publishing === room || this.cancelRetry) return;
    const capture = this.capture!;
    this.publishing = room;
    try {
      const [picture, ...sounds] = capture.tracks;
      if (!await this.goesOut(room, capture, picture!)) return;
      this.live = { room, talkId: talk.id };
      this.shownBefore = true;
      this.pauseOver();
      this.noteAlive();
      for (const sound of sounds) void this.publishSound(room, capture, sound);
    } catch (cause) {
      if (this.room !== room || this.capture !== capture) return;
      console.warn("[share] the screen could not be published", cause);
      this.cancelRetry = this.schedule(() => { this.cancelRetry = null; this.update(); }, SHARE_PUBLISH_RETRY_MS);
    } finally {
      // A late answer to a share that has ended says nothing about the next one in the same room.
      if (this.publishing === room && this.capture === capture) this.publishing = null;
    }
    this.update();
  }
  /** False when the screen has ended or has gone to another room meanwhile. */
  private async goesOut(room: ShareRoom, capture: Capture, track: LocalTrack): Promise<boolean> {
    await this.dependencies.publish(room, track);
    // Stop was pressed while the voice server was not answering: it could not take out what was not there yet.
    if (this.capture !== capture) void this.dependencies.unpublish(room, track).catch(() => {});
    return this.capture === capture && this.room === room;
  }
  /** The sound of the shared tab comes after the picture. Without it the picture is still seen, and the view says so. */
  private async publishSound(room: ShareRoom, capture: Capture, sound: LocalTrack): Promise<void> {
    try { await this.goesOut(room, capture, sound); } catch (cause) {
      if (this.live?.room !== room || this.capture !== capture) return;
      console.warn("[share] the sound of the screen could not be published", cause);
      this.cancelSoundRetry = this.schedule(() => { this.cancelSoundRetry = null; if (this.live?.room === room && this.capture === capture) void this.publishSound(room, capture, sound); }, SHARE_PUBLISH_RETRY_MS);
    }
  }
  /** A sleeping computer notices nothing. When it wakes after a long time, the screen must not go on by itself. */
  private noteAlive(): void {
    this.aliveAtMs = this.nowMs();
    this.cancelNote = this.schedule(() => {
      this.cancelNote = null;
      if (this.nowMs() - this.aliveAtMs >= SHARE_PAUSE_LIMIT_MS) this.end({ state: "ended" }); else this.noteAlive();
    }, SHARE_ALIVE_NOTE_MS);
  }
  private leaveLive(): void {
    // Also when the room is lost while the picture is still being published.
    this.dependencies.unpublished?.();
    if (!this.live) return;
    this.live = null;
    this.pausedAtMs ??= this.aliveAtMs + SHARE_ALIVE_NOTE_MS * 2 < this.nowMs() ? this.aliveAtMs : this.nowMs();
    this.cancelNote?.();
    this.cancelNote = null;
    this.cancelSoundRetry?.();
    this.cancelSoundRetry = null;
  }
  private end(view: ShareView): void {
    const { capture, room } = this;
    if (!capture) return;
    this.leaveLive();
    this.capture = null;
    this.publishing = null;
    this.pauseOver();
    this.cancelRetry?.();
    this.cancelRetry = null;
    capture.release();
    // First let go of the screen, then tell the voice server, which may not answer.
    for (const track of capture.tracks) {
      track.stop();
      if (room) void this.dependencies.unpublish(room, track).catch(() => {});
    }
    this.show(view);
  }
  private show(view: ShareView): void {
    if (JSON.stringify(view) === JSON.stringify(this.view)) return;
    this.view = view;
    this.dependencies.show(view, this.capture?.tracks[0] ?? null);
  }
}

