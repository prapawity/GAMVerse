import type { ConversationListeningMode, ConversationSnapshot } from "@gammyverse/shared";
import { applyConversationMediaIntent, ConversationAdmissionIntent } from "./conversationMediaIntent";
import { LeftAlone, LostConversation, type Interruption } from "./conversationReturn";
import type { VoiceHold } from "./voiceHold";
import { browserTimer, type Schedule } from "./voiceRetry";
import type { VoiceRoomSession } from "./voiceRoomSession";
import type { VoiceTarget } from "./voiceTarget";

/** While people are still on their way back it is looked again this often. */
export const RETURN_CHECK_INTERVAL_MS = 300;

/**
 * What happened to a microphone that was on when the office line was lost. waiting: it is off, and comes back when the
 * same people are together again. off: it stays off, because this is another conversation now.
 * alone: nobody is near any more; it comes back when only people from before are near again.
 */
export type MicrophoneAfterLoss = "waiting" | "off" | "alone";

/** What the office knows at this moment. */
export interface VoiceFacts {
  /** Null while the office line is lost and until the server has said where the person belongs. */
  snapshot: ConversationSnapshot | null;
  target: VoiceTarget | null;
  /** What the person wants in this conversation; "off" while there is none. */
  mode: ConversationListeningMode;
  sessionKey: string | null;
  /** The person's status switches voice off. */
  voiceOff: boolean;
  me: string | null;
  inOffice(): ReadonlySet<string>;
}
export type VoiceIntentSession = Pick<VoiceRoomSession, "suppressMedia" | "setTarget" | "isProximityTarget" | "microphoneWanted" | "setMuted" | "restoreMicrophone" | "recover">;
type Hold = Pick<VoiceHold, "held" | "end">;

/**
 * Leads the voice session from conversation to conversation, also through a loss of the office line. A microphone comes
 * back by itself only in exactly the conversation in which it was on. In doubt it stays off, and the person is told.
 */
export class OfficeVoiceIntent {
  private admission = new ConversationAdmissionIntent();
  private last: ConversationSnapshot | null = null;
  private lost: Interruption | null = null;
  private mutedByLoss = false;
  /** Voice has gone on to the conversation the person is in now, with the microphone off. What is on there belongs to it. */
  private movedOn = false;
  private shown: MicrophoneAfterLoss | null = null;
  private cancelAgain: (() => void) | null = null;
  /** The person belongs to a conversation or to none, as the office says it now. The same people after a loss are nothing new. */
  onArrived: (admission: ReturnType<ConversationAdmissionIntent["receive"]>, maySpeak: boolean) => void = () => {};
  /** The people of the lost conversation are together again, and the microphone is coming back. */
  onSameAgain: () => void = () => {};

  constructor(private readonly session: () => VoiceIntentSession | null, private readonly hold: Hold, private readonly audience: { release(): void }, private readonly facts: () => VoiceFacts,
    private readonly show: (state: MicrophoneAfterLoss | null) => void, private readonly schedule: Schedule = browserTimer, private readonly nowMs: () => number = Date.now) {}

  /** Another office, another person, or an end that a person or the server has decided: nothing of before counts. */
  reset(): void {
    this.stopLooking();
    this.admission = new ConversationAdmissionIntent();
    this.last = null;
    this.forget();
  }
  /** The person has read it, or wants the microphone to stay off. */
  dismiss(): void {
    if (!this.shown) return;
    this.forget();
    void this.session()?.setMuted(true); // It may be opening at this moment.
  }

  update(): void {
    this.stopLooking();
    const session = this.session();
    const facts = this.facts();
    if (!session) return;
    if (session.microphoneWanted && (this.mutedByLoss || this.shown)) this.forget(); // The person has pressed the button.
    if (!facts.snapshot) { this.withoutPlace(session, facts); return; }
    const { snapshot } = facts;
    const { held } = this.hold;
    if (!this.lost && !facts.voiceOff && session.microphoneWanted) this.lost = LeftAlone.after(this.last, snapshot, this.nowMs());
    const verdict = this.lost?.judge(snapshot, facts.inOffice(), held, this.nowMs()) ?? null;
    const wantsToTalk = !facts.voiceOff && (snapshot.conversation === null || facts.mode === "join");
    if (verdict === "waiting" && held && wantsToTalk) { this.lookAgain(); return; }
    this.last = snapshot;
    this.hold.end();
    this.audience.release();
    if (verdict === "different" || (verdict && !wantsToTalk)) this.endLost(session);
    else if (verdict === "waiting") this.muteUntilTogether(session);
    const restore = verdict === "same" && this.mutedByLoss && wantsToTalk;
    this.apply(session, facts, verdict === "same");
    this.movedOn = this.lost !== null && snapshot.conversation !== null;
    if (verdict === "same") {
      if (restore) { this.onSameAgain(); session.restoreMicrophone(); }
      this.forget();
    }
    if (held) session.recover();
  }

  private withoutPlace(session: VoiceIntentSession, facts: VoiceFacts): void {
    const { last } = this;
    this.last = null;
    if (!this.lost && last?.conversation && facts.me) this.lost = new LostConversation({ ...last, conversation: last.conversation }, facts.me, session.microphoneWanted, this.nowMs());
    if (this.hold.held) return;
    this.apply(session, facts, false);
    // Nobody comes back any more: the microphone must not stay open in the browser for nothing.
    if (this.lost?.isOver(this.nowMs())) this.endLost(session);
    else if (this.lost) this.lookAgain();
  }
  private apply(session: VoiceIntentSession, { snapshot, target, mode, sessionKey, voiceOff }: VoiceFacts, sameConversation: boolean): void {
    const admission = this.admission.receive(snapshot, sessionKey);
    applyConversationMediaIntent(session, target, mode, admission, voiceOff, sameConversation);
    this.onArrived({ ...admission, newLease: admission.newLease && !sameConversation }, target !== null && mode === "join" && !voiceOff);
  }
  /** The time for talking on is over and somebody is still missing. */
  private muteUntilTogether(session: VoiceIntentSession): void {
    if (!this.lost?.microphoneOn || (!this.mutedByLoss && !session.microphoneWanted)) { this.forget(); return; }
    if (session.microphoneWanted) void session.setMuted(true);
    this.mutedByLoss = true;
    this.say(this.lost.alone ? "alone" : "waiting");
    this.lookAgain();
  }
  /** Nothing of the lost conversation may reach another one. A room the person is in since then is left alone. */
  private endLost(session: VoiceIntentSession): void {
    // A new group is told about the microphone like every new group; only a loss needs an explanation.
    const wasOn = this.lost?.alone ? false : this.mutedByLoss || (this.lost?.microphoneOn === true && session.microphoneWanted);
    const { movedOn } = this;
    this.forget();
    if (!movedOn) session.suppressMedia();
    if (wasOn) this.say("off");
  }
  private forget(): void {
    this.lost = null;
    this.mutedByLoss = false;
    this.movedOn = false;
    this.say(null);
  }
  private say(state: MicrophoneAfterLoss | null): void {
    if (state === this.shown) return;
    this.shown = state;
    this.show(state);
  }
  private lookAgain(): void { this.cancelAgain = this.schedule(() => { this.cancelAgain = null; this.update(); }, RETURN_CHECK_INTERVAL_MS); }
  private stopLooking(): void { this.cancelAgain?.(); this.cancelAgain = null; }
}
