import { isOfficeShareAcceptance } from "./officeShareLinks.js";

/** The secret part of an address that the server made: an invitation, a new password, the end of a Google sign-up. */
export const LINK_TOKEN_MIN_CHARACTERS = 30;
export const LINK_TOKEN_MAX_CHARACTERS = 100;
const LINK_TOKEN_PATTERN = new RegExp(`^[A-Za-z0-9_-]{${LINK_TOKEN_MIN_CHARACTERS},${LINK_TOKEN_MAX_CHARACTERS}}$`);
export const isLinkToken = (value: unknown): value is string => typeof value === "string" && LINK_TOKEN_PATTERN.test(value);

/** "join" is a link for one person, "share" one for many. The address of the page says which it is. */
export type EntryLink = { kind: "join" | "share"; token: string };
export function isEntryLink(value: unknown): value is EntryLink {
  if (typeof value !== "object" || value === null) return false;
  const { kind, token } = value as Record<string, unknown>;
  return kind === "join" && isLinkToken(token) || kind === "share" && isOfficeShareAcceptance({ token });
}
