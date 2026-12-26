type LockRoom = { send(type: string, payload: unknown): void };
export type MapEditorLease = { room: LockRoom; released: boolean };
/** Each grant belongs to its own room and read. An old read cannot release a newer grant. */
export class MapEditorLock {
  private active: MapEditorLease | null = null;
  private editor: MapEditorLease | null = null;
  grant(room: LockRoom): MapEditorLease {
    return this.active = { room, released: false };
  }
  own(lease: MapEditorLease): void { if (this.current(lease)) this.editor = lease; }
  releaseEditor(): void { this.release(this.editor); }
  releasePending(): void { if (this.active !== this.editor) this.release(this.active); }
  /** A departed room cannot grant ownership to an HTTP response that arrives later. */
  left(room: LockRoom): void {
    for (const lease of [this.active, this.editor]) if (lease?.room === room) lease.released = true;
    if (this.active?.room === room) this.active = null;
    if (this.editor?.room === room) this.editor = null;
  }
  capture(): MapEditorLease | null { return this.active; }
  current(lease: MapEditorLease): boolean { return this.active === lease && !lease.released; }
  release(lease = this.active): void {
    if (!lease || lease.released) return;
    lease.released = true;
    if (this.editor === lease) this.editor = null;
    if (this.active && this.active !== lease && this.active.room === lease.room) return;
    if (this.active === lease) this.active = null;
    try { lease.room.send("map-edit-lock", { active: false }); } catch { /* Leaving the room releases its lock on the server. */ }
  }
}
