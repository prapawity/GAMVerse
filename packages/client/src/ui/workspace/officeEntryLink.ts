import { isOfficeShareAcceptance } from "@gammyverse/shared";
import { requestJson } from "../entry/plainRequest";

const ACCEPT_ERROR_LABEL = "Could not take you into the office. Try again.";

export function getInviteRouteToken(path: string): string | null {
  return path.match(/^\/join\/([A-Za-z0-9_-]{30,100})\/?$/)?.[1] ?? null;
}
export function getOfficeShareRouteToken(path: string): string | null {
  const token = path.match(/^\/share\/([^/]+)\/?$/)?.[1];
  const candidate = { token };
  return isOfficeShareAcceptance(candidate) ? candidate.token : null;
}
type Request = { signal?: AbortSignal; fetcher?: typeof fetch };

/** Called only after account authentication; URL/history changes belong to the coordinator. */
export async function acceptOfficeEntryLink(endpoint: string, path: string, request: Request = {}): Promise<string | null> {
  const shareToken = getOfficeShareRouteToken(path), token = shareToken ?? getInviteRouteToken(path);
  if (!token) return null;
  const { officeId } = await requestJson<{ officeId?: unknown }>(`${endpoint}${shareToken ? "/office-invites/share-links/accept" : "/office-invites/accept"}`, { method: "POST", body: { token }, failure: ACCEPT_ERROR_LABEL, ...request });
  if (typeof officeId !== "string" || officeId.length === 0) throw new Error(ACCEPT_ERROR_LABEL);
  return officeId;
}

/** Accept a username-targeted invite when its recipient follows a direct office URL. */
export async function acceptPendingOfficeInvite(endpoint: string, officeId: string, invites: readonly { id: string; officeId: string }[], request: Request = {}): Promise<boolean> {
  const invite = invites.find((item) => item.officeId === officeId);
  if (!invite) return false;
  await requestJson(`${endpoint}/office-invites/accept`, { method: "POST", body: { inviteId: invite.id }, failure: ACCEPT_ERROR_LABEL, ...request });
  return true;
}
