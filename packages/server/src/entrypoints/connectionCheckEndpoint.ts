import { isConnectionCheckRequest } from "@gammyverse/shared";
import { getSession } from "../auth/service.js";
import { sessionFromCookie, type HttpRequest, type HttpResponse } from "../http/middleware.js";
import { createWriteRateLimiter, retryText } from "../http/writeRateLimit.js";
import { logServerError } from "../infra/logger.js";
import { createConnectionCheckTickets } from "../media/service.js";
import { getOfficeRole } from "../offices/repository.js";

export const CHECKS_PER_WINDOW = 3;
const CHECK_WINDOW_MS = 60_000;
type Session = Awaited<ReturnType<typeof getSession>>;
const defaults = {
  session: (request: HttpRequest): Promise<Session> => getSession(sessionFromCookie(request.header("cookie"))),
  officeRole: getOfficeRole as (username: string, officeId: string, maintainer: boolean) => Promise<unknown>,
  mint: () => createConnectionCheckTickets(),
  voiceAnswers: async (): Promise<boolean | null> => null,
};

/** "Test my connection": two short tickets for a private room, for members of the office only. */
export function connectionCheckEndpoint(parts: Partial<typeof defaults> = {}) {
  const { session: readSession, officeRole, mint, voiceAnswers } = { ...defaults, ...parts };
  const limiter = createWriteRateLimiter(CHECKS_PER_WINDOW, CHECK_WINDOW_MS);
  return async (request: HttpRequest, response: HttpResponse) => {
    response.setHeader("Cache-Control", "no-store");
    const session = await readSession(request);
    if (!session) { response.status(401).json({ error: "Authentication required." }); return; }
    const payload: unknown = request.body;
    if (!isConnectionCheckRequest(payload)) { response.status(400).json({ error: "Invalid connection check." }); return; }
    if (!await officeRole(session.username, payload.officeId, session.role === "maintainer")) { response.status(403).json({ error: "Office access denied." }); return; }
    const waitSeconds = limiter.check(session.username);
    if (waitSeconds) { response.status(429).json({ error: `You have just tested. ${retryText(waitSeconds)}`, retryAfterSeconds: waitSeconds }); return; }
    try { const [tickets, answers] = await Promise.all([mint(), voiceAnswers()]); response.json({ ...tickets, voiceAnswers: answers }); }
    catch (error) {
      logServerError("realtime", "media.check.failed", error);
      response.status(503).json({ error: "Voice is not available." });
    }
  };
}
