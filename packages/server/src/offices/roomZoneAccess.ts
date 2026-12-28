import { hasVoiceRoom, type RoomLayoutZone, type WorldConfig } from "@gammyverse/shared";
import type { PrivateAccessEvent, PrivateConversations } from "./privateConversations.js";
import { restrictedZoneWorld } from "./privateMovement.js";
import type { PrivateAccessFrame } from "./privateZoneAccess.js";

type AccessState = {
  privacy(): PrivateConversations | undefined;
  zones(): RoomLayoutZone[];
  frame(): PrivateAccessFrame;
  sessions(): Iterable<string>;
  invalidateIntent(id: string): void;
  invalidateRoutes(): void;
  geometryChanged(): void;
  project(): void;
  publish(locks: Set<string>): void;
  deliver(events: PrivateAccessEvent[]): void;
};

/** The same per-person access rules constrain manual entry, route search, spawning and dismounts. */
export class RoomZoneAccess {
  locks = new Set<string>();
  reconciling = false;
  private readonly signatures = new Map<string, string>();

  constructor(private readonly state: AccessState) {}

  canEnter(id: string, zoneId: string) {
    const privacy = this.state.privacy();
    const locked = privacy ? privacy.isLocked(zoneId) : this.locks.has(zoneId);
    return !locked || (privacy?.canEnter(id, zoneId) ?? false);
  }

  private denied(id: string, locks: ReadonlySet<string>) {
    return this.state.zones().filter(zone => hasVoiceRoom(zone) && locks.has(zone.id) && !this.canEnter(id, zone.id));
  }

  world(id: string, world: WorldConfig) {
    const locks = this.state.privacy()?.lockedIds() ?? this.locks;
    return locks.size ? restrictedZoneWorld(world, this.denied(id, locks)) : world;
  }

  signature(id: string, locks = this.state.privacy()?.lockedIds() ?? this.locks) {
    return locks.size ? this.denied(id, locks).map(zone => zone.id).sort().join("|") : "";
  }
  forget(id: string) { this.signatures.delete(id); }

  // A projection has one set of locked rooms. Admission to each room is still per person.
  private invalidateChangedRoutes(locks = this.state.privacy()?.lockedIds() ?? this.locks) {
    for (const id of this.state.sessions()) {
      const next = this.signature(id, locks);
      const previous = this.signatures.get(id);
      if (previous !== undefined && previous !== next) this.state.invalidateIntent(id);
      this.signatures.set(id, next);
    }
  }

  /** Reconciliation can itself trigger an access change. Never recursively project the same frame. */
  changed() {
    this.invalidateChangedRoutes();
    if (!this.reconciling) this.state.project();
  }

  refresh() {
    const privacy = this.state.privacy();
    if (!privacy) return;
    this.reconciling = true;
    try { privacy.reconcile(this.state.frame()); }
    finally { this.reconciling = false; }
    const locks = privacy.lockedIds();
    this.invalidateChangedRoutes(locks);
    if (locks.size !== this.locks.size || [...locks].some(id => !this.locks.has(id))) {
      this.state.invalidateRoutes();
      this.locks = locks;
      this.state.geometryChanged();
      this.state.publish(locks);
    }
    this.state.deliver(privacy.drainEvents());
  }

  lockForMeeting(zoneId: string, sessionIds: readonly string[], nowMs: number) {
    const privacy = this.state.privacy();
    if (!privacy) throw new Error("Meeting room access is unavailable.");
    privacy.access.lockForMeeting(zoneId, sessionIds, nowMs);
    this.locks = privacy.lockedIds();
    this.state.geometryChanged();
    this.state.invalidateRoutes();
    this.state.publish(this.locks);
  }
}
