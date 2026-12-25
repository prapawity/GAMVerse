import { REQUEST_LIMIT_MS, plainText } from "./plainRequest";

/** From here on a sentence says that it takes longer than usual. */
export const SLOW_AFTER_MS = 5_000;
/** The waits before the next try. The last one is used again and again for as long as the page is open. */
export const RETRY_AFTER_MS: readonly number[] = [2_000, 5_000, 10_000];
/** After a restart 100 browsers wait the same time, so each one adds a random part of this share. */
const RETRY_SPREAD_SHARE = 0.25;

export type PatientState =
  | { phase: "loading"; slow: boolean }
  /** The first try failed. It tries again by itself and stays here, so that the button does not jump away. */
  | { phase: "trouble"; text: string; trying: boolean }
  | { phase: "done" };

type Options<T> = {
  load(signal: AbortSignal): Promise<T>;
  onDone(value: T): void;
  failure: string;
  limitMs?: number;
  random?: () => number;
  reportFault?: (cause: unknown) => void;
};

const raise = (cause: unknown) => { void Promise.reject(cause); };

/** Loads what a page cannot do without. It has a time limit, says when it is slow, and does not give up. */
export class PatientLoad<T> {
  private state: PatientState = { phase: "loading", slow: false };
  private readonly listeners = new Set<() => void>();
  private controller: AbortController | null = null;
  private slowTimer: ReturnType<typeof setTimeout> | undefined;
  private retryTimer: ReturnType<typeof setTimeout> | undefined;
  private failures = 0;

  constructor(private readonly options: Options<T>) {}

  readonly read = () => this.state;
  readonly subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };

  start() {
    this.failures = 0;
    this.show({ phase: "loading", slow: false });
    void this.try();
  }

  /** The person presses the button, or the network is back. A try that is under way goes on. */
  readonly tryNow = () => { if (this.state.phase === "trouble" && !this.state.trying) void this.try(); };

  stop() {
    this.controller?.abort();
    this.controller = null;
    clearTimeout(this.slowTimer);
    clearTimeout(this.retryTimer);
  }

  private async try() {
    this.stop();
    const controller = this.controller = new AbortController();
    if (this.state.phase === "trouble") this.show({ ...this.state, trying: true });
    else this.slowTimer = setTimeout(() => { if (this.state.phase === "loading") this.show({ phase: "loading", slow: true }); }, SLOW_AFTER_MS);
    const limit = setTimeout(() => controller.abort(new DOMException("too slow", "TimeoutError")), this.options.limitMs ?? REQUEST_LIMIT_MS);
    let value: T;
    try { value = await untilAborted(this.options.load(controller.signal), controller.signal); }
    catch (cause) {
      if (this.controller === controller) this.failed(plainText(cause, this.options.failure));
      return;
    } finally { clearTimeout(limit); }
    if (this.controller !== controller) return;
    this.stop();
    this.show({ phase: "done" });
    try { this.options.onDone(value); }
    catch (cause) {
      // A fault of the page itself. The person gets the button, the console and the diagnostics get the fault.
      this.failed(this.options.failure);
      (this.options.reportFault ?? raise)(cause);
    }
  }

  private failed(text: string) {
    this.stop();
    this.show({ phase: "trouble", text, trying: false });
    const wait = RETRY_AFTER_MS[Math.min(this.failures, RETRY_AFTER_MS.length - 1)]!;
    this.failures += 1;
    this.retryTimer = setTimeout(this.tryNow, wait * (1 + RETRY_SPREAD_SHARE * (this.options.random ?? Math.random)()));
  }

  private show(state: PatientState) {
    this.state = state;
    for (const listener of this.listeners) listener();
  }
}

/** Also ends when the work itself does not listen to the signal. */
function untilAborted<T>(work: Promise<T>, signal: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    signal.addEventListener("abort", () => reject(signal.reason), { once: true });
    work.then(resolve, reject);
  });
}
