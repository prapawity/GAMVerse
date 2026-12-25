import { useMemo, useState } from "react";
import { CONNECTION_GRACE_MS } from "@gammyverse/shared";

type Schedule = (callback: () => void, delayMs: number) => () => void;
const browserTimer: Schedule = (callback, delayMs) => { const timer = setTimeout(callback, delayMs); return () => clearTimeout(timer); };

/**
 * Voice has its own connection, so a short loss of the office connection need not interrupt a conversation.
 * The hold lasts from the loss until the server has said again where the person belongs, or until the time is up;
 * the server keeps the person's place just as long.
 */
export class VoiceHold {
  private cancel: (() => void) | null = null;
  private lost = false;
  constructor(private readonly changed: (held: boolean) => void = () => {}, private readonly schedule: Schedule = browserTimer) {}
  get held(): boolean { return this.cancel !== null; }
  /** The office connection reports a loss for every failed attempt to return; the time runs from the first one. */
  start(letGo: () => void): void {
    if (this.lost) return;
    this.lost = true;
    this.cancel = this.schedule(() => { this.settle(); letGo(); }, CONNECTION_GRACE_MS);
    this.changed(true);
  }
  /** The person is back, or has left for good. Until then a period that ran out does not start again. */
  end(): void {
    this.lost = false;
    this.settle();
  }
  private settle(): void {
    if (!this.cancel) return;
    this.cancel();
    this.cancel = null;
    this.changed(false);
  }
}

export function useVoiceHold(): VoiceHold & { active: boolean } {
  const [active, setActive] = useState(false);
  const hold = useMemo(() => new VoiceHold(setActive), []);
  return Object.assign(hold, { active });
}
