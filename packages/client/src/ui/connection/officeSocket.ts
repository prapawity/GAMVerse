import {
  OFFICE_SOCKET_PATH, OFFICE_CLOSE, OFFICE_RETURN_EXPIRED_CLOSE_CODE,
  RECONNECTION_SEAT_TIMEOUT_SECONDS,
  encodeClientFrame, decodeServerFrame, createOfficeView, applyOfficeState,
  type ClientFrame, type ServerFrame,
} from "@gammyverse/shared/officeProtocol";
import type { OfficeJoinOptions } from "@gammyverse/shared";
import type { OfficeConnection, OfficeConnectionState } from "../../connection/officeConnection";
import { OfficeLineWatch, askWhenPageWakes, LINE_TRY_LIMIT_MS } from "./officeLineWatch";
import { freshHttpLines } from "./freshHttpLines";
import { RECONNECT_INITIAL_DELAY_MS, RECONNECT_MAX_DELAY_MS } from "./officeReconnection";

const SOCKET_OPEN_STATE = 1;
const SOCKET_MAX_BUFFER_BYTES = 64 * 1024;
// Same oldest-first eviction as the SDK. Each queued event is already bounded by OFFICE_CLIENT_FRAME_BYTES.
const RETURN_QUEUE_LIMIT_COUNT = 10;
const EARLY_EVENT_LIMIT_COUNT = 256;
const EARLY_EVENT_LIMIT_BYTES = 1024 * 1024;
const RETURN_WINDOW_MS = RECONNECTION_SEAT_TIMEOUT_SECONDS * 1000;
const RETRY_BACKOFF_MULTIPLIER = 2;

/** The native WebSocket boundary, also exercised without a browser in the connection tests. */
export interface OfficeSocketPort {
  binaryType: string;
  readonly readyState: number;
  readonly bufferedAmount: number;
  onopen: ((event: unknown) => void) | null;
  onmessage: ((event: { data: unknown }) => void) | null;
  onclose: ((event: { code: number; reason: string }) => void) | null;
  onerror: ((event: unknown) => void) | null;
  send(data: Uint8Array): void;
  close(code?: number, reason?: string): void;
}
export interface OfficeSocketDependencies {
  socket(url: string): OfficeSocketPort;
  renewHttpLines(): Promise<void>;
}
const browserDependencies: OfficeSocketDependencies = {
  socket: url => new WebSocket(url) as OfficeSocketPort,
  renewHttpLines: freshHttpLines,
};

class Listeners<Args extends unknown[]> {
  private readonly callbacks = new Set<(...args: Args) => void>();
  on = (callback: (...args: Args) => void): (() => void) => {
    this.callbacks.add(callback);
    return () => { this.callbacks.delete(callback); };
  };
  emit(...args: Args) { for (const callback of this.callbacks) callback(...args); }
  clear() { this.callbacks.clear(); }
}

/** One identity through a dropped line and its return. A refused return ends this identity immediately. */
class OfficeSocketConnection implements OfficeConnection {
  readonly state = createOfficeView();
  get people() { return this.state.players; }
  roomId = "";
  sessionId = "";
  get isOpen() { return this.gotFull && !this.ended && this.socket?.readyState === SOCKET_OPEN_STATE; }

  private socket?: OfficeSocketPort;
  private ticket = "";
  private opened = false;
  private ended = false;
  private watched = false;
  private returning = false;
  private gotJoined = false;
  private gotFull = false;
  private collectEarlyEvents = true;
  private retryDelayMs = RECONNECT_INITIAL_DELAY_MS;
  private returnUntilMs = 0;
  private retryTimer?: ReturnType<typeof setTimeout>;
  private openingTimer?: ReturnType<typeof setTimeout>;
  private removePageWatch?: () => void;
  private readonly changes = new Listeners<[OfficeConnectionState]>();
  private readonly drops = new Listeners<[number, string?]>();
  private readonly returns = new Listeners<[]>();
  private readonly leaves = new Listeners<[number, string?]>();
  private readonly errors = new Listeners<[number, string?]>();
  private readonly messages = new Map<string, Set<(payload: unknown) => void>>();
  private readonly earlyEvents: { event: string; payload: unknown; bytes: number }[] = [];
  private readonly returnQueue: Uint8Array[] = [];
  private earlyBytes = 0;
  private resolveJoin?: (connection: OfficeConnection) => void;
  private rejectJoin?: (error: Error & { code?: number }) => void;
  private readonly watch = new OfficeLineWatch({
    ask: () => this.write({ type: "ping" }),
    dead: () => {
      const socket = this.socket;
      if (!socket || this.ended) return;
      this.disconnected(socket, OFFICE_CLOSE.dead, "The office does not answer.");
      socket.close(OFFICE_CLOSE.dead, "The office does not answer.");
      void this.dependencies.renewHttpLines();
    },
  });

  constructor(private readonly endpoint: string, private readonly options: OfficeJoinOptions,
    private readonly dependencies: OfficeSocketDependencies) {}

  join(): Promise<OfficeConnection> {
    return new Promise((resolve, reject) => {
      this.resolveJoin = resolve;
      this.rejectJoin = reject;
      this.openSocket(false);
    });
  }

  send(event: string, payload: unknown = null): void {
    if (this.opened && !this.ended) this.write({ type: "event", event, payload });
  }
  onMessage<Payload>(event: string, callback: (payload: Payload) => void): () => void {
    const callbacks = this.messages.get(event) ?? new Set();
    const receive = (payload: unknown) => callback(payload as Payload);
    callbacks.add(receive);
    this.messages.set(event, callbacks);
    // The join's first messages can arrive before the page installs its listeners.
    queueMicrotask(() => {
      if (this.ended || !callbacks.has(receive)) return;
      for (let index = 0; index < this.earlyEvents.length;) {
        const entry = this.earlyEvents[index]!;
        if (entry.event !== event) { index++; continue; }
        this.earlyEvents.splice(index, 1);
        this.earlyBytes -= entry.bytes;
        for (const listener of callbacks) listener(entry.payload);
      }
    });
    return () => { callbacks.delete(receive); };
  }
  onStateChange = this.changes.on;
  onDrop = this.drops.on;
  onReconnect = this.returns.on;
  onLeave = this.leaves.on;
  onError = this.errors.on;

  watchConnection(): () => void {
    this.watched = true;
    if (this.isOpen) this.watch.open();
    this.removePageWatch?.();
    this.removePageWatch = askWhenPageWakes(this.watch);
    return () => {
      this.watched = false;
      this.watch.stop();
      this.removePageWatch?.();
      this.removePageWatch = undefined;
      clearTimeout(this.retryTimer);
      clearTimeout(this.openingTimer);
    };
  }
  async leave(): Promise<number> {
    if (this.ended) return OFFICE_CLOSE.consented;
    if (this.socket?.readyState === SOCKET_OPEN_STATE) this.write({ type: "leave" });
    this.finish(OFFICE_CLOSE.consented);
    return OFFICE_CLOSE.consented;
  }
  close(): void { void this.leave(); }

  private write(frame: ClientFrame): void {
    let bytes: Uint8Array;
    try { bytes = encodeClientFrame(frame); }
    catch { this.errors.emit(OFFICE_CLOSE.error, "The office message is invalid."); return; }
    if (frame.type === "event" && !this.isOpen) {
      this.returnQueue.push(bytes);
      if (this.returnQueue.length > RETURN_QUEUE_LIMIT_COUNT) this.returnQueue.shift();
      return;
    }
    this.transmit(bytes);
  }

  private transmit(bytes: Uint8Array): void {
    const socket = this.socket;
    if (!socket || socket.readyState !== SOCKET_OPEN_STATE || this.ended) return;
    if (socket.bufferedAmount + bytes.byteLength > SOCKET_MAX_BUFFER_BYTES) {
      this.disconnected(socket, OFFICE_CLOSE.dead, "The office line is held up.");
      socket.close(OFFICE_CLOSE.dead, "The office line is held up.");
      return;
    }
    try { socket.send(bytes); }
    catch {
      this.disconnected(socket, OFFICE_CLOSE.dead, "The office line cannot send.");
      socket.close(OFFICE_CLOSE.dead);
    }
  }

  private openSocket(returning: boolean): void {
    if (this.ended) return;
    this.returning = returning;
    this.gotJoined = false;
    this.gotFull = false;
    const url = new URL(OFFICE_SOCKET_PATH, this.endpoint.replace(/^http/, "ws"));
    let socket: OfficeSocketPort;
    try { socket = this.dependencies.socket(url.toString()); }
    catch {
      if (returning) this.tryLater();
      else this.finish(OFFICE_CLOSE.error, "The office line could not open.");
      return;
    }
    this.socket = socket;
    socket.binaryType = "arraybuffer";
    const current = () => !this.ended && socket === this.socket;
    const timeoutMs = returning ? Math.min(LINE_TRY_LIMIT_MS, Math.max(0, this.returnUntilMs - Date.now())) : LINE_TRY_LIMIT_MS;
    this.openingTimer = setTimeout(() => {
      if (!current()) return;
      this.disconnected(socket, OFFICE_CLOSE.dead, "The office did not answer in time.");
      socket.close(returning ? OFFICE_CLOSE.dead : OFFICE_CLOSE.consented);
    }, timeoutMs);
    if (returning && this.watched) this.watch.trying();
    socket.onopen = () => {
      if (!current()) return;
      this.write(returning
        ? { type: "return", roomId: this.roomId, sessionId: this.sessionId, ticket: this.ticket }
        : { type: "join", options: this.options });
    };
    socket.onmessage = event => {
      if (!current()) return;
      const data = event.data;
      const bytes = data instanceof ArrayBuffer ? new Uint8Array(data) : data instanceof Uint8Array ? data : null;
      const frame = bytes && decodeServerFrame(bytes);
      if (!frame) { this.finish(OFFICE_CLOSE.error, "The office sent an invalid frame."); return; }
      this.watch.heard();
      this.receive(frame, bytes.byteLength);
    };
    socket.onclose = event => { if (current()) this.disconnected(socket, event.code, event.reason); };
    // The close event owns recovery. A connection which never closes is bounded above.
    socket.onerror = () => {};
  }

  private receive(frame: ServerFrame, bytes: number): void {
    if (frame.type === "refused") {
      this.errors.emit(frame.code, frame.message);
      this.finish(this.returning ? OFFICE_RETURN_EXPIRED_CLOSE_CODE : frame.code, frame.message);
    } else if (frame.type === "error") {
      this.errors.emit(frame.code, frame.message);
    } else if (frame.type === "joined") {
      if (this.gotJoined || this.returning && (frame.roomId !== this.roomId || frame.sessionId !== this.sessionId)) {
        this.finish(OFFICE_CLOSE.error, "The office session changed during return.");
        return;
      }
      this.roomId = frame.roomId;
      this.sessionId = frame.sessionId;
      this.ticket = frame.ticket;
      this.gotJoined = true;
    } else if (frame.type === "full" || frame.type === "patch") {
      if (!this.gotJoined || this.gotFull !== (frame.type === "patch") || !applyOfficeState(this.state, frame)) {
        this.finish(OFFICE_CLOSE.error, "The office state is invalid.");
        return;
      }
      this.gotFull = true;
      const first = !this.opened;
      this.opened = true;
      clearTimeout(this.openingTimer);
      while (this.returnQueue.length && this.isOpen) this.transmit(this.returnQueue.shift()!);
      if (!this.isOpen) return;
      this.changes.emit(this.state);
      if (first) {
        this.resolveJoin?.(this);
        this.resolveJoin = undefined;
        this.rejectJoin = undefined;
        queueMicrotask(() => { this.collectEarlyEvents = false; });
      } else if (this.returning && frame.type === "full") {
        this.returning = false;
        this.returnUntilMs = 0;
        this.retryDelayMs = RECONNECT_INITIAL_DELAY_MS;
        this.returns.emit();
      }
      if (frame.type === "full" && this.watched) this.watch.open();
    } else if (frame.type === "event") {
      const callbacks = this.messages.get(frame.event);
      if (callbacks?.size) for (const callback of callbacks) callback(frame.payload);
      else if (this.collectEarlyEvents) {
        if (this.earlyEvents.length >= EARLY_EVENT_LIMIT_COUNT || this.earlyBytes + bytes > EARLY_EVENT_LIMIT_BYTES) {
          this.finish(OFFICE_CLOSE.error, "Too many office messages before listeners were ready.");
          return;
        }
        this.earlyEvents.push({ event: frame.event, payload: frame.payload, bytes });
        this.earlyBytes += bytes;
      }
    }
  }

  private disconnected(socket: OfficeSocketPort, code: number, reason?: string): void {
    if (this.ended || this.socket !== socket) return;
    this.socket = undefined;
    clearTimeout(this.openingTimer);
    this.watch.stop();
    if (!this.opened || !this.watched || ![1001, 1005, 1006, OFFICE_CLOSE.error, OFFICE_CLOSE.dead].includes(code)) {
      this.finish(code, reason);
      return;
    }
    if (!this.returnUntilMs) {
      this.returnUntilMs = Date.now() + RETURN_WINDOW_MS;
      this.drops.emit(code, reason);
    }
    this.tryLater();
  }

  private tryLater(): void {
    const leftMs = this.returnUntilMs - Date.now();
    if (leftMs <= 0) { this.finish(OFFICE_RETURN_EXPIRED_CLOSE_CODE, "The office session can no longer return."); return; }
    const delayMs = Math.min(leftMs, this.retryDelayMs);
    this.retryDelayMs = Math.min(RECONNECT_MAX_DELAY_MS, this.retryDelayMs * RETRY_BACKOFF_MULTIPLIER);
    this.retryTimer = setTimeout(() => { this.openSocket(true); }, delayMs);
  }

  private finish(code: number, reason?: string): void {
    if (this.ended) return;
    this.ended = true;
    this.watched = false;
    clearTimeout(this.retryTimer);
    clearTimeout(this.openingTimer);
    this.watch.stop();
    this.removePageWatch?.();
    this.removePageWatch = undefined;
    const socket = this.socket;
    this.socket = undefined;
    socket?.close(OFFICE_CLOSE.consented);
    this.earlyEvents.length = 0;
    this.returnQueue.length = 0;
    this.ticket = "";
    this.earlyBytes = 0;
    this.messages.clear();
    const error = Object.assign(new Error(reason ?? "The office line closed."), { code });
    this.rejectJoin?.(error);
    this.resolveJoin = undefined;
    this.rejectJoin = undefined;
    this.leaves.emit(code, reason);
    this.changes.clear(); this.drops.clear(); this.returns.clear(); this.leaves.clear(); this.errors.clear();
  }
}

export function joinOfficeSocket(endpoint: string, options: OfficeJoinOptions,
  dependencies: OfficeSocketDependencies = browserDependencies): Promise<OfficeConnection> {
  return new OfficeSocketConnection(endpoint, options, dependencies).join();
}
