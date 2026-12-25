export interface TextPart { readonly text: string; readonly found: boolean }

/** Cuts a name at the letters that were searched for, so that they can be marked. */
export function foundParts(text: string, search: string): TextPart[] {
  const wanted = search.trim().toLowerCase(), at = wanted ? text.toLowerCase().indexOf(wanted) : -1;
  // Some letters change their length in lower case; then the place would be wrong.
  if (at < 0 || text.toLowerCase().length !== text.length) return [{ text, found: false }];
  const end = at + wanted.length;
  return [{ text: text.slice(0, at), found: false }, { text: text.slice(at, end), found: true }, { text: text.slice(end), found: false }].filter((part) => part.text);
}

const BADGE_MOST = 99;
/** The number on a badge; nothing at all when there is nothing new. */
export const badgeText = (count: number): string | null => !(count > 0) ? null : count > BADGE_MOST ? `${BADGE_MOST}+` : String(Math.floor(count));
