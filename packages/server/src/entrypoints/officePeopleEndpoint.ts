import { isOfficeId } from "@gammyverse/shared";
import type { HttpRequest, HttpResponse } from "../http/middleware.js";
import { hasValidInternalServiceToken } from "../infra/internalServiceAuth.js";
import type { StandingPerson } from "../offices/standingPeople.js";

/** Internal: the names of everybody inside, for the people who run the office, and where people stand now, so that the API lets nobody put furniture on them. */
export function officePeopleEndpoint(serviceToken: string, peopleOf: (officeId: string) => { names: string[]; people: StandingPerson[] }) {
  return (request: HttpRequest, response: HttpResponse) => {
    if (!hasValidInternalServiceToken(request.header("x-internal-service-token"), serviceToken)) { response.sendStatus(401); return; }
    const { officeId } = request.body ?? {};
    if (!isOfficeId(officeId)) { response.status(400).json({ error: "A valid office id is required." }); return; }
    response.json(peopleOf(officeId));
  };
}
