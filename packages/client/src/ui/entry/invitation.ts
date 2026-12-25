import { isInvitationView, type EntryLink, type InvitationView } from "@gammyverse/shared";
import { sayNow } from "../words/sayNow";
import { wordsNow } from "../words/wordsNow";
import { requestJson } from "./plainRequest";

const WORDS = wordsNow({ notChecked: "invited.notChecked" });

export async function readInvitationView(endpoint: string, link: EntryLink, request: { signal?: AbortSignal; fetcher?: typeof fetch } = {}): Promise<InvitationView> {
  const answer = await requestJson<unknown>(`${endpoint}/office-invites/look`, { method: "POST", body: link, failure: WORDS.notChecked, ...request });
  if (!isInvitationView(answer)) throw new Error(WORDS.notChecked);
  return answer;
}
export const invitationSentence = ({ inviterName: name, officeName: office }: Extract<InvitationView, { valid: true }>) => name ? sayNow("invited.by", { name, office }) : sayNow("invited.to", { office });
