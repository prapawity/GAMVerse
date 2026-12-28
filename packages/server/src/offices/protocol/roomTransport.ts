import { ClientState, Protocol, ProtocolModifier, Room, SchemaSerializer, type Client, type ISendOptions, type Serializer } from "@colyseus/core";
import type { OfficeState } from "@gammyverse/shared";
import { WebSocketClient } from "@colyseus/ws-transport";
import { realtimeRuntimeMetrics } from "../../infra/realtimeRuntimeMetrics.js";
import { OFFICE_BUFFER_LIMIT_BYTES, OfficeProtocolClient } from "./officeClient.js";
import { captureOffice } from "./projection.js";

type PatchTiming = Parameters<SchemaSerializer<OfficeState>["applyPatches"]>[2];
const SOCKET_CLOSING = 2;

/** Leave the SDK encoder its own recipients. Both encoders read the same state and the same per-client view tags. */
class OfficeSerializer extends SchemaSerializer<OfficeState> {
  override getFullState(client?: Client, timing?: PatchTiming) {
    if (!(client instanceof OfficeProtocolClient)) return super.getFullState(client, timing);
    client.publish(captureOffice(this.encoder.state));
    return Uint8Array.of(Protocol.ROOM_STATE);
  }
  override applyPatches(clients: Client[], state: OfficeState, timing?: PatchTiming) {
    const lines = clients.filter(client => client instanceof OfficeProtocolClient);
    if (!lines.length) return super.applyPatches(clients, state, timing);
    if (this.encoder.hasChanges || lines.some(client => client.view?.changes.size)) {
      const snapshot = captureOffice(state);
      for (const client of lines) {
        if (client.state !== ClientState.JOINED) continue;
        client.publish(snapshot);
        client.view?.changes.clear();
      }
    }
    return super.applyPatches(clients.filter(client => !(client instanceof OfficeProtocolClient)), state, timing);
  }
}

/** An abandoned opening must not replace a newer connection while an access query was outstanding. */
export function abandonedJoin(client: Client) {
  return client.state === ClientState.LEAVING
    || ("readyState" in client && typeof client.readyState === "number" && client.readyState >= SOCKET_CLOSING);
}

type Audience = ISendOptions & { except?: Client | Client[] };
/** Keep SDK framing out of the office handlers. Broadcast exclusions apply on both paths. */
export class OfficeRoomTransport extends Room<{ state: OfficeState }> {
  override setSerializer(serializer: Serializer<OfficeState>) {
    super.setSerializer(serializer instanceof SchemaSerializer ? new OfficeSerializer() : serializer);
  }
  override broadcast(event: string | number, payload?: unknown, options?: Audience) {
    const lines = this.clients.filter(client => client instanceof OfficeProtocolClient);
    if (!lines.length) return super.broadcast(event, payload, options);
    const except = options?.except ? [options.except].flat() : [];
    for (const client of lines) if (!except.includes(client)) client.send(event, payload);
    if (this.clients.length > lines.length) super.broadcast(event, payload, { ...options, except: [...except, ...lines] });
  }
}

export function measureOfficeFrames(client: Client) {
  if (!(client instanceof WebSocketClient)) return;
  const send = client.raw.bind(client);
  client.raw = (data, options, callback) => {
    if (client.ref.bufferedAmount + data.byteLength > OFFICE_BUFFER_LIMIT_BYTES) {
      client.ref.terminate();
      return;
    }
    const protocol = (data[0] ?? 0) & ~(ProtocolModifier.TIMED | ProtocolModifier.UNRELIABLE);
    const kind = protocol === Protocol.ROOM_STATE_PATCH ? "patch" : protocol === Protocol.ROOM_STATE ? "snapshot" : "other";
    realtimeRuntimeMetrics.recordOutboundFrame(data.byteLength, kind);
    send(data, options, callback);
  };
}
