import { walkAlong } from "./routeProgress.js";
import { Journeys, type JourneyAim, type JourneyOptions } from "./journeys.js";
import { farthestTalkM } from "./journeySearch.js";
import { leavingVoice } from "./voiceDeparture.js";
import { registerJourneyMessages } from "./journeyMessages.js";
import { journeySpeedMps, routeLengthM } from "./journeySpeed.js";
import { SeatOffers } from "./seatOffers.js";
import { Waves } from "./waves.js";
import { REALTIME_TICK_RATE_HZ, realtimeRuntimeMetrics } from "../infra/realtimeRuntimeMetrics.js";
import { ProximityGroups } from "./proximityGroups.js";
import { arrivingPlayer, type ArrivingPerson } from "./arrivingPlayer.js";
import { ConnectionGrace } from "./connectionGrace.js";
import { AccessCheck, RECONNECT_STATUS_LIMIT_MS, withinLimit, type PersonInside } from "./accessCheck.js";
import { readRolesInside } from "./accessQueries.js";
import { OfficeMapDelivery } from "./officeMapDelivery.js";
import { proximityNeighbors } from "./proximityNeighbors.js";
import { affectedDeskOwners, sendDeskAssignmentNotices } from "./deskAssignmentNotices.js";
import { RoomSeatIndex, propDefinitionByAsset } from "./roomSeatIndex.js";
import { VehicleCollisionIndex } from "./vehicleCollisionIndex.js";
import { deskAssignmentFences } from "./deskAssignmentFences.js";
import { readOfficeMapProjection } from "./officeMapProjection.js";
import { DESK_ASSIGNMENT_MAP_CHANGED_LABEL, DESK_ASSIGNMENT_MEDIA_UNAVAILABLE_LABEL, DeskAssignmentError } from "./deskAssignments.js";
import { buildMapPropsPatch, type DeskAssignmentFence } from "@gammyverse/shared";
import { restrictedZoneWorld, findAccessibleSpawn, isAccessibleSpawn } from "./privateMovement.js";
import { classifyMapChange } from "./mapChangeImpact.js";
import { ShutIn } from "./shutIn.js";
import { standingPeople } from "./standingPeople.js";
import { coalescedByKey } from "./coalescedRefresh.js";
import { vehicleExitPosition } from "./vehicleExitPosition.js";
import { PrivateConversations } from "./privateConversations.js";
import { privateAccessFrame } from "./privateAccessFrame.js";
import { registerPrivateConversationMessages, deliverPrivateAccessEvents } from "./privateConversationMessages.js";
import type { ZoneMediaDescriptor } from "../media/zoneMediaDescriptor.js";
import { ConversationActions } from "./conversationActions.js";
import { SpatialConversations, type SpatialConversationMember } from "./spatialConversations.js";
import { registerConversationMessages } from "./conversationMessages.js";
import { CONVERSATION_SNAPSHOT_EVENT, isMeetingRecordingMessage, type ConversationSnapshot } from "@gammyverse/shared";
import { DeskMessages, registerDeskMessages } from "./deskMessages.js";
import { AvailabilityMessages, applyPlayerAvailability, registerAvailabilityMessages } from "./availabilityMessages.js";
import { disposedRoomSpotlightUsernames } from "./spotlightRoomDisposal.js";
import { trackReconnectionSeat } from "./reconnectionSeat.js";
import { reconnectRefusalCode, SessionSecurity } from "./sessionSecurity.js";
import { registerSocialMessages, unregisterSocialMessages, socialPeople } from "./socialMessages.js";
import { Spotlight, spotlightDepartureReason, type SpotlightDeparture } from "./spotlight.js";
import { APP_VERSION, BOOKING_NOTICES_EVENT, MAP_REVISION_EVENT, NO_PLACE_CLOSE_CODE, OFFICE_DELETED_CLOSE_CODE, OFFICE_ROLE_EVENT, SERVER_VERSION_EVENT, SESSION_REPLACED_CLOSE_CODE, SIGN_IN_CHANGED_CLOSE_CODE, isOfficeId, readOfficeJoinOptions, JOURNEY_STATUS_EVENT } from "@gammyverse/shared";
import { SIGN_IN_ENDED_REASON, mayEditMap, recheckMember } from "./memberAccess.js";
import { createOfficeAdmission, readJoinAccess, readOfficeCapacity, refuseJoin, requirePlace, type OfficePlaces } from "./officeAdmission.js";
import { OfficeRoomDirectory } from "./officeRoomDirectory.js";
import { defineRoom, Protocol, ProtocolModifier, Room, type AuthContext, type Client, type ISendOptions } from "@colyseus/core";
import { RouteWorkLimiter } from "./routeWorkBudget.js";
import { TeleportLimiter } from "./teleportLimiter.js";
import { RouteSearchPool } from "./routeSearchPool.js";
import { MOVEMENT_INPUT_TIMEOUT_MS, travelSpeedMps } from "./travelSpeed.js";
import type { RouteSearchRequest, RouteSearchResult } from "./routeSearchProtocol.js";
import { groundHeight, hasVoiceRoom, isValidTargetPlayerInput, shouldClearHandRaise, weaponAction, RECONNECTION_SEAT_TIMEOUT_SECONDS, CAMPUS_WORLD, campusWorldFromConfig, DEFAULT_CHARACTER_ID, isPositionWalkable, isValidJumpInput, isValidMediaActivity, isValidMovementInput, JUMP_DURATION_MS, resolvePlayerFacing, type MovementInput, KENNEY_BLASTER_IDS, KENNEY_CHARACTER_IDS, KENNEY_PET_IDS, KENNEY_VEHICLE_IDS, movePlayer, OfficeState, PlayerState, parseRoomPropSeatReference, readRoomLayout, zoneAtWithExitMargin, roomPropCollisionFootprint, roomPropSeatAnchors, roomPropSeatReference, WORLD, type KenneyBlasterId, type KenneyCharacterId, type RoomLayout, type RoomLayoutZone, defaultAvailability, type WorldConfig, CONNECTION_GRACE_MS, isValidAutoMoveInput, type GroundHeight } from "@gammyverse/shared";
import { getAccountNickname, getSession, markUserActive } from "../auth/service.js";
import { isCustomCharacterId, userOwnsCharacterModel } from "../auth/characterModels.js";
import { getOfficeRole, markOfficeActive } from "./repository.js";
import { liveKitIdentity, proximityRoomName, removeProximityLeavers, removeZoneParticipants } from "../media/service.js";
import { recordOfficeActivity } from "./activity.js";
import { ghostCollisionWorld, movementBlockedByProps } from "./ghostCollision.js";
import { database } from "../infra/db.js";
import { readPlatformFeatureFlags } from "../infra/platformFeatures.js";
import { logServerError, logServerEvent } from "../infra/logger.js";
import { PlayerSpatialInterest } from "./playerSpatialInterest.js";
import { MeetingRecordingConsent } from "./meetingRecording.js";
import { namesInside } from "./peopleInside.js";

// At most ceil(1000 / 30) = 34 input messages/s. Allow a three-second
// buffered movement burst (102) plus 26 control/handshake messages.
const OFFICE_MAX_MESSAGES_PER_SECOND_COUNT = 128;
// Large offices can keep the browser busy building the world for longer than Colyseus's 15 s default.
const SEAT_RESERVATION_TIMEOUT_S = 60;
const DESK_MAP_CHANGED_LABEL = "The office desk map changed. Choose your desk again.";
const INITIAL_MESSAGE_COUNT = 0;
const SPATIAL_PROJECTION_INTERVAL_MS = 100;
const DISTANT_MARKER_UPDATE_INTERVAL_MS = 1_000;
const NO_PLACE_LABEL = "There is no free place to stand in this office."; // Shown to the person as it is.
const OFFICE_ACCESS_REVOKED_REASON = "Office access changed. Reopen the office.";
const UNCHECKED_TOO_LONG_REASON = "Your access could not be checked. Please try again.";
const OFFICE_RESTARTING_LABEL = "The office is starting again. Please try again.";
const REPLACED_SESSION_REASON = "This account connected from another session.";
const OFFICE_DELETED_REASON_LABEL = "This office was deleted.";
const SECURITY_DEPARTURE_LABEL = "security";
const SPOTLIGHT_CLOSE_FAILED_EVENT_LABEL = "spotlight.close.failed";
const RECONNECT_ACCESS_FAILED_EVENT_LABEL = "office.client.reconnect.access.failed";

type DropDiagnosticClient = Client & {
  _numMessagesLastSecond?: number;
  _messageCountResetsAt?: number;
  _lastMessageTime?: number;
};

type MediaZoneTransition = { sessionId: string; zone: RoomLayoutZone; direction: "enter" | "exit" };

type InputState = MovementInput & { sprint: boolean; receivedAt: number };
type Position = { x: number; z: number };
/** A way that is being walked: by Follow, or else for a journey. */
type AutoRoute = { points: Position[]; index: number; stalledTicks: number; speedMps?: number; followTargetSessionId?: string };

const VEHICLE_COLLISION_RADIUS_M = 0.48;
/** Somebody who does not get on for this long is held up by something. */
const HELD_UP_TICKS = 12;
type ActiveFollow = { targetSessionId: string; nextRepathAt: number; lastTargetX: number; lastTargetZ: number; repathPending?: boolean; initialPending?: boolean };
const activityRefreshIntervalMs = 60_000;

function routeIsWalkable(start: Position, points: readonly Position[], world: WorldConfig) {
  let previous = start;
  for (const point of points) {
    const distance = Math.hypot(point.x - previous.x, point.z - previous.z);
    const samples = Math.max(1, Math.ceil(distance / 0.2));
    for (let index = 1; index <= samples; index += 1) {
      const ratio = index / samples;
      if (!isPositionWalkable({ x: previous.x + (point.x - previous.x) * ratio, z: previous.z + (point.z - previous.z) * ratio }, world)) return false;
    }
    previous = point;
  }
  return true;
}

const officeRooms = new OfficeRoomDirectory<OfficeRoom>();
const joinQueries = { account: getSession, officeRole: getOfficeRole };
const admission = createOfficeAdmission({ ...joinQueries, rooms: officeRooms });

export class OfficeRoom extends Room<{ state: InstanceType<typeof OfficeState> }> {
  readonly places: OfficePlaces = {
    get capacity() { return readOfficeCapacity().people; },
    onlineOthers: username => [...this.state.players.values()].filter(player => player.presence === "online" && player.username !== username).length,
    // Only a session with an avatar counts: a socket that broke while it joined leaves a name behind but no person.
    openElsewhere: (username, tab) => {
      const active = this.sessionSecurity.activeSession(username);
      return active !== undefined && this.state.players.has(active) && this.sessionSecurity.tab(active) !== tab;
    },
  };
  private conversations?: SpatialConversations;
  private privacy?: PrivateConversations;
  private conversationActions?: ConversationActions;
  private navigationGeometryRevision = 0;
  private static routeSearchPool: RouteSearchPool | undefined;
  private routeIntentRevisionBySessionId = new Map<string, number>();
  private routeIntentSequence = 0;
  private lastRouteAccessSignatureBySessionId = new Map<string, string>();
  private routeSnapshotRevision = -1;
  private routeSearchSequence = 0;
  private dynamicCollisionRevision = 0;
  /** Raised by every change that blocks or frees a way. A furniture save leaves mapConfigVersion as it was. */
  private collisionRevision = 0;
  private static roomsByOffice = new Map<string, Set<OfficeRoom>>();
  private readonly playerSpatialInterest = new PlayerSpatialInterest();

  static getOperationsCounts() {
    let activeRoomCount = 0;
    let activeParticipantCount = 0;
    for (const rooms of OfficeRoom.roomsByOffice.values()) {
      for (const room of rooms) {
        activeRoomCount += 1;
        activeParticipantCount += room.clients.length;
      }
    }
    return { activeRoomCount, activeParticipantCount };
  }

  broadcastPatch() {
    const startedAtMs = performance.now();
    try { return super.broadcastPatch(); }
    finally { realtimeRuntimeMetrics.recordPatchCycle(performance.now() - startedAtMs); }
  }

  /** One lazily-created worker pool is shared by every OfficeRoom in this process. */
  private static sharedRouteSearchPool() {
    return this.routeSearchPool ??= new RouteSearchPool();
  }

  private spotlight?: Spotlight;
  private availability?: AvailabilityMessages;
  private disposeAvailability?: () => void;
  state = new OfficeState();
  private officeId = "";
  private roomKey = "lobby";
  private world: WorldConfig = CAMPUS_WORLD;
  private worldVersion = 1;
  private mapConfig: unknown = { version: 1, layout: { version: 1, props: [], zones: [], walls: [], doors: [] } };
  private mapLayout: RoomLayout = this.parseMapLayout(this.mapConfig);
  private seatIndex = new RoomSeatIndex(this.mapLayout.props);
  private vehicleCollisionIndex = new VehicleCollisionIndex();
  private steppingMovement = false;
  private vehicleCollisionRefreshPending = false;
  private movementInputs = new Map<string, InputState>();
  private autoRoutes = new Map<string, AutoRoute>();
  private routeWorkLimiter = new RouteWorkLimiter();
  private readonly journeys = this.createJourneys();
  private readonly seatOffers = new SeatOffers({
    players: () => this.state.players.values(),
    seats: () => this.seatIndex,
    zones: () => this.mapLayout.zones,
    world: () => this.world,
    send: (id, event, payload) => this.clients.find(client => client.sessionId === id)?.send(event, payload),
  });
  private readonly shutIn = new ShutIn({
    players: () => this.state.players,
    world: () => this.world,
    search: (id, player) => this.freePlaceSearch(id, player),
    passesThrough: id => this.ghostModeBySessionId.get(id) === true,
    moved: () => { this.spatialProjectionDirty = true; this.journeys.mapChanged(); },
    send: (id, event, payload) => this.clients.find(client => client.sessionId === id)?.send(event, payload),
  });
  private teleportLimiter = new TeleportLimiter();
  private ghostModeBySessionId = new Map<string, boolean>();
  private ghostHintAtBySessionId = new Map<string, number>();
  private activeFollowsBySessionId = new Map<string, ActiveFollow>();
  private readonly waves = new Waves({
    player: (sessionId) => this.state.players.get(sessionId),
    username: (sessionId) => this.usernamesBySessionId.get(sessionId),
    send: (sessionId, event, payload) => this.clients.find((entry) => entry.sessionId === sessionId)?.send(event, payload),
  });
  private lastJumpAtBySessionId = new Map<string, number>();
  private activityRefreshAtBySessionId = new Map<string, number>();
  private lastBlasterShotAtBySessionId = new Map<string, number>();
  private usernamesBySessionId = new Map<string, string>();
  private proximityBySessionId = new Map<string, Set<string>>();
  private proximityGroups = new ProximityGroups();
  private readonly connectionGrace = new ConnectionGrace(CONNECTION_GRACE_MS);
  private meetingMembersBySessionId = new Set<string>();
  private privateZoneIdBySessionId = new Map<string, string>();
  private mediaZoneBySessionId = new Map<string, RoomLayoutZone>();
  private lockedZoneIds = new Set<string>();
  private mediaIdentityBySessionId = new Map<string, string>();
  private meetingRecordingConsent?: MeetingRecordingConsent;
  private sessionSecurity = new SessionSecurity();
  private shuttingDown = false;
  private readonly placeToTakeOver = new Map<string, Position & { sessionId: string }>();
  private readonly accessCheck = new AccessCheck({
    officeId: () => this.officeId,
    people: () => this.peopleWithAccess(),
    readRoles: readRolesInside,
    recheck: username => this.recheckPerson(username),
    end: sessionId => { this.closeSession(sessionId, SIGN_IN_CHANGED_CLOSE_CODE, UNCHECKED_TOO_LONG_REASON); },
  });
  private deskTravel?: DeskMessages;
  private mapConfigVersion = 1;
  /** Also counts changes of desk owners (deskRepository.ts): it orders the states of the map and guards desk assignments. */
  private desksVersion = 1;
  private officeRolesBySessionId = new Map<string, string>();
  private mapEditorSessionId: string | null = null;
  private mapEditorUsername: string | null = null;

  async onCreate(options: { officeId: string }) {
    if (!isOfficeId(options.officeId)) throw new Error("A valid office is required.");
    if (!officeRooms.begin(options.officeId, this)) throw refuseJoin("starting", "This office is already open. Please try again.");
    this.setMetadata({ officeId: options.officeId });
    this.officeId = options.officeId;
    this.meetingRecordingConsent = new MeetingRecordingConsent(
      zoneId => [...this.mediaZoneBySessionId].filter(([, zone]) => zone.kind === "meeting" && zone.id === zoneId)
        .map(([sessionId]) => ({ sessionId, displayName: this.state.players.get(sessionId)?.displayName ?? "Participant" })),
      (sessionId, event, payload) => this.clients.find(client => client.sessionId === sessionId)?.send(event, payload),
    );
    this.onMessage("meeting-recording-control", (client: Client, payload: unknown) => this.handleMeetingRecordingControl(client, payload));
    this.conversations = new SpatialConversations(this.officeId);
    registerConversationMessages(this, this.conversations);
    this.privacy = new PrivateConversations(this.officeId,this.conversations.roomIncarnationId, {
      onChange: () => {
        this.invalidateChangedRouteAccess();
        if (!this.reconcilingPrivateAccess) { this.updateMeetingMembership(); this.updateProximity(); }
      },
      onDeparture: (sessionIds, roomName) => {
        const identities = leavingVoice(sessionIds, this.mediaIdentityBySessionId, this.shuttingDown, id => this.sessionSecurity.isRevoked(id));
        if (identities.length) void removeZoneParticipants(roomName, identities).catch(() => console.warn("Could not remove departed zone participants."));
      },
    });
    registerPrivateConversationMessages(this,this.privacy);
    this.initializeConversationActions();
    this.roomKey = "lobby";
    if (database) {
      const savedMap = await officeRooms.whileOpening(this.officeId, this, readOfficeMapProjection(database, this.officeId));
      this.mapConfigVersion = savedMap.configVersion;
      this.desksVersion = savedMap.desksVersion;
      this.mapConfig = savedMap.config;
    }
    this.mapLayout = this.parseMapLayout(this.mapConfig);
    this.seatIndex = new RoomSeatIndex(this.mapLayout.props);
    this.world = this.vehicleCollisionIndex.update(this.mapConfig, this.mapLayout, this.collisionRevision, new Map());
    this.worldVersion = 4;
    this.setMetadata({ officeId: this.officeId });
    this.maxClients = readOfficeCapacity().seats;
    this.seatReservationTimeout = SEAT_RESERVATION_TIMEOUT_S;
    const rooms = OfficeRoom.roomsByOffice.get(options.officeId) ?? new Set<OfficeRoom>();
    rooms.add(this);
    OfficeRoom.roomsByOffice.set(options.officeId, rooms);
    const assignment = deskAssignmentFences.current(this.officeId);
    if (assignment) {
      this.privacy.reconcile(this.privateFrame());
      void this.privacy.prepareAssignment(assignment);
    }
    this.patchRate = 50;
    this.maxMessagesPerSecond = OFFICE_MAX_MESSAGES_PER_SECOND_COUNT;
    logServerEvent("realtime", "office.room.created", { roomId: this.roomId, officeId: this.officeId, capacity: this.places.capacity });

    this.spotlight = registerSocialMessages(this, this.officeId, {
      username: id => this.usernamesBySessionId.get(id),
      player: id => this.state.players.get(id),
      people: () => socialPeople(this.state.players.entries(), this.mediaZoneBySessionId, this.proximityGroups, this.privacy?.audienceSessions()),
      client: id => this.clients.find(client => client.sessionId === id),
    });
    this.availability = new AvailabilityMessages(this.officeId, this, {
      username: id => !this.sessionSecurity.isRevoked(id) && this.sessionSecurity.activeSession(this.usernamesBySessionId.get(id) ?? "") === id ? this.usernamesBySessionId.get(id) : undefined,
      player: id => this.state.players.get(id),
      sessions: () => this.state.players.keys(),
      maintainer: id => this.officeRolesBySessionId.get(id) === "maintainer",
    });
    this.disposeAvailability = registerAvailabilityMessages(this, this.availability);
    this.onMessage("request-spatial-state", (client: Client) => {
      client.send("spotlight-state", this.spotlight?.snapshot());
      client.send("proximity", { sessionIds: [...(this.proximityBySessionId.get(client.sessionId) ?? [])] });
      client.send("proximity-group", { groupId: this.proximityGroups.get(client.sessionId) ?? null });
      client.send("meeting-zone", { meetingId: this.roomKey, active: this.meetingMembersBySessionId.has(client.sessionId) });
      this.sendMediaZone(client, client.sessionId);
      client.send("zone-locks", { zoneIds: [...this.lockedZoneIds] });
      client.send("map-edit-lock", { editorUsername: this.mapEditorUsername });
      // After a short drop: a browser with another revision missed a change and asks for the whole map.
      client.send(MAP_REVISION_EVENT, { revision: this.mapRevision });
    });
    // A client that missed a props patch (version gap) asks for the full map once.
    this.onMessage("request-office-map", (client: Client) => {
      const now = performance.now();
      if (now - (this.officeMapRequestAt.get(client.sessionId) ?? -Infinity) < 1000) return;
      this.officeMapRequestAt.set(client.sessionId, now);
      client.send("office-map", this.officeMapMessage());
    });
    this.onMessage("map-edit-lock", async (client: Client, payload: unknown) => {
      if (typeof payload !== "object" || payload === null || !("active" in payload) || typeof payload.active !== "boolean") return;
      if (!payload.active) {
        if (this.mapEditorSessionId === client.sessionId) this.releaseMapEditLock(client.sessionId);
        return;
      }
      try {
        if (!(await readPlatformFeatureFlags()).mapEditing) {
          client.send("map-edit-lock-result", { granted: false, error: "Map editing is disabled platform-wide." });
          return;
        }
      } catch {
        client.send("map-edit-lock-result", { granted: false, error: "Could not verify platform feature settings." });
        return;
      }
      const role = this.officeRolesBySessionId.get(client.sessionId);
      if (!mayEditMap(role)) {
        client.send("map-edit-lock-result", { granted: false, error: "Only the office owner, an admin, or a maintainer can edit the map." });
        return;
      }
      if (this.mapEditorSessionId && this.mapEditorSessionId !== client.sessionId) {
        client.send("map-edit-lock-result", { granted: false, editorUsername: this.mapEditorUsername });
        return;
      }
      this.mapEditorSessionId = client.sessionId;
      this.mapEditorUsername = this.usernamesBySessionId.get(client.sessionId) ?? null;
      this.broadcast("map-edit-lock", { editorUsername: this.mapEditorUsername });
      client.send("map-edit-lock-result", { granted: true });
    });
    this.onMessage("character", async (client: Client, payload: unknown) => {
      const player = this.state.players.get(client.sessionId);
      if (!player || typeof payload !== "string") return;
      if (!KENNEY_CHARACTER_IDS.includes(payload as KenneyCharacterId)) {
        if (!isCustomCharacterId(payload) || !(await userOwnsCharacterModel(this.usernamesBySessionId.get(client.sessionId) ?? "", payload))) return;
      }
      player.characterId = payload;
    });
    this.onMessage("nickname", async (client: Client) => {
      const player = this.state.players.get(client.sessionId);
      const username = this.usernamesBySessionId.get(client.sessionId);
      if (!player || !username) return;
      try { player.displayName = (await getAccountNickname(username))?.trim() || username; }
      catch (error) { logServerError("realtime", "office.nickname.refresh.failed", error, { username, sessionId: client.sessionId }); }
    });
    this.onMessage("pet", (client: Client, payload: unknown) => {
      const player = this.state.players.get(client.sessionId);
      if (!player || typeof payload !== "string") return;
      if (payload !== "" && !KENNEY_PET_IDS.includes(payload as (typeof KENNEY_PET_IDS)[number])) return;
      player.petId = payload;
    });
    this.onMessage("dance", (client: Client, payload: unknown) => {
      const player = this.state.players.get(client.sessionId);
      if (!player || typeof payload !== "object" || payload === null || !("toggle" in payload) || payload.toggle !== true) return;
      player.dancing = !player.dancing && !player.vehicleId && !player.sittingPropId;
    });
    this.onMessage("jump", (client: Client, payload: unknown) => {
      if (!isValidJumpInput(payload)) return;
      const player = this.state.players.get(client.sessionId);
      if (!player || player.presence !== "online" || player.vehicleId || player.sittingPropId) return;
      const now = performance.now();
      if (now - (this.lastJumpAtBySessionId.get(client.sessionId) ?? -JUMP_DURATION_MS) < JUMP_DURATION_MS) return;
      this.lastJumpAtBySessionId.set(client.sessionId, now);
      this.broadcast("player-jump", { sessionId: client.sessionId });
    });
    this.onMessage("weapon-equip", (client: Client, payload: unknown) => {
      const player = this.state.players.get(client.sessionId);
      if (!player || (payload !== "" && (typeof payload !== "string" || !KENNEY_BLASTER_IDS.includes(payload as KenneyBlasterId)))) return;
      player.weaponId = payload as string;
    });
    this.onMessage("media-activity", (client: Client, payload: unknown) => {
      const player = this.state.players.get(client.sessionId);
      if (!player || !isValidMediaActivity(payload)) return;
      player.microphoneEnabled = payload.microphone;
      player.cameraEnabled = payload.camera;
      player.screenShareEnabled = payload.screenShare;
    });
    this.onMessage("blaster-shot", (client: Client, payload: unknown) => {
      const shooter = this.state.players.get(client.sessionId);
      if (!shooter || !shooter.weaponId || typeof payload !== "object" || payload === null) return;
      const shot = payload as { start?: unknown; end?: unknown; targetSessionId?: unknown };
      const readVector = (value: unknown) => {
        if (typeof value !== "object" || value === null || !("x" in value) || !("y" in value) || !("z" in value)) return null;
        const vector = value as { x: unknown; y: unknown; z: unknown };
        if (![vector.x, vector.y, vector.z].every((coordinate) => typeof coordinate === "number" && Number.isFinite(coordinate))) return null;
        return { x: vector.x as number, y: vector.y as number, z: vector.z as number };
      };
      const start = readVector(shot.start);
      const end = readVector(shot.end);
      if (!start || !end) return;
      const now = performance.now();
      const action = weaponAction(shooter.weaponId);
      if (now - (this.lastBlasterShotAtBySessionId.get(client.sessionId) ?? 0) < action.cooldownMs) return;
      const sceneX = shooter.x + this.world.width / 2;
      const sceneZ = shooter.z + this.world.depth / 2;
      if (Math.hypot(start.x - sceneX, start.z - sceneZ) > 4 || start.y < 0 || start.y > 8) return;
      const shotDistance = Math.hypot(end.x - start.x, end.y - start.y, end.z - start.z);
      // Keep both the tracer and hit scan inside a short, predictable range.
      // Map coordinates are expressed in world units, so 10 here is 10 grid
      // blocks/meters in the office map.
      const maxShotRange = action.rangeM;
      if (shotDistance < 0.2 || shotDistance > maxShotRange) return;
      this.lastBlasterShotAtBySessionId.set(client.sessionId, now);
      const event = { shooterSessionId: client.sessionId, weaponId: shooter.weaponId, start, end };
      // Send transient tracer events only to active clients within 100 map
      // units of the shooter, rather than broadcasting to the whole office.
      for (const recipient of this.clients) {
        if (recipient.sessionId === client.sessionId) continue;
        const observer = this.state.players.get(recipient.sessionId);
        if (!observer || observer.presence !== "online") continue;
        if (Math.hypot(observer.x - shooter.x, observer.z - shooter.z) <= 100) recipient.send("blaster-shot", event);
      }
      if (typeof shot.targetSessionId !== "string" || shot.targetSessionId === client.sessionId) return;
      const target = this.state.players.get(shot.targetSessionId);
      // The validated muzzle-to-impact segment already enforces the 10-unit
      // range. A second radial check from the avatar origin incorrectly
      // rejected valid hits near the end of the segment because the muzzle is
      // offset forward from the player state position.
      if (!target || target.presence !== "online") return;
      const shooterZone = this.mediaZoneBySessionId.get(client.sessionId)?.id ?? "public";
      const targetZone = this.mediaZoneBySessionId.get(shot.targetSessionId)?.id ?? "public";
      if (shooterZone !== targetZone) return;
      const targetX = target.x + this.world.width / 2;
      const targetZ = target.z + this.world.depth / 2;
      if ((action.kind === "blade" || action.kind === "staff") && Math.hypot(targetX - sceneX, targetZ - sceneZ) > action.rangeM + 1) return;
      const rayX = end.x - start.x;
      const rayY = end.y - start.y;
      const rayZ = end.z - start.z;
      const rayLengthSq = rayX * rayX + rayY * rayY + rayZ * rayZ;
      if (rayLengthSq < 0.01) return;
      // Player state positions are authoritative but can trail the rendered
      // avatar by a network tick. Test the shot segment against a vertical
      // capsule around the state position (rather than a single XZ point), so
      // aiming at the torso and small replication delays still count as hits.
      const targetCenter = { x: targetX, y: 1, z: targetZ };
      const projection = ((targetCenter.x - start.x) * rayX + (targetCenter.y - start.y) * rayY + (targetCenter.z - start.z) * rayZ) / rayLengthSq;
      if (projection < 0 || projection > 1) return;
      const closestX = start.x + rayX * projection;
      const closestY = start.y + rayY * projection;
      const closestZ = start.z + rayZ * projection;
      const horizontalMiss = Math.hypot(targetX - closestX, targetZ - closestZ);
      const verticalMiss = Math.max(0, Math.abs(targetCenter.y - closestY) - 0.9);
      if (horizontalMiss > 1.6 || verticalMiss > 0.9) return;
      const username = this.usernamesBySessionId.get(client.sessionId) ?? "Someone";
      this.clients.find((recipient) => recipient.sessionId === shot.targetSessionId)?.send("blaster-hit", { shooterName: username });
    });
    this.onMessage("vehicle", (client: Client, payload: unknown) => {
      this.deskTravel?.invalidate(client.sessionId);
      const player = this.state.players.get(client.sessionId);
      if (!player || payload !== "") return;
      this.navigationIntent(client.sessionId);
      this.journeys.cancel(client.sessionId);
      this.exitVehicle(client.sessionId, player);
      this.autoRoutes.delete(client.sessionId);
    });
    this.onMessage("vehicle-interact", (client: Client, payload: unknown) => {
      this.deskTravel?.invalidate(client.sessionId);
      const player = this.state.players.get(client.sessionId);
      if (!player) return;
      this.navigationIntent(client.sessionId);
      this.journeys.cancel(client.sessionId);
      if (player.vehicleId) {
        this.autoRoutes.delete(client.sessionId);
        this.exitVehicle(client.sessionId, player);
        return;
      }
      if (typeof payload !== "object" || payload === null || !("propId" in payload) || typeof payload.propId !== "string") return;
      const placed = this.mapLayout.props.find((item) => item.id === payload.propId);
      const vehicleId = placed && propDefinitionByAsset.get(placed.asset)?.vehicleId;
      if (!placed || !vehicleId || !KENNEY_VEHICLE_IDS.includes(vehicleId as (typeof KENNEY_VEHICLE_IDS)[number])) return;
      const occupied = [...this.state.players.entries()].some(([sessionId, other]) => sessionId !== client.sessionId && Boolean(other.vehicleId) && other.vehiclePropId === placed.id);
      const parked = [...this.state.players.values()].find((other) => other.vehiclePropId === placed.id && !other.vehicleId);
      const vehiclePosition = parked ? { x: parked.vehiclePropX, z: parked.vehiclePropZ } : { x: placed.x, z: placed.z };
      if (occupied || Math.hypot(player.x - vehiclePosition.x, player.z - vehiclePosition.z) > 3.6) {
        client.send("vehicle-interact-status", { status: occupied ? "occupied" : "too-far" });
        return;
      }
      player.vehiclePropId = placed.id;
      player.vehiclePropX = vehiclePosition.x;
      player.vehiclePropZ = vehiclePosition.z;
      player.vehiclePropRotation = parked?.vehiclePropRotation ?? placed.rotation;
      player.vehicleId = vehicleId;
      player.vehicleMode = "manual";
      // The parked vehicle remains in the saved map as a collidable prop. If it
      // also blocks its driver, forward/sideways movement starts inside its
      // footprint and gets rejected until the player reverses out of it.
      this.refreshVehicleCollisionWorlds();
      player.sittingPropId = "";
      player.dancing = false;
      player.rotation = player.vehiclePropRotation;
      // Manual driving remains mounted while idle. The player exits explicitly
      // through the vehicle interaction message.
      this.autoRoutes.delete(client.sessionId);
      const username = this.usernamesBySessionId.get(client.sessionId);
      if (username) void recordOfficeActivity(this.officeId, username, "vehicle.enter", vehicleId);
      client.send("vehicle-interact-status", { status: "entered", vehicleId });
    });
    this.deskTravel = new DeskMessages(this.officeId, {
      username: sessionId => this.usernamesBySessionId.get(sessionId),
      admit: sessionId => this.teleportLimiter.admit(sessionId),
      navigationIntent: sessionId => this.navigationIntent(sessionId),
      player: sessionId => this.state.players.get(sessionId),
      start: (sessionId, player, zone, requestId) => this.startDeskRoute(sessionId, player, zone, requestId),
    });
    registerDeskMessages(this, this.deskTravel);
    registerJourneyMessages(this, {
      travel: (sessionId, aim, options) => this.travel(sessionId, aim, options),
      stop: sessionId => this.stopTravel(sessionId),
      stand: sessionId => { const player = this.state.players.get(sessionId); if (player) player.sittingPropId = ""; },
    });
    this.onMessage("ghost-mode", (client: Client, payload: unknown) => {
      this.deskTravel?.invalidate(client.sessionId);
      const player = this.state.players.get(client.sessionId);
      if (!player || typeof payload !== "object" || payload === null || !("enabled" in payload) || typeof payload.enabled !== "boolean") return;
      const enabled = payload.enabled;
      this.ghostModeBySessionId.set(client.sessionId, enabled);
      if (enabled && this.activeFollowsBySessionId.has(client.sessionId)) this.stopFollowing(client.sessionId);
      if (enabled) this.journeys.cancel(client.sessionId);
      else if (!player.vehicleId && !isPositionWalkable(player, this.world)) this.shutIn.free(client.sessionId, player, null);
      this.broadcastGhostMode(client.sessionId, enabled);
    });
    this.onMessage("follow-player", this.handleFollowPlayer.bind(this));
    this.onMessage("follow-stop", (client: Client) => { this.navigationIntent(client.sessionId); this.stopFollowing(client.sessionId, "stopped"); });
    this.onMessage("follow-cancel", (client: Client, payload: unknown) => {
      if (typeof payload !== "object" || payload === null || !("followerSessionId" in payload) || typeof payload.followerSessionId !== "string") return;
      if (this.activeFollowsBySessionId.get(payload.followerSessionId)?.targetSessionId === client.sessionId) {
        this.stopFollowing(payload.followerSessionId, "cancelled");
      }
    });
    this.onMessage("wave", (client: Client, payload: unknown) => this.waves.wave(client.sessionId, payload));
    this.onMessage("input", (client: Client, payload: unknown) => {
      const now = performance.now();
      // After a held-up line many of these arrive at once, and the last one may be "stop": every one counts.
      if (!isValidMovementInput(payload)) return;
      this.movementInputs.set(client.sessionId, { x: payload.x, z: payload.z, sprint: payload.sprint === true, facingYaw: payload.facingYaw, receivedAt: now });
      if (payload.x !== 0 || payload.z !== 0) {
        this.stopTravel(client.sessionId);
        const player = this.state.players.get(client.sessionId);
        if (player) {
          player.sittingPropId = "";
          player.dancing = false;
        }
      }
      const username = this.usernamesBySessionId.get(client.sessionId);
      const lastActivityRefreshAt = this.activityRefreshAtBySessionId.get(client.sessionId) ?? 0;
      if (username && now - lastActivityRefreshAt >= activityRefreshIntervalMs) {
        // Movement arrives around 20 times per second. Refresh presence at
        // most once per minute per session; the persistence helpers apply
        // longer per-user/per-office write intervals on top of this guard.
        this.activityRefreshAtBySessionId.set(client.sessionId, now);
        void markUserActive(username).catch(() => console.warn("Could not refresh account activity."));
        void markOfficeActive(this.officeId).catch(() => console.warn("Could not refresh office activity."));
      }
    });

    // Registration precedes this final read: a concurrent assignment either refreshes this room,
    // or commits before this read. An older result cannot replace a newer applied version.
    if (database) {
      const latest = await officeRooms.whileOpening(this.officeId, this, readOfficeMapProjection(database, this.officeId));
      this.applyMapConfig(latest.config, latest.configVersion, latest.desksVersion);
    }
    this.setFixedTimestep((context) => this.step(context.dt), REALTIME_TICK_RATE_HZ);
    if (database) this.accessCheck.start();
  }

  /** Runs on the plain HTTP request, before a seat is given. */
  static async onAuth(_token: string, options: unknown, context: AuthContext) { return admission(options, context); }

  /** Runs when the socket opens. A seat can be a minute old by then, so access is read again. */
  async onAuth(client: Client, options: unknown, context: AuthContext) {
    const askedAtMs = performance.now();
    const { session, token, join, role } = await readJoinAccess(options, context.headers, joinQueries);
    if (join.officeId !== this.officeId) throw refuseJoin("access", "This seat belongs to another office.");
    const identity = liveKitIdentity(session.username, token);
    await markUserActive(session.username);
    await markOfficeActive(join.officeId);
    // One avatar per username in an office room. A fresh connection replaces a
    // stale tab/session; reconnects keep the same Colyseus session id.
    const availability = await this.availability?.load(session.username, session.role === "maintainer") ?? defaultAvailability();
    if (this.shuttingDown) throw refuseJoin("starting", OFFICE_RESTARTING_LABEL);
    requirePlace(this.places, session.username, join);
    const activeSessionId = this.sessionSecurity.activeSession(session.username);
    const existingSessionIds = new Set([
      ...(activeSessionId ? [activeSessionId] : []),
      ...[...this.state.players.entries()].filter(([sessionId, player]) => sessionId !== client.sessionId && player.username === session.username).map(([sessionId]) => sessionId),
    ]);
    this.sessionSecurity.activate(session.username, client.sessionId, token, join.tab);
    this.accessCheck.good(client.sessionId, askedAtMs);
    for (const existingSessionId of existingSessionIds) {
      if (existingSessionId !== client.sessionId) this.replaceSession(existingSessionId, client, session.username);
    }
    return { ...session, officeId: join.officeId, roomKey: "lobby", officeRole: role, mediaIdentity: identity, availability };
  }

  private startDeskRoute(sessionId: string, player: PlayerState, zone: RoomLayoutZone, requestId?: string) {
    const current = this.mapLayout.zones.find(entry => entry.id === zone.id && entry.kind === "private");
    // Desk assignment zones are deliberately excluded from private media
    // access, so canEnterMediaZone() returns false for them even for their
    // owner. The authenticated assignment lookup above already proves this is
    // the caller's own desk; physical return-to-desk must still be allowed.
    const locks = this.privacy?.lockedIds() ?? this.lockedZoneIds;
    if (!current || current.ownerUsername !== player.username || current.x !== zone.x || current.z !== zone.z
      || locks.has(current.id) && !this.canEnterMediaZone(sessionId, current.id)) return false;
    this.stopFollowing(sessionId);
    this.journeys.start(sessionId, { kind: "desk", zoneId: current.id }, { requestId });
    return true;
  }

  private replaceSession(existingSessionId: string, client: Client, username: string) {
    // Invalidate the reserved token before removing its player. Core owns the
    // seat cleanup; a late resume must not resurrect the replaced session.
    this.revokeSpotlightSession(existingSessionId, "replace");
    this.connectionGrace.expireNow(existingSessionId);
    this.sessionSecurity.cancelSeat(existingSessionId, REPLACED_SESSION_REASON);
    logServerEvent("realtime", "office.session.replaced", { roomId: this.roomId, officeId: this.officeId, username, replacedSessionId: existingSessionId, replacementSessionId: client.sessionId });
    this.clients.find((existing) => existing.sessionId === existingSessionId)?.leave(SESSION_REPLACED_CLOSE_CODE, REPLACED_SESSION_REASON);
    this.broadcastGhostMode(existingSessionId, false);
    const replaced = this.state.players.get(existingSessionId);
    if (replaced) this.placeToTakeOver.set(username, { sessionId: client.sessionId, x: replaced.x, z: replaced.z });
    this.state.players.delete(existingSessionId);
    this.refreshVehicleCollisionWorlds();
    this.clearSessionState(existingSessionId);
    this.sessionSecurity.finish(username, existingSessionId);
  }

  private broadcastGhostMode(sessionId: string, enabled: boolean) {
    const payload = { sessionId, enabled };
    for (const client of this.clients) client.send("ghost-mode-status", payload);
  }

  onJoin(client: Client, options: unknown, auth: ArrivingPerson & { mediaIdentity: string }) {
    const rawSend = client.raw.bind(client);
    client.raw = (data: Uint8Array | Buffer, options?: ISendOptions, callback?: (error?: Error) => void) => {
      const protocol = (data[0] ?? 0) & ~(ProtocolModifier.TIMED | ProtocolModifier.UNRELIABLE);
      const kind = protocol === Protocol.ROOM_STATE_PATCH ? "patch" : protocol === Protocol.ROOM_STATE ? "snapshot" : "other";
      realtimeRuntimeMetrics.recordOutboundFrame(data.byteLength, kind);
      rawSend(data, options, callback);
    };
    const occupied = [...this.state.players.entries()]
      .filter(([sessionId]) => sessionId !== client.sessionId)
      .map(([, player]) => ({ x: player.x, z: player.z }));
    const accessWorld = this.movementAccessWorld(client.sessionId, this.world);
    // Somebody who goes on at another device or in another window stays where they stood.
    const takenOver = this.placeToTakeOver.get(auth.username);
    this.placeToTakeOver.delete(auth.username);
    const preferredPosition = takenOver?.sessionId === client.sessionId ? takenOver : readOfficeJoinOptions(options)?.lastPosition ?? null;
    // Client storage may suggest a return point, but the room still owns
    // spawn authority and accepts it only if it is walkable, accessible,
    // inside the map, clear of other players and not cut off from the map.
    const spawn = findAccessibleSpawn(occupied, accessWorld, preferredPosition);
    if(!spawn){this.sessionSecurity.finish(auth.username,client.sessionId);throw refuseJoin("full",NO_PLACE_LABEL);}
    const player = arrivingPlayer(auth, spawn, this.worldVersion);
    this.state.players.set(client.sessionId, player);
    this.usernamesBySessionId.set(client.sessionId, auth.username);
    this.officeRolesBySessionId.set(client.sessionId, auth.officeRole);
    this.sessionSecurity.activate(auth.username, client.sessionId);
    this.mediaIdentityBySessionId.set(client.sessionId, auth.mediaIdentity);
    this.movementInputs.set(client.sessionId, { x: 0, z: 0, sprint: false, receivedAt: performance.now() });
    this.ghostModeBySessionId.set(client.sessionId, false);
    this.autoRoutes.delete(client.sessionId);
    this.mapDelivery.joined(client, options);
    client.send("map-edit-lock", { editorUsername: this.mapEditorUsername });
    client.send("ghost-mode-status", { sessionId: client.sessionId, enabled: false });
    client.send(SERVER_VERSION_EVENT, { version: APP_VERSION });
    void recordOfficeActivity(this.officeId, auth.username, "office.join");
    this.updateMeetingMembership();
    this.updatePrivateMembership();
    this.updateProximity();
    logServerEvent("realtime", "office.client.joined", { roomId: this.roomId, officeId: this.officeId, sessionId: client.sessionId, username: auth.username, clientCount: this.clients.length });
  }

  private prepareSessionDeparture(sessionId: string, player: PlayerState | undefined) {
    this.conversationActions?.removeSession(sessionId);
    this.privacy?.removeSession(sessionId,true);
    if (player) {
      player.presence = "away";
      if (shouldClearHandRaise(this.mediaZoneBySessionId.get(sessionId)?.id ?? "", "", false)) player.handRaised = false;
    }
    this.stopFollowing(sessionId, "stopped");
    for (const [followerSessionId, follow] of this.activeFollowsBySessionId) {
      if (follow.targetSessionId === sessionId) this.stopFollowing(followerSessionId, "target-left");
    }
  }

  private logSessionDrop(client: DropDiagnosticClient, code?: number) {
    logServerEvent("realtime", "office.client.dropped", { roomId: this.roomId, officeId: this.officeId, sessionId: client.sessionId, username: this.usernamesBySessionId.get(client.sessionId), code, clientCount: this.clients.length,
      messageCount: client._numMessagesLastSecond, messageCountResetsAtMs: client._messageCountResetsAt,
      lastMessageTimeMs: client._lastMessageTime, roomClockTimeMs: this.clock.currentTime, roomClockDeltaMs: this.clock.deltaTime,
      messageLimitPerSecond: this.maxMessagesPerSecond,
      rateLimitExceeded: (client._numMessagesLastSecond ?? INITIAL_MESSAGE_COUNT) > this.maxMessagesPerSecond });
  }

  onBeforeShutdown() {
    this.shuttingDown = true;
    super.onBeforeShutdown();
  }

  onDrop(client: DropDiagnosticClient, code?: number) {
    const player = this.state.players.get(client.sessionId);
    this.logSessionDrop(client, code);
    this.invalidateRouteIntent(client.sessionId);
    if (this.shuttingDown) return;
    const username = this.usernamesBySessionId.get(client.sessionId);
    if (!username || this.sessionSecurity.activeSession(username) !== client.sessionId) return;
    const reason = spotlightDepartureReason(code, "drop");
    if (reason === SECURITY_DEPARTURE_LABEL || !this.sessionSecurity.canReconnect(username, client.sessionId, { accountActive: true, officeMember: true, playerExists: !!player })) {
      this.revokeSpotlightSession(client.sessionId, reason);
      return;
    }
    // Voice and place are kept for a moment; without input the person stands still meanwhile.
    this.movementInputs.delete(client.sessionId);
    this.journeys.forget(client.sessionId);
    this.autoRoutes.delete(client.sessionId);
    this.connectionGrace.hold(client.sessionId, () => this.departAfterDrop(client.sessionId));
    const reconnection = this.allowReconnection(client, RECONNECTION_SEAT_TIMEOUT_SECONDS);
    trackReconnectionSeat(reconnection, this.sessionSecurity, username, { roomId: this.roomId, officeId: this.officeId, sessionId: client.sessionId });
  }

  /** The connection did not return in time: the seat stays reserved, but the person is away and out of voice. */
  private departAfterDrop(sessionId: string) {
    this.revokeSpotlightSession(sessionId, "drop");
    this.prepareSessionDeparture(sessionId, this.state.players.get(sessionId));
    this.proximityBySessionId.delete(sessionId);
    this.updateMeetingMembership();
    this.updatePrivateMembership();
    this.updateProximity();
  }

  async onReconnect(client: Client) {
    const username = this.usernamesBySessionId.get(client.sessionId);
    const access = await this.accessCheck.reconnect(client.sessionId, username, this.sessionSecurity.token(client.sessionId), joinQueries);
    if (access.error) logServerError("realtime", RECONNECT_ACCESS_FAILED_EVENT_LABEL, access.error, { officeId: this.officeId, sessionId: client.sessionId });
    const refusalCode = () => {
      const active = this.sessionSecurity.activeSession(username ?? "");
      return reconnectRefusalCode(access, active !== undefined && active !== client.sessionId);
    };
    if (!username || !this.sessionSecurity.canReconnect(username, client.sessionId, {
      ...access,
      playerExists: this.state.players.has(client.sessionId),
    })) {
      this.revokeSpotlightSession(client.sessionId, SECURITY_DEPARTURE_LABEL);
      this.connectionGrace.expireNow(client.sessionId);
      client.leave(refusalCode(), OFFICE_ACCESS_REVOKED_REASON);
      return;
    }
    // While the database does not answer, the status stays as the room knows it.
    const loading = access.unchecked ? undefined : this.availability?.load(username, access.officeRole === "maintainer");
    const profile = loading && await withinLimit(loading, RECONNECT_STATUS_LIMIT_MS).catch(() => undefined);
    if (this.sessionSecurity.isRevoked(client.sessionId) || this.sessionSecurity.activeSession(username) !== client.sessionId) {
      this.connectionGrace.expireNow(client.sessionId);
      client.leave(refusalCode(), OFFICE_ACCESS_REVOKED_REASON);
      return;
    }
    const player = this.state.players.get(client.sessionId);
    if (player) {
      player.isMaintainer = access.officeRole === "maintainer";
      this.officeRolesBySessionId.set(client.sessionId, access.officeRole!);
      if (profile) applyPlayerAvailability(player, profile);
      if (player.worldVersion !== this.worldVersion) {
        const spawn = findAccessibleSpawn(
          [...this.state.players.entries()]
            .filter(([sessionId]) => sessionId !== client.sessionId)
            .map(([, other]) => ({ x: other.x, z: other.z })),
          this.movementAccessWorld(client.sessionId,this.world),
        );
        if(!spawn){this.closeSession(client.sessionId,NO_PLACE_CLOSE_CODE,NO_PLACE_LABEL);return;}
        player.x = spawn.x;
        player.z = spawn.z;
        player.rotation = 0;
        player.worldVersion = this.worldVersion;
      }
      player.presence = "online";
    }
    this.connectionGrace.end(client.sessionId);
    this.movementInputs.set(client.sessionId, { x: 0, z: 0, sprint: false, receivedAt: performance.now() });
    this.autoRoutes.delete(client.sessionId);
    this.ghostModeBySessionId.delete(client.sessionId);
    this.officeMapRequestAt.delete(client.sessionId);
    this.ghostHintAtBySessionId.delete(client.sessionId);
    this.lastJumpAtBySessionId.delete(client.sessionId);
    this.broadcastGhostMode(client.sessionId, false);
    client.send("proximity", { sessionIds: [...(this.proximityBySessionId.get(client.sessionId) ?? [])] });
    this.updateMeetingMembership();
    this.updatePrivateMembership();
    this.updateProximity();
    logServerEvent("realtime", "office.client.reconnected", { roomId: this.roomId, officeId: this.officeId, sessionId: client.sessionId, username: this.usernamesBySessionId.get(client.sessionId), clientCount: this.clients.length });
  }

  onLeave(client: Client, code?: number) {
    const username = this.usernamesBySessionId.get(client.sessionId);
    this.connectionGrace.end(client.sessionId);
    this.meetingRecordingConsent?.disconnect(client.sessionId);
    logServerEvent("realtime", "office.client.left", { roomId: this.roomId, officeId: this.officeId, sessionId: client.sessionId, username, code, clientCount: this.clients.length });
    this.releaseMapEditLock(client.sessionId);
    this.broadcastGhostMode(client.sessionId, false);
    const player = this.state.players.get(client.sessionId);
    this.revokeSpotlightSession(client.sessionId, spotlightDepartureReason(code, "leave"));
    this.prepareSessionDeparture(client.sessionId, player);
    this.updateMeetingMembership();
    // A disconnect is also a room exit. Process it while the departing
    // session is still registered so the remaining room occupants get the
    // same presence cue as when someone walks out.
    this.updatePrivateMembership();
    this.updateProximity();
    this.state.players.delete(client.sessionId);
    this.playerSpatialInterest.sync(this.clients, this.state.players);
    this.playerSpatialInterest.removeObserver(client);
    this.refreshVehicleCollisionWorlds();
    this.activityRefreshAtBySessionId.delete(client.sessionId);
    this.ghostModeBySessionId.delete(client.sessionId);
    this.officeMapRequestAt.delete(client.sessionId);
    this.ghostHintAtBySessionId.delete(client.sessionId);
    this.lastBlasterShotAtBySessionId.delete(client.sessionId);
    this.waves.forget(client.sessionId);
    this.lastJumpAtBySessionId.delete(client.sessionId);
    if (username) void recordOfficeActivity(this.officeId, username, "office.leave");
    this.clearSessionState(client.sessionId);
    this.sessionSecurity.finish(username, client.sessionId);
    for (const nearby of this.proximityBySessionId.values()) nearby.delete(client.sessionId);
  }

  private clearSessionState(sessionId: string) {
    this.invalidateRouteIntent(sessionId);
    this.accessCheck.forget(sessionId);
    this.mapDelivery.left(sessionId);
    this.routeIntentRevisionBySessionId.delete(sessionId);
    this.lastRouteAccessSignatureBySessionId.delete(sessionId);
    this.journeys.forget(sessionId);
    this.seatOffers.forget(sessionId);
    this.routeWorkLimiter.forget(sessionId);
    this.teleportLimiter.forget(sessionId);
    this.conversationActions?.removeSession(sessionId);
    this.privacy?.removeSession(sessionId,false);
    this.deskTravel?.invalidate(sessionId);
    const collections = [
      this.usernamesBySessionId, this.officeRolesBySessionId, this.movementInputs,
      this.ghostModeBySessionId, this.ghostHintAtBySessionId, this.autoRoutes,
      this.proximityBySessionId, this.proximityGroups, this.meetingMembersBySessionId,
      this.privateZoneIdBySessionId, this.mediaZoneBySessionId, this.mediaIdentityBySessionId,
    ];
    for (const collection of collections) collection.delete(sessionId);
  }

  private revokeSpotlightSession(sessionId: string, reason: SpotlightDeparture, revokedSpotlights?: Set<Spotlight>) {
    const username = this.usernamesBySessionId.get(sessionId);
    if (!username) return;
    if (reason === SECURITY_DEPARTURE_LABEL ? !this.sessionSecurity.revoke(sessionId) : this.sessionSecurity.isRevoked(sessionId)) return;
    if (this.spotlight && revokedSpotlights?.has(this.spotlight)) return;
    if (this.spotlight) revokedSpotlights?.add(this.spotlight);
    void this.spotlight?.depart(username, reason).catch((error) => {
      logServerError("realtime", "spotlight.revoke.failed", error, { officeId: this.officeId });
    });
  }

  /** Who may be in each voice room at this moment, by the rules that issue its tickets. */
  static mediaAudiences(): Map<string, Set<string>> {
    const audiences = new Map<string, Set<string>>();
    const admit = (roomName: string | undefined, identity: string) => { if (roomName) audiences.set(roomName, (audiences.get(roomName) ?? new Set()).add(identity)); };
    for (const rooms of OfficeRoom.roomsByOffice.values()) for (const room of rooms) for (const [sessionId, username] of room.usernamesBySessionId) {
      const identity = room.mediaIdentityBySessionId.get(sessionId);
      if (!identity || room.sessionSecurity.isRevoked(sessionId) || room.sessionSecurity.activeSession(username) !== sessionId) continue;
      admit(room.spotlight?.grant(username, false)?.roomName, identity);
      const zoneId = room.mediaZoneBySessionId.get(sessionId)?.id;
      const groupId = room.proximityGroups.get(sessionId);
      if (zoneId) { if (room.privacy?.mayHear(sessionId, zoneId)) admit(room.privacy.descriptor(zoneId).roomName, identity); }
      else if (groupId) admit(proximityRoomName(room.officeId, groupId), identity);
    }
    return audiences;
  }

  static getSpotlight(officeId: string, username: string, identity: string) {
    const rooms = [...(OfficeRoom.roomsByOffice.get(officeId) ?? [])];
    return rooms.find((room) =>
      [...room.usernamesBySessionId].some(
        ([sessionId, user]) => user === username && !room.sessionSecurity.isRevoked(sessionId) &&
          room.sessionSecurity.activeSession(user) === sessionId && room.mediaIdentityBySessionId.get(sessionId) === identity,
      ),
    )?.spotlight;
  }

  onDispose() {
    officeRooms.closed(this);
    this.connectionGrace.clear();
    this.accessCheck.stop();
    this.meetingRecordingConsent?.dispose();
    OfficeRoom.routeSearchPool?.removeSnapshot(this.roomId);
    for (const sessionId of this.routeIntentRevisionBySessionId.keys()) this.invalidateRouteIntent(sessionId);
    this.routeIntentRevisionBySessionId.clear();
    void this.privacy?.dispose({ keepVoice: this.shuttingDown });
    this.conversationActions?.dispose();
    this.deskTravel?.invalidateAll();
    this.disposeAvailability?.();
    const rooms = OfficeRoom.roomsByOffice.get(this.officeId);
    const lastRoom = rooms?.size === 1 && rooms.has(this);
    const peers = [...(rooms ?? [])].filter(room => room !== this).map(room => room.sessionSecurity);
    const departingUsernames = disposedRoomSpotlightUsernames(this.usernamesBySessionId.values(), peers, lastRoom ? undefined : this.spotlight?.snapshot().usernames ?? []);
    if (this.sessionSecurity.close() && (lastRoom || departingUsernames.length > 0)) {
      void this.spotlight?.departSecurity(departingUsernames).catch((error) =>
        logServerError("realtime", SPOTLIGHT_CLOSE_FAILED_EVENT_LABEL, error, { officeId: this.officeId }));
    }
    unregisterSocialMessages(this, this.officeId, false);
    logServerEvent("realtime", "office.room.disposed", { roomId: this.roomId, officeId: this.officeId, remainingClients: this.clients.length });
    rooms?.delete(this);
    if (rooms?.size === 0) OfficeRoom.roomsByOffice.delete(this.officeId);
    if (OfficeRoom.roomsByOffice.size === 0 && OfficeRoom.routeSearchPool) {
      const pool = OfficeRoom.routeSearchPool;
      OfficeRoom.routeSearchPool = undefined;
      void pool.dispose();
    }
  }

  private releaseMapEditLock(sessionId: string) {
    if (this.mapEditorSessionId !== sessionId) return;
    this.mapEditorSessionId = null;
    this.mapEditorUsername = null;
    this.broadcast("map-edit-lock", { editorUsername: null });
  }

  private sessionsOf(username: string) {
    return [...this.usernamesBySessionId].filter(([, member]) => member === username).map(([sessionId]) => sessionId);
  }

  /** The current session of everybody inside, with the sign-in that opened it. */
  private peopleWithAccess(): PersonInside[] {
    return [...this.usernamesBySessionId].flatMap(([sessionId, username]) => {
      const token = this.sessionSecurity.token(sessionId), role = this.officeRolesBySessionId.get(sessionId);
      return token && role && this.sessionSecurity.activeSession(username) === sessionId ? [{ sessionId, username, token, role }] : [];
    });
  }

  /** Ends a session for good: no seat is held and no media stays open. Returns whether somebody was connected. */
  private closeSession(sessionId: string, code: number, reason: string, revokedSpotlights?: Set<Spotlight>) {
    this.revokeSpotlightSession(sessionId, SECURITY_DEPARTURE_LABEL, revokedSpotlights);
    this.connectionGrace.expireNow(sessionId);
    this.invalidateRouteIntent(sessionId);
    const client = this.clients.find((candidate) => candidate.sessionId === sessionId);
    client?.leave(code, reason);
    return client !== undefined;
  }

  /** One read at a time for each person, and one more for calls in between, so an older answer never wins. */
  private readonly recheckPerson = coalescedByKey((username: string) => recheckMember({
    officeId: this.officeId,
    sessions: name => this.sessionsOf(name),
    token: sessionId => this.sessionSecurity.token(sessionId),
    role: sessionId => this.officeRolesBySessionId.get(sessionId),
    setRole: (sessionId, role) => this.changeOfficeRole(sessionId, role),
    close: (sessionId, code, reason) => { this.closeSession(sessionId, code, reason); },
  }, username, joinQueries));

  private changeOfficeRole(sessionId: string, role: string) {
    this.officeRolesBySessionId.set(sessionId, role);
    const player = this.state.players.get(sessionId);
    if (player) player.isMaintainer = role === "maintainer";
    if (!mayEditMap(role)) this.releaseMapEditLock(sessionId);
    this.clients.find(client => client.sessionId === sessionId)?.send(OFFICE_ROLE_EVENT, { role });
  }

  /** Reads sign-in and role of a connected person again, in one office or in all. */
  static async recheckMember(username: string, officeId?: string) {
    await Promise.all(OfficeRoom.roomsOf(officeId).map(room => room.recheckPerson(username)));
  }
  private static roomsOf(officeId?: string) { return officeId ? [...OfficeRoom.roomsByOffice.get(officeId) ?? []] : [...OfficeRoom.roomsByOffice.values()].flatMap(entry => [...entry]); }

  static async tellAboutBookings(username: string, officeId?: string) {
    for (const room of OfficeRoom.roomsOf(officeId)) for (const client of room.clients) if (room.usernamesBySessionId.get(client.sessionId) === username) client.send(BOOKING_NOTICES_EVENT, {});
  }

  static broadcastPlatformFeatures(flags: { mapEditing: boolean; propEditing: boolean }) {
    for (const rooms of OfficeRoom.roomsByOffice.values()) {
      for (const room of rooms) room.broadcast("platform-features", flags);
    }
  }

  /** For a caller that has revoked every sign-in of the account. The page tries again, is refused and asks for the sign-in. */
  static kickAccountFromAllOffices(username: string) {
    const revokedSpotlights = new Set<Spotlight>();
    let kickedClientCount = 0;
    for (const rooms of OfficeRoom.roomsByOffice.values()) {
      for (const room of rooms) kickedClientCount += room.sessionsOf(username)
        .filter(sessionId => room.closeSession(sessionId, SIGN_IN_CHANGED_CLOSE_CODE, SIGN_IN_ENDED_REASON, revokedSpotlights)).length;
    }
    return kickedClientCount;
  }

  static connectedPeople() { return OfficeRoom.roomsOf().reduce((sum, room) => sum + room.clients.length, 0); }

  static peopleInside(officeId: string) {
    return namesInside([...OfficeRoom.roomsByOffice.get(officeId) ?? []].flatMap(room => [...room.state.players.values()]));
  }

  static closeOffice(officeId: string) {
    const spotlights = new Set<Spotlight>();
    for (const room of OfficeRoom.roomsByOffice.get(officeId) ?? []) {
      if (room.sessionSecurity.close() && room.spotlight) spotlights.add(room.spotlight);
      for (const client of room.clients) room.invalidateRouteIntent(client.sessionId);
      for (const client of [...room.clients]) client.leave(OFFICE_DELETED_CLOSE_CODE, OFFICE_DELETED_REASON_LABEL);
    }
    for (const spotlight of spotlights) {
      void spotlight.close().catch((error) => logServerError("realtime", SPOTLIGHT_CLOSE_FAILED_EVENT_LABEL, error, { officeId }));
    }
  }

  static deskAssignmentAppliedVersion(officeId: string): number | null {
    const rooms = [...(OfficeRoom.roomsByOffice.get(officeId) ?? [])];
    return rooms.length ? Math.min(...rooms.map(room => room.desksVersion)) : null;
  }

  static async prepareDeskAssignment(fence: DeskAssignmentFence) {
    const rooms = OfficeRoom.roomsByOffice.get(fence.officeId) ?? new Set<OfficeRoom>();
    if ([...rooms].some(room => room.desksVersion > fence.expectedConfigVersion))
      throw new DeskAssignmentError("conflict", DESK_ASSIGNMENT_MAP_CHANGED_LABEL);
    const operation = deskAssignmentFences.prepare(fence);
    const preparations = [...rooms].map(room => {
      room.refreshPrivateAccess();
      const preparation = room.privacy?.prepareAssignment(operation) ?? Promise.resolve(true);
      room.refreshConversations();
      return preparation;
    });
    if (!(await Promise.all(preparations)).every(Boolean))
      throw new DeskAssignmentError("unavailable", DESK_ASSIGNMENT_MEDIA_UNAVAILABLE_LABEL);
  }

  static rollbackDeskAssignment(fence: DeskAssignmentFence) {
    if (!deskAssignmentFences.rollback(fence)) return;
    for (const room of OfficeRoom.roomsByOffice.get(fence.officeId) ?? []) {
      room.privacy?.releaseAssignment(fence.operationId);
      room.refreshConversations();
    }
  }

  /** Saves arrive in bursts; collapse them to one in-flight read plus one trailing read per office. */
  private static readonly refreshOfficeMap = coalescedByKey(async (officeId: string) => {
    const projection = await readOfficeMapProjection(database, officeId);
    for (const room of OfficeRoom.roomsByOffice.get(officeId) ?? []) room.applyMapConfig(projection.config, projection.configVersion, projection.desksVersion);
    deskAssignmentFences.applied(officeId, projection.desksVersion);
  });

  static standingPeople(officeId: string) {
    return [...OfficeRoom.roomsByOffice.get(officeId) ?? []].flatMap(room => standingPeople(room.state.players, id => room.ghostModeBySessionId.get(id) === true));
  }

  static updateMap(officeId: string) {
    return OfficeRoom.refreshOfficeMap(officeId);
  }

  static updateDeskZone(officeId: string, update: { id: string; name: string; ownerUsername: string | null }) {
    const rooms = OfficeRoom.roomsByOffice.get(officeId) ?? new Set<OfficeRoom>();
    for (const room of rooms) room.applyDeskZoneUpdate(update);
    logServerEvent("realtime", "office.desk-zone.updated", { officeId, zoneId: update.id, ownerUsername: update.ownerUsername, roomCount: rooms.size });
  }

  private applyDeskZoneUpdate(update: { id: string; name: string; ownerUsername: string | null }) {
    const zone = this.mapLayout.zones.find((entry) => entry.id === update.id && entry.kind === "private");
    if (!zone) return;
    const nextZone: RoomLayoutZone = { ...zone, name: update.name };
    if (update.ownerUsername) nextZone.ownerUsername = update.ownerUsername;
    else delete nextZone.ownerUsername;
    this.mapLayout = { ...this.mapLayout, zones: this.mapLayout.zones.map((entry) => entry.id === update.id ? nextZone : entry) };
    const config = typeof this.mapConfig === "object" && this.mapConfig !== null && "layout" in this.mapConfig
      ? this.mapConfig as { version?: number; layout?: RoomLayout }
      : { version: 1, layout: this.mapLayout };
    this.mapConfig = { ...config, layout: this.mapLayout };
    for (const [sessionId, currentZone] of this.mediaZoneBySessionId) {
      if (currentZone.id !== update.id) continue;
      this.mediaZoneBySessionId.set(sessionId, nextZone);
      const client = this.clients.find((entry) => entry.sessionId === sessionId);
      if (client) this.sendMediaZone(client, sessionId);
    }
    this.privacy?.mapChanged(this.privateFrame());
    this.broadcast("desk-zone-updated", { zoneId: update.id, name: update.name, ownerUsername: update.ownerUsername });
  }

  private readonly officeMapRequestAt = new Map<string, number>();
  /** Counts this room's map broadcasts. Clients order props patches by it, because a props-only save leaves the map configVersion unchanged. */
  private mapRevision = 0;

  private officeMapMessage() {
    return { config: this.mapConfig, configVersion: this.mapConfigVersion, desksVersion: this.desksVersion, revision: this.mapRevision };
  }
  private readonly mapDelivery = new OfficeMapDelivery(() => this.officeMapMessage());

  /** The map for the person whose sign-in is inside this office now, or null. */
  static mapForPersonInside(officeId: string, token: string) {
    const inside = (room: OfficeRoom) => room.peopleWithAccess().some(person => person.token === token && !room.sessionSecurity.isRevoked(person.sessionId));
    return [...OfficeRoom.roomsByOffice.get(officeId) ?? []].find(inside)?.mapDelivery.read() ?? null;
  }

  private applyMapConfig(config: unknown, configVersion = this.mapConfigVersion, desksVersion = Math.max(configVersion, this.desksVersion)) {
    if (configVersion < this.mapConfigVersion || desksVersion < this.desksVersion) return;
    const previousConfig = this.mapConfig;
    const nextLayout = this.parseMapLayout(config);
    const impact = classifyMapChange(this.mapLayout, nextLayout);
    const { worldGeometryChanged, navigationChanged, seatsChanged } = impact;
    this.mapConfigVersion = configVersion;
    this.desksVersion = desksVersion;
    // A moved decoration must not cancel everyone's walks; only changes that can
    // invalidate a route, seat or desk walk do.
    if (navigationChanged) {
      this.invalidateRouteSearchRoom();
      this.navigationGeometryRevision += 1;
      this.collisionRevision += 1;
    }
    if (navigationChanged) this.deskTravel?.invalidateAll({ status: "cancelled", message: DESK_MAP_CHANGED_LABEL });
    realtimeRuntimeMetrics.increment("mapApplies");
    const affectedOwners = affectedDeskOwners(this.mapLayout, nextLayout);
    this.mapConfig = config;
    this.mapLayout = nextLayout;
    if (seatsChanged) {
      this.seatIndex = new RoomSeatIndex(nextLayout.props);
      this.seatOffers.seatsChanged();
    }
    this.privacy?.mapChanged(this.privateFrame());
    const assignment = deskAssignmentFences.current(this.officeId);
    if (assignment && desksVersion >= assignment.newConfigVersion) this.privacy?.releaseAssignment(assignment.operationId);
    if (navigationChanged) this.endChangedDeskJourneys();
    this.refreshVehicleCollisionWorlds();
    let detachedVehicles = false;
    for (const [sessionId, player] of this.state.players) {
      if (!player.vehiclePropId) continue;
      const mappedVehicleId = this.vehicleCollisionIndex.vehicleIdForProp(player.vehiclePropId);
      if (mappedVehicleId && (!player.vehicleId || mappedVehicleId === player.vehicleId)) continue;
      if (player.vehicleId) this.clients.find(client => client.sessionId === sessionId)?.send("vehicle-exited", {});
      player.vehicleId = "";
      player.vehicleMode = "";
      player.vehiclePropId = "";
      player.vehiclePropX = player.x;
      player.vehiclePropZ = player.z;
      player.vehiclePropRotation = player.rotation;
      detachedVehicles = true;
    }
    if (detachedVehicles) this.refreshVehicleCollisionWorlds();
    if (worldGeometryChanged) this.worldVersion += 1;
    this.lockedZoneIds = new Set([...this.lockedZoneIds].filter((id) => this.mapLayout.zones.some((zone) => zone.id === id)));
    let relocatedPlayers = 0, heightAt: GroundHeight | undefined;
    for (const [sessionId, player] of this.state.players) {
      if (worldGeometryChanged) player.worldVersion = this.worldVersion;
      if (player.sittingPropId && !this.seatIndex.has(player.sittingPropId)) player.sittingPropId = "";
      const passesThrough = this.ghostModeBySessionId.get(sessionId) === true;
      if (worldGeometryChanged && !passesThrough && !isPositionWalkable(player, this.worldForVehicle(player))) {
        relocatedPlayers += 1;
        // Step aside to the nearest free spot before falling back to a spawn point.
        if (this.shutIn.free(sessionId, player, "placed")) continue;
        const { others, world } = this.freePlaceSearch(sessionId, player);
        const spawn = findAccessibleSpawn(others, world);
        if(!spawn){player.presence="away";this.closeSession(sessionId,NO_PLACE_CLOSE_CODE,NO_PLACE_LABEL);continue;}
        player.x = spawn.x;
        player.z = spawn.z;
      }
    }
    if (worldGeometryChanged) this.shutIn.mapChanged();
    logServerEvent("realtime", "office.map.applied", { roomId: this.roomId, officeId: this.officeId, worldGeometryChanged, navigationChanged, seatsChanged, changedPropCount: impact.changedPropIds.length, worldVersion: this.worldVersion, playerCount: this.state.players.size, relocatedPlayers });
    // A props-only save reaches every player as a small patch; anything else (or a
    // client that fell behind) gets the full map.
    // Building the patch is an optimization; it must never stop the map from reaching players.
    let patch: ReturnType<typeof buildMapPropsPatch> = null;
    const baseRevision = this.mapRevision;
    this.mapRevision += 1;
    try { patch = buildMapPropsPatch(previousConfig, config, baseRevision, this.mapRevision, this.mapConfigVersion); } catch { patch = null; }
    if (patch) realtimeRuntimeMetrics.increment("mapPropsPatches");
    this.mapDelivery.changed(this.clients, (event, payload, options) => this.broadcast(event, payload, options as never), patch);
    this.updatePrivateMembership();
    this.updateProximity();
    sendDeskAssignmentNotices(this.clients, this.usernamesBySessionId, affectedOwners, this.officeId, this.desksVersion);
  }

  /** Keep collision footprints aligned with movable vehicle props in the scene. */
  private refreshVehicleCollisionWorlds() {
    if (this.steppingMovement) {
      this.vehicleCollisionRefreshPending = true;
      return;
    }
    const movedProps = new Map<string, { x: number; z: number; rotation: number }>();
    for (const player of this.state.players.values()) {
      if (!player.vehiclePropId) continue;
      movedProps.set(player.vehiclePropId, {
        x: player.vehiclePropX,
        z: player.vehiclePropZ,
        rotation: player.vehiclePropRotation,
      });
    }

    const previousWorld = this.world;
    this.world = this.vehicleCollisionIndex.update(this.mapConfig, this.mapLayout, this.collisionRevision, movedProps);
    if (previousWorld !== this.world) {
      this.dynamicCollisionRevision += 1;
    }
    this.vehicleCollisionRefreshPending = false;
  }

  private worldForVehicle(player: InstanceType<typeof PlayerState>, world = this.world): WorldConfig {
    return player.vehicleId && player.vehiclePropId
      ? { ...world, excludedVehiclePropId: player.vehiclePropId }
      : world;
  }

  private navigationIntent(sessionId: string) {
    this.invalidateRouteIntent(sessionId);
    this.conversationActions?.navigationIntent(sessionId);
  }

  private invalidateRouteIntent(sessionId: string) {
    this.routeIntentRevisionBySessionId.set(sessionId, ++this.routeIntentSequence);
    OfficeRoom.routeSearchPool?.cancelSession(this.roomId, sessionId);
  }

  private invalidateRouteSearchRoom(staticGeometryChanged = true) {
    OfficeRoom.routeSearchPool?.cancelRoom(this.roomId);
    if (staticGeometryChanged) this.routeSnapshotRevision = -1;
    for (const sessionId of this.state.players.keys()) this.invalidateRouteIntent(sessionId);
    this.journeys.mapChanged();
  }

  private async searchRoute(start: Position, destination: Position, sessionId: string, world: WorldConfig, priority: RouteSearchRequest["priority"]) {
    const result = await this.submitRouteSearch({ start, sessionId, world, priority, journey: { goal: { kind: "place", at: destination }, taken: [], occupiedSeatIds: [] } });
    return result?.points ?? null;
  }

  private async submitRouteSearch(input: {
    start: Position; sessionId: string; world: WorldConfig;
    priority: RouteSearchRequest["priority"]; journey: RouteSearchRequest["journey"];
  }): Promise<RouteSearchResult | null> {
    const pool = OfficeRoom.sharedRouteSearchPool();
    const revision = this.navigationGeometryRevision;
    const snapshot = { roomId: this.roomId, revision, world: this.world, seatLayout: { props: this.mapLayout.props, zones: this.mapLayout.zones } };
    if (this.routeSnapshotRevision !== revision) {
      if (!pool.setSnapshot(snapshot)) return null;
      this.routeSnapshotRevision = revision;
    }
    const requestId = `${this.roomId}:${input.sessionId}:${++this.routeSearchSequence}`;
    const request = {
      roomId: this.roomId,
      sessionId: input.sessionId,
      requestId,
      revision,
      start: input.start,
      priority: input.priority,
      journey: input.journey,
      dynamicCollisionGrid: input.world.dynamicCollisionGrid,
      excludedVehiclePropId: input.world.excludedVehiclePropId,
      playerRadius: input.world.playerRadius,
      accessBlockers: input.world.accessOverlay,
    } as const;
    let submitted = pool.submit(request);
    // The bounded process cache may evict a quiet room while this OfficeRoom
    // remains alive. Refresh only on that explicit miss, not on every search.
    if (submitted.admission.status === "busy" && submitted.admission.reason === "stale-snapshot") {
      if (!pool.setSnapshot(snapshot)) return null;
      this.routeSnapshotRevision = revision;
      submitted = pool.submit(request);
    }
    if (submitted.admission.status !== "queued") return null;
    return await submitted.result;
  }

  /** Two people who agreed to meet get an empty meeting room to themselves until they have been there. */
  private lockForMeeting(zoneId: string, sessionIds: readonly string[]) {
    if (!this.privacy) throw new Error("Meeting room access is unavailable.");
    this.privacy.access.lockForMeeting(zoneId, sessionIds, Date.now());
    this.lockedZoneIds = this.privacy.lockedIds();
    this.navigationGeometryRevision += 1;
    this.invalidateRouteSearchRoom();
    this.broadcast("zone-locks", { zoneIds: [...this.lockedZoneIds] });
  }

  private initializeConversationActions() {
    if (!this.conversations) return;
    this.conversationActions = new ConversationActions(this.officeId,this,{players:this.state.players,security:this.sessionSecurity,conversations:this.conversations,
      editingSessionId:()=>this.mapEditorSessionId,
      place: () => ({ zones: this.mapLayout.zones, lockedZoneIds: this.privacy?.lockedIds() ?? this.lockedZoneIds, mayEnter: (sessionId, zoneId) => this.canEnterMediaZone(sessionId, zoneId) }),
      walk: (sessionId, aim, options) => this.travel(sessionId, aim, options),
      canReachRoom: (sessionIds, zoneId) => this.journeys.canReachRoom(sessionIds, zoneId),
      lockForMeeting: (zoneId, sessionIds) => this.lockForMeeting(zoneId, sessionIds),
      send:(id,event,payload)=>{this.clients.find(client=>client.sessionId===id)?.send(event,payload);},broadcast:(event,payload)=>this.broadcast(event,payload)});
  }

  private privateFrame() { return privateAccessFrame(this.mapLayout.zones,this.state.players,this.sessionSecurity,this.mediaZoneBySessionId); }

  private routeAccessSignature(sessionId: string) {
    const locks = this.privacy?.lockedIds() ?? this.lockedZoneIds;
    return this.mapLayout.zones
      .filter(zone => hasVoiceRoom(zone) && locks.has(zone.id) && !this.canEnterMediaZone(sessionId, zone.id))
      .map(zone => zone.id)
      .sort()
      .join("|");
  }

  private invalidateChangedRouteAccess() {
    for (const sessionId of this.state.players.keys()) {
      const next = this.routeAccessSignature(sessionId);
      const previous = this.lastRouteAccessSignatureBySessionId.get(sessionId);
      if (previous !== undefined && previous !== next) this.invalidateRouteIntent(sessionId);
      this.lastRouteAccessSignatureBySessionId.set(sessionId, next);
    }
  }

  private routeSessionIsActive(sessionId: string, player: InstanceType<typeof PlayerState>) {
    return !player.username || (!this.sessionSecurity.isRevoked(sessionId) && this.sessionSecurity.activeSession(player.username) === sessionId);
  }

  private movementAccessWorld(sessionId:string,world:WorldConfig) {
    const locks=this.privacy?.lockedIds()??this.lockedZoneIds;
    return restrictedZoneWorld(world,this.mapLayout.zones.filter(zone=>hasVoiceRoom(zone)&&locks.has(zone.id)&&!this.canEnterMediaZone(sessionId,zone.id)));
  }

  private canEnterMediaZone(sessionId:string,zoneId:string) {
    const locked=this.privacy?this.privacy.isLocked(zoneId):this.lockedZoneIds.has(zoneId);
    return !locked||(this.privacy?.canEnter(sessionId,zoneId)??false);
  }

  private reconcilingPrivateAccess = false;
  private refreshPrivateAccess() {
    if(!this.privacy)return;
    this.reconcilingPrivateAccess = true;
    try { this.privacy.reconcile(this.privateFrame()); }
    finally { this.reconcilingPrivateAccess = false; }
    this.invalidateChangedRouteAccess();
    const locks=this.privacy.lockedIds();
    if(!sameSet(locks,this.lockedZoneIds)){this.invalidateRouteSearchRoom();this.lockedZoneIds=locks;this.navigationGeometryRevision+=1;this.broadcast("zone-locks",{zoneIds:[...locks]});}
    deliverPrivateAccessEvents(this,this.privacy.drainEvents());
  }

  private refreshConversations() {
    if (!this.conversations) return;
    this.refreshPrivateAccess();
    const members: SpatialConversationMember[] = [];
    for (const [sessionId, player] of this.state.players) {
      if (player.presence !== "online" || this.sessionSecurity.isRevoked(sessionId) || this.sessionSecurity.activeSession(player.username) !== sessionId) continue;
      const mediaIdentity = this.mediaIdentityBySessionId.get(sessionId);
      const zone = this.mediaZoneBySessionId.get(sessionId);
      if(zone && this.privacy && !this.privacy.mayHear(sessionId,zone.id))continue;
      const descriptor=zone?this.privacy?.descriptor(zone.id):undefined;
      const targetId = zone?.id ?? this.proximityGroups.get(sessionId);
      if (!targetId || !mediaIdentity) continue;
      members.push({ id: player.username, sessionId, username: player.username, displayName: player.displayName || player.username,
        characterId: player.characterId || DEFAULT_CHARACTER_ID, mediaIdentity, mediaTarget:descriptor?{id:zone!.id,generation:descriptor.generation,available:descriptor.available}:undefined,admissionLeaseId:zone?this.privacy?.admissionLeaseId(sessionId,zone.id):undefined, kind: zone?.kind === "meeting" ? "meeting" : zone ? "private" : "proximity", targetId });
    }
    const changed = this.conversations.reconcile(members);
    if (changed) for (const client of this.clients) client.send(CONVERSATION_SNAPSHOT_EVENT, this.conversations.snapshot(client.sessionId));
    this.conversationActions?.refresh(changed);
  }

  static async getConversationMediaGrant(officeId:string,username:string,identity:string):Promise<{snapshot:ConversationSnapshot;descriptor:ZoneMediaDescriptor|null}|null> {
    for(const room of OfficeRoom.roomsByOffice.get(officeId)??[]){
      const sessionId=room.sessionSecurity.activeSession(username);
      if(!sessionId||room.sessionSecurity.isRevoked(sessionId)||room.mediaIdentityBySessionId.get(sessionId)!==identity)continue;
      room.refreshConversations();
      const zoneId=room.mediaZoneBySessionId.get(sessionId)?.id;
      if(zoneId&&!(await room.privacy?.authorizeMedia(sessionId)))return null;
      room.refreshConversations();
      const snapshot=room.conversations?.snapshot(sessionId);
      if(!snapshot?.conversation||room.sessionSecurity.isRevoked(sessionId)||room.sessionSecurity.activeSession(username)!==sessionId)return null;
      return {snapshot,descriptor:zoneId?room.privacy?.descriptor(zoneId)??null:null};
    }
    return null;
  }

  static getConversationSnapshot(officeId: string, username: string, identity: string): ConversationSnapshot | null {
    for (const room of OfficeRoom.roomsByOffice.get(officeId) ?? []) {
      const sessionId = room.sessionSecurity.activeSession(username);
      if (!sessionId || room.sessionSecurity.isRevoked(sessionId) || room.mediaIdentityBySessionId.get(sessionId) !== identity) continue;
      room.refreshConversations();
      const snapshot = room.conversations?.snapshot(sessionId);
      if (snapshot?.conversation) return snapshot;
    }
    return null;
  }

  private updateMeetingMembership() {
    this.updatePrivateMembership();
  }

  static isMeetingMember(officeId: string, username: string, identity: string, roomKey = "lobby") {
    for (const room of OfficeRoom.roomsByOffice.get(officeId) ?? []) {
      for (const [sessionId, memberUsername] of room.usernamesBySessionId) {
        if (memberUsername === username && room.mediaIdentityBySessionId.get(sessionId) === identity && room.meetingMembersBySessionId.has(sessionId) && (!room.privacy || room.privacy.mayHear(sessionId,room.mediaZoneBySessionId.get(sessionId)?.id??"")) && (room.mediaZoneBySessionId.get(sessionId)?.id === roomKey) && !room.sessionSecurity.isRevoked(sessionId) && room.sessionSecurity.activeSession(username) === sessionId) return true;
      }
    }
    return false;
  }

  static getProximityGroupId(officeId: string, username: string, identity: string) {
    for (const room of OfficeRoom.roomsByOffice.get(officeId) ?? []) {
      for (const [sessionId, memberUsername] of room.usernamesBySessionId) {
        if (memberUsername === username && room.mediaIdentityBySessionId.get(sessionId) === identity) {
          const groupId = room.proximityGroups.get(sessionId);
          if (groupId) return groupId;
        }
      }
    }
    return null;
  }

  static getPrivateVoiceZoneId(officeId: string, username: string, identity: string) {
    for (const room of OfficeRoom.roomsByOffice.get(officeId) ?? []) {
      for (const [sessionId, memberUsername] of room.usernamesBySessionId) {
        if (memberUsername === username && room.mediaIdentityBySessionId.get(sessionId) === identity) {
          const id=room.privateZoneIdBySessionId.get(sessionId);return id&&(!room.privacy||room.privacy.mayHear(sessionId,id))?id:null;
        }
      }
    }
    return null;
  }

  static async getVoiceRoomForModeration(officeId: string, actorUsername: string, actorIdentity: string, targetUsername?: string) {
    const grant = await OfficeRoom.getConversationMediaGrant(officeId, actorUsername, actorIdentity);
    const conversation = grant?.snapshot.conversation;
    if (!grant || !conversation || conversation.mediaTarget.available === false) return null;
    const participantIdentities = conversation.members
      .filter(member => !targetUsername || member.username === targetUsername && member.mediaIdentity !== actorIdentity)
      .map(member => member.mediaIdentity);
    return { kind: conversation.kind, id: conversation.mediaTarget.id,
      roomName: grant.descriptor?.roomName ?? proximityRoomName(officeId, conversation.mediaTarget.id), participantIdentities };
  }

  private updatePrivateMembership() {
    const roomTransitions: MediaZoneTransition[] = [];
    for (const [sessionId, player] of this.state.players) {
      roomTransitions.push(...this.updatePlayerMediaZone(sessionId, player));
    }
    for (const transition of roomTransitions) this.notifyMediaZoneTransition(transition);

  }

  private updatePlayerMediaZone(sessionId: string, player: PlayerState): MediaZoneTransition[] {
    const previous = this.mediaZoneBySessionId.get(sessionId) ?? null;
    const current = player.presence === "online" ? zoneAtWithExitMargin({ x: player.x, z: player.z }, this.mapLayout.zones, previous?.id) : null;
    if (previous?.id === current?.id) return [];
    if (shouldClearHandRaise(previous?.id ?? "", current?.id ?? "", player.presence === "online")) player.handRaised = false;
    const transitions: MediaZoneTransition[] = [];
    if (previous) {
      transitions.push({ sessionId, zone: previous, direction: "exit" });
      this.exitMediaZone(sessionId, previous);
    }
    this.meetingMembersBySessionId.delete(sessionId);
    this.privateZoneIdBySessionId.delete(sessionId);
    if (current) {
      transitions.push({ sessionId, zone: current, direction: "enter" });
      this.mediaZoneBySessionId.set(sessionId, current);
      if (current.kind === "meeting") this.meetingMembersBySessionId.add(sessionId);
      else this.privateZoneIdBySessionId.set(sessionId, current.id);
      this.recordMediaZoneActivity(sessionId, current, "enter");
    } else this.mediaZoneBySessionId.delete(sessionId);
    if (previous?.kind === "meeting") this.meetingRecordingConsent?.left(sessionId, previous.id);
    if (current?.kind === "meeting") this.meetingRecordingConsent?.arrived(sessionId, current.id, player.displayName);
    const client = this.clients.find((entry) => entry.sessionId === sessionId);
    if (client) this.sendMediaZone(client, sessionId);
    return transitions;
  }

  private handleMeetingRecordingControl(client: Client, payload: unknown) {
    if (!isMeetingRecordingMessage(payload)) return;
    if (payload.action === "status") { this.meetingRecordingConsent?.report(client.sessionId, payload.zoneId, payload.requestId); return; }
    const zone = this.mediaZoneBySessionId.get(client.sessionId);
    if (!zone || zone.kind !== "meeting" || zone.id !== payload.zoneId || !this.meetingMembersBySessionId.has(client.sessionId)) {
      client.send("meeting-recording-state", { zoneId: payload.zoneId, requestId: payload.requestId, status: "error", message: "Join the meeting room before recording." });
      return;
    }
    const coordinator = this.meetingRecordingConsent;
    if (!coordinator) return;
    let accepted = false;
    if (payload.action === "request") accepted = coordinator.request(client.sessionId, payload.zoneId, payload.requestId);
    else if (payload.action === "consent") accepted = coordinator.consent(client.sessionId, payload.zoneId, payload.requestId, payload.accepted!);
    else if (payload.action === "started") accepted = coordinator.started(client.sessionId, payload.zoneId, payload.requestId);
    else accepted = coordinator.stop(client.sessionId, payload.zoneId, payload.requestId);
    if (!accepted) client.send("meeting-recording-state", { zoneId: payload.zoneId, requestId: payload.requestId, status: "error", message: "This recording request is no longer available." });
  }

  private exitMediaZone(sessionId: string, zone: RoomLayoutZone) {
    this.recordMediaZoneActivity(sessionId, zone, "exit");
  }

  private recordMediaZoneActivity(sessionId: string, zone: RoomLayoutZone, direction: "enter" | "exit") {
    const username = this.usernamesBySessionId.get(sessionId);
    if (!username) return;
    const activityType = zone.kind === "meeting"
      ? direction === "enter" ? "meeting.enter" : "meeting.leave"
      : direction === "enter" ? "private.enter" : "private.leave";
    void recordOfficeActivity(this.officeId, username, activityType, zone.name);
  }

  private notifyMediaZoneTransition(transition: MediaZoneTransition) {
    // Notify after membership updates. Entrants hear their own arrival too.
    if (transition.direction === "enter") {
      this.clients.find((client) => client.sessionId === transition.sessionId)?.send("room-presence", {
        direction: "enter",
        displayName: this.state.players.get(transition.sessionId)?.displayName ?? "Someone",
        zoneId: transition.zone.id,
      });
    }
    for (const [occupantSessionId, occupantZone] of this.mediaZoneBySessionId) {
      if (occupantSessionId === transition.sessionId || occupantZone.id !== transition.zone.id) continue;
      this.clients.find((client) => client.sessionId === occupantSessionId)?.send("room-presence", {
        direction: transition.direction,
        displayName: this.state.players.get(transition.sessionId)?.displayName ?? "Someone",
        zoneId: transition.zone.id,
      });
    }
  }

  private sendMediaZone(client: Client, sessionId: string) {
    const zone = this.mediaZoneBySessionId.get(sessionId);
    client.send("media-zone", zone ? { zoneId: zone.id, kind: zone.kind, name: zone.name, locked: this.lockedZoneIds.has(zone.id) } : { zoneId: null, kind: "public", name: "Public", locked: false });
  }

  private updateProximity() {
    const online = [...this.state.players.entries()].filter(([sessionId, player]) => player.presence === "online" && !this.meetingMembersBySessionId.has(sessionId) && !this.privateZoneIdBySessionId.has(sessionId));
    const { neighbors: next, candidatePairCount, possiblePairCount } = proximityNeighbors(online, this.proximityBySessionId, this.world.proximityRadius);
    realtimeRuntimeMetrics.increment("proximityPairChecks", candidatePairCount);
    realtimeRuntimeMetrics.increment("proximityPossiblePairs", possiblePairCount);
    for (const [sessionId, nearby] of next) {
      const previous = this.proximityBySessionId.get(sessionId) ?? new Set<string>();
      if (!sameSet(previous, nearby)) {
        this.clients.find((client) => client.sessionId === sessionId)?.send("proximity", { sessionIds: [...nearby] });
      }
    }
    this.proximityBySessionId = next;

    const { moves, leavers } = this.proximityGroups.update(next, performance.now());
    for (const [groupId, sessionIds] of leavers) {
      const identities = (ids: Iterable<string>, plannedStop = false) => leavingVoice(ids, this.mediaIdentityBySessionId, plannedStop, id => this.sessionSecurity.isRevoked(id));
      void removeProximityLeavers(this.officeId, groupId, identities(sessionIds, this.shuttingDown), new Set(identities(this.proximityGroups.members(groupId))))
        .catch(() => console.warn("Could not remove proximity audio participants."));
    }
    for (const { sessionId, previousGroupId, groupId } of moves) {
      const username = this.usernamesBySessionId.get(sessionId);
      if (username && Boolean(previousGroupId) !== Boolean(groupId)) void recordOfficeActivity(this.officeId, username, groupId ? "bubble.enter" : "bubble.leave");
      this.clients.find((client) => client.sessionId === sessionId)?.send("proximity-group", { groupId });
    }
    this.refreshConversations();
    this.playerSpatialInterest.sync(this.clients, this.state.players);
  }

  /** Whoever chooses a way to go ends everything else that moves them. */
  private travel(sessionId: string, aim: JourneyAim, options: JourneyOptions) {
    this.deskTravel?.invalidate(sessionId);
    this.navigationIntent(sessionId);
    this.stopFollowing(sessionId);
    this.journeys.start(sessionId, aim, options);
  }

  /** The person stops: with a key, with the Stop button, or by moving on their own. */
  private stopTravel(sessionId: string) {
    this.deskTravel?.invalidate(sessionId, { status: "cancelled" });
    this.navigationIntent(sessionId);
    this.stopFollowing(sessionId);
    this.journeys.cancel(sessionId);
  }

  /** What decides where this person can be put when the own place is closed. */
  private freePlaceSearch(sessionId: string, player: PlayerState) {
    return {
      world: this.movementAccessWorld(sessionId, this.worldForVehicle(player)),
      others: [...this.state.players.entries()].filter(([id]) => id !== sessionId).map(([, { x, z }]) => ({ x, z })),
      zones: this.mapLayout.zones,
      heightAt: groundHeight(this.mapLayout),
    };
  }

  /** Office size, parked cars and locked rooms as they count for this person now. A driver takes the car along. */
  private journeyWorld(sessionId: string, player: PlayerState) {
    return this.movementAccessWorld(sessionId, player.vehicleId
      ? { ...this.worldForVehicle(player), playerRadius: Math.max(this.world.playerRadius, VEHICLE_COLLISION_RADIUS_M) }
      : this.world);
  }

  private createJourneys() {
    return new Journeys({
      nowMs: () => performance.now(),
      player: id => { const player = this.state.players.get(id); return player?.presence === "online" && this.routeSessionIsActive(id, player) ? player : undefined; },
      people: () => [...this.state.players.entries()].filter(([, player]) => player.presence === "online"),
      zones: () => this.mapLayout.zones,
      seatPosition: seatId => this.seatIndex.has(seatId) ? this.mapLayout.props.find(prop => prop.id === parseRoomPropSeatReference(seatId).propId) : undefined,
      mayEnter: (id, zoneId) => this.canEnterMediaZone(id, zoneId),
      searchDelayMs: id => this.routeWorkLimiter.admit(id) ? 0 : this.routeWorkLimiter.delayMs(id),
      farthestTalkM: () => farthestTalkM(this.world),
      search: (id, player, journey) => this.submitRouteSearch({ start: { x: player.x, z: player.z }, sessionId: id, world: this.journeyWorld(id, player), priority: "interactive", journey }),
      wayIsFree: (id, player, from, points) => routeIsWalkable(from, points, this.journeyWorld(id, player)),
      walk: (id, player, points) => {
        player.sittingPropId = "";
        player.dancing = false;
        this.movementInputs.set(id, { x: 0, z: 0, sprint: false, receivedAt: performance.now() });
        const usualMps = travelSpeedMps(this.world.movementSpeed, Boolean(player.vehicleId), false);
        const route: AutoRoute = { points, index: 0, stalledTicks: 0, speedMps: player.vehicleId ? usualMps : journeySpeedMps(usualMps, routeLengthM(player, points)) };
        this.autoRoutes.set(id, route);
        return route;
      },
      halt: id => { if (!this.autoRoutes.get(id)?.followTargetSessionId) this.autoRoutes.delete(id); },
      leaveVehicle: (id, player) => this.exitVehicle(id, player),
      sit: (_id, player, seatId) => this.seatPlayerOnProp(player, seatId),
      freeShutIn: (id, player) => this.shutIn.free(id, player, "shut-in"),
      send: (id, status) => this.clients.find(client => client.sessionId === id)?.send(JOURNEY_STATUS_EVENT, status),
    });
  }

  /** A desk that was moved or given to somebody else is no longer the way home. */
  private endChangedDeskJourneys() {
    for (const { sessionId, zoneId } of this.journeys.toDesks()) {
      const zone = this.mapLayout.zones.find(item => item.id === zoneId);
      if (zone?.ownerUsername !== this.state.players.get(sessionId)?.username) this.journeys.cancel(sessionId, DESK_MAP_CHANGED_LABEL);
    }
  }

  private handleFollowPlayer(client: Client, payload: unknown) {
    const player = this.state.players.get(client.sessionId);
    if (!player) return;
    if (!isValidTargetPlayerInput(payload)) return;
    if (!this.routeWorkLimiter.admit(client.sessionId)) return;
    this.navigationIntent(client.sessionId);
    this.startFollowing(client.sessionId, payload.targetSessionId);
  }

  private followApproachPoint(followerSessionId: string, follower: InstanceType<typeof PlayerState>, target: InstanceType<typeof PlayerState>): Position {
    let dx = follower.x - target.x;
    let dz = follower.z - target.z;
    let distance = Math.hypot(dx, dz);
    if (distance < 0.01) {
      let seed = 0;
      for (const character of followerSessionId) seed = (seed * 31 + character.charCodeAt(0)) | 0;
      const angle = (Math.abs(seed) % 6283) / 1000;
      dx = Math.cos(angle);
      dz = Math.sin(angle);
      distance = 1;
    }
    const followDistance = Math.max(1.35, (follower.vehicleId ? 0.85 : 0.45) + this.world.playerRadius);
    return { x: target.x + dx / distance * followDistance, z: target.z + dz / distance * followDistance };
  }

  private startFollowing(followerSessionId: string, targetSessionId: string) {
    this.deskTravel?.invalidate(followerSessionId);
    const follower = this.state.players.get(followerSessionId);
    const target = this.state.players.get(targetSessionId);
    const followerClient = this.clients.find((client) => client.sessionId === followerSessionId);
    if (!follower || !target || target.presence !== "online" || followerSessionId === targetSessionId || follower.vehicleMode === "manual") {
      followerClient?.send("follow-status", { status: "unavailable", targetSessionId });
      return;
    }
    this.stopFollowing(followerSessionId);
    this.journeys.cancel(followerSessionId);
    const destination = this.followApproachPoint(followerSessionId, follower, target);
    const now = performance.now();
    const follow: ActiveFollow = {
      targetSessionId,
      nextRepathAt: now + 350,
      lastTargetX: target.x,
      lastTargetZ: target.z,
      initialPending: true,
    };
    this.activeFollowsBySessionId.set(followerSessionId, follow);
    const targetName = target.displayName || this.usernamesBySessionId.get(targetSessionId) || "Someone";
    followerClient?.send("follow-status", { status: "started", targetSessionId, targetName });
    this.movementInputs.set(followerSessionId, { x: 0, z: 0, sprint: false, receivedAt: now });
    if (Math.hypot(destination.x - follower.x, destination.z - follower.z) <= 1.45) {
      this.finishInitialFollow(followerSessionId, follow, follower, target);
      return;
    }
    this.requestFollowRoute(followerSessionId, follow, follower, target);
  }

  private finishInitialFollow(followerSessionId: string, follow: ActiveFollow, follower: InstanceType<typeof PlayerState>, target: InstanceType<typeof PlayerState>) {
    follow.initialPending = false;
    follow.lastTargetX = target.x;
    follow.lastTargetZ = target.z;
    follow.nextRepathAt = performance.now() + 350;
    const followerName = follower.displayName || this.usernamesBySessionId.get(followerSessionId) || "Someone";
    this.clients.find((client) => client.sessionId === follow.targetSessionId)?.send("follow-alert", { followerSessionId, followerName });
  }

  private requestFollowRoute(followerSessionId: string, follow: ActiveFollow, follower: InstanceType<typeof PlayerState>, target: InstanceType<typeof PlayerState>) {
    if (follow.repathPending || this.activeFollowsBySessionId.get(followerSessionId) !== follow) return;
    const start = { x: follower.x, z: follower.z };
    const targetPosition = { x: target.x, z: target.z };
    const destination = this.followApproachPoint(followerSessionId, follower, target);
    const distance = Math.hypot(destination.x - start.x, destination.z - start.z);
    if (distance <= 1.45) {
      if (follow.initialPending) this.finishInitialFollow(followerSessionId, follow, follower, target);
      else {
        follow.lastTargetX = target.x; follow.lastTargetZ = target.z; follow.nextRepathAt = performance.now() + 350;
        const route = this.autoRoutes.get(followerSessionId);
        if (route?.followTargetSessionId === follow.targetSessionId) this.autoRoutes.delete(followerSessionId);
      }
      return;
    }
    const intentRevision = this.routeIntentRevisionBySessionId.get(followerSessionId);
    const geometryRevision = this.navigationGeometryRevision;
    const accessSignature = this.routeAccessSignature(followerSessionId);
    const navigationWorld = this.movementAccessWorld(followerSessionId, follower.vehicleId
      ? { ...this.worldForVehicle(follower), playerRadius: Math.max(this.world.playerRadius, VEHICLE_COLLISION_RADIUS_M) }
      : this.world);
    const searchStartedAtMs = performance.now();
    const targetSpeedMps = this.followSpeedMps(follow.targetSessionId, searchStartedAtMs);
    follow.repathPending = true;
    void this.searchRoute(start, destination, followerSessionId, navigationWorld, "follow").then((points) => {
      if (this.activeFollowsBySessionId.get(followerSessionId) !== follow) return;
      follow.repathPending = false;
      const currentFollower = this.state.players.get(followerSessionId);
      const currentTarget = this.state.players.get(follow.targetSessionId);
      if (currentFollower !== follower || currentTarget !== target || target.presence !== "online") {
        this.stopFollowing(followerSessionId, "target-left");
        return;
      }
      if (this.routeIntentRevisionBySessionId.get(followerSessionId) !== intentRevision || this.navigationGeometryRevision !== geometryRevision ||
          !this.routeSessionIsActive(followerSessionId, follower) || this.routeAccessSignature(followerSessionId) !== accessSignature) {
        follow.nextRepathAt = performance.now();
        return;
      }
      const nowMs = performance.now();
      const targetDriftM = Math.hypot(target.x - targetPosition.x, target.z - targetPosition.z);
      const expectedTravelM = Math.max(targetSpeedMps, this.followSpeedMps(follow.targetSessionId, nowMs)) * (nowMs - searchStartedAtMs) / 1000;
      if (targetDriftM > 0.65 + expectedTravelM || (!points && targetDriftM > 0.65)) {
        follow.nextRepathAt = nowMs;
        return;
      }
      if (!points) {
        if (follow.initialPending) {
          this.activeFollowsBySessionId.delete(followerSessionId);
          this.clients.find((client) => client.sessionId === followerSessionId)?.send("follow-status", { status: "unreachable", targetSessionId: follow.targetSessionId });
        } else follow.nextRepathAt = performance.now() + 350;
        return;
      }
      const currentRouteWorld = this.movementAccessWorld(followerSessionId, follower.vehicleId
        ? { ...this.worldForVehicle(follower), playerRadius: Math.max(this.world.playerRadius, VEHICLE_COLLISION_RADIUS_M) }
        : this.world);
      if (!routeIsWalkable({ x: follower.x, z: follower.z }, points, currentRouteWorld)) { follow.nextRepathAt = performance.now(); return; }
      follow.nextRepathAt = performance.now() + 350;
      if (points.length) this.autoRoutes.set(followerSessionId, { points, index: 0, stalledTicks: 0, followTargetSessionId: follow.targetSessionId });
      else {
        const route = this.autoRoutes.get(followerSessionId);
        if (route?.followTargetSessionId === follow.targetSessionId) this.autoRoutes.delete(followerSessionId);
      }
      if (follow.initialPending) this.finishInitialFollow(followerSessionId, follow, follower, target);
      // Repath again if the target moved while the search was in flight.
      follow.lastTargetX = targetPosition.x;
      follow.lastTargetZ = targetPosition.z;
    });
  }

  private stopFollowing(followerSessionId: string, reason: "stopped" | "cancelled" | "target-left" | "blocked" = "stopped") {
    this.invalidateRouteIntent(followerSessionId);
    this.deskTravel?.invalidate(followerSessionId);
    const follow = this.activeFollowsBySessionId.get(followerSessionId);
    if (!follow) return;
    this.activeFollowsBySessionId.delete(followerSessionId);
    const route = this.autoRoutes.get(followerSessionId);
    if (route?.followTargetSessionId === follow.targetSessionId) this.autoRoutes.delete(followerSessionId);
    const followerClient = this.clients.find((client) => client.sessionId === followerSessionId);
    followerClient?.send("follow-status", { status: reason, targetSessionId: follow.targetSessionId });
    if (!follow.initialPending) this.clients.find((client) => client.sessionId === follow.targetSessionId)?.send("follow-ended", { followerSessionId, reason });
  }

  private followSpeedMps(targetSessionId: string, now: number): number {
    const target = this.state.players.get(targetSessionId);
    const input = this.movementInputs.get(targetSessionId);
    const sprinting = !!input?.sprint && now - input.receivedAt <= MOVEMENT_INPUT_TIMEOUT_MS;
    return travelSpeedMps(this.world.movementSpeed, Boolean(target?.vehicleId), sprinting, this.autoRoutes.get(targetSessionId)?.speedMps);
  }

  private parseMapLayout(config: unknown) {
    realtimeRuntimeMetrics.increment("mapParses");
    return readRoomLayout(config);
  }

  private previousTickStartedAtMs: number | undefined;
  private nextSpatialProjectionAtMs = 0;
  private nextDistantMarkerUpdateAtMs = 0;
  private spatialProjectionDirty = true;
  private step(deltaSeconds: number) {
    const startedAtMs = performance.now();
    const previousStartedAtMs = this.previousTickStartedAtMs;
    this.previousTickStartedAtMs = startedAtMs;
    this.steppingMovement = true;
    const occupied = this.state.players.size > 0;
    try { this.stepWork(deltaSeconds); }
    finally {
      this.steppingMovement = false;
      if (this.vehicleCollisionRefreshPending) this.refreshVehicleCollisionWorlds();
      realtimeRuntimeMetrics.recordTick(performance.now() - startedAtMs, previousStartedAtMs === undefined ? undefined : startedAtMs - previousStartedAtMs, occupied);
    }
  }

  private stepWork(deltaSeconds: number) {
    if (this.state.players.size === 0 && !this.privacy?.deadlineDue()) {
      realtimeRuntimeMetrics.increment("emptyRoomTickSkips");
      return;
    }
    const now = performance.now();
    this.shutIn.tick(now);
    this.journeys.tick();
    for (const [followerSessionId, follow] of this.activeFollowsBySessionId) {
      const follower = this.state.players.get(followerSessionId);
      const target = this.state.players.get(follow.targetSessionId);
      if (!follower || !target || target.presence !== "online" || follower.vehicleMode === "manual") {
        this.stopFollowing(followerSessionId, "target-left");
        continue;
      }
      const targetMoved = Math.hypot(target.x - follow.lastTargetX, target.z - follow.lastTargetZ) >= 0.65;
      if (now < follow.nextRepathAt || (!follow.initialPending && !targetMoved) || follow.repathPending || !this.routeWorkLimiter.admit(followerSessionId)) continue;
      follow.nextRepathAt = now + 350;
      this.requestFollowRoute(followerSessionId, follow, follower, target);
    }
    let vehicleCollisionChanged = false;
    for (const [sessionId, player] of this.state.players) {
      const input = this.movementInputs.get(sessionId);
      if (!input) continue;

      // Stop a player if the connection has gone quiet; a held key cannot move
      // an avatar forever after the browser stops sending input.
      let intent: InputState = now - input.receivedAt > MOVEMENT_INPUT_TIMEOUT_MS ? { x: 0, z: 0, sprint: false, receivedAt: now } : input;
      const route = this.autoRoutes.get(sessionId);
      const standing = intent.x === 0 && intent.z === 0 && !route && !player.vehicleId;
      if (standing && (player.sittingPropId || !this.seatOffers.due(sessionId, now))
        && player.rotation === resolvePlayerFacing({ input: intent, seated: Boolean(player.sittingPropId), inVehicle: false, currentRotation: player.rotation })) {
        realtimeRuntimeMetrics.increment("stationaryTickSkips");
        continue;
      }
      const movementSpeed = route?.followTargetSessionId
        ? this.followSpeedMps(route.followTargetSessionId, now)
        : travelSpeedMps(this.world.movementSpeed, Boolean(player.vehicleId), intent.sprint, route?.speedMps);
      let movementWorld = player.vehicleId
        ? { ...this.worldForVehicle(player), playerRadius: Math.max(this.world.playerRadius, VEHICLE_COLLISION_RADIUS_M), movementSpeed }
        : { ...this.world, movementSpeed };
      if (this.ghostModeBySessionId.get(sessionId) && !route) movementWorld = ghostCollisionWorld(movementWorld);
      if (route) movementWorld = this.movementAccessWorld(sessionId, movementWorld);
      const currentPosition = { x: player.x, z: player.z };
      const step = route && intent.x === 0 && intent.z === 0 ? walkAlong(route, currentPosition, deltaSeconds, movementWorld) : undefined;
      if (step) intent = { ...step.heading, sprint: input.sprint, receivedAt: input.receivedAt };
      // The rendered avatar is anchored to its chair while seated, but its authoritative coordinates remain at the
      // walkable place beside it. Clearing the seat lets the avatar begin to move from there.
      if (intent.x !== 0 || intent.z !== 0) player.sittingPropId = "";
      const next = step ? { ...step.position } : movePlayer(currentPosition, intent, deltaSeconds, movementWorld);
      const previousZoneId = this.mediaZoneBySessionId.get(sessionId)?.id ?? null;
      const destinationZone = zoneAtWithExitMargin(next, this.mapLayout.zones);
      const blockedByLockedZone = Boolean(destinationZone && destinationZone.id !== previousZoneId && !this.canEnterMediaZone(sessionId,destinationZone.id));
      if (blockedByLockedZone) {
        next.x = player.x;
        next.z = player.z;
      } else if (!route && !this.ghostModeBySessionId.get(sessionId) && !player.vehicleId && (intent.x !== 0 || intent.z !== 0)) {
        const withoutProps = movePlayer(currentPosition, intent, deltaSeconds, ghostCollisionWorld(movementWorld));
        const withoutPropsZone = zoneAtWithExitMargin(withoutProps, this.mapLayout.zones);
        const wouldEnterLockedZone = Boolean(withoutPropsZone && withoutPropsZone.id !== previousZoneId && !this.canEnterMediaZone(sessionId,withoutPropsZone.id));
        const lastHintAt = this.ghostHintAtBySessionId.get(sessionId);
        const cooldownElapsed = lastHintAt === undefined || now - lastHintAt >= 3_500;
        if (!wouldEnterLockedZone && cooldownElapsed && movementBlockedByProps(next, withoutProps)) {
          this.ghostHintAtBySessionId.set(sessionId, now);
          this.clients.find((client) => client.sessionId === sessionId)?.send("ghost-mode-hint", {});
        }
      }
      if (player.x !== next.x || player.z !== next.z) this.spatialProjectionDirty = true;
      player.x = next.x;
      player.z = next.z;
      if (standing && !player.sittingPropId) this.seatOffers.scan(sessionId, player, now);
      else this.seatOffers.moving(sessionId);
      // Keep the player seated when a collision blocks a direction. They can
      // steer away with another WASD direction; ejecting on a single blocked
      // simulation tick made manual driving feel like the keys were ignored.
      player.rotation = resolvePlayerFacing({ input: intent, seated: Boolean(player.sittingPropId), inVehicle: Boolean(player.vehicleId), currentRotation: player.rotation });
      if (player.vehicleId && player.vehiclePropId) {
        if (Math.hypot(player.vehiclePropX - player.x, player.vehiclePropZ - player.z) > 0.001
          || Math.abs(player.vehiclePropRotation - player.rotation) > 0.001) vehicleCollisionChanged = true;
        player.vehiclePropX = player.x;
        player.vehiclePropZ = player.z;
        player.vehiclePropRotation = player.rotation;
      }
      if (route && step) this.endWalkStep(sessionId, route, step.arrived, step.heldUp || blockedByLockedZone);
    }
    if (vehicleCollisionChanged) this.refreshVehicleCollisionWorlds();
    if (now >= this.nextDistantMarkerUpdateAtMs) {
      for (const player of this.state.players.values()) {
        player.markerX = player.x;
        player.markerZ = player.z;
        player.markerRotation = player.rotation;
      }
      this.nextDistantMarkerUpdateAtMs = now + DISTANT_MARKER_UPDATE_INTERVAL_MS;
    }
    if (this.spatialProjectionDirty || now >= this.nextSpatialProjectionAtMs || this.privacy?.deadlineDue()) {
      this.spatialProjectionDirty = false;
      this.nextSpatialProjectionAtMs = now + SPATIAL_PROJECTION_INTERVAL_MS;
      this.updateMeetingMembership();
      this.updateProximity();
    }
  }

  private exitVehicle(sessionId: string, player: InstanceType<typeof PlayerState>) {
    if (!player.vehicleId) return false;
    const prop=player.vehiclePropId?this.mapLayout.props.find(item=>item.id===player.vehiclePropId):undefined;
    const footprint=prop?roomPropCollisionFootprint({...prop,rotation:player.rotation}):undefined;
    const exitWorld=this.movementAccessWorld(sessionId,this.worldForVehicle(player));
    const occupied=[...this.state.players.entries()].filter(([id])=>id!==sessionId).map(([,other])=>({x:other.x,z:other.z}));
    const exit=vehicleExitPosition(player,footprint,exitWorld,occupied);
    if(!exit)return false;
    const exitedVehicleId=player.vehicleId;
    this.spatialProjectionDirty = true;
    const username=this.usernamesBySessionId.get(sessionId);
    if(player.vehiclePropId){player.vehiclePropX=player.x;player.vehiclePropZ=player.z;player.vehiclePropRotation=player.rotation;}
    player.x=exit.x;player.z=exit.z;player.sittingPropId="";player.vehicleId="";player.vehicleMode="";
    if(player.vehiclePropId)this.refreshVehicleCollisionWorlds();
    if(username)void recordOfficeActivity(this.officeId,username,"vehicle.leave",exitedVehicleId);
    this.clients.find(client=>client.sessionId===sessionId)?.send("vehicle-exited",{});
    return true;
  }

  private seatPlayerOnProp(player: InstanceType<typeof PlayerState>, seatReference: string) {
    const seat = parseRoomPropSeatReference(seatReference);
    const prop = this.mapLayout.props.find((item) => item.id === seat.propId);
    const definition = prop && propDefinitionByAsset.get(prop.asset);
    const canonicalSeatId = roomPropSeatReference(seat.propId, seat.seatIndex);
    const seatExists = Boolean(prop && roomPropSeatAnchors(prop, definition).some((anchor) => anchor.index === seat.seatIndex));
    const occupied = [...this.state.players.values()].some((other) => {
      if (other === player || other.presence !== "online" || !other.sittingPropId) return false;
      const otherSeat = parseRoomPropSeatReference(other.sittingPropId);
      return roomPropSeatReference(otherSeat.propId, otherSeat.seatIndex) === canonicalSeatId;
    });
    if (!prop || definition?.interaction !== "sit" || !seatExists || occupied) return false;
    // Keep authoritative coordinates at the walkable approach point; only the
    // renderer anchors the avatar to the seat itself.
    player.rotation = Math.atan2(prop.x - player.x, prop.z - player.z);
    player.sittingPropId = canonicalSeatId;
    return true;
  }

  /** After a tick on a route: the walk may be over, or something may stand in the way. */
  private endWalkStep(sessionId: string, route: AutoRoute, arrived: boolean, heldUp: boolean) {
    route.stalledTicks = heldUp ? route.stalledTicks + 1 : 0;
    if (arrived) this.autoRoutes.delete(sessionId);
    if (route.followTargetSessionId) { if (route.stalledTicks >= HELD_UP_TICKS) this.stopFollowing(sessionId, "blocked"); }
    else if (arrived) this.journeys.arrived(sessionId);
    else if (route.stalledTicks >= HELD_UP_TICKS) this.journeys.heldUp(sessionId);
  }
}

export const officeRoomDefinition = defineRoom(OfficeRoom).filterBy(["officeId"])
  .on("create", (room: OfficeRoom) => officeRooms.opened(room))
  .on("dispose", (room: OfficeRoom) => officeRooms.closed(room));

export function kickAccountFromOffices(username: string) {
  return OfficeRoom.kickAccountFromAllOffices(username);
}

export function closeOfficeRooms(officeId: string) {
  OfficeRoom.closeOffice(officeId);
}

function sameSet(first: Set<string>, second: Set<string>) {
  return first.size === second.size && [...first].every((value) => second.has(value));
}
