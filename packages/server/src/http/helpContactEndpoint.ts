import { HELP_CONTACT_MAX_CHARACTERS, normalizeHelpContact } from "@gammyverse/shared";
import { recordAuditEvent } from "../infra/audit.js";
import { database } from "../infra/db.js";
import { saveHelpContact } from "../infra/helpContact.js";
import { logServerError } from "../infra/logger.js";
import { requestSession, type HttpRequest, type HttpResponse } from "./middleware.js";

type App = { patch(path: string, handler: (request: HttpRequest, response: HttpResponse) => Promise<void>): void };
const defaults = {
  session: requestSession as (request: HttpRequest) => Promise<{ username: string; role: string } | null>,
  save: saveHelpContact as (contact: string | null) => Promise<void>,
  audit: async (actorUsername: string) => { if (database) await recordAuditEvent(database, { actorUsername, action: "platform.help_contact_changed", targetType: "platform", targetId: "help-contact" }); },
};

/** Whom people ask for a new password. Reading it needs no sign-in (GET /auth/config), writing it is for maintainers. */
export function registerHelpContactEndpoint(app: App, overrides: Partial<typeof defaults> = {}) {
  const d = { ...defaults, ...overrides };
  app.patch("/maintainer/help-contact", async (request, response) => {
    response.setHeader("Cache-Control", "no-store");
    const session = await d.session(request);
    if (session?.role !== "maintainer") { response.status(403).json({ error: "Maintainer access required." }); return; }
    const contact = normalizeHelpContact(request.body?.contact);
    if (contact === undefined) { response.status(400).json({ error: `The contact can have up to ${HELP_CONTACT_MAX_CHARACTERS} characters.` }); return; }
    try { await d.save(contact); }
    catch (error) { logServerError("api", "maintainer.help_contact.failed", error); response.status(503).json({ error: "Could not save the contact. Try again." }); return; }
    await d.audit(session.username).catch((error: unknown) => logServerError("api", "maintainer.help_contact.audit.failed", error));
    response.json({ helpContact: contact });
  });
}
