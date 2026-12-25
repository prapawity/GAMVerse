/** Sentences that can be read. Times in ms. */
export const SENTENCE_LEAST_MS = 4_000;
/** After its meaning has changed the main button waits this long, so that nobody presses the wrong thing. */
export const NEW_BUTTON_WAIT_MS = 400;

export interface Shown<T> { readonly step: T; readonly sinceMs: number }
interface Ranked { readonly id: string; readonly rank: number }

/**
 * Which sentence stands there now. A more important one comes at once, a less important one only when the present one has been readable
 * long enough or is no longer true. again: when to ask next, null when nothing waits.
 */
export function nextShown<T extends Ranked>(shown: Shown<T> | null, wanted: T, stillTrue: boolean, nowMs: number): { readonly shown: Shown<T>; readonly againInMs: number | null } {
  if (!shown || shown.step.rank > wanted.rank) return { shown: { step: wanted, sinceMs: nowMs }, againInMs: null };
  if (shown.step.id === wanted.id) return { shown: { step: wanted, sinceMs: shown.sinceMs }, againInMs: null };
  const left = shown.sinceMs + SENTENCE_LEAST_MS - nowMs;
  return left > 0 && stillTrue ? { shown, againInMs: left } : { shown: { step: wanted, sinceMs: nowMs }, againInMs: null };
}

/** What a button means now: the sentence it answers and every wish that stands beside it. The same sentence can get another button. */
export const meaningOf = (step: { readonly id: string } | null, wishes: readonly (readonly unknown[] | undefined)[]): string => JSON.stringify([step?.id ?? null, ...wishes.map((wish) => wish ?? null)]);
export interface Meant { readonly meaning: string; readonly sinceMs: number }
/** A press counts only when the button has meant the same for long enough to be read. */
export const mayPress = (meant: Meant, meaning: string, nowMs: number): boolean => meant.meaning === meaning && nowMs - meant.sinceMs >= NEW_BUTTON_WAIT_MS;
