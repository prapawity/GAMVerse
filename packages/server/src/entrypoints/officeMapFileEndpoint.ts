import { isOfficeId } from "@gammyverse/shared";
import { sessionFromCookie, type HttpRequest, type HttpResponse } from "../http/middleware.js";
import { logServerError } from "../infra/logger.js";
import type { PackedMap } from "../offices/officeMapDelivery.js";

/**
 * The map of an open office, for the people inside. Being inside is the right to read it, as when the room itself sent
 * the map over the office line: the room knows whose sign-in opened each connection. So it also works while the database is away.
 */
export function officeMapFileEndpoint(mapFor: (officeId: string, sessionToken: string) => Promise<PackedMap> | null) {
  return async (request: HttpRequest, response: HttpResponse) => {
    response.setHeader("Cache-Control", "no-store");
    const token = sessionFromCookie(request.header("cookie"));
    if (!token) { response.status(401).json({ error: "Authentication required." }); return; }
    const officeId = request.params.officeId;
    const reading = isOfficeId(officeId) ? mapFor(officeId, token) : null;
    if (!reading) { response.status(403).json({ error: "You are not in this office." }); return; }
    try {
      const map = await reading, packed = /\bgzip\b/.test(request.header("accept-encoding") ?? "");
      response.setHeader("Content-Type", "application/json; charset=utf-8");
      response.setHeader("Vary", "Accept-Encoding");
      if (packed) response.setHeader("Content-Encoding", "gzip");
      response.send(packed ? map.gzip : map.plain);
    } catch (error) {
      logServerError("realtime", "office.map.read.failed", error, { officeId });
      response.status(503).json({ error: "Could not read the office map." });
    }
  };
}
