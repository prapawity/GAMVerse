import { realtimeMetricsEndpoint } from "./realtimeMetricsEndpoint.js";
import { startDiagnostics } from "../infra/diagnostics.js";
import { realtimeRuntimeMetrics } from "../infra/realtimeRuntimeMetrics.js";
import { mediaModerationEndpoint } from "./mediaModerationEndpoint.js";
import { memberRecheckEndpoint } from "./memberRecheckEndpoint.js";
import { officePeopleEndpoint } from "./officePeopleEndpoint.js";
import { deskAssignmentControl } from "../http/deskAssignmentControl.js";
import { conversationTokenEndpoint } from "./conversationEndpoint.js";
import { startMediaAudienceChecks } from "./mediaAudienceChecks.js";
import { connectionCheckEndpoint } from "./connectionCheckEndpoint.js";
import { createVoiceRemoval } from "./voiceRemovals.js";
import { voiceProblemEndpoint } from "./voiceProblemEndpoint.js";
import { startVoiceServerWatch } from "../media/voiceServerWatch.js";
import { spotlightTokenEndpoint } from "./spotlightEndpoint.js";
import { defineServer, matchMaker } from "@colyseus/core";
import { OFFICE_MAP_PATH, isOfficeId } from "@gammyverse/shared";
import { OFFICE_PREFERENCE_PATH, OFFICE_PROTOCOL_VERSION } from "@gammyverse/shared/officeProtocol";
import { officeProtocolPreference } from "../offices/protocol/preference.js";
import { OfficeTransport } from "../infra/officeTransport.js";
import { officeMapFileEndpoint } from "./officeMapFileEndpoint.js";
import { RealtimeStop } from "./realtimeStop.js";
import { database, databaseIsReady, initializeDatabase } from "../infra/db.js";
import { getRecentServerErrorCount, logServerError, logServerEvent } from "../infra/logger.js";
import { hasValidInternalServiceToken } from "../infra/internalServiceAuth.js";
import { OFFICE_JOIN_METHODS, readOfficeCapacity } from "../offices/officeAdmission.js";
import { OfficeRoom, closeOfficeRooms, kickAccountFromOffices, officeRoomDefinition } from "../offices/OfficeRoom.js";
import { jsonBodyParser, originGuard, type HttpRequest as AuthRequest, type HttpResponse as AuthResponse } from "../http/middleware.js";

const port = Number(process.env.PORT ?? 2567);
const clientOrigins = new Set((process.env.CLIENT_ORIGIN ?? "http://localhost:5173").split(",").map((origin) => origin.trim()).filter(Boolean));
const serviceToken = process.env.INTERNAL_SERVICE_TOKEN ?? "";
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Realtime PORT must be a valid port.");
if (process.env.NODE_ENV === "production" && Buffer.byteLength(serviceToken) < 32) throw new Error("INTERNAL_SERVICE_TOKEN must contain at least 32 characters in production.");

// Conversations of the process before this one go on for a while; whoever lost access meanwhile is taken out of them.
const voiceRemoval = createVoiceRemoval("realtime");
const voiceServer = startVoiceServerWatch();
const stop = new RealtimeStop(() => OfficeRoom.connectedPeople());
matchMaker.controller.exposedMethods = OFFICE_JOIN_METHODS;
const officeProtocol = officeProtocolPreference(process.env.OFFICE_PROTOCOL, readOfficeCapacity().seats);
const server = defineServer({
  transport: new OfficeTransport({}, officeProtocol),
  rooms: { office: officeRoomDefinition },
  devMode: process.env.NODE_ENV !== "production",
  beforeListen: async () => { await initializeDatabase(); await databaseIsReady(); startDiagnostics("realtime"); voiceRemoval.begin(); },
  express: (app: any) => {
    app.use(originGuard(clientOrigins, ["/auth", "/offices", "/office-invites", "/maintainer", "/media"], ["GET", "POST", "OPTIONS"]));
    app.use(["/media", "/internal"], jsonBodyParser({ methods: ["POST"], maxBytes: 8_192 }));
    app.post("/internal/offices/desk-assignment", deskAssignmentControl(serviceToken));
    app.post("/internal/offices/close", (request: AuthRequest, response: AuthResponse) => {
      if (!authorizedServiceCall(request)) { response.sendStatus(401); return; }
      const officeId = request.body?.officeId;
      if (typeof officeId !== "string") { response.status(400).json({ error: "Office id is required." }); return; }
      logServerEvent("realtime", "office.close.requested", { officeId });
      closeOfficeRooms(officeId); response.sendStatus(204);
    });
    app.post("/internal/members/kick-account", (request: AuthRequest, response: AuthResponse) => {
      if (!authorizedServiceCall(request)) { response.sendStatus(401); return; }
      const username = request.body?.username;
      if (typeof username !== "string" || !username) { response.status(400).json({ error: "Username is required." }); return; }
      const kickedClientCount = kickAccountFromOffices(username);
      logServerEvent("realtime", "account.sessions.kicked", { kickedClientCount });
      response.json({ kickedClientCount });
    });
    app.get("/internal/operations/metrics", realtimeMetricsEndpoint(serviceToken, async () => {
      let ready = false;
      if (database) {
        try { await databaseIsReady(); ready = true; }
        catch { ready = false; }
      }
      return { ready, ...OfficeRoom.getOperationsCounts(), recentErrorCount: getRecentServerErrorCount(), voice: voiceServer.current() };
    }));
    app.post("/internal/offices/map", async (request: AuthRequest, response: AuthResponse) => {
      if (!authorizedServiceCall(request)) { response.sendStatus(401); return; }
      const officeId = request.body?.officeId;
      if (typeof officeId !== "string") { response.status(400).json({ error: "Office id is required." }); return; }
      try { await OfficeRoom.updateMap(officeId); response.sendStatus(204); }
      catch (error) {
        logServerError("realtime", "office.map.refresh.failed", error, { officeId });
        response.status(503).json({ error: "Could not refresh office map." });
      }
    });
    app.post("/internal/offices/people", officePeopleEndpoint(serviceToken, officeId => ({ names: OfficeRoom.peopleInside(officeId), people: OfficeRoom.standingPeople(officeId) })));
    app.post("/internal/platform/features", (request: AuthRequest, response: AuthResponse) => {
      if (!authorizedServiceCall(request)) { response.sendStatus(401); return; }
      const { mapEditing, propEditing } = request.body ?? {};
      if (typeof mapEditing !== "string" || typeof propEditing !== "string") { response.status(400).json({ error: "Feature flags are required." }); return; }
      OfficeRoom.broadcastPlatformFeatures({ mapEditing: mapEditing === "true", propEditing: propEditing === "true" });
      response.sendStatus(204);
    });
    app.post("/internal/offices/desk-zone", (request: AuthRequest, response: AuthResponse) => {
      if (!authorizedServiceCall(request)) { response.sendStatus(401); return; }
      const officeId = request.body?.officeId;
      const zoneId = request.body?.zoneId;
      const name = request.body?.name;
      const ownerUsername = request.body?.ownerUsername;
      if (typeof officeId !== "string" || typeof zoneId !== "string" || typeof name !== "string"
        || typeof ownerUsername !== "string") {
        response.status(400).json({ error: "Office id, desk zone id, name, and owner are required." }); return;
      }
      OfficeRoom.updateDeskZone(officeId, { id: zoneId, name, ownerUsername: ownerUsername || null });
      response.sendStatus(204);
    });
    // "kick" is the older name. Both read the membership again: a changed role stays connected, a removed person does not.
    app.post(["/internal/members/recheck", "/internal/members/kick"], memberRecheckEndpoint(serviceToken, OfficeRoom.recheckMember));
    app.post("/internal/members/bookings", memberRecheckEndpoint(serviceToken, OfficeRoom.tellAboutBookings));
    app.get(`${OFFICE_PREFERENCE_PATH}/:officeId`, (request: AuthRequest, response: AuthResponse) => {
      response.setHeader("Cache-Control", "no-store");
      response.json({ version: officeProtocol(request.params.officeId) ? OFFICE_PROTOCOL_VERSION : 0 });
    });
    app.get(`${OFFICE_MAP_PATH}/:officeId`, officeMapFileEndpoint((officeId, token) => OfficeRoom.mapForPersonInside(officeId, token)));
      app.post("/media/spotlight-token", spotlightTokenEndpoint);
      app.post("/media/meeting-token", conversationTokenEndpoint("meeting"));
      app.post("/media/private-token", conversationTokenEndpoint("private"));
      app.post("/media/proximity-token", conversationTokenEndpoint("proximity"));
      app.post("/media/moderate", mediaModerationEndpoint);
      app.post("/media/check", connectionCheckEndpoint({ voiceAnswers: async () => { await voiceServer.look(); return voiceServer.current().answers; } }));
      app.post("/media/problem", voiceProblemEndpoint());
    app.get("/health/live", (_request: AuthRequest, response: AuthResponse) => response.json({ status: "ok", service: "realtime" }));
    app.get("/health/ready", async (_request: AuthRequest, response: AuthResponse) => {
      if (stop.stopping) { response.status(503).json({ status: "stopping", service: "realtime" }); return; }
      try { await databaseIsReady(); response.json({ status: "ready", service: "realtime", voice: voiceServer.word() }); }
      catch { response.status(503).json({ status: "unavailable", service: "realtime" }); }
    });
  },
});

realtimeRuntimeMetrics.start();
const stopMediaAudienceChecks = startMediaAudienceChecks();
server.onBeforeShutdown(() => { stop.begin(); stopMediaAudienceChecks(); });
process.once("exit", () => realtimeRuntimeMetrics.stop());
server.listen(port);
logServerEvent("realtime", "service.listening", { port, nodeEnv: process.env.NODE_ENV ?? "development" });

function authorizedServiceCall(request: AuthRequest) {
  return hasValidInternalServiceToken(request.header("x-internal-service-token"), serviceToken);
}
