import type { Conversation, ConversationSnapshot } from "@gammyverse/shared";

/** The same people who stand together again within this time go on as they were. */
export const SAME_PEOPLE_RETURN_MS = 60_000;
/** Somebody who has just come back into the office is given a place in the conversation within this time. */
export const PLACE_AGAIN_LIMIT_MS = 3_000;

/** Somebody whose last neighbour in the open has gone keeps the wish to talk for this long. */
export const LEFT_ALONE_RETURN_MS = 30_000;

/** same: exactly the conversation that was lost. waiting: only people of it are here, the others are still on their way. */
export type ReturnVerdict = "same" | "waiting" | "different";

/** Something that has interrupted a conversation, and what the server says afterwards. */
export interface Interruption {
  readonly microphoneOn: boolean;
  /** The line stood all the time; the others have gone. */
  readonly alone: boolean;
  isOver(nowMs: number): boolean;
  judge(snapshot: ConversationSnapshot, inOffice: ReadonlySet<string>, held: boolean, nowMs: number): ReturnVerdict;
}

/** The last neighbour in the open is gone: a page loaded again, a short network problem, a few steps aside. */
export class LeftAlone implements Interruption {
  readonly alone = true;
  readonly microphoneOn = true;
  private readonly people: ReadonlySet<string>;
  constructor(conversation: Conversation, private readonly sinceMs: number) { this.people = new Set(conversation.members.map(member => member.username)); }
  static after(before: ConversationSnapshot | null, now: ConversationSnapshot, nowMs: number): LeftAlone | null {
    return before?.conversation?.kind === "proximity" && !now.conversation ? new LeftAlone(before.conversation, nowMs) : null;
  }
  isOver(nowMs: number): boolean { return nowMs - this.sinceMs > LEFT_ALONE_RETURN_MS; }
  /** Fewer people than before are fine, one new person is not. */
  judge({ conversation }: ConversationSnapshot, _inOffice: ReadonlySet<string>, _held: boolean, nowMs: number): ReturnVerdict {
    if (this.isOver(nowMs)) return "different";
    if (!conversation) return "waiting";
    return conversation.kind === "proximity" && conversation.members.every(member => this.people.has(member.username)) ? "same" : "different";
  }
}

/** A conversation whose office line was lost. It decides whether what the server says afterwards is still the same one. */
export class LostConversation implements Interruption {
  readonly alone = false;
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
