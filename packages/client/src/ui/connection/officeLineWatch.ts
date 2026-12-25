/** The page asks the office this often whether it is still there. */
export const LINE_ASK_INTERVAL_MS = 2_000;
/** No sign of life for this long after a question: the line is dead. Bad Wi-Fi often pauses for up to 6 s and goes on. */
export const LINE_ANSWER_LIMIT_MS = 7_500;
/** After sleep or a change of network the old line is probably dead, so the first question waits less. */
export const LINE_WAKE_ANSWER_LIMIT_MS = 4_500;
/** One try to come back. It is longer than the 3 s the server waits for its database. */
export const LINE_TRY_LIMIT_MS = 6_000;
const LINE_STEP_MS = 500;
/** The clock stood still for longer than this: the computer slept, or the browser slows down a hidden tab. */
const LINE_PAUSE_MS = 2_000;
/** After such a pause, answers that arrived meanwhile are handled first. Once for each question: timers can be slow for hours. */
const LINE_PAUSE_GRACE_MS = 1_000;

export interface OfficeLine { ask(): void; /** The line does not answer. The usual way back starts. */ dead(): void }

/**
 * Finds out that the office line is dead. A browser keeps such a line open for minutes without a word, and an office
 * where nobody moves is silent too, so only a question without an answer proves it. Every message counts as an answer.
 */
export class OfficeLineWatch {
  private timer: ReturnType<typeof setTimeout> | undefined;
  private steppedAtMs = 0;
  private nextAskAtMs = 0;
  private deadAtMs: number | undefined;
  /** The grace after a pause was given and nothing was heard since. */
  private lastChance = false;

  constructor(private readonly line: OfficeLine, private readonly now: () => number = Date.now) {}

  /** The line is open. */
  open() { this.begin(undefined); this.nextAskAtMs = this.now(); }
  /** A new try to come back began. */
  trying() { this.begin(this.now() + LINE_TRY_LIMIT_MS); this.nextAskAtMs = Number.POSITIVE_INFINITY; }
  heard() {
    if (this.timer === undefined) return;
    this.deadAtMs = undefined;
    this.lastChance = false;
    if (this.nextAskAtMs === Number.POSITIVE_INFINITY) this.nextAskAtMs = this.now() + LINE_ASK_INTERVAL_MS;
  }
  /** The person looks at the page again, or the network came back. */
  check(limitMs = LINE_ANSWER_LIMIT_MS) {
    if (this.timer === undefined || this.nextAskAtMs === Number.POSITIVE_INFINITY) return;
    this.ask(limitMs);
  }
  stop() { clearTimeout(this.timer); this.timer = undefined; this.deadAtMs = undefined; }

  private begin(deadAtMs: number | undefined) {
    this.stop();
    this.deadAtMs = deadAtMs;
    this.lastChance = false;
    this.steppedAtMs = this.now();
    this.stepLater();
  }

  private stepLater() { this.timer = setTimeout(() => { this.stepLater(); this.step(); }, LINE_STEP_MS); }

  private ask(limitMs: number) {
    const now = this.now();
    this.nextAskAtMs = now + LINE_ASK_INTERVAL_MS;
    this.deadAtMs = Math.min(this.deadAtMs ?? Number.POSITIVE_INFINITY, now + limitMs);
    this.line.ask();
  }

  private step() {
    const now = this.now(), paused = now - this.steppedAtMs > LINE_PAUSE_MS;
    this.steppedAtMs = now;
    const over = this.deadAtMs !== undefined && now >= this.deadAtMs;
    if (paused && !(over && this.lastChance)) {
      if (over) { this.deadAtMs = now + LINE_PAUSE_GRACE_MS; this.lastChance = true; }
      this.check(LINE_WAKE_ANSWER_LIMIT_MS);
      return;
    }
    if (over) { this.stop(); this.line.dead(); return; }
    if (now >= this.nextAskAtMs) this.ask(LINE_ANSWER_LIMIT_MS);
  }
}

type Page = Pick<Window, "addEventListener" | "removeEventListener"> & { document: Pick<Document, "addEventListener" | "removeEventListener" | "visibilityState"> };

/** The moments at which a person or the browser gives a reason to ask at once. Returns the way to stop. */
export function askWhenPageWakes(watch: OfficeLineWatch, page: Page | undefined = typeof window === "undefined" ? undefined : window): () => void {
  if (!page) return () => undefined;
  const online = () => watch.check(LINE_WAKE_ANSWER_LIMIT_MS);
  const shown = () => { if (page.document.visibilityState === "visible") watch.check(); };
  page.addEventListener("online", online);
  page.addEventListener("pageshow", shown);
  page.document.addEventListener("visibilitychange", shown);
  return () => {
    page.removeEventListener("online", online);
    page.removeEventListener("pageshow", shown);
    page.document.removeEventListener("visibilitychange", shown);
  };
}
