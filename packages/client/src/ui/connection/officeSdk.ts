import { Client } from "@colyseus/sdk";
import { chooseOfficeConnection } from "./officeProtocolChoice";
import { OfficeState, type OfficeJoinOptions } from "@gammyverse/shared";
import type { OfficeConnection } from "../../connection/officeConnection";
import { freshHttpLines } from "./freshHttpLines";
import { OfficeLineWatch, askWhenPageWakes } from "./officeLineWatch";
import {
  CONSENTED_CLOSE_CODE, LINE_DEAD_CLOSE_CODE, RECONNECT_INITIAL_DELAY_MS, RECONNECT_MAX_DELAY_MS,
  RECONNECT_MAX_RETRIES_COUNT, RECONNECT_MIN_UPTIME_MS, reconnectCloseCode,
} from "./officeReconnection";

const CLOSE_EVENT_LABEL = "office.connection.closed";

interface ConnectionClose {
  code: number;
  reason?: string;
}

/** The public SDK seam used here; transport ownership stays with Colyseus. */
export interface ReconnectableOfficeRoom {
  roomId: string;
  sessionId: string;
  connection: {
    events: { onclose?: ((event: ConnectionClose) => unknown) | null; onmessage?: ((event: MessageEvent) => unknown) | null };
    reconnect: (options: { reconnectionToken: string; skipHandshake?: boolean }) => void;
    close(code: number, reason?: string): void;
  };
  /** The office answers this at once. */
  ping(answered: () => void): void;
  reconnection: {
    enabled: boolean;
    maxRetries: number;
    delay: number;
    minDelay: number;
    maxDelay: number;
    minUptime: number;
  };
}

/** Adapt the public transport event seam, before Room destroys itself on 4002. */
export function installOfficeReconnection(room: ReconnectableOfficeRoom, renewHttpLines: () => Promise<void> = freshHttpLines): () => void {
  const connection = room.connection;
  const onClose = connection.events.onclose;
  const onMessage = connection.events.onmessage;
  const reconnect = connection.reconnect.bind(connection);
  const watch = new OfficeLineWatch({
    ask: () => room.ping(() => undefined),
    dead: () => { connection.close(LINE_DEAD_CLOSE_CODE, "The office does not answer."); void renewHttpLines(); },
  });
  let disposed = false;
  room.reconnection.enabled = true;
  room.reconnection.maxRetries = RECONNECT_MAX_RETRIES_COUNT;
  room.reconnection.delay = RECONNECT_INITIAL_DELAY_MS;
  room.reconnection.minDelay = RECONNECT_INITIAL_DELAY_MS;
  room.reconnection.maxDelay = RECONNECT_MAX_DELAY_MS;
  room.reconnection.minUptime = RECONNECT_MIN_UPTIME_MS;
  connection.events.onmessage = (event) => { watch.heard(); onMessage?.(event); };
  connection.events.onclose = (event: ConnectionClose) => {
    watch.stop();
    console.info(CLOSE_EVENT_LABEL, { roomId: room.roomId, sessionId: room.sessionId, code: event.code, reason: event.reason });
    // Preserve the actual close above. The SDK consumes only code and reason.
    onClose?.({ code: disposed ? CONSENTED_CLOSE_CODE : reconnectCloseCode(event.code), reason: event.reason });
  };
  // SDK retry timers are not cancellable in 0.18. Guard them on office exit.
  connection.reconnect = (options) => {
    if (disposed) return;
    reconnect(options);
    watch.trying();
  };
  watch.open();
  const sleepOn = askWhenPageWakes(watch);
  return () => {
    disposed = true;
    sleepOn();
    watch.stop();
    room.reconnection.enabled = false;
  };
}

type Listener<Args extends unknown[]> = ((callback: (...args: Args) => void) => unknown) & {
  remove(callback: (...args: Args) => void): void;
};
type OfficeRoomPort = ReconnectableOfficeRoom & {
  readonly state: OfficeState;
  connection: ReconnectableOfficeRoom["connection"] & { isOpen: boolean };
  send(event: string, payload?: unknown): void;
  onMessage<Payload>(event: string, callback: (payload: Payload) => void): () => void;
  onStateChange: Listener<[OfficeState]>;
  onDrop: Listener<[number, string?]>;
  onReconnect: Listener<[]>;
  onLeave: Listener<[number, string?]> & { invoke(code: number): void };
  onError: Listener<[number, string?]>;
  leave(): Promise<number>;
};
const connections = new WeakMap<OfficeRoomPort, OfficeConnection>();

/** The same room always yields the same connection, including across drop and return. */
export function officeConnection(room: OfficeRoomPort): OfficeConnection {
  const existing = connections.get(room);
  if (existing) return existing;
  const listen = <Args extends unknown[]>(signal: Listener<Args>, callback: (...args: Args) => void) => {
    signal(callback);
    return () => signal.remove(callback);
  };
  const connection: OfficeConnection = {
    get roomId() { return room.roomId; },
    get sessionId() { return room.sessionId; },
    get state() { return room.state; },
    get people() { return room.state.players; },
    get isOpen() { return room.connection.isOpen; },
    send: (event, payload) => room.send(event, payload),
    onMessage: (event, callback) => room.onMessage(event, callback),
    onStateChange: callback => listen(room.onStateChange, callback),
    onDrop: callback => listen(room.onDrop, callback),
    onReconnect: callback => listen(room.onReconnect, callback),
    onLeave: callback => listen(room.onLeave, callback),
    onError: callback => listen(room.onError, callback),
    watchConnection: () => installOfficeReconnection(room),
    leave: () => room.leave(),
    close: () => {
      if (room.connection.isOpen) void room.leave();
      else room.onLeave.invoke(CONSENTED_CLOSE_CODE);
    },
  };
  connections.set(room, connection);
  return connection;
}

/** Owns the protocol name and schema constructor used for every office join. */
export function createOfficeClient(endpoint: string) {
  const client = new Client(endpoint);
  return {
    join: async (options: OfficeJoinOptions): Promise<OfficeConnection> =>
      chooseOfficeConnection(endpoint, options,
        async () => officeConnection(await client.joinOrCreate<OfficeState>("office", options, OfficeState)),
        async () => (await import("./officeSocket")).joinOfficeSocket(endpoint, options)),
  };
}
