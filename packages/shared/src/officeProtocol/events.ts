import { isValidActivityCommand } from "../activities.js";
/** The event names and payloads of protocol version 1. Identity and permissions are checked by the room. */
import { isValidMovementInput } from "../movementInput.js";
import { isValidChatSend } from "../chat.js";
import { isValidReaction, isValidHandRaise } from "../reactions.js";
import { isValidDanceInput, isValidGestureInput, isValidHandThingInput } from "../personSignals.js";
import { isValidJumpInput } from "../jump.js";
import { isValidRollingChairInput } from "../rollingChair.js";
import { isValidUserStatusCommand, USER_STATUSES } from "../availability.js";
import { isValidSpotlightCommand } from "../spotlight.js";
import { isValidAutoMoveInput, isValidTargetPlayerInput, isValidSitInput, isValidRestroomInput, isJourneyStatus, isSeatOffer, isMovedAside } from "../journeys.js";
import { isConversationSnapshot, isConversationSnapshotRequest } from "../conversation.js";
import { isApproachConversationIntent, isPublicConversationsSnapshot } from "../conversationListening.js";
import { isMeetCreateCommand, isMeetActionCommand, isMeetSyncCommand, isMeetOfferSnapshot, isMeetOfferError, isMeetNotice } from "../meetOffers.js";
import { isValidPrivateZoneAccessRequest, isValidPrivateZoneCommand, isValidLegacyZoneLock, isValidPrivateZoneAccessSnapshot, isValidPrivateZoneResult } from "../privateConversations.js";
import { isMeetingRecordingMessage } from "../meetingRecording.js";
import { isValidReturnToDeskIntent } from "../desks.js";
import { isSignalTime } from "../signalTime.js";
import { OFFICE_MAX_PEOPLE } from "./constants.js";

export const EVENT_TEXT_MAX_CHARACTERS = 4096;
export const EVENT_LIST_MAX_ENTRIES = OFFICE_MAX_PEOPLE;
type Validator = (value: unknown) => boolean;
const record = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const text: Validator = v => typeof v === "string" && v.length <= EVENT_TEXT_MAX_CHARACTERS;
const identifier: Validator = v => text(v) && (v as string).length > 0;
const bool: Validator = v => typeof v === "boolean";
const finite: Validator = v => typeof v === "number" && Number.isFinite(v);
const count: Validator = v => typeof v === "number" && Number.isSafeInteger(v) && v >= 0;
const optional = (check: Validator): Validator => v => v === undefined || check(v);
const nullable = (check: Validator): Validator => v => v === null || check(v);
const oneOf = (...allowed: unknown[]): Validator => v => allowed.includes(v);
const list = (check: Validator): Validator => v => Array.isArray(v) && v.length <= EVENT_LIST_MAX_ENTRIES && v.every(check);
/** Object validators reject undeclared fields, including accidental account or session data. */
const object = (fields: Record<string, Validator>): Validator => v => record(v)
  && Object.keys(v).every(key => Object.hasOwn(fields, key))
  && Object.entries(fields).every(([key, check]) => check(v[key]));
const exact = (fields: string[], check: Validator): Validator => v => record(v) && Object.keys(v).every(key => fields.includes(key)) && check(v);
const empty: Validator = v => v === null || record(v) && Object.keys(v).length === 0;
const vector = object({ x: finite, y: finite, z: finite });
// Geometry and catalogue validation stay with the map reader. Only the wire structure is checked here.
const prop: Validator = v => record(v) && identifier(v.id) && identifier(v.asset)
  && finite(v.x) && finite(v.z) && optional(finite)(v.rotation) && optional(bool)(v.collision)
  && optional(finite)(v.width) && optional(finite)(v.depth)
  && optional(finite)(v.elevation) && optional(record)(v.interaction);
const mapConfig: Validator = v => {
  if (!record(v) || !record(v.layout)) return false;
  const { dimensions, walls, doors, zones, props } = v.layout;
  return (dimensions === undefined || record(dimensions) && finite(dimensions.width) && finite(dimensions.depth))
    && [walls, doors, zones].every(items => Array.isArray(items) && items.every(record))
    && Array.isArray(props) && props.every(prop);
};
const requestId = optional(identifier);
const error = object({ error: text, requestId });
const target = object({ targetSessionId: identifier });
const spotlightRequest = object({ id: identifier, fromUsername: identifier, targetUsername: identifier, expiresAtMs: count });
const customStatus = nullable(object({ text, emoji: text, expiresAtMs: nullable(count) }));
// Expiry is a timestamp on the wire. Whether it is still in the future is decided by the room's clock.
const statusCommand: Validator = value => {
  if (!record(value)) return false;
  const status = value.customStatus;
  const expiresAtMs = record(status) ? status.expiresAtMs : null;
  if (expiresAtMs !== null && expiresAtMs !== undefined && !count(expiresAtMs)) return false;
  return isValidUserStatusCommand(value, typeof expiresAtMs === "number" ? expiresAtMs - 1 : 0);
};
const followReason = oneOf("started", "stopped", "cancelled", "target-left", "unavailable", "unreachable", "blocked");

/** Null is the wire representation of an omitted payload. */
export const CLIENT_EVENT_VALIDATORS: Readonly<Record<string, Validator>> = {
  "activity-command": exact(["propId", "action", "from", "to", "promotion", "yawRad", "elevationRad", "targetSessionId", "power"], isValidActivityCommand),
  input: exact(["x", "z", "sprint", "moveSeq", "facingYaw"], isValidMovementInput),
  chat: exact(["scope", "text", "targetUsername"], v => isValidChatSend(v) && optional(identifier)(v.targetUsername)),
  reaction: exact(["emoji"], isValidReaction),
  "hand-raise": exact(["raised"], isValidHandRaise),
  dance: exact(["toggle"], isValidDanceInput),
  gesture: exact(["id"], isValidGestureInput),
  thing: exact(["id"], isValidHandThingInput),
  jump: isValidJumpInput,
  rollingChair: exact(["seated", "toggle"], isValidRollingChairInput),
  character: identifier,
  nickname: empty,
  pet: text,
  "weapon-equip": text,
  "media-activity": object({ microphone: bool, camera: bool, screenShare: bool }),
  "user-status": exact(["status", "customStatus", "requestId"], statusCommand),
  spotlight: exact(["action", "targetUsername", "requestId", "accept"], isValidSpotlightCommand),
  "spotlight-sync": empty,
  "request-spatial-state": empty,
  "request-office-map": empty,
  "map-edit-lock": object({ active: bool }),
  "blaster-shot": object({ start: vector, end: vector, targetSessionId: optional(identifier) }),
  vehicle: oneOf(""),
  "vehicle-interact": v => v === "" || object({ propId: identifier, vehicleId: optional(text) })(v),
  "ghost-mode": object({ enabled: bool }),
  wave: target,
  "follow-player": exact(["targetSessionId", "requestId"], isValidTargetPlayerInput),
  "follow-stop": empty,
  "follow-cancel": object({ followerSessionId: identifier }),
  "auto-move": exact(["x", "z", "randomVehicle", "doubleClick", "requestId"], isValidAutoMoveInput),
  "auto-move-to-player": exact(["targetSessionId", "requestId"], isValidTargetPlayerInput),
  sit: exact(["seatId", "requestId"], isValidSitInput),
  "auto-move-to-restroom": isValidRestroomInput,
  "auto-move-cancel": empty,
  stand: empty,
  "return-to-desk": isValidReturnToDeskIntent,
  "conversation-snapshot-request": isConversationSnapshotRequest,
  "public-conversations-request": empty,
  "approach-conversation": isApproachConversationIntent,
  "meet-create": isMeetCreateCommand,
  "meet-action": isMeetActionCommand,
  "meet-sync": isMeetSyncCommand,
  "private-zone-access-request": isValidPrivateZoneAccessRequest,
  "private-zone-command": isValidPrivateZoneCommand,
  "zone-lock": isValidLegacyZoneLock,
  "meeting-recording-control": isMeetingRecordingMessage,
};

export const SERVER_EVENT_VALIDATORS: Readonly<Record<string, Validator>> = {
  "server-version": object({ version: identifier }),
  "office-role": object({ role: oneOf("owner", "admin", "user", "maintainer") }),
  "map-revision": object({ revision: count }),
  "signal-time": exact(["nowMs"], isSignalTime),
  proximity: object({ sessionIds: list(identifier) }),
  "proximity-group": object({ groupId: nullable(text) }),
  "meeting-zone": object({ meetingId: text, active: bool }),
  "private-zone": object({ zoneId: nullable(text) }),
  "media-zone": object({ zoneId: nullable(text), kind: oneOf("meeting", "private", "public", "desk", "restroom"), name: text, locked: bool }),
  "room-presence": object({ direction: oneOf("enter", "exit"), displayName: text, zoneId: identifier }),
  "spotlight-state": object({ usernames: list(identifier), epoch: identifier }),
  "spotlight-requests": object({ incoming: list(spotlightRequest), outgoing: list(spotlightRequest) }),
  "spotlight-error": object({ error: text, targetUsername: optional(text) }),
  "chat-message": object({ sessionId: identifier, id: identifier, officeId: identifier, scope: oneOf("nearby", "office", "dm"), senderUsername: identifier, recipientUsername: optional(text), text, createdAt: identifier }),
  "chat-error": object({ error: text, reason: oneOf("tooFast", "readerGone", "failed"), scope: optional(oneOf("nearby", "office", "dm")), targetUsername: optional(text), text: optional(text) }),
  reaction: object({ sessionId: identifier, emoji: v => isValidReaction({ emoji: v }) }),
  "player-jump": object({ sessionId: identifier }),
  "blaster-shot": object({ shooterSessionId: identifier, weaponId: identifier, start: vector, end: vector }),
  "blaster-hit": object({ shooterName: text }),
  "map-edit-lock": object({ editorUsername: nullable(text) }),
  "map-edit-lock-result": object({ granted: bool, error: optional(text), editorUsername: optional(nullable(text)) }),
  "ghost-mode-status": object({ sessionId: identifier, enabled: bool }),
  "ghost-mode-hint": empty,
  "vehicle-exited": empty,
  "vehicle-interact-status": object({ status: oneOf("entered", "occupied", "too-far"), vehicleId: optional(identifier) }),
  "zone-locks": object({ zoneIds: list(identifier) }),
  "activity-error": object({ message: text }),
  "activity-state": object({
    serverTimeMs: finite,
    activities: list(object({
      propId: identifier, kind: oneOf("kart", "race", "chess", "basketball", "badminton", "pingpong", "golf", "football", "tennis"), phase: oneOf("waiting", "playing", "finished"),
      players: list(object({ sessionId: identifier, name: text, score: finite, finishedMs: optional(finite), team: optional(oneOf("blue", "orange")) })),
      startedAtMs: finite, winnerSessionId: optional(identifier), fen: optional(text), message: optional(text),
      lastMove: optional(object({ from: identifier, to: identifier })),
      legalMoves: optional(list(object({ from: identifier, to: identifier }))),
      kart: optional(object({atMs:finite,racers:v=>record(v)&&Object.keys(v).length<=6&&Object.entries(v).every(([id,r])=>identifier(id)&&object({x:finite,z:finite,yawRad:finite,velocityYawRad:finite,speedMps:finite,steering:finite,drifting:bool,progressRad:finite,laneM:finite,lap:count,checkpoint:count,atMs:finite,finishedMs:optional(finite),boostUntilMs:finite,driftChargeMs:finite})(r))})),
      football: optional(object({
        ball: object({position:vector,velocity:vector,ownerSessionId:optional(identifier),atMs:finite}),
        scores:object({blue:count,orange:count}),kickoffReadyAtMs:finite,winnerTeam:optional(oneOf("blue","orange")),
        lastKickSessionId:optional(identifier),lastKickAtMs:optional(finite),
        actions:v=>record(v)&&Object.keys(v).length<=6&&Object.entries(v).every(([id,action])=>identifier(id)&&object({kind:oneOf("pass","shoot","steal"),startedAtMs:finite})(action)),
      })),
      golf: optional(object({ balls: v => record(v) && Object.keys(v).length <= 4 && Object.entries(v).every(([id, ball]) => identifier(id) && object({ position: vector, velocity: vector, atMs: finite, strokes: count, holed: bool, lastPuttAtMs: optional(finite) })(ball)) })),
      pingpong: optional(object({
        bounces: count, expectedBounceTeam: optional(oneOf("blue", "orange")), serveBouncePending: bool,
        shuttle: object({ position: vector, velocity: vector, atMs: finite }),
        scores: object({ blue: count, orange: count }), servingTeam: oneOf("blue", "orange"),
        serveReadyAtMs: finite, rally: bool, lastHitTeam: optional(oneOf("blue", "orange")),
        lastHitSessionId: optional(identifier), winnerTeam: optional(oneOf("blue", "orange")),
        actions: v => record(v) && Object.keys(v).length <= 2 && Object.entries(v).every(([id, action]) =>
          identifier(id) && object({ kind: oneOf("hit", "smash"), startedAtMs: finite })(action)),
      })),
      tennis: optional(object({
        shuttle: object({ position: vector, velocity: vector, atMs: finite }),
        scores: object({ blue: count, orange: count }), servingTeam: oneOf("blue", "orange"),
        serveReadyAtMs: finite, rally: bool, bounceCount: count, lastHitTeam: optional(oneOf("blue", "orange")),
        lastHitSessionId: optional(identifier), winnerTeam: optional(oneOf("blue", "orange")),
        actions: v => record(v) && Object.keys(v).length <= 2 && Object.entries(v).every(([id, action]) =>
          identifier(id) && object({ kind: oneOf("serve", "hit", "smash"), startedAtMs: finite })(action)),
      })),
      badminton: optional(object({
        shuttle: object({ position: vector, velocity: vector, atMs: finite }),
        scores: object({ blue: count, orange: count }), servingTeam: oneOf("blue", "orange"),
        serveReadyAtMs: finite, rally: bool, lastHitTeam: optional(oneOf("blue", "orange")),
        lastHitSessionId: optional(identifier), winnerTeam: optional(oneOf("blue", "orange")),
        actions: v => record(v) && Object.keys(v).length <= 2 && Object.entries(v).every(([id, action]) =>
          identifier(id) && object({ kind: oneOf("hit", "smash"), startedAtMs: finite })(action)),
      })),
      basketball: optional(object({
        actions: optional(v => record(v) && Object.keys(v).length <= 6 && Object.entries(v).every(([id, action]) =>
          identifier(id) && object({ kind: oneOf("pass", "shoot", "steal", "block"), startedAtMs: finite })(action))),
        ball: object({
          position: vector, velocity: vector, ownerSessionId: optional(identifier),
          mode: oneOf("loose", "held", "shot", "pass"), atMs: finite,
        }),
        scores: object({ blue: count, orange: count }),
        winnerTeam: optional(oneOf("blue", "orange")),
        chargingSessionId: optional(identifier), chargeStartedAtMs: optional(finite),
        releasedAtMs: finite, releasedBySessionId: optional(identifier), shotBySessionId: optional(identifier),
        shotTeam: optional(oneOf("blue", "orange")), shotPoints: optional(count),
      })),
    })),
  }),
  "platform-features": object({ mapEditing: bool, propEditing: bool }),
  "desk-zone-updated": object({ zoneId: identifier, name: text, ownerUsername: nullable(text) }),
  "office-desks-changed": object({ officeId: identifier, configVersion: count }),
  "booking-notices": empty,
  "user-status": object({ sessionId: identifier, status: oneOf(...USER_STATUSES), customStatus, requestId }),
  "user-status-error": error,
  "auto-move-status": exact(["status", "destination", "lastMoveSeq", "name", "aim", "reason", "requestId", "message"], isJourneyStatus),
  "seat-offer": v => v === null || exact(["seatId", "lie"], isSeatOffer)(v),
  "moved-aside": exact(["why"], isMovedAside),
  "follow-status": object({ status: followReason, targetSessionId: identifier, targetName: optional(text) }),
  "follow-alert": object({ followerSessionId: identifier, followerName: text }),
  "follow-ended": object({ followerSessionId: identifier, reason: followReason }),
  "wave-status": object({ status: oneOf("not-here", "waiting", "sent"), targetName: nullable(text) }),
  "wave-notification": object({ senderSessionId: identifier, senderUsername: optional(text), senderName: text }),
  "conversation-snapshot": exact(["officeId", "roomIncarnationId", "revision", "admissionLeaseId", "conversation"], isConversationSnapshot),
  "public-conversations": exact(["officeId", "roomIncarnationId", "revision", "conversations"], isPublicConversationsSnapshot),
  "approach-conversation-result": object({ requestId: identifier, status: oneOf("started", "unreachable"), message: optional(text) }),
  "meet-offers": exact(["officeId", "roomIncarnationId", "revision", "offers", "requestId"], isMeetOfferSnapshot),
  "meet-error": exact(["requestId", "error"], isMeetOfferError),
  "meet-notice": exact(["offerId", "offerKind", "kind", "sessionId", "name"], isMeetNotice),
  "private-zone-access": exact(["officeId", "roomIncarnationId", "zoneId", "revision", "locked", "lockReason", "transportState", "access", "leaseExpiresAtMs", "capabilities", "ownKnock", "pendingKnocks", "revocableGuests"], isValidPrivateZoneAccessSnapshot),
  "private-zone-result": exact(["requestId", "ok", "error"], isValidPrivateZoneResult),
  "meeting-recording-consent-request": object({ zoneId: identifier, requestId: identifier, requesterName: text }),
  "meeting-recording-state": object({ zoneId: identifier, requestId: identifier, requesterSessionId: optional(identifier), status: oneOf("none", "error", "approved", "awaiting-consent", "consent-progress", "recording", "declined", "expired", "stopped", "cancelled"), requesterName: optional(text), participantCount: optional(count), acceptedCount: optional(count), declinedBy: optional(text), message: optional(text) }),
  // Legacy pages can receive full maps. Current pages request mapByHttp and receive revision notices and prop patches.
  "office-map": object({ config: mapConfig, configVersion: count, desksVersion: count, revision: count }),
  "props-changed": object({ baseRevision: count, revision: count, configVersion: count, upsert: list(prop), removed: list(identifier) }),
};

export function isClientEvent(event: string, payload: unknown): boolean {
  return Object.hasOwn(CLIENT_EVENT_VALIDATORS, event) && CLIENT_EVENT_VALIDATORS[event]!(payload);
}
export function isServerEvent(event: string, payload: unknown): boolean {
  return Object.hasOwn(SERVER_EVENT_VALIDATORS, event) && SERVER_EVENT_VALIDATORS[event]!(payload);
}
