import { EventEmitter } from "node:events";
import { OfficeTransport } from "../../infra/officeTransport.js";
import type { RawSocket } from "./socketConnection.js";

/** Exercise the real transport dispatch, matcher and room without binding a port.
 * No HTTP, ws framing, heartbeat or kernel buffers here. Those require the loopback tests. */
export class ContractTransport extends OfficeTransport {
  memorySocket(url: string, headers: Record<string, string>): RawSocket {
    const browser = new EventEmitter(), server = new EventEmitter();
    let open = true;
    const end = (code = 1006, reason = "") => {
      if (!open) return;
      open = false;
      Object.assign(server, { readyState: 3 });
      Object.assign(browser, { readyState: 3 });
      setImmediate(() => {
        server.emit("close", code);
        browser.emit("close", code, Buffer.from(reason));
      });
    };
    const close = { close: end, terminate: () => end(), readyState: 1 };
    Object.assign(server, close, {
      bufferedAmount: 0, send: (bytes: Uint8Array, _options?: unknown, written?: () => void) => {
        const copy = Uint8Array.from(bytes);
        setImmediate(() => { browser.emit("message", copy); written?.(); });
      },
    });
    const result = Object.assign(browser, close, {
      onopen: undefined as (() => void) | undefined,
      onmessage: undefined as ((event: { data: ArrayBuffer }) => void) | undefined,
      onclose: undefined as ((event: { code: number; reason: string }) => void) | undefined,
      send: (bytes: Uint8Array) => {
        const copy = Buffer.from(bytes);
        queueMicrotask(() => { if (open) server.emit("message", copy, true); });
      },
      pause() { throw new Error("Requires loopback"); }, resume() {},
    });
    browser.on("open", () => result.onopen?.());
    browser.on("message", bytes => result.onmessage?.({ data: bytes.buffer }));
    browser.on("close", (code, reason) => result.onclose?.({ code, reason: String(reason) }));
    const { pathname, search } = new URL(url);
    this.wss.emit("connection", server, { url: pathname + search, headers, socket: {} });
    queueMicrotask(() => browser.emit("open"));
    return result;
  }
}
