import { sessionMediaAccess, type SessionMediaAccess } from "../media/sessionMediaAccess";
import { browserSessionStorage } from "./entryRouteStash";
import { notifySessionChange } from "./sessionChange";

type Access = Pick<SessionMediaAccess, "set">;
const GOOGLE_RETURN_KEY = "gamverse.googleSignInPending";

/** Returning Google users arrive through the ordinary account read after a full-page redirect. */
export function markGoogleSignIn(): void {
  try {
    browserSessionStorage()?.setItem(GOOGLE_RETURN_KEY, "1");
  } catch {
    /* optional hint */
  }
}

export function takeGoogleSignIn(): boolean {
  try {
    const storage = browserSessionStorage();
    if (storage?.getItem(GOOGLE_RETURN_KEY) !== "1") return false;
    storage.removeItem(GOOGLE_RETURN_KEY);
    return true;
  } catch {
    return false;
  }
}

/** Notify other windows once after Google sign-in. An ordinary account read must never echo a hint. */
export function acceptAuthenticatedUser<User>(user: User, showUser: (user: User) => void, access: Access = sessionMediaAccess): void {
  access.set(true);
  if (takeGoogleSignIn()) notifySessionChange();
  showUser(user);
}
interface SignInParts<User> {
  resetPositions(): void;
  remember(): void;
  clearNotice(): void;
  showLoading(): void;
  showUser(user: User): void;
}
/** A newly established sign-in changes the cookie shared with sibling tabs. Restore access before exposing its user. */
export function completeFreshSignIn<User>(
  user: User,
  parts: SignInParts<User>,
  access: Access = sessionMediaAccess,
  notify = notifySessionChange,
): void {
  access.set(true);
  takeGoogleSignIn();
  parts.resetPositions();
  parts.remember();
  parts.clearNotice();
  parts.showLoading();
  notify();
  parts.showUser(user);
}
