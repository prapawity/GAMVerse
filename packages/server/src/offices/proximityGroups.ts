import { randomBytes } from "node:crypto";

/** How long a person stands near a group before joining its voice room; somebody who only brushes past is not added. */
export const GROUP_JOIN_DWELL_MS = 1_000;
/** How long two groups stand together before the smaller one moves into the room of the larger one, which cuts it briefly. */
export const GROUP_MERGE_DWELL_MS = 3_000;
const GROUP_ID_BYTES = 12;

type Neighbors = ReadonlyMap<string, ReadonlySet<string>>;
export type ProximityGroupMove = { sessionId: string; previousGroupId: string | null; groupId: string | null };
export type ProximityGroupChanges = { moves: ProximityGroupMove[]; leavers: Map<string, Set<string>> };

/**
 * Voice groups of people in the open, one media room each. The largest surviving part keeps the room, so nobody
 * who stays is reconnected when others come and go. A part that splits off gets a new room, and so does a group
 * that forms again after it dissolved.
 */
export class ProximityGroups {
  private roomBySession: ReadonlyMap<string, number> = new Map();
  private groupBySession = new Map<string, string>();
  private membersByGroup = new Map<string, Set<string>>();
  /** Since when a pair that is not in one group yet has been near each other. */
  private nearSinceMs = new Map<string, number>();
  constructor(private readonly createId: () => string = () => randomBytes(GROUP_ID_BYTES).toString("hex")) {}

  get size(): number { return this.groupBySession.size; }
  get(sessionId: string): string | undefined { return this.groupBySession.get(sessionId); }
  members(groupId: string): ReadonlySet<string> { return this.membersByGroup.get(groupId) ?? new Set(); }
  delete(sessionId: string): void {
    this.membersByGroup.get(this.groupBySession.get(sessionId) ?? "")?.delete(sessionId);
    this.groupBySession.delete(sessionId);
  }

  update(neighbors: Neighbors, nowMs: number, indoor: ReadonlyMap<string, number> = new Map()): ProximityGroupChanges {
    const parts = connectedParts(this.links(neighbors, nowMs));
    // Room membership takes effect immediately, without a quadratic graph or proximity dwell.
    const occupants = new Map<number, Set<string>>();
    for (const [session, room] of indoor) {
      const members = occupants.get(room) ?? new Set<string>();
      members.add(session);
      occupants.set(room, members);
    }
    for (const members of occupants.values()) if (members.size > 1) parts.push(members);
    const next = this.assignIds(parts, indoor);
    this.roomBySession = indoor;
    const nextBySession = new Map<string, string>();
    for (const [groupId, members] of next) for (const member of members) nextBySession.set(member, groupId);

    const leavers = new Map<string, Set<string>>();
    for (const [groupId, members] of this.membersByGroup) {
      const left = [...members].filter(member => nextBySession.get(member) !== groupId);
      if (left.length) leavers.set(groupId, new Set(left));
    }
    const moves: ProximityGroupMove[] = [];
    for (const sessionId of new Set([...this.groupBySession.keys(), ...nextBySession.keys()])) {
      const previousGroupId = this.groupBySession.get(sessionId) ?? null;
      const groupId = nextBySession.get(sessionId) ?? null;
      if (groupId !== previousGroupId) moves.push({ sessionId, previousGroupId, groupId });
    }
    this.groupBySession = nextBySession;
    this.membersByGroup = next;
    return { moves, leavers };
  }

  /** Neighbours that share a conversation now. People already in one group stay linked while they are neighbours. */
  private links(neighbors: Neighbors, nowMs: number): Map<string, string[]> {
    const nearSinceMs = new Map<string, number>();
    const links = new Map<string, string[]>([...neighbors.keys()].map(id => [id, []]));
    const nearAGroup = (sessionId: string) => [...neighbors.get(sessionId) ?? []].some(id => this.groupBySession.has(id));
    for (const [first, nearby] of neighbors) for (const second of nearby) {
      if (first > second) continue;
      const firstGroup = this.groupBySession.get(first);
      const secondGroup = this.groupBySession.get(second);
      if (!firstGroup || firstGroup !== secondGroup) {
        const key = `${first} ${second}`;
        const sinceMs = this.nearSinceMs.get(key) ?? nowMs;
        nearSinceMs.set(key, sinceMs);
        // Two people meeting on their own talk at once. If a group is near, they wait and join it together,
        // instead of opening a room of their own and leaving it a second later.
        const dwellMs = firstGroup && secondGroup ? GROUP_MERGE_DWELL_MS
          : firstGroup || secondGroup || nearAGroup(first) || nearAGroup(second) ? GROUP_JOIN_DWELL_MS : 0;
        if (nowMs - sinceMs < dwellMs) continue;
      }
      links.get(first)?.push(second);
      links.get(second)?.push(first);
    }
    this.nearSinceMs = nearSinceMs;
    return links;
  }

  /** Each earlier group goes to the part holding most of its members; every other part gets a new id. */
  private assignIds(parts: readonly Set<string>[], indoor: ReadonlyMap<string, number>): Map<string, Set<string>> {
    const claims: { part: Set<string>; groupId: string; count: number }[] = [];
    for (const part of parts) {
      const counts = new Map<string, number>();
      for (const member of part) {
        // A media room must never follow a group through a wall or door.
        if (this.roomBySession.get(member) !== indoor.get(member)) continue;
        const groupId = this.groupBySession.get(member);
        if (groupId) counts.set(groupId, (counts.get(groupId) ?? 0) + 1);
      }
      for (const [groupId, count] of counts) claims.push({ part, groupId, count });
    }
    const idByPart = new Map<Set<string>, string>();
    const taken = new Set<string>();
    for (const { part, groupId } of claims.sort((a, b) => b.count - a.count)) {
      if (idByPart.has(part) || taken.has(groupId)) continue;
      idByPart.set(part, groupId);
      taken.add(groupId);
    }
    return new Map(parts.map(part => [idByPart.get(part) ?? this.createId(), part]));
  }
}

function connectedParts(links: ReadonlyMap<string, readonly string[]>): Set<string>[] {
  const visited = new Set<string>();
  const parts: Set<string>[] = [];
  for (const start of links.keys()) {
    if (visited.has(start)) continue;
    const part = new Set<string>();
    const pending = [start];
    while (pending.length) {
      const current = pending.pop()!;
      if (visited.has(current)) continue;
      visited.add(current);
      part.add(current);
      pending.push(...links.get(current) ?? []);
    }
    if (part.size > 1) parts.push(part);
  }
  return parts;
}
