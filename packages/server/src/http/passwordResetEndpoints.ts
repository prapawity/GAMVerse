import { completePasswordReset, createPasswordResetLink, readPasswordResetLink } from "../auth/passwordResets.js";
import { clientKey } from "./clientKey.js";
import { requestSession, type HttpRequest, type HttpResponse } from "./middleware.js";
import { createWriteRateLimiter, retryText } from "./writeRateLimit.js";

/** For one address. Far above what a whole office needs, far below what keeps the server busy with password hashes. */
export const RESET_TRIES_PER_ADDRESS = 60;
export const RESET_TRIES_WINDOW_MS = 10 * 60 * 1000;
type Handler = (request: HttpRequest, response: HttpResponse) => Promise<void>;
type App = { post(path: string, handler: Handler): void };
const defaults = { session: requestSession as (request: HttpRequest) => Promise<{ username: string; role: string } | null>, look: readPasswordResetLink, complete: completePasswordReset, create: createPasswordResetLink };

/** Setting a new password with a link. A maintainer makes the link and hands it over; the server sends no mail. */
export function registerPasswordResetEndpoints(app: App, overrides: Partial<typeof defaults & { now(): number }> = {}) {
  const d = { ...defaults, ...overrides }, limiter = createWriteRateLimiter(RESET_TRIES_PER_ADDRESS, RESET_TRIES_WINDOW_MS, overrides.now);
  const withLink = (handler: Handler): Handler => async (request, response) => {
    response.setHeader("Referrer-Policy", "no-referrer");
    response.setHeader("Cache-Control", "no-store");
    const wait = limiter.check(clientKey(request));
    if (wait > 0) { response.setHeader("Retry-After", String(wait)); response.status(429).json({ error: `Too many tries. ${retryText(wait)}` }); return; }
    await handler(request, response);
  };
  app.post("/auth/password/reset/look", withLink(async (request, response) => {
    const link = await d.look(request.body?.token);
    response.json(link ? { valid: true, username: link.username } : { valid: false });
  }));
  app.post("/auth/password/reset", withLink(async (request, response) => {
    const result = await d.complete(request.body?.token, request.body?.password);
    if ("error" in result) response.status(400).json(result);
    else response.json({ ok: true, username: result.username });
  }));
  app.post("/maintainer/users/:username/password-reset", async (request, response) => {
    const session = await d.session(request);
    if (session?.role !== "maintainer") { response.status(403).json({ error: "Maintainer access required." }); return; }
    const result = await d.create(session.username, request.params.username);
    if ("error" in result) { response.status(400).json(result); return; }
    response.setHeader("Cache-Control", "no-store");
    response.status(201).json({ resetPath: `/reset/${result.token}`, expiresAt: result.expiresAt });
  });
}
