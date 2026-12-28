import { logServerError } from "../infra/logger.js";
import { listChatActivity } from "../offices/chatActivity.js";
import { ChatHistoryAuthorizationError } from "../offices/chatRepository.js";
import { requestSession, type HttpRequest, type HttpResponse } from "./middleware.js";

type Handler = (request: HttpRequest, response: HttpResponse) => Promise<void>;
type App = { get(path: string, handler: Handler): unknown };
type Dependencies = { session(request: HttpRequest): Promise<{ username: string } | null>; list: typeof listChatActivity };

export function registerChatActivityEndpoint(app: App, overrides: Partial<Dependencies> = {}) {
  const d: Dependencies = { session: requestSession, list: listChatActivity, ...overrides };
  app.get("/offices/:officeId/chat/activity", async (request, response) => {
    response.setHeader("Cache-Control", "no-store");
    try {
      const session = await d.session(request);
      if (!session) { response.status(401).json({ error: "Authentication required." }); return; }
      response.json({ messages: await d.list(session.username, request.params.officeId!) });
    } catch (error) {
      if (error instanceof ChatHistoryAuthorizationError) { response.status(403).json({ error: "Chat access denied." }); return; }
      logServerError("api", "chat.activity.failed", error, { officeId: request.params.officeId });
      response.status(503).json({ error: "Chat history unavailable." });
    }
  });
}
