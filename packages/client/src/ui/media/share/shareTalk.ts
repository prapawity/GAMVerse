import type { ConversationSnapshot } from "@gammyverse/shared";

export type SharePerson = { readonly username: string; readonly name: string };
/** The conversation I am in, as far as a shared screen is concerned: the others. */
export interface ShareTalk { readonly id: string; readonly others: readonly SharePerson[] }

export function shareTalk(snapshot: ConversationSnapshot | null, me: string | null): ShareTalk | null {
  const conversation = snapshot?.conversation ?? null;
  return conversation && { id: conversation.id, others: conversation.members.filter(member => member.username !== me).map(member => ({ username: member.username, name: member.displayName || member.username })) };
}
export const usernamesOf = (talk: ShareTalk | null): readonly string[] => talk?.others.map(person => person.username) ?? [];

/** Whom the presenter has not shown the screen to: neither there when Share was pressed, nor let in later. */
export const strangers = (talk: ShareTalk, allowed: ReadonlySet<string>): readonly SharePerson[] => talk.others.filter(person => !allowed.has(person.username));

/** goOn: it may be shown. ask: somebody is here who was not there before. wait: there is nobody to show it to. */
export type ShareCourse = "goOn" | "ask" | "wait";

/** Whether a screen that nobody sees now may be shown without a question: only when nobody is here who was not there before. */
export function shareCourse(talk: ShareTalk | null, allowed: ReadonlySet<string>): ShareCourse {
  if (!talk || talk.others.length === 0) return "wait";
  return strangers(talk, allowed).length === 0 ? "goOn" : "ask";
}
