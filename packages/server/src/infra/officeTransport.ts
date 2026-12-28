import type { IncomingMessage } from "node:http";
import { WebSocketTransport, type TransportOptions, type WebSocketClient } from "@colyseus/ws-transport";
import { OFFICE_CLIENT_FRAME_BYTES, OFFICE_SOCKET_PATH } from "@gammyverse/shared/officeProtocol";
import { OfficeSockets } from "../offices/protocol/officeSocket.js";

type Line = { pingCount?: number; on(event: "message", listener: () => void): unknown };

/** The transport counts pings without an answer. On a slow line the ping itself waits behind other data, while the person's own messages still arrive: a line that brings something is alive. */
export function countMessagesAsLife(line: Line) {
  line.on("message", () => { line.pingCount = 0; });
}

export class OfficeTransport extends WebSocketTransport {
  constructor(options: TransportOptions = {}, enabled: (officeId: string) => boolean = () => false) {
    super({ maxPayload: OFFICE_CLIENT_FRAME_BYTES, ...options });
    const offices = new OfficeSockets(enabled);
    // Share the upgrade listener, frame limit, heartbeat, client set and shutdown. Dispatch exactly once.
    this.wss.off("connection", this.onConnection);
    this.wss.on("connection", (line: WebSocketClient["ref"] & { pingCount: number }, request: IncomingMessage) => {
      countMessagesAsLife(line);
      if (request.url !== OFFICE_SOCKET_PATH) return this.onConnection(line, request);
      line.pingCount = 0;
      line.on("pong", () => { line.pingCount = 0; });
      offices.accept(line, request);
    });
  }
}
