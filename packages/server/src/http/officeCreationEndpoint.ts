import { errorMessage } from "./middleware.js";
import { createWriteRateLimiter, retryText } from "./writeRateLimit.js";
import type { OfficeSummary } from "../offices/repository.js";

export const OFFICES_PER_PERSON = 10;
export const OFFICE_CREATION_WINDOW_MS = 24 * 60 * 60 * 1000;
type Dependencies = {
  readFeatures: () => Promise<{ officeCreation: boolean }>;
  create: (username: string, name: unknown) => Promise<OfficeSummary>;
  limiter: ReturnType<typeof createWriteRateLimiter>;
};
export const createOfficeCreationLimiter = () => createWriteRateLimiter(OFFICES_PER_PERSON, OFFICE_CREATION_WINDOW_MS);

/** The server checks the switch for every request, including maintainers and direct API calls. */
export async function officeCreationEndpoint(session: { username: string } | null, name: unknown, deps: Dependencies) {
  if (!session) return { status: 401, body: { error: "Authentication required." } };
  try {
    if (!(await deps.readFeatures()).officeCreation) return { status: 423, body: { error: "Office creation is temporarily disabled by a maintainer." } };
  } catch {
    return { status: 503, body: { error: "Could not verify office creation availability." } };
  }
  const wait = deps.limiter.check(session.username);
  if (wait > 0) return { status: 429, body: { error: `You can create ${OFFICES_PER_PERSON} offices a day. ${retryText(wait)}` } };
  try { return { status: 201, body: { office: await deps.create(session.username, name) } }; }
  catch (error) { deps.limiter.release(session.username); return { status: 400, body: { error: errorMessage(error) } }; }
}
