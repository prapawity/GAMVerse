import { JOURNEY_WORDS, isJourneyStatus, journeySentence, type Position } from "@gammyverse/shared";

/** Longer than the office itself keeps looking for a way, so its own answer comes first. */
export const ANSWER_TIMEOUT_MS = 12_000;
export const CONFIRMATION_MS = 8_000;

export type JourneyView = {
  /** From the press to the end of the walk. Stop is offered as long as this is true. */
  active: boolean;
  /** The mark on the ground. */
  destination: Position | null;
  sentence: string | null;
  /** A problem stays until the person closes it or chooses another way. */
  problem: boolean;
  /** When `timeUp` is due, or null when nothing ends by itself. */
  endsInMs: number | null;
};
const NOTHING: JourneyView = { active: false, destination: null, sentence: null, problem: false, endsInMs: null };

/** What somebody sees of the own walk. Each press has a number, so an answer never belongs to the wrong press. */
export class JourneyTracker {
  private asked: string | undefined;
  private walking: string | undefined;
  private value = NOTHING;

  get view(): JourneyView { return this.value; }

  ask(requestId: string, destination: Position | null): void {
    this.asked = requestId;
    this.value = { active: true, destination, sentence: JOURNEY_WORDS.searching, problem: false, endsInMs: ANSWER_TIMEOUT_MS };
  }

  receive(payload: unknown): boolean {
    if (!isJourneyStatus(payload)) return false;
    const started = payload.status === "started";
    if (this.asked ? payload.requestId !== this.asked : !started && payload.requestId !== this.walking) return false;
    this.asked = undefined;
    this.walking = started ? payload.requestId : undefined;
    const sentence = journeySentence(payload);
    if (started) this.value = { active: true, destination: payload.destination ?? this.value.destination, sentence, problem: false, endsInMs: null };
    else if (sentence === null) this.value = NOTHING;
    else this.value = { ...NOTHING, sentence, ...(payload.status === "arrived" ? { endsInMs: CONFIRMATION_MS } : { problem: true }) };
    return true;
  }

  stop(): void { this.reset(); }

  timeUp(): void {
    if (this.asked) this.value = { ...NOTHING, sentence: JOURNEY_WORDS.noAnswer, problem: true };
    else if (!this.value.active && !this.value.problem) this.value = NOTHING;
    this.asked = undefined;
  }

  close(): void { if (!this.value.active) this.value = NOTHING; }

  reset(): void {
    this.asked = this.walking = undefined;
    this.value = NOTHING;
  }
}
