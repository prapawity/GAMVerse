import type { EntryNotice } from "./entryNotice";

/** This browser had somebody signed in who did not sign out. Holds no name, because others may use the computer. */
const SIGNED_IN_KEY = "gammyverse.signedIn";
type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** A browser may refuse its store; then the notice is missing and nothing else. */
const quietly = <T>(work: () => T, otherwise: T): T => { try { return work(); } catch { return otherwise; } };

export const rememberSignedIn = (signedIn: boolean, store: () => Store = () => window.localStorage) =>
  quietly(() => { if (signedIn) store().setItem(SIGNED_IN_KEY, "1"); else store().removeItem(SIGNED_IN_KEY); }, undefined);

/** The notice above the sign-in form. A pause is the reason for everything else, so it replaces what stood there. */
export const noticeAtSignIn = (shown: EntryNotice | null, paused: boolean, store?: () => Store): EntryNotice | null =>
  paused ? { kind: "paused" } : shown ?? noticeWithoutAccount(false, store);

/** Why the sign-in form is there instead of the office. Null for somebody who is new here or signed out by hand. */
export function noticeWithoutAccount(paused: boolean, store: () => Store = () => window.localStorage): EntryNotice | null {
  if (paused) return { kind: "paused" };
  return quietly(() => store().getItem(SIGNED_IN_KEY) === "1", false) ? { kind: "signedOut" } : null;
}
