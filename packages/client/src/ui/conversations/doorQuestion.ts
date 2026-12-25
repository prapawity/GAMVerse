import { PRIVATE_ACTION_INTERVAL_MS } from "@gammyverse/shared";

/** The office refuses two questions within this time, for example right after the line has come back. */
export const DOOR_ASK_AGAIN_MS = PRIVATE_ACTION_INTERVAL_MS + 200;
export const DOOR_ASKS_MOST = 5;
type Schedule = (callback: () => void, delayMs: number) => () => void;
const browserTimer: Schedule = (callback, delayMs) => { const timer = setTimeout(callback, delayMs); return () => clearTimeout(timer); };

/**
 * The question how a door stands that the page asks by itself. Nobody has pressed anything, so a refusal is no message for anybody:
 * it is asked again a little later.
 */
export class DoorQuestion {
  private id: string | null = null;
  private asked = 0;
  private cancel: (() => void) | null = null;
  constructor(private readonly send: (requestId: string) => void, private readonly newId: () => string = () => crypto.randomUUID(), private readonly schedule: Schedule = browserTimer) {}
  ask(): void { this.asked += 1; this.id = this.newId(); this.send(this.id); }
  /** False: this answers something that somebody pressed. */
  answered(requestId: string, ok: boolean): boolean {
    if (requestId !== this.id) return false;
    this.id = null;
    if (!ok && this.asked < DOOR_ASKS_MOST) this.cancel = this.schedule(() => this.ask(), DOOR_ASK_AGAIN_MS);
    return true;
  }
  stop(): void { this.cancel?.(); this.cancel = null; this.id = null; }
}
