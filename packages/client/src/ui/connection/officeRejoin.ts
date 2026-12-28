import {
  ACCESS_REVOKED_CLOSE_CODE, NO_PLACE_CLOSE_CODE, OFFICE_DELETED_CLOSE_CODE, OFFICE_JOIN_REFUSAL,
  OFFICE_RETURN_EXPIRED_CLOSE_CODE, SESSION_REPLACED_CLOSE_CODE,
} from "@gammyverse/shared/officeProtocol";
import { CONSENTED_CLOSE_CODE } from "./officeReconnection";

/** After a restart everybody comes back at the same time, so each browser waits a random part of this. */
export const REJOIN_FIRST_SPREAD_MS = 5_000;
/** The new sign-in cookie of a password change arrives within this time. */
export const REJOIN_MIN_DELAY_MS = 1_000;
/** The wait after the first failed try. It grows from here. */
export const REJOIN_RETRY_DELAY_MS = 3_000;
export const REJOIN_MAX_DELAY_MS = 15_000;
export const REJOIN_BACKOFF_MULTIPLIER = 1.5;
/** When the network of a whole office comes back, its people do not press all at once. */
export const NETWORK_BACK_SPREAD_MS = 1_500;
/** The server lets a join wait up to 15 s while the office opens; a dead line would otherwise wait for minutes. */
export const JOIN_TIMEOUT_MS = 20_000;

/**
 * Why the line to the office ended. "lost" and "full" (no seat, or no free place to stand) try again by themselves, the
 * others are a decision about this person.
 */
export type ConnectionEnd = "lost" | "full" | "elsewhere" | "left" | "access" | "deleted" | "signIn";
/** What the page shows while it is not in the office. */
export type ConnectionProblem = { reason: ConnectionEnd; tries: number; wasInside: boolean; message?: string };

export const triesAgain = (end: ConnectionEnd) => end === "lost" || end === "full";

/** What a closed connection means. Everything that is not a decision about this person is worth another try. */
export function endOfClose(code: number): ConnectionEnd {
  if (code === CONSENTED_CLOSE_CODE) return "left";
  if (code === SESSION_REPLACED_CLOSE_CODE) return "elsewhere";
  if (code === ACCESS_REVOKED_CLOSE_CODE) return "access";
  if (code === OFFICE_DELETED_CLOSE_CODE) return "deleted";
  if (code === NO_PLACE_CLOSE_CODE) return "full";
  return "lost";
}

/** The reason of a closed line, where the server wrote it for people. Other reasons are for the log only. */
export const messageOfClose = (code: number, reason: string | undefined) => code === NO_PLACE_CLOSE_CODE ? reason : undefined;

/** What a refused or failed join means. */
export function endOfFailedJoin(error: unknown): ConnectionEnd {
  const code = typeof error === "object" && error !== null && "code" in error ? error.code : undefined;
  if (code === OFFICE_JOIN_REFUSAL.signIn) return "signIn";
  if (code === OFFICE_JOIN_REFUSAL.access) return "access";
  if (code === OFFICE_JOIN_REFUSAL.openElsewhere) return "elsewhere";
  if (code === OFFICE_JOIN_REFUSAL.full) return "full";
  return "lost";
}

/** The server writes the reason of these refusals for people. */
export const messageOfFailedJoin = (end: ConnectionEnd, error: unknown) => (end === "full" || end === "access") && error instanceof Error && error.message ? error.message : undefined;

/** Random, so that 100 browsers do not come at once, and never longer than a person is willing to wait. */
export function rejoinDelayMs(tries: number, random: number) {
  if (tries === 0) return REJOIN_MIN_DELAY_MS + random * (REJOIN_FIRST_SPREAD_MS - REJOIN_MIN_DELAY_MS);
  const longestMs = Math.min(REJOIN_MAX_DELAY_MS, REJOIN_RETRY_DELAY_MS * REJOIN_BACKOFF_MULTIPLIER ** Math.min(tries - 1, 10));
  return longestMs * (0.6 + 0.4 * random);
}

/** Decides when to join the office again. It keeps trying for as long as the page is open. */
export class OfficeRejoin {
  /** A random name for this tab. The server uses it to tell "the same tab again" from "opened elsewhere". */
  readonly tab = Array.from(crypto.getRandomValues(new Uint8Array(12)), byte => byte.toString(16).padStart(2, "0")).join("");
  private office: string | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private beenInside = false;
  private failedTries = 0;
  /** When it tries again by itself (ms since 1970); null while nothing is planned. */
  nextTryAtMs: number | null = null;

  constructor(private readonly join: () => void, private readonly random: () => number = Math.random) {}

  /** Another office, another person or none: old tries do not count. True when this is a new start. */
  openFor(office: string | null): boolean {
    if (office === this.office) return false;
    this.office = office;
    this.byHand();
    return office !== null;
  }

  /** What the join tells the server. Coming back by itself must not throw out a newer session of this person. */
  get options() { return { tab: this.tab, ...(this.beenInside ? { comeback: true as const } : {}) }; }

  /** The connection was lost or a join did not work. Plans the next try when there is one, and says what to show. */
  ended(reason: ConnectionEnd, message?: string): ConnectionProblem {
    if (triesAgain(reason)) this.tryLater(); else this.cancel();
    return { reason, tries: this.failedTries, wasInside: this.beenInside, ...(message ? { message } : {}) };
  }

  joined() {
    this.cancel();
    this.beenInside = true;
    this.failedTries = 0;
  }

  /** The network is back or the person looks at the tab again. Does nothing unless a try is already waiting. */
  trySoon(spreadMs = 0) {
    if (this.timer !== undefined) this.wait(this.random() * spreadMs);
  }

  /** The person opens the office here, whatever is open elsewhere. */
  byHand() {
    this.cancel();
    this.beenInside = false;
    this.failedTries = 0;
  }

  cancel() {
    clearTimeout(this.timer);
    this.timer = undefined;
    this.nextTryAtMs = null;
  }

  private tryLater() {
    this.wait(rejoinDelayMs(this.failedTries, this.random()));
    this.failedTries += 1;
  }

  private wait(delayMs: number) {
    this.cancel();
    this.nextTryAtMs = Date.now() + delayMs;
    this.timer = setTimeout(() => { this.timer = undefined; this.nextTryAtMs = null; this.join(); }, delayMs);
  }
}

/** Fails after `timeoutMs`. A room that still opens later is left again, so the person is never in the office twice. */
export function joinInTime<Room extends { leave(): unknown }>(joining: Promise<Room>, timeoutMs = JOIN_TIMEOUT_MS): Promise<Room> {
  return new Promise((resolve, reject) => {
    let late = false;
    const timer = setTimeout(() => { late = true; reject(new Error("The office did not answer in time.")); }, timeoutMs);
    joining.then(room => { clearTimeout(timer); if (late) void room.leave(); else resolve(room); },
      (error: unknown) => { clearTimeout(timer); reject(error); });
  });
}

/** An expired return ticket cannot recover the old seat. Begin the ordinary fresh join immediately. */
export function officeLineEnded(
  rejoin: Pick<OfficeRejoin, "trySoon">,
  code: number,
  reason: string | undefined,
  lost: (end: ConnectionEnd, message?: string) => void,
): void {
  lost(endOfClose(code), messageOfClose(code, reason));
  if (code === OFFICE_RETURN_EXPIRED_CLOSE_CODE) rejoin.trySoon();
}
