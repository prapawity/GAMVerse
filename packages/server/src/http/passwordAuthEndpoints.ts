import { changeAccountPassword, loginAccount, registerAccount } from "../auth/service.js";
import { createSignInGuard, type SignInGuard } from "../auth/signInGuard.js";
import { readPlatformFeatureFlags } from "../infra/platformFeatures.js";
import { clientKey } from "./clientKey.js";
import { requestSession, type HttpRequest, type HttpResponse } from "./middleware.js";
import { retryText } from "./writeRateLimit.js";

export const REGISTRATION_CLOSED_LABEL = "New accounts are turned off at the moment. Ask the person who looks after GAMVerse.";
type Handler = (request: HttpRequest, response: HttpResponse) => Promise<void>;
type App = { post(path: string, handler: Handler): void };
type Dependencies = {
  setSessionCookie(response: HttpResponse, token: string): void;
  guard: SignInGuard;
  session: typeof requestSession;
  register: typeof registerAccount;
  login: typeof loginAccount;
  changePassword: typeof changeAccountPassword;
  registrationOpen(): Promise<boolean>;
};

function tooMany(response: HttpResponse, seconds: number, what: string) {
  response.setHeader("Retry-After", String(seconds));
  response.status(429).json({ error: `${what} ${retryText(seconds)}` });
}

/** Everything that takes a password or makes an account, with one set of limits. */
export function registerPasswordAuthEndpoints(app: App, options: Pick<Dependencies, "setSessionCookie"> & Partial<Dependencies>) {
  const d: Dependencies = {
    guard: createSignInGuard(), session: requestSession, register: registerAccount, login: loginAccount, changePassword: changeAccountPassword,
    registrationOpen: async () => (await readPlatformFeatureFlags()).registration, ...options,
  };
  app.post("/auth/register", async (request, response) => {
    let open: boolean;
    try { open = await d.registrationOpen(); }
    catch { response.status(503).json({ error: "Could not create an account right now. Try again." }); return; }
    if (!open) { response.status(423).json({ error: REGISTRATION_CLOSED_LABEL }); return; }
    const wait = d.guard.registration(clientKey(request));
    if (wait > 0) { tooMany(response, wait, "Too many new accounts from this network."); return; }
    const result = await d.register(request.body?.username, request.body?.password, request.body?.displayName);
    if ("error" in result) { response.status("suggestion" in result ? 409 : 400).json(result); return; }
    d.setSessionCookie(response, result.sessionToken);
    response.status(201).json({ user: result.user });
  });
  for (const [path, door] of [["/auth/login", "any"], ["/auth/maintainer/login", "maintainer"]] as const) app.post(path, async (request, response) => {
    const result = await d.guard.password(clientKey(request), request.body?.username, () => d.login(request.body?.username, request.body?.password, door));
    if ("retryAfter" in result) { tooMany(response, result.retryAfter, "Too many wrong passwords."); return; }
    if ("error" in result) { response.status(401).json(result); return; }
    d.setSessionCookie(response, result.sessionToken);
    response.json({ user: result.user });
  });
  app.post("/auth/password/change", async (request, response) => {
    const session = await d.session(request);
    if (!session) { response.status(401).json({ error: "Authentication required." }); return; }
    const result = await d.guard.password(clientKey(request), session.username, () => d.changePassword(session.username, request.body?.currentPassword, request.body?.newPassword));
    if ("retryAfter" in result) { tooMany(response, result.retryAfter, "Too many wrong passwords."); return; }
    if ("error" in result) { response.status(400).json(result); return; }
    d.setSessionCookie(response, result.sessionToken);
    response.json({ user: result.user });
  });
}
