import { ENTRY_REFUSAL } from "@gammyverse/shared";
import { getMeetingRouteOfficeId } from "../meetings/meetingRoute";
import { acceptOfficeEntryLink, acceptPendingOfficeInvite } from "../workspace/officeEntryLink";
import { wordsNow } from "../words/wordsNow";
import { CHARACTER_ROUTE, FORGOT_ROUTE, LOBBY_ROUTE } from "../workspace/defaultAppRoute";
import { inviteRequestText, type EntryNotice } from "./entryNotice";
import { PlainError, requestJson } from "./plainRequest";

const WORDS = wordsNow({ notLoaded: "lobby.notLoaded" });
type Listed = { id: string };
export type OfficeList<Office, Invite> = { offices: Office[]; invites: Invite[] };
export type Arrival<Office, Invite> = OfficeList<Office, Invite> & {
  destination: Office | null;
  /** The office is the one in the address already, so the address stays. */
  addressed: boolean;
  /** The address leads nowhere for this person: show the start page instead, and say why. */
  leaveAddress: boolean;
  notice: EntryNotice | null;
};
type Options = { endpoint: string; path: string; origin: string; username: string; savedOfficeId: string | null; signal?: AbortSignal; fetcher?: typeof fetch };

export const officeIdOfAddress = (path: string) => path.match(/^\/office\/([0-9a-f-]{36})\/?$/i)?.[1]?.toLowerCase() ?? getMeetingRouteOfficeId(path);
export const isMaintainerAddress = (path: string) => path === "/maintainer" || path.startsWith("/maintainer/");

/** Pages that a signed-in person has no use for. They lead to the start page, and the person stays signed in. */
export function wayBack(path: string, role: string): { notice: EntryNotice | null } | null {
  if (isMaintainerAddress(path) && role !== "maintainer") return { notice: { kind: "maintainersOnly" } };
  return path === FORGOT_ROUTE ? { notice: null } : null;
}

/** Resolve the landing address before any office restoration or privileged UI mounts. */
export function signedInRoute(path: string, role: "maintainer" | "user", hasCharacter: boolean) {
  const back = wayBack(path, role);
  if (!back && path !== "/" && path !== LOBBY_ROUTE) return { path, notice: null };
  const home = role === "maintainer" ? "/maintainer" : hasCharacter ? LOBBY_ROUTE : CHARACTER_ROUTE;
  return { path: home, notice: back?.notice ?? null };
}

export async function readOfficeList<Office, Invite>({ endpoint, signal, fetcher }: Pick<Options, "endpoint" | "signal" | "fetcher">): Promise<OfficeList<Office, Invite>> {
  const { offices, invites } = await requestJson<{ offices?: Office[]; invites?: Invite[] }>(`${endpoint}/offices`, { failure: WORDS.notLoaded, signal, fetcher });
  return { offices: offices ?? [], invites: invites ?? [] };
}

/**
 * What a signed-in person finds behind an address: takes the invitation in it, reads the list of offices and finds the
 * office to open. It can be repeated after a failure, because the server lets members use their invitation again.
 */
export async function loadArrival<Office extends Listed, Invite extends { id: string; officeId: string }>(options: Options): Promise<Arrival<Office, Invite>> {
  const { endpoint, path, origin, username, savedOfficeId, signal, fetcher = fetch } = options;
  const request = { signal, fetcher };
  let invited: string | null = null, notice: EntryNotice | null = null;
  try { invited = await acceptOfficeEntryLink(endpoint, path, request); }
  catch (cause) {
    if (!(cause instanceof PlainError && cause.failure.reason === ENTRY_REFUSAL.deadLink)) throw cause;
    notice = { kind: "deadLink" };
  }
  let list = await readOfficeList<Office, Invite>({ endpoint, ...request });
  const find = (id: string | null) => list.offices.find((office) => office.id === id) ?? null;
  const done = (more: Partial<Arrival<Office, Invite>>): Arrival<Office, Invite> => ({ ...list, destination: null, addressed: false, leaveAddress: false, notice: null, ...more });
  if (notice) return done({ leaveAddress: true, notice });
  if (invited) return done({ destination: find(invited), leaveAddress: true });
  const wanted = officeIdOfAddress(path);
  if (wanted) {
    if (!find(wanted) && await acceptPendingOfficeInvite(endpoint, wanted, list.invites, request)) list = await readOfficeList<Office, Invite>({ endpoint, ...request });
    const destination = find(wanted);
    if (destination) return done({ destination, addressed: true });
    return done({ leaveAddress: true, notice: notInvitedNotice(username, `${origin}${path}`) });
  }
  return done(isMaintainerAddress(path) || path === LOBBY_ROUTE || path === LOBBY_ROUTE + "/" ? {} : { destination: find(savedOfficeId) });
}

export const notInvitedNotice = (username: string, address: string): EntryNotice => ({ kind: "notInvited", copy: inviteRequestText(username, address) });
