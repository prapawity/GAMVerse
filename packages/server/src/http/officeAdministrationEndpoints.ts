import { logServerError, logServerEvent } from "../infra/logger.js";
import { deleteOffice, listDeletedOffices, restoreDeletedOffice } from "../offices/deletedOffices.js";
import { OfficeActionError } from "../offices/officeActionError.js";
import { handOverOffice } from "../offices/ownership.js";
import { createOfficeInvite, removeOfficeMember, setOfficeMemberRole } from "../offices/repository.js";
import { listOfficeRevisions, restoreOfficeRevision } from "../offices/revisions.js";
import { requestSession, type HttpRequest, type HttpResponse } from "./middleware.js";
import { createWriteRateLimiter, retryText } from "./writeRateLimit.js";

/** Enough to invite a whole office of 100 people in one go, by name or with one-time links. */
export const INVITES_PER_PERSON = 150;
export const INVITE_WINDOW_MS = 60 * 60 * 1000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PATH = "/offices/:officeId";
type Session = { username: string; role: string };
type Answer = { status?: number; body?: unknown };
type Handler = (request: HttpRequest, response: HttpResponse) => Promise<void>;
type App = Record<"get" | "post" | "patch" | "delete", (path: string, handler: Handler) => void>;
const actions = { createOfficeInvite, setOfficeMemberRole, removeOfficeMember, deleteOffice, listDeletedOffices, restoreDeletedOffice, handOverOffice, listOfficeRevisions, restoreOfficeRevision };
type Dependencies = { session(request: HttpRequest): Promise<Session | null>; notify(action: string, body: Record<string, unknown>): Promise<unknown>; actions: typeof actions; inviteLimiter: ReturnType<typeof createWriteRateLimiter> };

/** Members, invitations, handing over, deleting, and bringing back. The repository functions check office and role. */
export function registerOfficeAdministrationEndpoints(app: App, options: Pick<Dependencies, "notify"> & Partial<Dependencies>) {
  const d: Dependencies = { session: requestSession, actions, inviteLimiter: createWriteRateLimiter(INVITES_PER_PERSON, INVITE_WINDOW_MS), ...options };
  const route = (method: keyof App, path: string, action: (session: Session, request: HttpRequest, response: HttpResponse) => Promise<Answer>) => app[method](path, async (request, response) => {
    response.setHeader("Cache-Control", "no-store");
    const session = await d.session(request);
    if (!session) { response.status(401).json({ error: "Authentication required." }); return; }
    if (request.params.officeId !== undefined && !UUID.test(request.params.officeId)) { response.status(404).json({ error: "Office not found." }); return; }
    try {
      const { status = 200, body } = await action(session, request, response);
      if (body === undefined) response.sendStatus(204); else response.status(status).json(body);
    } catch (error) {
      // Database errors carry a code and say nothing useful to a person.
      const known = error instanceof Error && !("code" in error);
      if (!known) logServerError("api", "office.administration.failed", error, { method, path, username: session.username });
      response.status(error instanceof OfficeActionError ? error.status : known ? 403 : 503).json({ error: known ? error.message : "This did not work. Try again." });
    }
  });
  const maintainer = (session: Session) => session.role === "maintainer";
  /** The change is stored at this point. If the realtime service does not answer, say exactly that. */
  const notify = async (action: string, body: Record<string, unknown>) => {
    try { await d.notify(action, body); }
    catch { throw new OfficeActionError(503, "Saved, but the open office did not hear about it. People see it after they enter again."); }
  };

  route("post", `${PATH}/invites`, async (session, request) => {
    const wait = d.inviteLimiter.check(session.username);
    if (wait > 0) return { status: 429, body: { error: `You sent many invitations. ${retryText(wait)}` } };
    return { status: 201, body: { invite: await d.actions.createOfficeInvite(session.username, maintainer(session), request.params.officeId!, request.body?.username, request.body?.role) } };
  });
  route("patch", `${PATH}/members/:username`, async (session, request) => {
    const { officeId, username } = request.params;
    await d.actions.setOfficeMemberRole(session.username, maintainer(session), officeId!, username!, request.body?.role);
    await notify("members/kick", { officeId, username });
    return {};
  });
  route("delete", `${PATH}/members/:username`, async (session, request) => {
    const { officeId, username } = request.params;
    const { revokedShareLinks } = await d.actions.removeOfficeMember(session.username, maintainer(session), officeId!, username!);
    await notify("members/kick", { officeId, username });
    await notify("offices/map", { officeId });
    return { body: { revokedShareLinks } };
  });
  route("post", `${PATH}/owner`, async (session, request) => {
    const { officeId } = request.params;
    const { formerOwner, owner } = await d.actions.handOverOffice(session.username, maintainer(session), officeId!, request.body?.username);
    // Both work with other rights now; they enter again with the new ones, as after a role change.
    for (const username of [owner, formerOwner]) await notify("members/kick", { officeId, username });
    logServerEvent("api", "office.owner.changed", { officeId, actor: session.username });
    return { body: { ownerUsername: owner } };
  });
  route("delete", PATH, async (session, request) => {
    const { officeId } = request.params;
    await d.actions.deleteOffice(session.username, maintainer(session), officeId!);
    await notify("offices/close", { officeId });
    return {};
  });
  route("get", "/offices/deleted", async (session) => ({ body: { offices: await d.actions.listDeletedOffices(session.username, maintainer(session)) } }));
  route("post", `${PATH}/restore`, async (session, request) => ({ body: { name: await d.actions.restoreDeletedOffice(session.username, maintainer(session), request.params.officeId!) } }));
  route("get", `${PATH}/versions`, async (session, request) => ({ body: { versions: await d.actions.listOfficeRevisions(session.username, maintainer(session), request.params.officeId!) } }));
  route("post", `${PATH}/versions/:versionId/restore`, async (session, request) => {
    const { officeId, versionId } = request.params;
    const result = await d.actions.restoreOfficeRevision(session.username, maintainer(session), officeId!, versionId);
    await notify("offices/map", { officeId });
    return { body: result };
  });
}
