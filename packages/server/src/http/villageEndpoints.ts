import {
  isVillageLanguage,
  isVillagePlacement,
  isVillageSwitch,
  readVillageTarget,
  type ActivityFeature,
  type VillageProblemCode,
  type VillageShelf,
  type VillageStatus,
} from "@gammyverse/shared";
import { logServerError } from "../infra/logger.js";
import { readPlatformFeatureFlags } from "../infra/platformFeatures.js";
import { propAuthors } from "../offices/propAuthors.js";
import { planOfficeSwitch, previewOfficeSwitch, villageStatus } from "../offices/relocation/officePlan.js";
import { placeFromShelf, shelfPlacementId } from "../offices/relocation/placement.js";
import { askForStandingPeople } from "../offices/standingPeople.js";
import { VillageProblem, VillageRepository } from "../offices/village/repository.js";
import { requestSession, type HttpRequest, type HttpResponse } from "./middleware.js";
import { createWriteRateLimiter } from "./writeRateLimit.js";

const PATH = "/offices/:officeId/village";
const OFFICE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PLAN_LIMIT = 10,
  PLAN_WINDOW_MS = 10_000;
const STATUS: Record<VillageProblemCode, number> = {
  denied: 403,
  invalid: 400,
  stale: 409,
  busy: 409,
  "switch-limit": 429,
  native: 409,
  bookings: 409,
  desks: 409,
  "no-space": 409,
  disabled: 423,
  limit: 422,
  unavailable: 503,
};
type Handler = (request: HttpRequest, response: HttpResponse) => Promise<void>;
type App = Record<"get" | "post", (path: string, handler: Handler) => void>;
type Dependencies = {
  session(request: HttpRequest): Promise<{ username: string } | null>;
  repository: Pick<VillageRepository, "read" | "switch" | "placeShelf">;
  flags(): Promise<{ mapEditing: boolean; propEditing: boolean } & Partial<Record<ActivityFeature, boolean>>>;
  people: typeof askForStandingPeople;
  notify(officeId: string): Promise<unknown>;
};
const invalid = () => new VillageProblem("invalid", "Check the office and preview again.");

export function registerVillageEndpoints(app: App, notify: Dependencies["notify"], overrides: Partial<Dependencies> = {}) {
  const d: Dependencies = {
    session: requestSession,
    repository: new VillageRepository(),
    flags: readPlatformFeatureFlags,
    people: askForStandingPeople,
    notify,
    ...overrides,
  };
  const limiter = createWriteRateLimiter(PLAN_LIMIT, PLAN_WINDOW_MS);
  const route = (method: "get" | "post", suffix: string, work: (actor: string, id: string, request: HttpRequest) => Promise<unknown>) => {
    app[method](PATH + suffix, async (request, response) => {
      response.setHeader("Cache-Control", "no-store");
      const id = request.params.officeId;
      try {
        const session = await d.session(request);
        if (!session) {
          response.status(401).json({ code: "denied", error: "Sign in to manage an office." });
          return;
        }
        if (!id || !OFFICE_ID.test(id)) throw invalid();
        if (method === "post" || suffix === "/preview") {
          const seconds = limiter.check(session.username);
          if (seconds) {
            response.setHeader("Retry-After", String(seconds));
            response.status(429).json({ code: "busy", error: "Please wait a moment and try again." });
            return;
          }
        }
        response.json(await work(session.username, id, request));
      } catch (cause) {
        if (cause instanceof VillageProblem) {
          response.status(STATUS[cause.code]).json({ code: cause.code, error: cause.message });
          return;
        }
        logServerError("api", "office.village.failed", cause, { officeId: id });
        response.status(503).json({ code: "unavailable", error: "The office could not be checked. Open it again." });
      }
    });
  };
  const allowChange = async (map: boolean) => {
    const flags = await d.flags();
    if (!flags.propEditing || (map && !flags.mapEditing)) throw new VillageProblem("disabled", "Editing is disabled for now.");
    return flags;
  };
  // The repository checks the real owner on each read and again under the write locks. A platform role is not a substitute.
  route("get", "", async (actor, id) => villageStatus(await d.repository.read(actor, id, false)));
  route("get", "/preview", async (actor, id, request) => {
    const language = request.query?.language;
    const target = readVillageTarget(request.query);
    if (!isVillageLanguage(language) || target === null) throw invalid();
    const flags = await allowChange(true);
    const source = await d.repository.read(
      actor,
      id,
      target?.action !== "expand",
      target?.action === "history" ? target.archiveId : undefined,
    );
    return previewOfficeSwitch(source, language, target, flags);
  });
  route("get", "/shelf", async (actor, id): Promise<VillageShelf> => {
    const { state, versions, shelf } = await d.repository.read(actor, id, false);
    return { versions, items: state === "village" ? shelf : [] };
  });
  route("post", "", async (actor, id, { body }) => {
    if (!isVillageSwitch(body)) throw invalid();
    const flags = await allowChange(true);
    const current = await d.repository.switch(
      actor,
      id,
      body.action,
      body.versions,
      (source) => planOfficeSwitch(source, body.language, body, flags),
      body.archiveId,
    );
    propAuthors.forget(id);
    await d.notify(id);
    return villageStatus(current);
  });
  route("post", "/place", async (actor, id, { body }): Promise<VillageStatus> => {
    if (!isVillagePlacement(body)) throw invalid();
    await allowChange(false);
    const source = await d.repository.read(actor, id, false);
    if (source.state !== "village") throw new VillageProblem("stale", "This office is not using its village.");
    const people = await d.people(id);
    let placedId: string | undefined;
    const current = await d.repository.placeShelf(actor, id, body.versions, (active) => {
      const itemIndex = active.shelf.findIndex((item) => item.id === body.propId);
      if (active.state !== "village" || itemIndex === -1) throw new VillageProblem("stale", "This object is no longer on the shelf.");
      placedId = shelfPlacementId(body.propId, active.rawProps, active.shelf);
      const prop = placeFromShelf(active.layout, { ...active.shelf[itemIndex]!, id: placedId }, people);
      if (!prop) throw new VillageProblem("no-space", "There is no safe place for this object yet. It remains on the shelf.");
      return { itemIndex, prop };
    });
    const placed = current.layout.props.find((prop) => prop.id === placedId);
    await d.notify(id);
    return { ...villageStatus(current), ...(placed ? { placedProp: { id: placed.id, x: placed.x, z: placed.z } } : {}) };
  });
}
