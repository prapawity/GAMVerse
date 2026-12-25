import { logServerError } from "../infra/logger.js";
import { ChatReadInvalidError, listChatThreads, markChatRead } from "../offices/chatReads.js";
import { ChatHistoryAuthorizationError } from "../offices/chatRepository.js";
import { requestSession, type HttpRequest, type HttpResponse } from "./middleware.js";

type Handler = (request: HttpRequest, response: HttpResponse) => Promise<void>;
type App = { get(path: string, handler: Handler): void; post(path: string, handler: Handler): void };
type Dependencies = { session(request: HttpRequest): Promise<{ username: string } | null>; list: typeof listChatThreads; markRead: typeof markChatRead };

/** The person's own conversations and how far they have read them. The person always comes from the session. */
export function registerChatThreadEndpoints(app: App, overrides: Partial<Dependencies> = {}) {
  const d: Dependencies = { session: requestSession, list: listChatThreads, markRead: markChatRead, ...overrides };
  const guarded = (action: (username: string, request: HttpRequest, response: HttpResponse) => Promise<void>): Handler => async (request, response) => {
    response.setHeader("Cache-Control", "no-store");
    const session = await d.session(request);
    if (!session) { response.status(401).json({ error: "Authentication required." }); return; }
    try { await action(session.username, request, response); }
    catch (error) {
      if (error instanceof ChatReadInvalidError) { response.status(400).json({ error: error.message }); return; }
      if (error instanceof ChatHistoryAuthorizationError) { response.status(403).json({ error: "Chat access denied." }); return; }
      logServerError("api", "chat.threads.failed", error, { officeId: request.params.officeId });
      response.status(503).json({ error: "Chat is not available right now." });
    }
  };
  app.get("/offices/:officeId/chat/threads", guarded(async (username, request, response) => response.json({ threads: await d.list(username, request.params.officeId!) })));
  app.post("/offices/:officeId/chat/read", guarded(async (username, request, response) => { await d.markRead(username, request.params.officeId!, request.body); response.sendStatus(204); }));
}
