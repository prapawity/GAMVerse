import { logServerError } from "../infra/logger.js";
import { DeadLinkError, readInvitation } from "../offices/entryLinks.js";
import { acceptOfficeInvite } from "../offices/repository.js";
import { OfficeShareLinks } from "../offices/shareLinks.js";
import { clientKey } from "./clientKey.js";
import { requestSession, type HttpRequest, type HttpResponse } from "./middleware.js";
import { createWriteRateLimiter, retryText } from "./writeRateLimit.js";

/** 100 people of one office, who share one address, open the same link on their first morning, some of them twice. */
export const LOOKS_PER_ADDRESS = 300;
export const LOOKS_WINDOW_MS = 60 * 1000;
const NOT_NOW_LABEL = "This did not work. Try again.";
type Handler = (request: HttpRequest, response: HttpResponse) => Promise<void>;
type App = { post(path: string, handler: Handler): void };
const defaults = {
  session: requestSession as (request: HttpRequest) => Promise<{ username: string } | null>,
  look: readInvitation,
  acceptInvite: acceptOfficeInvite,
  acceptShareLink: (username: string, body: unknown) => new OfficeShareLinks().accept(username, body),
};

/** What stands behind an invitation link, and going in with it. */
export function registerEntryLinkEndpoints(app: App, overrides: Partial<typeof defaults & { now(): number }> = {}) {
  const d = { ...defaults, ...overrides }, limiter = createWriteRateLimiter(LOOKS_PER_ADDRESS, LOOKS_WINDOW_MS, overrides.now);
  /** Without a sign-in, because the visitor should know about a dead link before making an account. */
  app.post("/office-invites/look", async (request, response) => {
    response.setHeader("Cache-Control", "no-store");
    const wait = limiter.check(clientKey(request));
    if (wait > 0) { response.setHeader("Retry-After", String(wait)); response.status(429).json({ error: `Too many tries. ${retryText(wait)}` }); return; }
    try { response.json(await d.look(request.body?.kind, request.body?.token)); }
    catch (error) { logServerError("api", "invitation.look.failed", error); response.status(503).json({ error: NOT_NOW_LABEL }); }
  });
  const accept = (path: string, action: (username: string, body: Record<string, unknown>) => Promise<string>) => app.post(path, async (request, response) => {
    response.setHeader("Cache-Control", "no-store");
    const session = await d.session(request);
    if (!session) { response.status(401).json({ error: "Authentication required." }); return; }
    try { response.json({ officeId: await action(session.username, request.body ?? {}) }); }
    catch (error) {
      if (error instanceof DeadLinkError) { response.status(410).json({ error: error.message, reason: error.reason }); return; }
      logServerError("api", "invitation.accept.failed", error, { username: session.username });
      response.status(503).json({ error: NOT_NOW_LABEL });
    }
  });
  accept("/office-invites/accept", (username, body) => d.acceptInvite(username, body.token ?? body.inviteId));
  accept("/office-invites/share-links/accept", (username, body) => d.acceptShareLink(username, body));
}
