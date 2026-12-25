import type { Conversation, ConversationKind, ConversationSnapshot } from "@gammyverse/shared";

export type SharePerson = { readonly username: string; readonly name: string };
/** The conversation I am in, as far as a shared screen is concerned: the others. */
export interface ShareTalk { readonly id: string; readonly kind: ConversationKind; readonly others: readonly SharePerson[] }

export function shareTalk(snapshot: ConversationSnapshot | null, me: string | null): ShareTalk | null {
  const conversation: Conversation | null = snapshot?.conversation ?? null;
  return conversation && { id: conversation.id, kind: conversation.kind, others: conversation.members.filter(member => member.username !== me).map(member => ({ username: member.username, name: member.displayName || member.username })) };
}

/** goOn: it may be shown. ask: somebody is here who has not seen it. wait: there is nobody to show it to. */
export type ShareCourse = "goOn" | "ask" | "wait";

/**
 * Whether an interrupted screen may be shown again without a question: only when everybody who is here has seen it before.
 * `seenBy` is null until it has been shown for the first time; then the presenter has just chosen to show it here.
 */
export function shareCourse(talk: ShareTalk | null, seenBy: ReadonlySet<string> | null): ShareCourse {
  if (!talk) return "wait";
  if (!seenBy) return "goOn";
  if (talk.others.length === 0) return "wait";
  return talk.others.every(person => seenBy.has(person.username)) ? "goOn" : "ask";
}

/**
 * Who has come while the screen is shown. Somebody who enters a room comes to its meeting and sees what is shown there.
 * In the open people pass by: they see it only when the presenter says so.
 */
export function newcomers(talk: ShareTalk, seenBy: ReadonlySet<string>): readonly SharePerson[] {
  return talk.kind === "proximity" ? talk.others.filter(person => !seenBy.has(person.username)) : [];
}
