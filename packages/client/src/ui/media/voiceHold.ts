import { useMemo, useState } from "react";
import { CONNECTION_GRACE_MS } from "@gammyverse/shared";
import { browserTimer, type Schedule } from "./voiceRetry";

/** After a planned restart of the office the same people talk on for at most this long while their pages return. */
export const PLANNED_RESTART_HOLD_MS = 20_000;

/**
 * Voice has its own connection, so a short loss of the office connection need not interrupt a conversation.
 * The hold lasts from the loss until the server has said again where the person belongs, or until the time is up.
 * After an unplanned loss the server keeps the person's place just as long.
 */
export class VoiceHold {
  private cancel: (() => void) | null = null;
  private lost = false;
  private letGo: (() => void) | null = null;
  constructor(private readonly changed: (held: boolean) => void = () => {}, private readonly schedule: Schedule = browserTimer) {}
  get held(): boolean { return this.cancel !== null; }
  /** The office connection reports a loss for every failed attempt to return; the time runs from the first one. */
  start(letGo: () => void, holdMs = CONNECTION_GRACE_MS): void {
    this.letGo = letGo;
    if (this.lost) return;
    this.lost = true;
    this.cancel = this.schedule(() => { const end = this.letGo; this.settle(); end?.(); }, holdMs);
    this.changed(true);
  }
  /** The office line stands again. The others may still be on their way, so the time runs on, but there is no place to leave any more. */
  back(): void { this.letGo = null; }
  /** The person is back, or has left for good. Until then a period that ran out does not start again. */
  end(): void {
    this.lost = false;
    this.settle();
  }
  private settle(): void {
    this.letGo = null;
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
