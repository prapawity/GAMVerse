/** How often the people in the voice rooms are compared with the people who may be there. */
export const MEDIA_AUDIENCE_CHECK_INTERVAL_MS = 3_000;
/** LiveKit renews the ticket of a connected person to about 10 minutes, so an empty room is watched for longer than that. */
export const EMPTY_ROOM_WATCH_MS = 12 * 60_000;
/** Somebody who was removed from the same room this often does not come back by accident. */
export const REPEATED_RETURN_COUNT = 3;

type Dependencies = {
  /** How many people are in each of these rooms; rooms that do not exist are left out. */
  occupancy(roomNames: string[]): Promise<ReadonlyMap<string, number>>;
  identities(roomName: string): Promise<string[]>;
  remove(roomName: string, identities: string[]): Promise<void>;
  /** Called once per person and room, for the operator's log. */
  repeatedReturn(roomName: string, identity: string): void;
  nowMs(): number;
};
export type MediaAudiences = ReadonlyMap<string, ReadonlySet<string>>;

/**
 * Removes people from voice rooms they no longer belong to. LiveKit cannot revoke a ticket, so somebody who left or was
 * removed could come back with the old one, again and again. This only cleans up behind them: what keeps a conversation
 * private is the list of listeners every speaker gives the media server (`voiceAudience.ts` in the client). Only rooms
 * this process issued tickets for are watched, because other servers may share the same LiveKit.
 */
export class MediaAudience {
  private readonly watchedUntilMs = new Map<string, number>();
  private readonly removals = new Map<string, Map<string, number>>();
  private running = false;
  constructor(private readonly dependencies: Dependencies) {}

  /** Called for every ticket. */
  watch(roomName: string): void { this.watchedUntilMs.set(roomName, this.dependencies.nowMs() + EMPTY_ROOM_WATCH_MS); }

  /** Returns how many people were removed. `audiences` is read after the rooms were listed, so nobody who just got access is hit. Null: nobody can be judged. */
  async check(audiences: () => MediaAudiences | null): Promise<number> {
    if (this.running || !this.watchedUntilMs.size) return 0;
    this.running = true;
    try {
      const occupied = [...await this.dependencies.occupancy([...this.watchedUntilMs.keys()])].flatMap(([name, count]) => count > 0 ? [name] : []);
      for (const roomName of occupied) this.watch(roomName);
      for (const [roomName, untilMs] of this.watchedUntilMs) if (untilMs <= this.dependencies.nowMs()) { this.watchedUntilMs.delete(roomName); this.removals.delete(roomName); }
      const present = await Promise.all(occupied.map(async roomName => ({ roomName, identities: await this.dependencies.identities(roomName) })));
      const allowed = audiences();
      if (!allowed) return 0;
      const strangers = present.map(({ roomName, identities }) => ({ roomName, identities: identities.filter(identity => !allowed.get(roomName)?.has(identity)) }))
        .filter(({ identities }) => identities.length);
      await Promise.all(strangers.map(({ roomName, identities }) => this.dependencies.remove(roomName, identities)));
      for (const { roomName, identities } of strangers) for (const identity of identities) this.countRemoval(roomName, identity);
      return strangers.reduce((sum, { identities }) => sum + identities.length, 0);
    } finally { this.running = false; }
  }

  private countRemoval(roomName: string, identity: string): void {
    const counts = this.removals.get(roomName) ?? new Map<string, number>();
    const count = (counts.get(identity) ?? 0) + 1;
    this.removals.set(roomName, counts.set(identity, count));
    if (count === REPEATED_RETURN_COUNT) this.dependencies.repeatedReturn(roomName, identity);
  }
}
