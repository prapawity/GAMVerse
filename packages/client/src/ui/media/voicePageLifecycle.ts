type PageEvents = Pick<EventTarget, "addEventListener" | "removeEventListener">;
export type PageLike = { document: PageEvents & { visibilityState: string }; window: PageEvents };
type Listener = readonly [PageEvents, string, () => void];
const browserPage = (): PageLike => ({ document, window });

function listen(listeners: readonly Listener[]): () => void {
  for (const [source, event, handler] of listeners) source.addEventListener(event, handler);
  return () => { for (const [source, event, handler] of listeners) source.removeEventListener(event, handler); };
}

/** After an outage: try again at once when the network is back or the tab is looked at, instead of waiting for the next attempt. */
export function bindRetryTriggers(session: { retryNow(): void }, page = browserPage()): () => void {
  return listen([
    [page.window, "online", () => session.retryNow()],
    [page.document, "visibilitychange", () => { if (page.document.visibilityState === "visible") session.retryNow(); }],
  ]);
}

/** Voice rests while the browser has frozen or put away the page. */
export function bindPageSuspension(suspend: () => void, resume: () => void, page = browserPage()): () => void {
  return listen([[page.document, "freeze", suspend], [page.document, "resume", resume], [page.window, "pagehide", suspend], [page.window, "pageshow", resume]]);
}
