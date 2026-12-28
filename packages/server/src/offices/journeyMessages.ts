import { JOURNEY_STATUS_EVENT, RESTROOM_EVENT, SIT_EVENT, STAND_EVENT, isValidAutoMoveInput, isValidRestroomInput, isValidSitInput, isValidTargetPlayerInput, type JourneyStatus } from "@gammyverse/shared";
import type { JourneyAim, JourneyOptions } from "./journeys.js";

type JourneyClient = { sessionId: string; send(event: string, payload: JourneyStatus): void };
type MessageRoom = { onMessage(event: string, handler: (client: JourneyClient, payload: unknown) => void): unknown };
export type JourneyCommands = {
  /** The person chose a new way to go: everything else that moves them ends. */
  travel(sessionId: string, aim: JourneyAim, options: JourneyOptions): void;
  stop(sessionId: string): void;
  stand(sessionId: string): void;
};

/** The presses that let somebody walk: on the ground, on a person, on a seat, and on Stop. */
export function registerJourneyMessages(room: MessageRoom, commands: JourneyCommands) {
  const refuse = (client: JourneyClient) => client.send(JOURNEY_STATUS_EVENT, { status: "unreachable" });
  room.onMessage("auto-move", (client, payload) => {
    if (!isValidAutoMoveInput(payload)) return refuse(client);
    commands.travel(client.sessionId, { kind: "place", at: { x: payload.x, z: payload.z }, doubleClick: payload.doubleClick === true }, { requestId: payload.requestId });
  });
  room.onMessage("auto-move-to-player", (client, payload) => {
    if (!isValidTargetPlayerInput(payload)) return refuse(client);
    commands.travel(client.sessionId, { kind: "person", sessionId: payload.targetSessionId }, { requestId: payload.requestId });
  });
  room.onMessage(SIT_EVENT, (client, payload) => {
    if (!isValidSitInput(payload)) return refuse(client);
    commands.travel(client.sessionId, { kind: "seat", seatId: payload.seatId }, { requestId: payload.requestId });
  });
  room.onMessage(RESTROOM_EVENT, (client, payload) => {
    if (!isValidRestroomInput(payload)) return refuse(client);
    commands.travel(client.sessionId, { kind: "restroom" }, { requestId: payload.requestId });
  });
  room.onMessage("auto-move-cancel", client => commands.stop(client.sessionId));
  room.onMessage(STAND_EVENT, client => commands.stand(client.sessionId));
}
