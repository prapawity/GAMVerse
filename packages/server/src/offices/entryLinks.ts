import type { Pool, PoolClient } from "pg";
import { ENTRY_REFUSAL, type InvitationView } from "@gammyverse/shared";
import { database } from "../infra/db.js";
import { tokenHash } from "../infra/tokenHash.js";

/** "join" is a link for one person, "share" one for many. The address of the page says which it is. */
export type EntryLinkKind = "join" | "share";
const TOKEN_FORMAT = /^[A-Za-z0-9_-]{30,100}$/;
const KNOWN_LINKS: Record<EntryLinkKind, string> = { join: "app_office_invites", share: "app_office_share_links" };
/** The same conditions as when the link is accepted. An invitation for one named person is not a link for a visitor. */
const WORKING_LINKS: Record<EntryLinkKind, string> = {
  join: "links.invited_username IS NULL AND links.accepted_at IS NULL AND links.revoked_at IS NULL AND links.expires_at > now()",
  share: "links.revoked_at IS NULL AND links.expires_at > now()",
};
const isKind = (value: unknown): value is EntryLinkKind => value === "join" || value === "share";
const isToken = (value: unknown): value is string => typeof value === "string" && TOKEN_FORMAT.test(value);

/** Used, ended, closed and made-up links all end in this one sentence, so that nobody can tell them apart. */
export class DeadLinkError extends Error {
  readonly reason = ENTRY_REFUSAL.deadLink;
  constructor() { super("This link no longer works. Ask the person who invited you for a new one."); this.name = "DeadLinkError"; }
}

/** For the page behind the link, before anybody signs in or makes an account. */
export async function readInvitation(kind: unknown, token: unknown, store: Pick<Pool, "query"> | null = database): Promise<InvitationView> {
  if (!store || !isKind(kind) || !isToken(token)) return { valid: false };
  const { rows } = await store.query<{ name: string; nickname: string | null }>(
    `SELECT offices.name, inviters.nickname FROM ${KNOWN_LINKS[kind]} links
     JOIN app_offices offices ON offices.id = links.office_id AND offices.archived_at IS NULL
     LEFT JOIN app_users inviters ON inviters.username = links.created_by
     WHERE links.token_hash = $1 AND ${WORKING_LINKS[kind]}`, [tokenHash(token)]);
  // The sign-in name of the inviter stays inside: it is half of what somebody needs to sign in as them.
  return rows[0] ? { valid: true, officeName: rows[0].name, inviterName: rows[0].nickname || null } : { valid: false };
}

/**
 * The office behind a link that no longer works, for somebody who is in it already: people keep the link and open the
 * office with it every morning, and the answer to an accepted link can get lost on the way.
 */
export async function officeOfMember(client: Pick<PoolClient, "query">, kind: EntryLinkKind, token: unknown, username: string): Promise<string | null> {
  if (!isToken(token)) return null;
  const { rows } = await client.query<{ id: string }>(
    `SELECT offices.id FROM ${KNOWN_LINKS[kind]} links JOIN app_offices offices ON offices.id = links.office_id AND offices.archived_at IS NULL
     WHERE links.token_hash = $1 AND (offices.owner_username = $2 OR EXISTS (SELECT 1 FROM app_office_memberships members WHERE members.office_id = offices.id AND members.username = $2))`,
    [tokenHash(token), username]);
  return rows[0]?.id ?? null;
}
