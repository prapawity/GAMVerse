/** Whether a person has read how the list of offices works. The names of the keys are those of the first guide, so nobody has to read it twice. */
type Store = Pick<Storage, "getItem" | "setItem">;
const person = (username: string) => username.trim().toLowerCase() || "visitor";
const seenKey = (username: string) => `gammyverse.tutorial.seen.v2.${person(username)}.lobby`;
const oldKey = (username: string) => `gammyverse.tutorial.dismissed.v1.${person(username)}.lobby`;

/** A browser that keeps nothing shows the guide each time; it stands beside the list and is in nobody's way. */
export function guideWasSeen(username: string, store: () => Store = () => window.localStorage): boolean {
  try { return store().getItem(seenKey(username)) === "1" || store().getItem(oldKey(username)) === "1"; } catch { return false; }
}
export function rememberGuideSeen(username: string, store: () => Store = () => window.localStorage): void {
  try { store().setItem(seenKey(username), "1"); } catch { /* It is closed for this visit. */ }
}
