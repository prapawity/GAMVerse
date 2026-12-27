import { browserSessionStorage, peekEntryRoute } from "../auth/entryRouteStash";
import { capturePendingToken } from "../auth/pendingSignupToken";
import { GOOGLE_SIGNUP_ROUTE } from "../auth/googleSignupRoute";
import { isKnownAppRoute } from "./defaultAppRoute";

export function initialAppRoute(): string {
  const path = window.location.pathname;
  // Strip the Google sign-up token from the address bar before anything else can read or log it.
  if (path.replace(/\/+$/, "") === GOOGLE_SIGNUP_ROUTE) capturePendingToken(window.location, window.history);
  // Coming back from Google to the landing page: resume the page or link the visitor started from.
  if (path === "/") {
    const resumed = peekEntryRoute(browserSessionStorage());
    if (resumed) { window.history.replaceState(window.history.state, "", `${resumed}${window.location.search}`); return resumed; }
  }
  if (isKnownAppRoute(path)) return path;
  window.history.replaceState(window.history.state, "", "/");
  return "/";
}
