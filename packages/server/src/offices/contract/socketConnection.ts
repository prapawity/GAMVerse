import { createRequire } from "node:module";
import {
  OFFICE_SOCKET_PATH, encodeClientFrame, decodeServerFrame, createOfficeView, applyOfficeState,
  type ClientFrame, type ServerFrame,
} from "@gammyverse/shared/officeProtocol";
import type { OfficeJoinOptions } from "@gammyverse/shared";
import { observe, type Connection } from "./connection.js";

const transport = createRequire(import.meta.resolve("@colyseus/ws-transport"));
/** Use the installed transport's ws, including pause and custom HTTP headers. */
export const RawWebSocket = transport("ws") as new (url: string, options: { headers: Record<string, string> }) => RawSocket;
export interface RawSocket {
  readyState: number;
  send(bytes: Uint8Array): void;
  close(code?: number): void;
  terminate(): void;
  pause(): void;
  resume(): void;
  on(event: "open", listener: () => void): void;
  on(event: "error", listener: (error: Error) => void): void;
  on(event: "close", listener: (code: number, reason: Buffer) => void): void;
  on(event: "message", listener: (bytes: Buffer) => void): void;
}
export interface TestConnection extends Connection {
  raw(bytes: Uint8Array): void;
  pauseReading(): void;
  resumeReading(): void;
  /** Ask to return with a ticket that this room never issued. */
  staleReturn(): Promise<void>;
}

export interface SocketTestConnection extends TestConnection {
  wrongCookieReturn(): Promise<void>;
  reuseReturnTicket(): Promise<void>;
}

export async function socketConnection(endpoint: string, headers: Record<string, string>, options: OfficeJoinOptions,
  dial = (url: string, headers: Record<string, string>) => new RawWebSocket(url, { headers })): Promise<SocketTestConnection> {
  const state = createOfficeView();
  const inbox: { event: string; payload: unknown }[] = [];
  const history: string[] = [];
  let identity: Extract<ServerFrame, { type: "joined" }> | undefined;
  let end: { code: number; reason: string } | undefined;
  let socket: RawSocket;
  let opened = false;
  let failure: Error | undefined;
  const url = endpoint.replace(/^http/, "ws") + OFFICE_SOCKET_PATH;
  async function open(first: ClientFrame) {
    opened = false;
    failure = undefined;
    end = undefined;
    socket = dial(url, headers);
    socket.on("error", error => { failure = error; });
    socket.on("close", (code, reason) => { opened = false; end = { code, reason: reason.toString() }; });
    socket.on("open", () => socket.send(encodeClientFrame(first)));
    socket.on("message", bytes => {
      const frame = decodeServerFrame(new Uint8Array(bytes));
      if (!frame) { failure = new Error("Server emitted an invalid protocol frame"); return; }
      if (frame.type === "refused") {
        failure = Object.assign(new Error(frame.message), { code: frame.code });
      } else if (frame.type === "joined") {
        identity = frame;
      } else if (frame.type === "full" || frame.type === "patch") {
        if (!applyOfficeState(state, frame)) failure = new Error("Server emitted an invalid state transition");
        if (frame.type === "full") opened = true;
      } else if (frame.type === "event") { history.push(frame.event); inbox.push(frame); }
    });
    await observe("office protocol join", () => {
      if (failure) throw failure;
      if (end) throw Object.assign(new Error(end.reason), { code: end.code });
      return opened || undefined;
    }).catch(error => { socket.terminate(); throw error; });
  }
  await open({ type: "join", options });
  async function refusedReturn(ticket: string, returnHeaders = headers) {
    const { roomId, sessionId } = identity!;
    const stale = dial(url, returnHeaders);
    let refusal: Error | undefined;
    stale.on("error", error => { refusal = error; });
    stale.on("open", () => stale.send(encodeClientFrame({ type: "return", roomId, sessionId, ticket })));
    stale.on("message", bytes => {
      const frame = decodeServerFrame(new Uint8Array(bytes));
      if (frame?.type === "refused") refusal = Object.assign(new Error(frame.message), { code: frame.code });
      else if (frame?.type === "joined") refusal = new Error("A refused return was admitted");
    });
    try { await observe("return refusal", () => { if (refusal) throw refusal; return undefined; }); }
    finally { stale.terminate(); }
  }
  return {
    get id() { return identity!.sessionId; },
    receivedEvents: () => history,
    person: (id = identity!.sessionId) => state.players.get(id),
    send(event, payload) { socket.send(encodeClientFrame({ type: "event", event, payload: payload ?? null })); },
    message: <T>(event: string, accept?: (payload: T) => boolean) => observe(event, () => {
      if (failure) throw failure;
      const index = inbox.findIndex(entry => entry.event === event && (!accept || accept(entry.payload as T)));
      if (index >= 0) return inbox.splice(index, 1)[0]!.payload as T;
    }),
    async dropAndReturn() {
      const { roomId, sessionId, ticket } = identity!;
      socket.terminate();
      await observe("dropped socket", () => end);
      await open({ type: "return", roomId, sessionId, ticket });
      if (identity!.sessionId !== sessionId) throw new Error("Returning changed the session identity");
    },
    closed: () => observe("close", () => end),
    async leave() {
      socket.resume();
      if (socket.readyState === 1) socket.send(encodeClientFrame({ type: "leave" }));
      else socket.terminate();
      await observe("leave", () => end);
    },
    raw(bytes) { socket.send(bytes); },
    pauseReading() { socket.pause(); },
    resumeReading() { socket.resume(); },
    staleReturn: () => refusedReturn("expired-return-ticket"),
    async wrongCookieReturn() {
      const { roomId, sessionId, ticket } = identity!;
      socket.terminate();
      await observe("dropped socket", () => end);
      try { await refusedReturn(ticket, { ...headers, cookie: "gv_session=not-the-authenticated-cookie" }); }
      finally { await open({ type: "return", roomId, sessionId, ticket }); }
    },
    async reuseReturnTicket() {
      const { roomId, sessionId, ticket } = identity!;
      socket.terminate();
      await observe("dropped socket", () => end);
      await open({ type: "return", roomId, sessionId, ticket });
      await refusedReturn(ticket);
    },
  };
}
