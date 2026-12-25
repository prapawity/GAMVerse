import { logServerEvent } from "../infra/logger.js";

/** After the stop signal the process ends within this time in any case. Docker would kill it after 10 s. */
export const STOP_LIMIT_MS = 5_000;
/** Nobody is connected for this long: nothing is left to wait for. */
export const STOP_EMPTY_MS = 500;
const STOP_STEP_MS = 100;

/**
 * Colyseus closes the people it knows when the signal comes and then waits until every room is gone. A join that was
 * already accepted can keep a room open for a minute or for good. This puts an end to that wait.
 */
export class RealtimeStop {
  stopping = false;
  constructor(private readonly connectedPeople: () => number, private readonly exit: (code: number) => void = code => process.exit(code), private readonly now: () => number = () => performance.now()) {}

  begin() {
    if (this.stopping) return;
    this.stopping = true;
    const beganAtMs = this.now();
    let emptySinceMs: number | undefined;
    const timer = setInterval(() => {
      const nowMs = this.now(), people = this.connectedPeople();
      emptySinceMs = people === 0 ? emptySinceMs ?? nowMs : undefined;
      if (nowMs - beganAtMs < STOP_LIMIT_MS && (emptySinceMs === undefined || nowMs - emptySinceMs < STOP_EMPTY_MS)) return;
      clearInterval(timer);
      logServerEvent("realtime", "service.stop.forced", { afterMs: Math.round(nowMs - beganAtMs), connectedPeople: people });
      this.exit(0);
    }, STOP_STEP_MS);
  }
}
