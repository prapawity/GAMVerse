import { randomUUID } from "node:crypto";
import type { IncomingMessage } from "node:http";
import { connectClientToRoom, createAuthContext, matchMaker, ServerError } from "@colyseus/core";
import type { WebSocketClient } from "@colyseus/ws-transport";
import {
  decodeClientFrame, encodeServerFrame, OFFICE_CLOSE, OFFICE_JOIN_REFUSAL, OFFICE_RETURN_REFUSAL,
  RECONNECTION_SEAT_TIMEOUT_SECONDS, type ClientFrame,
} from "@gammyverse/shared/officeProtocol";
import { tokenHash } from "../../infra/tokenHash.js";
import { officeCookie, refuseJoin } from "../officeAdmission.js";
import { OfficeProtocolClient, writeOfficeFrame } from "./officeClient.js";

const OPEN = 1;
const FIRST_FRAME_TIMEOUT_MS = 5_000;
const RETURN_WINDOW_MS = RECONNECTION_SEAT_TIMEOUT_SECONDS * 1_000;
const EXPIRED = "This session can no longer return. Join the office again.";
type Socket = WebSocketClient["ref"];
type HeldSeat = {
  roomId: string; sessionId: string; cookieHash: string; reconnectionToken: string;
  socket?: Socket; expiresAtMs?: number;
};
type Opening = Extract<ClientFrame, { type: "join" | "return" }>;

/** Tickets are independent of both the sign-in and the SDK's credential. Only a successful claim consumes one. */
export class OfficeSockets {
  private readonly tickets = new Map<string, HeldSeat>();
  constructor(private readonly enabled: (officeId: string) => boolean) {}

  accept(socket: Socket, request: IncomingMessage) {
    const timeout = setTimeout(() => socket.terminate(), FIRST_FRAME_TIMEOUT_MS);
    let client: OfficeProtocolClient | undefined;
    let opening = false;
    socket.on("error", () => { /* ws owns protocol-level failures, including close 1009. */ });
    socket.once("close", (code: number) => {
      clearTimeout(timeout);
      client?.ref.emit("close", code);
    });
    socket.on("message", (bytes: Buffer, binary: boolean) => {
      if (socket.readyState !== OPEN) return;
      const frame = binary && decodeClientFrame(bytes);
      if (!frame || (opening && !client)) { socket.close(OFFICE_CLOSE.malformed); return; }
      if (client) { client.receive(frame); return; }
      if (frame.type !== "join" && frame.type !== "return") { socket.close(OFFICE_CLOSE.malformed); return; }
      clearTimeout(timeout);
      opening = true;
      void this.open(socket, request, frame, line => { client = line; }).catch(error => {
        if (socket.readyState !== OPEN) return;
        const expired = frame.type === "return";
        const known = error instanceof ServerError && Object.values<number>(OFFICE_JOIN_REFUSAL).includes(error.code);
        const code = known ? error.code : expired ? OFFICE_RETURN_REFUSAL : OFFICE_JOIN_REFUSAL.starting;
        const message = known ? error.message : expired ? EXPIRED : "The office is not available right now. Please try again.";
        writeOfficeFrame(socket, encodeServerFrame({ type: "refused", code, message }));
        socket.close(expired ? OFFICE_CLOSE.expired : OFFICE_CLOSE.error);
      });
    });
  }

  private async open(socket: Socket, request: IncomingMessage, frame: Opening, bind: (line: OfficeProtocolClient) => void) {
    const context = createAuthContext({ headers: request.headers as Record<string, string>, remoteAddress: request.socket.remoteAddress });
    let roomId: string, sessionId: string, reconnectionToken: string | undefined;
    if (frame.type === "join") {
      if (!this.enabled(frame.options.officeId)) { socket.close(OFFICE_CLOSE.error); return; }
      // Same static admission, creation lock, office filter and seat reservation as the HTTP matchmaker.
      ({ roomId, sessionId } = await matchMaker.joinOrCreate("office", frame.options, context));
    } else {
      const cookie = officeCookie(context.headers);
      if (!cookie) throw refuseJoin("signIn", "Authentication required. Please sign in.");
      const seat = this.tickets.get(frame.ticket);
      if (!seat || seat.roomId !== frame.roomId || seat.sessionId !== frame.sessionId || seat.cookieHash !== tokenHash(cookie)
          || (seat.expiresAtMs !== undefined && seat.expiresAtMs <= performance.now())) throw new Error(EXPIRED);
      this.tickets.delete(frame.ticket);
      ({ roomId, sessionId, reconnectionToken } = seat);
      // On a network change the old TCP line may still appear open here. Let the room finish dropping it first.
      const previous = seat.socket;
      if (previous) await new Promise<void>(resolve => {
        previous.once("close", () => resolve());
        previous.terminate();
      });
    }
    if (socket.readyState !== OPEN) return;
    const room = matchMaker.getLocalRoomById(roomId);
    const cookieHash = tokenHash(officeCookie(context.headers)!);
    const client = new OfficeProtocolClient(sessionId, socket, () => {
      if (socket.readyState !== OPEN) return;
      const ticket = randomUUID();
      const seat: HeldSeat = { roomId, sessionId, cookieHash, reconnectionToken: client.reconnectionToken, socket };
      this.tickets.set(ticket, seat);
      socket.once("close", (code: number) => {
        if (this.tickets.get(ticket) !== seat) return;
        if (code === OFFICE_CLOSE.consented) { this.tickets.delete(ticket); return; }
        seat.socket = undefined;
        seat.expiresAtMs = performance.now() + RETURN_WINDOW_MS;
        setTimeout(() => this.tickets.delete(ticket), RETURN_WINDOW_MS).unref();
      });
      writeOfficeFrame(socket, encodeServerFrame({ type: "joined", roomId, sessionId, ticket }));
    });
    bind(client);
    await connectClientToRoom(room, client, context, { reconnectionToken, skipHandshake: true });
  }
}
