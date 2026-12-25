export interface TextPart { readonly text: string; readonly found: boolean }

/** Cuts a name at the words that were searched for, so that they can be marked. */
export function foundParts(text: string, search: string): TextPart[] {
  const small = text.toLowerCase(), parts: TextPart[] = [];
  const marked = search.toLowerCase().split(/\s+/).filter(Boolean).map((word) => ({ from: small.indexOf(word), to: small.indexOf(word) + word.length })).filter(({ from }) => from >= 0).sort((a, b) => a.from - b.from);
  // Some letters change their length in lower case; then the place would be wrong.
  if (marked.length === 0 || small.length !== text.length) return [{ text, found: false }];
  let at = 0;
  for (const { from, to } of marked) {
    if (to <= at) continue;
    parts.push({ text: text.slice(at, Math.max(at, from)), found: false }, { text: text.slice(Math.max(at, from), to), found: true });
    at = to;
  }
  return [...parts, { text: text.slice(at), found: false }].filter((part) => part.text);
}

const BADGE_MOST = 99;
/** The number on a badge; nothing at all when there is nothing new. */
export const badgeText = (count: number): string | null => !(count > 0) ? null : count > BADGE_MOST ? `${BADGE_MOST}+` : String(Math.floor(count));
