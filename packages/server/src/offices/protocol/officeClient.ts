import { EventEmitter } from "node:events";
import { ClientState, Protocol, getMessageBytes, type Client, type ClientPrivate } from "@colyseus/core";
import { encodeServerFrame, OFFICE_CLOSE, OFFICE_SERVER_FRAME_BYTES, type ClientFrame, type ServerFrame } from "@gammyverse/shared/officeProtocol";
import { realtimeRuntimeMetrics } from "../../infra/realtimeRuntimeMetrics.js";
import { OfficeProjection, type captureOffice } from "./projection.js";

const OPEN = 1;
const MAX_PENDING_EVENTS_COUNT = 256;
export const OFFICE_BUFFER_LIMIT_BYTES = OFFICE_SERVER_FRAME_BYTES + 64 * 1024;
export interface OfficeSocket {
  readonly readyState: number;
  readonly bufferedAmount: number;
  send(bytes: Uint8Array): void;
  close(code?: number, reason?: string): void;
  terminate(): void;
}

export function writeOfficeFrame(socket: OfficeSocket, bytes: Uint8Array) {
  if (socket.readyState !== OPEN) return;
  if (socket.bufferedAmount + bytes.byteLength > OFFICE_BUFFER_LIMIT_BYTES) { socket.terminate(); return; }
  socket.send(bytes);
}

/** A real room client. Only validated inputs reach the room's existing rate counter and message dispatcher. */
export class OfficeProtocolClient implements Client, ClientPrivate {
  declare "~messages": Client["~messages"];
  readonly ref = new EventEmitter();
  view?: Client["view"];
  state: ClientState = ClientState.JOINING;
  reconnectionToken = "";
  _joinedAt = 0;
  _enqueuedMessages: Uint8Array[] = [];
  private queuedBytes = 0;
  private readonly projection = new OfficeProjection();

  constructor(readonly sessionId: string, private readonly socket: OfficeSocket, private readonly joined: () => void) {}
  get readyState() { return this.socket.readyState; }
  leave(code?: number, reason?: string) { this.socket.close(code, reason); }
  close(code?: number, reason?: string) { this.leave(code, reason); }
  error(code: number, message = "") { this.write({ type: "error", code, message }); }

  receive(frame: ClientFrame) {
    if (this.state !== ClientState.JOINED) { this.leave(OFFICE_CLOSE.malformed); return; }
    if (frame.type === "event") this.ref.emit("message", getMessageBytes.raw(Protocol.ROOM_DATA, frame.event, frame.payload));
    else if (frame.type === "ping") this.ref.emit("message", Buffer.from([Protocol.PING]));
    else if (frame.type === "leave") this.ref.emit("message", Buffer.from([Protocol.LEAVE_ROOM]));
    else this.leave(OFFICE_CLOSE.malformed);
  }

  send(event: string | number | symbol, payload?: unknown, _options?: unknown) {
    if (typeof event !== "string") { this.leave(OFFICE_CLOSE.error); return; }
    this.write({ type: "event", event, payload: payload ?? null });
  }
  sendBytes() { this.leave(OFFICE_CLOSE.error); }
  enqueueRaw() { this.leave(OFFICE_CLOSE.error); } // Never forward an unrecognised SDK message.
  raw(bytes: Uint8Array) {
    switch (bytes[0]) {
      case Protocol.JOIN_ROOM:
        this.joined();
        // The WebSocket opening frame already accepted v1. Acknowledge to start the ordinary room lifecycle.
        this.ref.emit("message", Buffer.from([Protocol.JOIN_ROOM]));
        break;
      case Protocol.ROOM_STATE:
        // OfficeSerializer sent the full snapshot. Events queued during auth follow it.
        for (const message of this.pending) this.flush(message, "other");
        this.pending.length = this.queuedBytes = 0;
        break;
      case Protocol.PING: this.write({ type: "pong" }); break;
      default: this.leave(OFFICE_CLOSE.error);
    }
  }

  publish(snapshot: ReturnType<typeof captureOffice>) {
    try {
      const frame = this.projection.next(snapshot, this);
      if (frame) this.write(frame);
    } catch { this.leave(OFFICE_CLOSE.error); }
  }

  private readonly pending: Uint8Array[] = [];
  private write(frame: ServerFrame) {
    try {
      const bytes = encodeServerFrame(frame);
      if (this.state !== ClientState.JOINED) {
        this.queuedBytes += bytes.length;
        if (this.queuedBytes > OFFICE_BUFFER_LIMIT_BYTES || this.pending.length >= MAX_PENDING_EVENTS_COUNT) this.socket.terminate();
        else this.pending.push(bytes);
      } else this.flush(bytes, frame.type === "full" ? "snapshot" : frame.type === "patch" ? "patch" : "other");
    } catch {
      // Never log the payload: it can be private to this recipient.
      console.error("Invalid outbound office frame", frame.type === "event" ? frame.event : frame.type);
      this.leave(OFFICE_CLOSE.error);
    }
  }
  private flush(bytes: Uint8Array, kind: "snapshot" | "patch" | "other") {
    realtimeRuntimeMetrics.recordOutboundFrame(bytes.length, kind);
    writeOfficeFrame(this.socket, bytes);
  }
}
