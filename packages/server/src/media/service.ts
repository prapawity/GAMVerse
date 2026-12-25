import { logServerError } from "../infra/logger.js";
import { tokenHash } from "../infra/tokenHash.js";
import { MediaAudience } from "./mediaAudience.js";
import { zoneMediaReady, type ZoneMediaDescriptor } from "./zoneMediaDescriptor.js";
import { VOICE_ACCESS_ENDED_TOPIC, writeVoiceAccessEnded, type ConnectionCheckTickets, type ConversationTokenMode } from "@gammyverse/shared";
import { randomBytes } from "node:crypto";
import { AccessToken, RoomConfiguration, RoomServiceClient, DataPacket_Kind, TrackSource, ServerError } from "livekit-server-sdk";

function liveKitConfig() {
  const url = process.env.LIVEKIT_URL;
  const apiKey = process.env.LIVEKIT_API_KEY;
  const apiSecret = process.env.LIVEKIT_API_SECRET;
  if (!url || !apiKey || !apiSecret) throw new Error("LiveKit is not configured.");
  return { url, apiKey, apiSecret };
}

export function liveKitConfigured(): boolean {
  try { liveKitConfig(); return true; } catch { return false; }
}

export const ZONE_MEDIA_REQUEST_TIMEOUT_SECONDS = 2;
let roomService: RoomServiceClient | undefined;
let zoneRoomService: RoomServiceClient | undefined;
function createRoomService(requestTimeoutSeconds?: number) {
  const { apiKey, apiSecret } = liveKitConfig();
  const host = process.env.LIVEKIT_INTERNAL_URL ?? "http://livekit:7880";
  return new RoomServiceClient(host, apiKey, apiSecret, requestTimeoutSeconds === undefined ? undefined : { requestTimeout: requestTimeoutSeconds, failover: false });
}
function getRoomService() {
  roomService ??= createRoomService();
  return roomService;
}
function getZoneRoomService() {
  zoneRoomService ??= createRoomService(ZONE_MEDIA_REQUEST_TIMEOUT_SECONDS);
  return zoneRoomService;
}

export async function voiceRoomNames(): Promise<string[]> { return (await getZoneRoomService().listRooms()).map(room => room.name); }
/** Who is in a voice room now; nobody when it does not exist. */
export async function voicePeople(roomName: string): Promise<string[]> {
  try { return (await getZoneRoomService().listParticipants(roomName)).map(participant => participant.identity); }
  catch (error) { if (error instanceof ServerError && error.code === "not_found") return []; throw error; }
}

/** Watches every room a ticket was issued for. */
export const mediaAudience = new MediaAudience({
  occupancy: async roomNames => new Map((await getZoneRoomService().listRooms(roomNames)).map(room => [room.name, room.numParticipants])),
  identities: voicePeople,
  remove: removeZoneParticipants,
  repeatedReturn: (roomName, identity) => logServerError("realtime", "media.stranger.returns", new Error("Somebody keeps coming back to a voice room without permission."), { roomName, identity }),
  nowMs: Date.now,
});

const SIGN_IN_MARK_LENGTH = 16;
const IDENTITY = /^(.+)-([0-9a-f]{16})$/;
export function liveKitIdentity(username: string, sessionToken: string) {
  return `${username}-${tokenHash(sessionToken).slice(0, SIGN_IN_MARK_LENGTH)}`;
}

/** The person and the start of the stored hash of the sign-in (`app_sessions.token_hash`) behind a name in a voice room. */
export function readLiveKitIdentity(identity: string): { username: string; signInMark: string } | null {
  const parts = IDENTITY.exec(identity);
  return parts && { username: parts[1]!, signInMark: parts[2]! };
}

export function meetingRoomName(officeId: string, meetingId: string) {
  return `office-${officeId}-meeting-${meetingId}`;
}

export function proximityRoomName(officeId: string, groupId: string) {
  if (!/^[a-f0-9]{24}$/.test(groupId)) throw new Error("Invalid proximity group.");
  return `office-${officeId}-proximity-${groupId}`;
}

export function privateVoiceRoomName(officeId: string, zoneId: string) {
  // Office map zones can use stable readable IDs (for example
  // "team-3-office-12") as well as legacy UUIDs.
  if (!/^[a-z0-9][a-z0-9-]{0,79}$/i.test(zoneId)) throw new Error("Invalid private room.");
  return `office-${officeId}-private-${zoneId}`;
}

/** What a speaker may share, in a conversation as in the spotlight. */
const PUBLISH_SOURCES = [TrackSource.MICROPHONE, TrackSource.CAMERA, TrackSource.SCREEN_SHARE, TrackSource.SCREEN_SHARE_AUDIO];
const MEETING_TOKEN_TTL_SECONDS = 300;
const SPATIAL_TOKEN_TTL_SECONDS = 60;
async function createSpatialMediaToken(username: string, identity: string, roomName: string, ttlSeconds: number, mode: ConversationTokenMode) {
  const { url, apiKey, apiSecret } = liveKitConfig();
  const token = new AccessToken(apiKey, apiSecret, { identity, name: username, ttl: ttlSeconds });
  const publish = mode === "join";
  token.addGrant({ roomJoin: true, room: roomName, canPublish: publish,
    canPublishSources: publish ? PUBLISH_SOURCES : [],
    canSubscribe: true, canPublishData: false });
  mediaAudience.watch(roomName);
  return { url, roomName, token: await token.toJwt() };
}
const ZONE_MEDIA_NOT_READY_LABEL = "Zone media is not ready.";
function assertReadyZone(descriptor: ZoneMediaDescriptor, kind: ZoneMediaDescriptor["kind"]) {
  if (descriptor.kind !== kind || !zoneMediaReady(descriptor)) throw new Error(ZONE_MEDIA_NOT_READY_LABEL);
}
export async function createMeetingAudioToken(username: string, identity: string, descriptor: ZoneMediaDescriptor, mode: ConversationTokenMode = "join") {
  assertReadyZone(descriptor, "meeting");
  return createSpatialMediaToken(username, identity, descriptor.roomName, MEETING_TOKEN_TTL_SECONDS, mode);
}

export async function revokeMeetingParticipant(officeId: string, meetingId: string, identity: string) {
  await getRoomService().removeParticipant(meetingRoomName(officeId, meetingId), identity, { revokeTokenTs: BigInt(Math.floor(Date.now() / 1000)) });
}

export async function createPrivateVoiceToken(username: string, identity: string, descriptor: ZoneMediaDescriptor, mode: ConversationTokenMode = "join") {
  assertReadyZone(descriptor, "private");
  return createSpatialMediaToken(username, identity, descriptor.roomName, SPATIAL_TOKEN_TTL_SECONDS, mode);
}
export async function deleteSpatialMediaRoom(roomName: string, service: Pick<RoomServiceClient, "deleteRoom"> = getZoneRoomService()) {
  try { await service.deleteRoom(roomName); }
  catch (error) { if (!(error instanceof ServerError) || error.code !== "not_found") throw error; }
}

/** Removes people from a zone media room without deleting it, so everyone else stays connected. */
export async function removeZoneParticipants(roomName: string, identities: readonly string[]) {
  const service = getZoneRoomService();
  await Promise.all(identities.map(identity => service.removeParticipant(roomName, identity).catch(error => {
    if (!(error instanceof ServerError) || error.code !== "not_found") throw error;
  })));
}

/**
 * For people without access. Their old ticket opens the room again, so the pages of the others are told as well: they
 * take these people off the list of who may receive them (`voiceAudience.ts` in the client), and LiveKit enforces that list.
 * The spotlight keeps no such list: there only the repeated removal helps.
 */
export async function endVoiceAccess(roomName: string, identities: readonly string[]) {
  const told = getZoneRoomService().sendData(roomName, writeVoiceAccessEnded(identities), DataPacket_Kind.RELIABLE, { topic: VOICE_ACCESS_ENDED_TOPIC });
  for (const result of await Promise.allSettled([removeZoneParticipants(roomName, identities), told])) if (result.status === "rejected") throw result.reason;
}

export async function revokePrivateVoiceParticipant(officeId: string, zoneId: string, identity: string) {
  await getRoomService().removeParticipant(privateVoiceRoomName(officeId, zoneId), identity, { revokeTokenTs: BigInt(Math.floor(Date.now() / 1000)) });
}

export async function createProximityAudioToken(username: string, identity: string, officeId: string, groupId: string, mode: ConversationTokenMode = "join") {
  return createSpatialMediaToken(username, identity, proximityRoomName(officeId, groupId), SPATIAL_TOKEN_TTL_SECONDS, mode);
}

/** Removes the people who left a proximity group. The room lives on for the others, so its tickets are not revoked, and
 *  an identity that is a member again (a second tab, a quick return) is left alone. */
export async function removeProximityLeavers(officeId: string, groupId: string, leavers: readonly string[], members: ReadonlySet<string>) {
  await removeZoneParticipants(proximityRoomName(officeId, groupId), leavers.filter(identity => !members.has(identity)));
}

export function voiceRoomNameForModeration(officeId: string, kind: "meeting" | "private" | "proximity", id: string) {
  if (kind === "meeting") return meetingRoomName(officeId, id);
  if (kind === "private") return privateVoiceRoomName(officeId, id);
  return proximityRoomName(officeId, id);
}

const MODERATED_SOURCES = { microphone: [TrackSource.MICROPHONE], camera: [TrackSource.CAMERA], screen_share: [TrackSource.SCREEN_SHARE, TrackSource.SCREEN_SHARE_AUDIO] };
export async function muteVoiceParticipantTracks(roomName: string, identities: string[], source: keyof typeof MODERATED_SOURCES,
  service: Pick<RoomServiceClient, "listRooms" | "listParticipants" | "mutePublishedTrack"> = getRoomService()) {
  if (identities.length === 0) return 0;
  const rooms = await service.listRooms([roomName]);
  if (rooms.length === 0) return 0;
  const identitySet = new Set(identities);
  const participants = (await service.listParticipants(roomName)).filter((participant) => identitySet.has(participant.identity));
  let mutedCount = 0;
  for (const participant of participants) {
    for (const track of participant.tracks.filter((item) => MODERATED_SOURCES[source].includes(item.source) && !item.muted)) {
      await service.mutePublishedTrack(roomName, participant.identity, track.sid, true);
      mutedCount += 1;
    }
  }
  return mutedCount;
}

const SPOTLIGHT_TOKEN_TTL_SECONDS = 60;
const TOKEN_TIMESTAMP_DIVISOR_MS = 1000;
export async function createSpotlightToken(username: string, identity: string, roomName: string, publish: boolean) {
  const { url, apiKey, apiSecret } = liveKitConfig();
  const token = new AccessToken(apiKey, apiSecret, { identity, name: username, ttl: SPOTLIGHT_TOKEN_TTL_SECONDS });
  token.addGrant({roomJoin:true, room:roomName, canPublish:publish, canPublishSources:publish ? PUBLISH_SOURCES : [], canSubscribe:true, canPublishData:false});
  mediaAudience.watch(roomName);
  return {url,roomName,token:await token.toJwt()};
}
export async function revokeSpotlightParticipant(roomName: string, identity: string, service: Pick<RoomServiceClient, "removeParticipant"> = getRoomService()) {
  try { await service.removeParticipant(roomName, identity, {revokeTokenTs:BigInt(Math.floor(Date.now()/TOKEN_TIMESTAMP_DIVISOR_MS))}); }
  catch (error) {
    if (!(error instanceof ServerError) || error.code !== "not_found") throw error;
  }
}

const CHECK_TOKEN_TTL_SECONDS = 60;
/** The room of a check is gone soon after the two ends have left, or when nobody comes. */
const CHECK_ROOM = { maxParticipants: 2, emptyTimeout: 60, departureTimeout: 5 };
/** Tickets for one check of the connection: a room of its own with a name nobody can guess. The names in the tickets say nothing about the
 *  person. One end may only send a microphone, the other may only listen, so the room is of no use for a conversation. */
export async function createConnectionCheckTickets(roomName = `check-${randomBytes(16).toString("hex")}`): Promise<ConnectionCheckTickets> {
  const { url, apiKey, apiSecret } = liveKitConfig();
  const ticket = (identity: "speak" | "listen") => {
    const token = new AccessToken(apiKey, apiSecret, { identity, ttl: CHECK_TOKEN_TTL_SECONDS }), speaks = identity === "speak";
    token.addGrant({ roomJoin: true, room: roomName, canPublish: speaks, canPublishSources: speaks ? [TrackSource.MICROPHONE] : [], canSubscribe: !speaks, canPublishData: false });
    token.roomConfig = new RoomConfiguration(CHECK_ROOM);
    return token.toJwt();
  };
  const [speak, listen] = await Promise.all([ticket("speak"), ticket("listen")]);
  return { url, speak, listen };
}
