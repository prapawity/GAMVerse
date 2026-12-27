import { ENTRY_REFUSAL } from "@gammyverse/shared";
import { readOfficeList, type OfficeList } from "../entry/arrival";
import { PlainError, plainText, requestJson } from "../entry/plainRequest";
import { sayNow } from "../words/sayNow";
import type { ManagedOffice } from "./officeManagement";

export type OfficeInvite = { id: string; officeId: string; officeName: string; inviter: string; role: "admin" | "user"; expiresAt: string };
export type InvitationResult =
  | { accepted: false; problem: string }
  | { accepted: true; problem: string }
  | { accepted: true; office: ManagedOffice; list: OfficeList<ManagedOffice, OfficeInvite> };

/** A newly arrived invitation need not be in the list from sign-in. Read the role and owner after acceptance. */
export async function acceptInvitation(endpoint: string, invite: Pick<OfficeInvite, "id" | "officeId">,
  request: { signal?: AbortSignal; fetcher?: typeof fetch } = {}): Promise<InvitationResult> {
  try {
    const { officeId } = await requestJson<{ officeId?: unknown }>(`${endpoint}/office-invites/accept`, {
      method: "POST", body: { inviteId: invite.id }, failure: sayNow("lobby.notAccepted"), ...request,
    });
    if (!officeId || officeId !== invite.officeId) return { accepted: false, problem: sayNow("lobby.notAccepted") };
  } catch (cause) {
    const expired = cause instanceof PlainError && cause.failure.reason === ENTRY_REFUSAL.deadLink;
    return { accepted: false, problem: expired ? sayNow("lobby.invitationEnded") : plainText(cause, sayNow("lobby.notAccepted")) };
  }
  try {
    const list = await readOfficeList<ManagedOffice, OfficeInvite>({ endpoint, ...request });
    const office = list.offices.find(item => item.id === invite.officeId);
    if (office) return { accepted: true, office, list };
  } catch {
    // The invitation has been used. Refresh the lobby instead of asking for a second acceptance.
  }
  return { accepted: true, problem: sayNow("lobby.acceptedNotOpened") };
}
