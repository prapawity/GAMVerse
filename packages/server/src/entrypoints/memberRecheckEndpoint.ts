import { isOfficeId } from "@gammyverse/shared";
import type { HttpRequest, HttpResponse } from "../http/middleware.js";
import { hasValidInternalServiceToken } from "../infra/internalServiceAuth.js";
import { logServerError } from "../infra/logger.js";

/** Internal: something about this person changed in the database. The rooms read it again themselves, nothing is taken from the call. */
export function memberRecheckEndpoint(serviceToken: string, recheck: (username: string, officeId?: string) => Promise<void>) {
  return async (request: HttpRequest, response: HttpResponse) => {
    if (!hasValidInternalServiceToken(request.header("x-internal-service-token"), serviceToken)) { response.sendStatus(401); return; }
    const { username, officeId } = request.body ?? {};
    if (typeof username !== "string" || !username || officeId !== undefined && !isOfficeId(officeId)) { response.status(400).json({ error: "Username and a valid office id are required." }); return; }
    try { await recheck(username, officeId); response.sendStatus(204); }
    catch (error) {
      logServerError("realtime", "office.member.recheck.failed", error, { officeId });
      response.status(503).json({ error: "Could not check this member." });
    }
  };
}
