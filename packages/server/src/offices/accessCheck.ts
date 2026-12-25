import { logServerError } from "../infra/logger.js";
import { readReconnectAccess, type ReconnectAccessQueries } from "./sessionSecurity.js";

/** A person who comes back does not wait longer than this for the database. */
export const RECONNECT_CHECK_LIMIT_MS = 3_000;
/** And after that not longer than this for their status. The browser gives up a try after 6 s. */
export const RECONNECT_STATUS_LIMIT_MS = 1_500;
/** Without an answer of the database everybody inside keeps the known rights until this long after the last good check. */
export const UNCHECKED_RIGHTS_LIMIT_MS = 60_000;
/** Everybody inside is checked this often, so that the last good check is never long ago. */
export const ACCESS_CHECK_INTERVAL_MS = 15_000;
/** The step of the clock, and the wait after a check without an answer. */
export const ACCESS_CHECK_STEP_MS = 3_000;

export interface PersonInside { sessionId: string; username: string; token: string; role: string }
interface Dependencies {
  officeId(): string;
  /** Everybody with a sign-in here, also those whose line is broken at the moment. */
  people(): PersonInside[];
  /** One query for all. The answer has the role of everybody whose sign-in and membership are good; the others are missing. */
  readRoles(officeId: string, people: readonly PersonInside[]): Promise<ReadonlyMap<string, string>>;
  /** Reads one person again and applies what changed: a new role, or the end of the visit. */
  recheck(username: string): Promise<void>;
  /** The time without an answer is over. */
  end(sessionId: string): void;
  now?: () => number;
}
export interface ReconnectAnswer {
  accountActive: boolean;
  officeMember: boolean;
  officeRole?: string | null;
  error?: unknown;
  /** The database did not answer; these are the rights the room knew. */
  unchecked?: true;
}

class NoAnswerInTime extends Error { constructor() { super("The database did not answer in time."); } }

/** Fails after `limitMs`. The work itself goes on. */
export function withinLimit<Answer>(work: Promise<Answer>, limitMs: number): Promise<Answer> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<never>((_resolve, reject) => { timer = setTimeout(() => reject(new NoAnswerInTime()), limitMs); });
  return Promise.race([work, limit]).finally(() => clearTimeout(timer));
}

/**
 * Remembers when the database last said "yes" to each person inside. While it does not answer, somebody whose line broke
 * comes back with the rights the room knew, never with more. After the limit the visit ends for everybody not checked,
 * also for those whose line never broke. A real "no" always counts at once.
 */
export class AccessCheck {
  private readonly goodAtMs = new Map<string, number>();
  private readonly unchecked = new Set<string>();
  private readAtMs = Number.NEGATIVE_INFINITY;
  private failing = false;
  private running = false;
  private timer: ReturnType<typeof setInterval> | undefined;
  private readonly now: () => number;

  constructor(private readonly dependencies: Dependencies) { this.now = dependencies.now ?? (() => performance.now()); }

  start() {
    this.timer ??= setInterval(() => void this.step(), ACCESS_CHECK_STEP_MS);
    this.timer.unref?.();
  }
  stop() { clearInterval(this.timer); this.timer = undefined; }

  /** The database said "yes" to a question asked at `askedAtMs`. */
  good(sessionId: string, askedAtMs: number) {
    this.goodAtMs.set(sessionId, Math.max(askedAtMs, this.goodAtMs.get(sessionId) ?? askedAtMs));
    this.unchecked.delete(sessionId);
  }
  /** How many people have a good check on record. */
  get rememberedCount() { return this.goodAtMs.size; }
  forget(sessionId: string) { this.goodAtMs.delete(sessionId); this.unchecked.delete(sessionId); }

  async reconnect(sessionId: string, username: string | undefined, token: string | undefined, queries: ReconnectAccessQueries): Promise<ReconnectAnswer> {
    const askedAtMs = this.now();
    const reading: Promise<ReconnectAnswer> = readReconnectAccess(username, token, this.dependencies.officeId(), queries);
    const access = await withinLimit(reading, RECONNECT_CHECK_LIMIT_MS)
      .catch((error: unknown): ReconnectAnswer => ({ accountActive: false, officeMember: false, error }));
    if (!access.error) {
      if (access.officeMember && this.isInside(sessionId)) this.good(sessionId, askedAtMs);
      return access;
    }
    const known = this.dependencies.people().find(person => person.sessionId === sessionId && person.username === username && person.token === token);
    if (!known?.role || !this.withinTime(sessionId)) return access;
    this.unchecked.add(sessionId);
    void reading.then(late => this.lateAnswer(late, known, askedAtMs)).catch((error: unknown) => this.logFailure(error));
    return { accountActive: true, officeMember: true, officeRole: known.role, unchecked: true, error: access.error };
  }

  /** Called by the clock; also by tests. */
  async step(): Promise<void> {
    const unanswered = this.failing ? [...this.goodAtMs.keys()] : [...this.unchecked];
    for (const sessionId of unanswered) if (!this.withinTime(sessionId)) { this.forget(sessionId); this.dependencies.end(sessionId); }
    const due = this.failing || this.unchecked.size > 0 || this.now() - this.readAtMs >= ACCESS_CHECK_INTERVAL_MS;
    if (this.running || !due) return;
    const people = this.dependencies.people();
    if (!people.length) return;
    this.running = true;
    const askedAtMs = this.now();
    try {
      const roles = await this.dependencies.readRoles(this.dependencies.officeId(), people);
      this.readAtMs = askedAtMs;
      const changed = new Set<string>();
      const stillInside = new Set(this.dependencies.people().map(person => person.sessionId));
      for (const { sessionId, username, role } of people) {
        if (!stillInside.has(sessionId)) continue;
        if (roles.get(sessionId) === role) this.good(sessionId, askedAtMs); else changed.add(username);
      }
      // The single check decides about them: it is the one that also tells the person.
      for (const username of changed) await this.dependencies.recheck(username);
      this.failing = false;
    } catch (error) {
      if (!this.failing) this.logFailure(error);
      this.failing = true;
    } finally { this.running = false; }
  }

  /** The person is inside again with the known rights when a slow database answers. A "no" or another role counts now. */
  private async lateAnswer(late: ReconnectAnswer, { sessionId, username, role }: PersonInside, askedAtMs: number) {
    if (late.error || !this.isInside(sessionId)) return;
    if (late.officeMember && late.officeRole === role) this.good(sessionId, askedAtMs);
    else await this.dependencies.recheck(username);
  }

  /** Somebody can leave while a question is on its way. */
  private isInside(sessionId: string) { return this.dependencies.people().some(person => person.sessionId === sessionId); }
  private logFailure(error: unknown) { logServerError("realtime", "office.access.check.failed", error, { officeId: this.dependencies.officeId() }); }

  private withinTime(sessionId: string) {
    const goodAtMs = this.goodAtMs.get(sessionId);
    return goodAtMs !== undefined && this.now() - goodAtMs < UNCHECKED_RIGHTS_LIMIT_MS;
  }
}
