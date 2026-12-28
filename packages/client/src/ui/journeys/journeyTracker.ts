import { isJourneyStatus, type JourneyReason, type JourneyStatus, type Position } from "@gammyverse/shared";

/** Longer than the office itself keeps looking for a way, so its own answer comes first. */
export const ANSWER_TIMEOUT_MS = 12_000;
export const CONFIRMATION_MS = 8_000;
const RETIRED_RESTROOM_REQUEST_LIMIT = 32;

/** What is known about the own walk; the words for it stand in ui/words. `person` is the shown name of who is visited. */
export type JourneyNews =
  | { kind: "searching" | "noAnswer" | "mapChanged" }
  | { kind: "walking" | "arrived"; aim?: JourneyStatus["aim"]; person?: string }
  | { kind: "stopped"; reason: JourneyReason; person?: string; aim?: JourneyStatus["aim"] };
export const arrivedWithPerson = (news: JourneyNews | null) => news?.kind === "arrived" && Boolean(news.person);
const REASONS: readonly string[] = ["outside", "locked", "no-space", "no-way", "shut-in", "in-the-way", "person-left", "seat-taken", "busy"] satisfies JourneyReason[];

function newsOf({ status, reason, aim, name, message }: JourneyStatus): JourneyNews | null {
  const person = name ? { person: name } : {};
  // The office writes a message only when it stopped the walk itself, because desks were moved meanwhile.
  if (status === "cancelled") return message ? { kind: "mapChanged" } : null;
  if (status === "started" || status === "arrived") return { kind: status === "started" ? "walking" : "arrived", ...(aim ? { aim } : {}), ...person };
  // A newer server may know reasons that this page does not.
  return { kind: "stopped", reason: reason && REASONS.includes(reason) ? reason : status === "blocked" ? "in-the-way" : "no-way", ...(aim ? { aim } : {}), ...person };
}

export type JourneyView = {
  /** From the press to the end of the walk. Stop is offered as long as this is true. */
  active: boolean;
  /** The mark on the ground. */
  destination: Position | null;
  /** null: nothing to say; whoever stops a walk knows it. */
  news: JourneyNews | null;
  /** A problem stays until the person closes it or chooses another way. */
  problem: boolean;
  /** When `timeUp` is due, or null when nothing ends by itself. */
  endsInMs: number | null;
};
const NOTHING: JourneyView = { active: false, destination: null, news: null, problem: false, endsInMs: null };

/** What somebody sees of the own walk. Each press has a number, so an answer never belongs to the wrong press. */
export class JourneyTracker {
  private asked: string | undefined;
  private walking: string | undefined;
  private deskId: string | undefined;
  private value = NOTHING;
  private aim: JourneyStatus["aim"];
  private restroomRequest: string | undefined;
  private retiredRestrooms = new Set<string>();

  get view(): JourneyView { return this.value; }

  goingToDesk(deskId: string): boolean {
    return this.value.active && (this.deskId === deskId || (this.value.news?.kind === "walking" && this.value.news.aim === "desk"));
  }

  ask(requestId: string, destination: Position | null, deskId?: string, aim?: JourneyStatus["aim"]): boolean {
    if (deskId && this.goingToDesk(deskId)) return false;
    this.retireRestroom();
    this.aim = aim;
    this.restroomRequest = aim === "restroom" ? requestId : undefined;
    this.deskId = deskId;
    this.asked = requestId;
    this.value = { active: true, destination, news: { kind: "searching" }, problem: false, endsInMs: ANSWER_TIMEOUT_MS };
    return true;
  }

  receive(payload: unknown): boolean {
    if (!isJourneyStatus(payload) || payload.requestId && this.retiredRestrooms.has(payload.requestId)) return false;
    const started = payload.status === "started";
    if (this.asked ? payload.requestId !== this.asked : !started && payload.requestId !== this.walking) return false;
    if (payload.aim) this.aim = payload.aim;
    else if (started && !this.asked) this.aim = undefined;
    if (this.aim === "restroom" && payload.requestId) this.restroomRequest = payload.requestId;
    this.asked = undefined;
    this.walking = started ? payload.requestId : undefined;
    if (!started || payload.aim && payload.aim !== "desk") this.deskId = undefined;
    const news = newsOf({ ...payload, ...(this.aim ? { aim: this.aim } : {}) });
    if (started) this.value = { active: true, destination: payload.destination ?? this.value.destination, news, problem: false, endsInMs: null };
    else if (news === null) this.value = NOTHING;
    else this.value = { ...NOTHING, news, ...(payload.status === "arrived" ? { endsInMs: CONFIRMATION_MS } : { problem: true }) };
    return true;
  }

  stop(): void { this.reset(); }

  timeUp(): void {
    if (this.asked) this.value = { ...NOTHING, news: { kind: "noAnswer" }, problem: true };
    else if (!this.value.active && !this.value.problem) this.value = NOTHING;
    this.asked = undefined;
    this.deskId = undefined;
  }

  close(): void { if (!this.value.active) this.value = NOTHING; }

  leftTalk(): void {
    if (arrivedWithPerson(this.value.news)) this.value = NOTHING;
  }

  cancelRestroom(): boolean {
    if (this.aim !== "restroom") return false;
    this.reset();
    return true;
  }

  private retireRestroom(): void {
    if (!this.restroomRequest) return;
    this.retiredRestrooms.add(this.restroomRequest);
    if (this.retiredRestrooms.size > RETIRED_RESTROOM_REQUEST_LIMIT) this.retiredRestrooms.delete(this.retiredRestrooms.values().next().value!);
    this.restroomRequest = undefined;
  }

  reset(): void {
    this.retireRestroom();
    this.aim = undefined;
    this.asked = this.walking = this.deskId = undefined;
    this.value = NOTHING;
  }
}
