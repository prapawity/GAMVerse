import { refuseJoin } from "./officeAdmission.js";

/** How long a join waits for the office room that somebody else is opening. Far above the slowest creation seen. */
const ROOM_OPENING_WAIT_MS = 15_000;
/** The person who may open the room has to begin within this time, or the next one may. */
const OPENING_CLAIM_MS = 3_000;

type Entry<Room> = { room: Room | null; open: boolean; changed: Promise<void>; change: () => void; claimTimer?: ReturnType<typeof setTimeout> };

/**
 * One office has one room. Colyseus lets others wait about a second for the first person to open it and then lets each
 * of them open a room of its own: colleagues in copies of the office that cannot see each other.
 */
export class OfficeRoomDirectory<Room extends object> {
  private readonly entries = new Map<string, Entry<Room>>();

  constructor(private readonly openingWaitMs = ROOM_OPENING_WAIT_MS, private readonly claimMs = OPENING_CLAIM_MS) {}

  /** True when the join may go on: the room is open, or this join is the one that opens it. False after too long a wait. */
  async admit(officeId: string): Promise<boolean> {
    const deadlineAtMs = performance.now() + this.openingWaitMs;
    for (;;) {
      const entry = this.entries.get(officeId);
      if (!entry) { this.claim(officeId); return true; }
      if (entry.open) return true;
      const leftMs = deadlineAtMs - performance.now();
      if (leftMs <= 0) return false;
      let timer: ReturnType<typeof setTimeout> | undefined;
      await Promise.race([entry.changed, new Promise<void>(resolve => { timer = setTimeout(resolve, leftMs); })]);
      clearTimeout(timer);
    }
  }

  /** Called first in a new room. False when the office already has a room, open or opening. */
  begin(officeId: string, room: Room): boolean {
    const entry = this.entries.get(officeId) ?? this.add(officeId);
    if (entry.room && entry.room !== room) return false;
    clearTimeout(entry.claimTimer);
    entry.room = room;
    return true;
  }

  /**
   * For everything a room waits for while it opens. Colyseus closes a room that needs more than 15 s, and the next
   * person opens another one. A late answer must not bring the closed room back beside it.
   */
  async whileOpening<Answer>(officeId: string, room: Room, waiting: Promise<Answer>): Promise<Answer> {
    const answer = await waiting;
    if (this.entries.get(officeId)?.room !== room) throw refuseJoin("starting", "The office took too long to open. Please try again.");
    return answer;
  }

  /** The room can be found by the next join. */
  opened(room: Room) {
    const entry = [...this.entries.values()].find(candidate => candidate.room === room);
    if (!entry) return;
    entry.open = true;
    entry.change();
  }

  /** The room is gone or could not be opened. Somebody who waits may open a new one. */
  closed(room: Room) {
    for (const [officeId, entry] of this.entries) if (entry.room === room) this.remove(officeId, entry);
  }

  openRoom(officeId: string): Room | undefined {
    const entry = this.entries.get(officeId);
    return entry?.open ? entry.room ?? undefined : undefined;
  }

  private claim(officeId: string) {
    const entry = this.add(officeId);
    entry.claimTimer = setTimeout(() => { if (!entry.room) this.remove(officeId, entry); }, this.claimMs);
    entry.claimTimer.unref();
  }

  private add(officeId: string): Entry<Room> {
    let change = () => {};
    const changed = new Promise<void>(resolve => { change = resolve; });
    const entry: Entry<Room> = { room: null, open: false, changed, change };
    this.entries.set(officeId, entry);
    return entry;
  }

  private remove(officeId: string, entry: Entry<Room>) {
    clearTimeout(entry.claimTimer);
    if (this.entries.get(officeId) === entry) this.entries.delete(officeId);
    entry.change();
  }
}
