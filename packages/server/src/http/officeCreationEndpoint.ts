import { errorMessage } from "./middleware.js";
import type { OfficeSummary } from "../offices/repository.js";

type Dependencies = {
  readFeatures: () => Promise<{ officeCreation: boolean }>;
  create: (username: string, name: unknown) => Promise<OfficeSummary>;
};

/** The server checks the switch for every request, including maintainers and direct API calls. */
export async function officeCreationEndpoint(session: { username: string } | null, name: unknown, deps: Dependencies) {
  if (!session) return { status: 401, body: { error: "Authentication required." } };
  try {
    if (!(await deps.readFeatures()).officeCreation) return { status: 423, body: { error: "Office creation is temporarily disabled by a maintainer." } };
  } catch {
    return { status: 503, body: { error: "Could not verify office creation availability." } };
  }
  try { return { status: 201, body: { office: await deps.create(session.username, name) } }; }
  catch (error) { return { status: 400, body: { error: errorMessage(error) } }; }
}
