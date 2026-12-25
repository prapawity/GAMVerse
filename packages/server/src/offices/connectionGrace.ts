/** People whose connection dropped and who may be back in a moment. Each hold ends once: by return, by departure, or by time. */
export class ConnectionGrace {
  private readonly holds = new Map<string, { timer: ReturnType<typeof setTimeout>; expire: () => void }>();

  constructor(private readonly graceMs: number) {}

  /** Keeps the person's place; `expire` runs when the time is up, or at once through `expireNow`. */
  hold(sessionId: string, expire: () => void): void {
    this.end(sessionId);
    const timer = setTimeout(() => this.expireNow(sessionId), this.graceMs);
    timer.unref?.();
    this.holds.set(sessionId, { timer, expire });
  }
  /** The person is back, or gone for good: nothing is left to do later. */
  end(sessionId: string): void {
    const hold = this.holds.get(sessionId);
    if (!hold) return;
    clearTimeout(hold.timer);
    this.holds.delete(sessionId);
  }
  expireNow(sessionId: string): void {
    const hold = this.holds.get(sessionId);
    this.end(sessionId);
    hold?.expire();
  }
  clear(): void { for (const sessionId of [...this.holds.keys()]) this.end(sessionId); }
}
