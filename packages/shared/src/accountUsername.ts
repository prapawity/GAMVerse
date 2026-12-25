export const USERNAME_MIN_CHARACTERS = 3;
export const USERNAME_MAX_CHARACTERS = 24;
/** The rule below in words, for the form and for a refusal of the server. */
export const USERNAME_RULE_TEXT = `${USERNAME_MIN_CHARACTERS} to ${USERNAME_MAX_CHARACTERS} English letters or numbers. Dot, dash and underscore are fine, spaces are not.`;
export const DISPLAY_NAME_MAX_CHARACTERS = 32;
export const PASSWORD_MIN_CHARACTERS = 8;
export const PASSWORD_MAX_CHARACTERS = 128;
const ACCOUNT_USERNAME_PATTERN = new RegExp(`^[a-z0-9_.-]{${USERNAME_MIN_CHARACTERS},${USERNAME_MAX_CHARACTERS}}$`);
const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/;
const ACCENTS = /[\u0300-\u036f]/g;

/** The name a person signs in with. Only Latin letters, because it is also part of addresses and mentions. */
export function normalizeAccountUsername(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const username = value.trim().toLowerCase();
  return ACCOUNT_USERNAME_PATTERN.test(username) ? username : null;
}

/** The name other people see, in any language. Null when it is left empty, undefined when it cannot be used. */
export function normalizeDisplayName(value: unknown): string | null | undefined {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string") return undefined;
  const name = value.trim();
  if (!name) return null;
  return name.length <= DISPLAY_NAME_MAX_CHARACTERS && !CONTROL_CHARACTERS.test(name) ? name : undefined;
}

/** "Somsri Jaidee" gives "somsri.jaidee". Null when the name has too few Latin letters, for example a Thai name. */
export function suggestUsername(displayName: string): string | null {
  const words = displayName.normalize("NFKD").replace(ACCENTS, "").toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  return normalizeAccountUsername(words.join(".").slice(0, USERNAME_MAX_CHARACTERS).replace(/\.+$/, ""));
}

/** Other sign-in names close to a taken one, best first: somsri2, somsri3, … */
export function similarUsernames(username: string, count: number): string[] {
  return Array.from({ length: count }, (_, index) => {
    const number = String(index + 2);
    return username.slice(0, USERNAME_MAX_CHARACTERS - number.length) + number;
  });
}
