import { isInvitationView, type InvitationView } from "@gammyverse/shared";
import type { EntryLink } from "./entryNotice";
import { requestJson } from "./plainRequest";

export const INVITATION_WORDS = {
  looking: "Looking at your invitation…", notChecked: "Could not look at your invitation. Try again.",
  deadTitle: "This invitation link no longer works", dead: "Ask the person who invited you for a new one. If you have an account already, sign in.", signIn: "Sign in",
};

export async function readInvitationView(endpoint: string, link: EntryLink, request: { signal?: AbortSignal; fetcher?: typeof fetch } = {}): Promise<InvitationView> {
  const answer = await requestJson<unknown>(`${endpoint}/office-invites/look`, { method: "POST", body: link, failure: INVITATION_WORDS.notChecked, ...request });
  if (!isInvitationView(answer)) throw new Error(INVITATION_WORDS.notChecked);
  return answer;
}
export const invitationSentence = (invitation: Extract<InvitationView, { valid: true }>) => invitation.inviterName ? `${invitation.inviterName} invites you to ${invitation.officeName}.` : `You are invited to ${invitation.officeName}.`;
