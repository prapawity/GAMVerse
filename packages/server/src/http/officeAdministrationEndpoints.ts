import { OfficeLayoutChanged } from "../offices/village/editorLayout.js";
import { logServerError, logServerEvent } from "../infra/logger.js";
import { deleteOffice, listDeletedOffices, restoreDeletedOffice } from "../offices/deletedOffices.js";
import { keepUnsavedWork } from "../offices/keptWork.js";
import { OfficeActionError } from "../offices/officeActionError.js";
import { handOverOffice } from "../offices/ownership.js";
import { readPeopleInside } from "../offices/peopleInside.js";
import { createOfficeInvite, removeOfficeMember, setOfficeMemberRole } from "../offices/repository.js";
import { listOfficeRevisions, restoreOfficeRevision } from "../offices/revisions.js";
import { requestSession, type HttpRequest, type HttpResponse } from "./middleware.js";
import { createWriteRateLimiter, retryText } from "./writeRateLimit.js";

/** Enough to invite a whole office of 100 people in one go, by name or with one-time links. */
export const INVITES_PER_PERSON = 150;
export const INVITE_WINDOW_MS = 60 * 60 * 1000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PATH = "/offices/:officeId";
const NOT_HEARD_WARNING = "Saved. The open office has not answered yet: people who are inside see the change in a moment, or after they enter again.";
type Session = { username: string; role: string };
type Answer = { status?: number; body: unknown };
type Handler = (request: HttpRequest, response: HttpResponse) => Promise<void>;
type App = Record<"get" | "post" | "patch" | "delete", (path: string, handler: Handler) => void>;
const actions = { createOfficeInvite, setOfficeMemberRole, removeOfficeMember, deleteOffice, listDeletedOffices, restoreDeletedOffice, handOverOffice, listOfficeRevisions, restoreOfficeRevision, readPeopleInside, keepUnsavedWork };
type Dependencies = { session(request: HttpRequest): Promise<Session | null>; /** False when the open office did not answer at once. */ notify(action: string, body: Record<string, unknown>): Promise<boolean>; actions: typeof actions; inviteLimiter: ReturnType<typeof createWriteRateLimiter> };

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
      response.status(status).json(body);
    } catch (error) {
      if (error instanceof OfficeLayoutChanged) { response.status(409).json({ code: error.code, error: error.message }); return; }
      // Database errors carry a code and say nothing useful to a person.
      const known = error instanceof Error && !("code" in error);
      if (!known) logServerError("api", "office.administration.failed", error, { method, path, username: session.username });
      response.status(error instanceof OfficeActionError ? error.status : known ? 403 : 503).json({ error: known ? error.message : "This did not work. Try again." });
    }
  });
  const maintainer = (session: Session) => session.role === "maintainer";
  /**
   * The change is stored at this point, so the answer is a success in any case; an error would make people try again.
   * Tells the open office everything, also when one part gets no answer, and returns a warning in that case.
   */
  const tellOffice = async (...messages: [action: string, body: Record<string, unknown>][]): Promise<{ warning?: string }> => {
    let heard = true;
    for (const [action, body] of messages) heard = await d.notify(action, body) && heard;
    return heard ? {} : { warning: NOT_HEARD_WARNING };
  };

  route("post", `${PATH}/invites`, async (session, request) => {
    const wait = d.inviteLimiter.check(session.username);
    if (wait > 0) return { status: 429, body: { error: `You sent many invitations. ${retryText(wait)}` } };
    return { status: 201, body: { invite: await d.actions.createOfficeInvite(session.username, maintainer(session), request.params.officeId!, request.body?.username, request.body?.role) } };
  });
  route("patch", `${PATH}/members/:username`, async (session, request) => {
    const { officeId, username } = request.params;
    await d.actions.setOfficeMemberRole(session.username, maintainer(session), officeId!, username!, request.body?.role);
    return { body: await tellOffice(["members/recheck", { officeId, username }]) };
  });
  route("delete", `${PATH}/members/:username`, async (session, request) => {
    const { officeId, username } = request.params;
    const { revokedLinks } = await d.actions.removeOfficeMember(session.username, maintainer(session), officeId!, username!);
    return { body: { revokedLinks, ...await tellOffice(["members/recheck", { officeId, username }], ["offices/map", { officeId }]) } };
  });
  route("post", `${PATH}/owner`, async (session, request) => {
    const { officeId } = request.params;
    const { formerOwner, owner } = await d.actions.handOverOffice(session.username, maintainer(session), officeId!, request.body?.username);
    logServerEvent("api", "office.owner.changed", { officeId, actor: session.username });
    // Both work with other rights now; the room reads them again, as after a role change.
    return { body: { ownerUsername: owner, ...await tellOffice(["members/recheck", { officeId, username: owner }], ["members/recheck", { officeId, username: formerOwner }]) } };
  });
  route("delete", PATH, async (session, request) => {
    const { officeId } = request.params;
    await d.actions.deleteOffice(session.username, maintainer(session), officeId!);
    return { body: await tellOffice(["offices/close", { officeId }]) };
  });
  route("get", `${PATH}/inside`, async (session, request) => ({ body: { names: await d.actions.readPeopleInside(session.username, maintainer(session), request.params.officeId!) } }));
  route("get", "/offices/deleted", async (session) => ({ body: { offices: await d.actions.listDeletedOffices(session.username, maintainer(session)) } }));
  route("post", `${PATH}/restore`, async (session, request) => ({ body: { name: await d.actions.restoreDeletedOffice(session.username, maintainer(session), request.params.officeId!) } }));
  route("get", `${PATH}/versions`, async (session, request) => ({ body: { versions: await d.actions.listOfficeRevisions(session.username, maintainer(session), request.params.officeId!) } }));
  // The kind stands last in the path, so the size limits of the map and of the furniture hold here as well.
  route("post", `${PATH}/versions/kept/:kind`, async (session, request) => {
    const { officeId, kind } = request.params;
    return { status: 201, body: { kept: await d.actions.keepUnsavedWork(session.username, maintainer(session), officeId!, kind, request.body) } };
  });
  route("post", `${PATH}/versions/:versionId/restore`, async (session, request) => {
    const { officeId, versionId } = request.params;
    const result = await d.actions.restoreOfficeRevision(session.username, maintainer(session), officeId!, versionId);
    return { body: { ...result, ...await tellOffice(["offices/map", { officeId }]) } };
  });
}
