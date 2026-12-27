import { normalizeAccountUsername } from "@gammyverse/shared";
import { listPasswordRecoveryRequests, requestPasswordRecovery } from "../auth/passwordRecoveryRequests.js";
import { clientKey } from "./clientKey.js";
import { requestSession, type HttpRequest, type HttpResponse } from "./middleware.js";
import { createWriteRateLimiter } from "./writeRateLimit.js";

export const RECOVERY_REQUESTS_PER_ADDRESS = 30;
export const RECOVERY_REQUEST_WINDOW_MS = 10 * 60 * 1000;
type Handler = (request: HttpRequest, response: HttpResponse) => Promise<void>;
type App = { post(path: string, handler: Handler): void; get(path: string, handler: Handler): void };
const defaults = { session: requestSession, request: requestPasswordRecovery, list: listPasswordRecoveryRequests };

export function registerPasswordRecoveryEndpoints(app: App, overrides: Partial<typeof defaults & { now(): number }> = {}) {
  const d = { ...defaults, ...overrides };
  const limiter = createWriteRateLimiter(RECOVERY_REQUESTS_PER_ADDRESS, RECOVERY_REQUEST_WINDOW_MS, overrides.now);
  app.post("/auth/password/recovery-requests", async (request, response) => {
    response.setHeader("Cache-Control", "no-store");
    const wait = limiter.check(clientKey(request));
    if (wait) { response.setHeader("Retry-After", String(wait)); response.status(429).json({ error: "Too many requests. Try again later." }); return; }
    const username = normalizeAccountUsername(request.body?.username);
    if (!username) { response.status(400).json({ error: "Enter a valid username." }); return; }
    await d.request(username);
    response.status(202).json({ ok: true });
  });
  app.get("/maintainer/password-recovery-requests", async (request, response) => {
    response.setHeader("Cache-Control", "no-store");
    const session = await d.session(request);
    if (session?.role !== "maintainer") { response.status(403).json({ error: "Maintainer access required." }); return; }
    response.json({ requests: await d.list() });
  });
}
