import type { ConversationSnapshot } from "@gammyverse/shared";

/** The same people who stand together again within this time go on as they were. */
export const SAME_PEOPLE_RETURN_MS = 60_000;
/** Somebody who has just come back into the office is given a place in the conversation within this time. */
export const PLACE_AGAIN_LIMIT_MS = 3_000;

/** same: exactly the conversation that was lost. waiting: only people of it are here, the others are still on their way. */
export type ReturnVerdict = "same" | "waiting" | "different";

/** A conversation whose office line was lost. It decides whether what the server says afterwards is still the same one. */
export class LostConversation {
  private readonly people: ReadonlySet<string>;
  private readonly kind;
  private readonly id;
  private readonly room;
  private readonly incarnation;
  private placed = false;
  private readonly hereSinceMs = new Map<string, number>();

  constructor(snapshot: ConversationSnapshot & { conversation: object }, private readonly me: string, readonly microphoneOn: boolean, private readonly lostAtMs: number) {
    const { conversation } = snapshot;
    this.people = new Set(conversation.members.map(member => member.username));
    this.kind = conversation.kind;
    this.id = conversation.id;
    // In the open a conversation has no place of its own, only its people.
    this.room = conversation.kind === "proximity" ? null : conversation.mediaTarget.id;
    this.incarnation = snapshot.roomIncarnationId;
  }

  /** Too long ago for anything to come back by itself. */
  isOver(nowMs: number): boolean { return nowMs - this.lostAtMs > SAME_PEOPLE_RETURN_MS; }

  /** `held`: voice has gone on all the time. `inOffice`: who is in the office now, by sign-in name. */
  judge({ conversation, roomIncarnationId }: ConversationSnapshot, inOffice: ReadonlySet<string>, held: boolean, nowMs: number): ReturnVerdict {
    // The server itself has gone on with this very conversation, whoever has come or gone meanwhile.
    if (held && conversation && conversation.id === this.id && roomIncarnationId === this.incarnation) return "same";
    if (this.isOver(nowMs)) return "different";
    const together = new Set(conversation?.members.map(member => member.username) ?? [this.me]);
    if (conversation) {
      const room = conversation.kind === "proximity" ? null : conversation.mediaTarget.id;
      if (conversation.kind !== this.kind || room !== this.room) return "different";
      for (const person of together) if (!this.people.has(person)) return "different";
      if (together.size === this.people.size) return "same";
      this.placed = true;
    } else if (this.placed) return "different"; // I was there again and have left.
    for (const person of this.people) if (!together.has(person) && this.staysAway(person, inOffice, nowMs)) return "different";
    return "waiting";
  }

  /** Back in the office, but not with me. */
  private staysAway(person: string, inOffice: ReadonlySet<string>, nowMs: number): boolean {
    if (!inOffice.has(person)) { this.hereSinceMs.delete(person); return false; }
    const sinceMs = this.hereSinceMs.get(person) ?? nowMs;
    this.hereSinceMs.set(person, sinceMs);
    return nowMs - sinceMs > PLACE_AGAIN_LIMIT_MS;
  }
}
