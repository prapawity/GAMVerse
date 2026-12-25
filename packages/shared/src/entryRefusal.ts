/**
 * Why the server did not let somebody in. The browser chooses its words by this value and never by the sentence that
 * comes with it, so a text can change on one side only.
 */
export const ENTRY_REFUSAL = {
  /** The account is paused. Told only to somebody who proved that it is theirs. */
  paused: "paused",
  /** The invitation was used, has ended, was closed or never existed. All four give the same answer. */
  deadLink: "dead-link",
} as const;
export type EntryRefusal = (typeof ENTRY_REFUSAL)[keyof typeof ENTRY_REFUSAL];

/** What a visitor may know about an invitation before signing in. The link itself is a long random secret. */
export type InvitationView = { valid: false } | { valid: true; officeName: string; inviterName: string | null };
export function isInvitationView(value: unknown): value is InvitationView {
  if (typeof value !== "object" || value === null) return false;
  const { valid, officeName, inviterName } = value as Record<string, unknown>;
  return valid === false || valid === true && typeof officeName === "string" && (inviterName === null || typeof inviterName === "string");
}

/** How somebody reaches the person who looks after GAMVerse. A maintainer writes it, everybody may read it. */
export const HELP_CONTACT_MAX_CHARACTERS = 120;
export function normalizeHelpContact(value: unknown): string | null | undefined {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string") return undefined;
  const contact = value.trim().replace(/\s+/g, " ");
  if (!contact) return null;
  return contact.length <= HELP_CONTACT_MAX_CHARACTERS ? contact : undefined;
}
