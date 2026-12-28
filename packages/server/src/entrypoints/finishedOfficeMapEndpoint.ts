import { isOfficeId } from "@gammyverse/shared";
import type { FinishedOfficeMap } from "@gammyverse/shared";
import type { HttpRequest, HttpResponse } from "../http/middleware.js";
import { hasValidInternalServiceToken } from "../infra/internalServiceAuth.js";
import { logServerError } from "../infra/logger.js";

export function finishedOfficeMapEndpoint(serviceToken: string, read: (officeId: string) => Promise<FinishedOfficeMap | null>) {
  return async (request: HttpRequest, response: HttpResponse) => {
    response.setHeader("Cache-Control", "no-store");
    if (!hasValidInternalServiceToken(request.header("x-internal-service-token"), serviceToken)) { response.sendStatus(401); return; }
    const officeId = request.body?.officeId;
    if (!isOfficeId(officeId)) { response.status(400).json({ error: "A valid office id is required." }); return; }
    try {
      const map = await read(officeId);
      if (!map) { response.sendStatus(404); return; }
      response.json(map);
    } catch (error) {
      logServerError("api", "office.map.finish.failed", error, { officeId });
      response.status(503).json({ error: "Could not finish office map." });
    }
  };
}
