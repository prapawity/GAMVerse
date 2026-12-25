import { endedSessionReason } from "../auth/endedSession.js";
import { getSession, revokeSession } from "../auth/service.js";
import { SESSION_MAX_MS } from "../auth/sessionLifetime.js";
import { sessionFromCookie, type HttpRequest, type HttpResponse } from "./middleware.js";

const SESSION_COOKIE = "gv_session";
/** The cookie lives as long as a session can; the session row in the database ends earlier when nobody uses it. */
const cookieOptions = () => ({ httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: SESSION_MAX_MS });

/** The only place that hands out the session cookie, for every way to sign in. */
export function setSessionCookie(response: HttpResponse, token: string) {
  response.cookie(SESSION_COOKIE, token, cookieOptions());
}

type Handler = (request: HttpRequest, response: HttpResponse) => Promise<void>;
type App = Record<"get" | "post", (path: string, handler: Handler) => void>;
const defaults = { read: getSession, revoke: revokeSession, reason: endedSessionReason };

/** Who is signed in, and signing out. */
export function registerSessionEndpoints(app: App, overrides: Partial<typeof defaults> = {}) {
  const d = { ...defaults, ...overrides };
  app.get("/auth/me", async (request, response) => {
    const token = sessionFromCookie(request.header("cookie"));
    const user = await d.read(token);
    if (!user) {
      const reason = await d.reason(token);
      response.status(401).json({ error: "Session expired. Please sign in again.", ...(reason ? { reason } : {}) });
      return;
    }
    // Older cookies end 7 days after sign-in even when the session was extended; this gives them the full time.
    setSessionCookie(response, token!);
    response.json({ user });
  });
  app.post("/auth/logout", async (request, response) => {
    await d.revoke(sessionFromCookie(request.header("cookie")));
    response.clearCookie(SESSION_COOKIE, cookieOptions());
    response.sendStatus(204);
  });
}
