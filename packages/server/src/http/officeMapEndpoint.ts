import { OfficeLayoutChanged } from "../offices/village/editorLayout.js";
import { keepStoredGround } from "@gammyverse/shared";
import { readPlatformFeatureFlags } from "../infra/platformFeatures.js";
import { isOfficeMapInitialized, OfficeMapVersionConflict, saveOfficeMapLayout } from "../offices/repository.js";
import { errorMessage, requestSession, type HttpRequest, type HttpResponse } from "./middleware.js";
import { createWriteRateLimiter } from "./writeRateLimit.js";

/** A map save locks the map and works out the ground of the whole office, so nobody may send them all the time. */
const MAP_WRITES_PER_WINDOW = 10, MAP_WRITE_WINDOW_MS = 10_000;

type Dependencies = {
  session: typeof requestSession;
  readFeatures: () => Promise<{ mapEditing: boolean }>;
  isInitialized: typeof isOfficeMapInitialized;
  save: typeof saveOfficeMapLayout;
  notify: (officeId: string) => Promise<unknown>;
};
type MapApp = { put(path: string, handler: (request: HttpRequest, response: HttpResponse) => Promise<void>): unknown };

export function registerOfficeMapEndpoint(app: MapApp, notify: Dependencies["notify"], overrides: Partial<Dependencies> = {}) {
  const { session: readSession, readFeatures, isInitialized, save, notify: tellOffice }: Dependencies = { session: requestSession, readFeatures: readPlatformFeatureFlags, isInitialized: isOfficeMapInitialized, save: saveOfficeMapLayout, notify, ...overrides };
  const limiter = createWriteRateLimiter(MAP_WRITES_PER_WINDOW, MAP_WRITE_WINDOW_MS);
  app.put("/offices/:officeId/map", async (request, response) => {
    const session = await readSession(request), officeId = request.params.officeId!;
    if (!session) { response.status(401).json({ error: "Authentication required." }); return; }
    const retryAfter = limiter.check(session.username);
    if (retryAfter > 0) { response.setHeader("Retry-After", String(retryAfter)); response.status(429).json({ error: "You are saving too quickly. Try again in a moment." }); return; }
    try {
      const flags = await readFeatures();
      const starterMap = request.body?.configVersion === 1 && !(await isInitialized(officeId));
      if (!flags.mapEditing && !starterMap) { response.status(423).json({ error: "Map editing is disabled platform-wide." }); return; }
    } catch { response.status(503).json({ error: "Could not verify platform feature settings." }); return; }
    try {
      // The page may be from before the painted ground, so what it leaves out stays as stored.
      const result = await save(session.username, session.role === "maintainer", officeId, request.body, undefined, keepStoredGround);
      await tellOffice(officeId);
      response.setHeader("Cache-Control", "no-store");
      response.json(result);
    } catch (error) {
      if (error instanceof OfficeLayoutChanged) { response.status(409).json({ code: error.code, error: error.message }); return; }
      if (error instanceof OfficeMapVersionConflict) {
        response.setHeader("Cache-Control", "no-store");
        response.status(409).json({ error: error.message, ...error.latest });
        return;
      }
      const message = errorMessage(error);
      response.status(message.startsWith("Only office owners") || message.includes("access denied") ? 403 : message.includes("PostgreSQL") ? 503 : 400).json({ error: message });
    }
  });
}
