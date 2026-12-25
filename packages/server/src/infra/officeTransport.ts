import { WebSocketTransport } from "@colyseus/ws-transport";

type Line = { pingCount?: number; on(event: "message", listener: () => void): unknown };

/** The transport counts pings without an answer. On a slow line the ping itself waits behind other data, while the person's own messages still arrive: a line that brings something is alive. */
export function countMessagesAsLife(line: Line) {
  line.on("message", () => { line.pingCount = 0; });
}

export class OfficeTransport extends WebSocketTransport {
  constructor(...options: ConstructorParameters<typeof WebSocketTransport>) {
    super(...options);
    this.wss.on("connection", line => countMessagesAsLife(line as Line));
  }
}
