import { isVoiceProblemReport } from "@gammyverse/shared";
import { getSession } from "../auth/service.js";
import { sessionFromCookie, type HttpRequest, type HttpResponse } from "../http/middleware.js";
import { createWriteRateLimiter } from "../http/writeRateLimit.js";
import { logServerEvent } from "../infra/logger.js";
import { CountedPeople, storeVoiceProblem } from "../infra/voiceProblems.js";

const REPORTS_PER_WINDOW = 6;
const REPORT_WINDOW_MS = 60 * 60 * 1_000;
const defaults = {
  session: (request: HttpRequest) => getSession(sessionFromCookie(request.header("cookie"))),
  store: storeVoiceProblem as (...report: Parameters<typeof storeVoiceProblem>) => Promise<void>,
  log: (fields: Record<string, string | null>) => logServerEvent("realtime", "media.connect.failed", fields),
  now: Date.now,
};

/** A browser says that voice failed. The person is known only while the request runs, to count people and to limit; it is never stored or logged. */
export function voiceProblemEndpoint({ session: readSession, store, log, now } = defaults) {
  const limiter = createWriteRateLimiter(REPORTS_PER_WINDOW, REPORT_WINDOW_MS, now), counted = new CountedPeople();
  return async (request: HttpRequest, response: HttpResponse) => {
    const session = await readSession(request);
    if (!session) { response.status(401).json({ error: "Authentication required." }); return; }
    const report: unknown = request.body;
    if (!isVoiceProblemReport(report)) { response.status(400).json({ error: "Invalid voice report." }); return; }
    if (limiter.check(session.username)) { response.status(429).json({ error: "Too many voice reports." }); return; }
    const count = counted.add(session.username, report.reason, now());
    if (!count) { response.sendStatus(204); return; }
    log({ reason: report.reason, way: report.way, browser: report.browser });
    try { await store(report, count.first); response.sendStatus(204); }
    catch { counted.takeBack(session.username, report.reason, count); response.status(503).json({ error: "The voice report was not stored." }); }
  };
}
