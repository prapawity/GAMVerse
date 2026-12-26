/** Confirmed sign-in access, independent of temporary office/voice network loss. */
export class SessionMediaAccess {
  private allowed = true;
  private listeners = new Set<(allowed: boolean) => void>();
  get available(): boolean {
    return this.allowed;
  }
  set(allowed: boolean): void {
    if (this.allowed === allowed) return;
    this.allowed = allowed;
    for (const listener of this.listeners) listener(allowed);
  }
  subscribe(listener: (allowed: boolean) => void): () => void {
    this.listeners.add(listener);
    listener(this.allowed);
    return () => {
      this.listeners.delete(listener);
    };
  }
}

/** One signed-in account owns this page; media owners release their subscription on teardown. */
export const sessionMediaAccess = new SessionMediaAccess();
