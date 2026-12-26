/** Only a hint to reread /auth/me. Browser messages never decide authentication. */
export const SESSION_CHANGE_STORAGE_KEY = "gammyverse.session.changed";

export function notifySessionChange(storage?: Pick<Storage, "setItem">): void {
  try {
    (
      storage ??
      (typeof window === "undefined" ? undefined : window.localStorage)
    )?.setItem(SESSION_CHANGE_STORAGE_KEY, `${Date.now()}:${Math.random()}`);
  } catch {
    /* A blocked browser store must not turn a successful logout into a failure. */
  }
}

export function watchSessionChanges(
  check: () => void,
  page: Pick<Window, "addEventListener" | "removeEventListener"> = window,
): () => void {
  const changed = (event: StorageEvent) => {
    if (event.key === SESSION_CHANGE_STORAGE_KEY) check();
  };
  page.addEventListener("storage", changed);
  return () => page.removeEventListener("storage", changed);
}
