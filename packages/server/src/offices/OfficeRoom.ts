import { registerAvatarMessages } from "./avatarMessages.js";
import { OfficeActivities } from "./activities.js";
import { blasterShot } from "./blasterShot.js";
import { RoomZoneAccess } from "./roomZoneAccess.js";
import { registerMovementMessages } from "./movementMessages.js";
import { registerRollingChairMessages } from "./rollingChair.js";
import { registerSpatialStateMessages } from "./spatialStateMessages.js";
import { PersonSignals } from "./personSignals.js";
import { FollowPeople } from "./followPeople.js";
import type { AutoRoute, InputState } from "./movementState.js";
import { routeIsWalkable } from "./routeWalkability.js";
import { OfficeSimulation } from "./officeSimulation.js";
import { Journeys, type JourneyAim, type JourneyOptions } from "./journeys.js";
import { farthestTalkM } from "./journeySearch.js";
import { leavingVoice } from "./voiceDeparture.js";
import { registerJourneyMessages } from "./journeyMessages.js";
import { createJourneyRoute } from "./journeyRoute.js";
import { SeatOffers } from "./seatOffers.js";
import { Waves } from "./waves.js";
import { REALTIME_TICK_RATE_HZ, realtimeRuntimeMetrics } from "../infra/realtimeRuntimeMetrics.js";
import { ProximityGroups } from "./proximityGroups.js";
import { arrivingPlayer, type ArrivingPerson } from "./arrivingPlayer.js";
import { arrivalSpawn, authenticateOfficeArrival, officePlaces, replaceOfficeSession, NO_PLACE_LABEL, REPLACED_SESSION_REASON } from "./officeArrival.js";
import { holdDroppedSession, restoreOfficeSession } from "./officeReconnection.js";
import { prepareOfficeDeparture } from "./officeDeparture.js";
import { ConnectionGrace } from "./connectionGrace.js";
import { OFFICE_MAX_MESSAGES_PER_SECOND_COUNT } from "./messageLimit.js";
import { AccessCheck, type PersonInside } from "./accessCheck.js";
import { readRolesInside } from "./accessQueries.js";
import { OfficeMapDelivery } from "./officeMapDelivery.js";
import { voiceAudienceNeighbors, voiceNeighbors } from "./proximityNeighbors.js";
import { sendDeskAssignmentNotices } from "./deskAssignmentNotices.js";
import { RoomMap, type DeskUpdate } from "./roomMap.js";
import { VehicleCollisionIndex } from "./vehicleCollisionIndex.js";
import { deskAssignmentFences } from "./deskAssignmentFences.js";
import { readOfficeMapProjection } from "./officeMapProjection.js";
import { DESK_ASSIGNMENT_MAP_CHANGED_LABEL, DESK_ASSIGNMENT_MEDIA_UNAVAILABLE_LABEL, DeskAssignmentError } from "./deskAssignments.js";
import type { DeskAssignmentFence } from "@gammyverse/shared";
import { MapEditLock } from "./mapEditLock.js";
import { ShutIn } from "./shutIn.js";
import { standingPeople } from "./standingPeople.js";
import { coalescedByKey } from "./coalescedRefresh.js";
import { OfficeVehicles, VEHICLE_COLLISION_RADIUS_M, worldForVehicle } from "./officeVehicles.js";
import { takeSeat } from "./seatRoom.js";
import { PrivateConversations } from "./privateConversations.js";
import { privateAccessFrame } from "./privateAccessFrame.js";
import { registerPrivateConversationMessages, deliverPrivateAccessEvents } from "./privateConversationMessages.js";
import { RoomConversations, moderationAudience } from "./roomConversations.js";
import { ConversationActions } from "./conversationActions.js";
import { SpatialConversations } from "./spatialConversations.js";
import { registerConversationMessages } from "./conversationMessages.js";
import { CONVERSATION_SNAPSHOT_EVENT, type ConversationSnapshot } from "@gammyverse/shared";
import { DeskMessages, registerDeskMessages } from "./deskMessages.js";
import { AvailabilityMessages, applyPlayerAvailability, registerAvailabilityMessages } from "./availabilityMessages.js";
import { disposedRoomSpotlightUsernames } from "./spotlightRoomDisposal.js";
import { trackReconnectionSeat } from "./reconnectionSeat.js";
import { SessionSecurity } from "./sessionSecurity.js";
import { registerSocialMessages, unregisterSocialMessages, socialPeople } from "./socialMessages.js";
import { Spotlight, spotlightDepartureReason, type SpotlightDeparture } from "./spotlight.js";
import { APP_VERSION, BOOKING_NOTICES_EVENT, NO_PLACE_CLOSE_CODE, OFFICE_DELETED_CLOSE_CODE, OFFICE_ROLE_EVENT, SERVER_VERSION_EVENT, SESSION_REPLACED_CLOSE_CODE, SIGN_IN_CHANGED_CLOSE_CODE, isOfficeId, JOURNEY_STATUS_EVENT } from "@gammyverse/shared";
import { SIGN_IN_ENDED_REASON, mayEditMap, recheckMember } from "./memberAccess.js";
import { createOfficeAdmission, readJoinAccess, readOfficeCapacity, refuseJoin } from "./officeAdmission.js";
import { OfficeRoomDirectory } from "./officeRoomDirectory.js";
import { OfficeRoomTransport, abandonedJoin, measureOfficeFrames } from "./protocol/roomTransport.js";
import { defineRoom, type AuthContext, type Client } from "@colyseus/core";
import { RouteWorkLimiter } from "./routeWorkBudget.js";
import { TeleportLimiter } from "./teleportLimiter.js";
import { RouteSearchPool } from "./routeSearchPool.js";
import type { RouteSearchRequest, RouteSearchResult } from "./routeSearchProtocol.js";
import {
  vehiclePoseOverrides, groundHeight, RECONNECTION_SEAT_TIMEOUT_SECONDS, CAMPUS_WORLD, isPositionWalkable,
  OfficeState, type PlayerState, parseRoomPropSeatReference, type RoomLayoutZone, type WorldConfig, CONNECTION_GRACE_MS,
} from "@gammyverse/shared";
import { getAccountNickname, getSession, markUserActive } from "../auth/service.js";
import { isCustomCharacterId, userOwnsCharacterModel } from "../auth/characterModels.js";
import { getOfficeRole, markOfficeActive } from "./repository.js";
import { liveKitIdentity, proximityRoomName, removeProximityLeavers, removeZoneParticipants } from "../media/service.js";
import { recordOfficeActivity } from "./activity.js";
import { database } from "../infra/db.js";
import { readPlatformFeatureFlags } from "../infra/platformFeatures.js";
import { logServerError, logServerEvent } from "../infra/logger.js";
import { PlayerSpatialInterest } from "./playerSpatialInterest.js";
import { MediaZones } from "./mediaZones.js";
import { namesInside } from "./peopleInside.js";

// Large offices can keep the browser busy building the world for longer than Colyseus's 15 s default.
const SEAT_RESERVATION_TIMEOUT_S = 60;
const INITIAL_MESSAGE_COUNT = 0;
const UNCHECKED_TOO_LONG_REASON = "Your access could not be checked. Please try again.";
const OFFICE_DELETED_REASON_LABEL = "This office was deleted.";
const SECURITY_DEPARTURE_LABEL = "security";
const SPOTLIGHT_CLOSE_FAILED_EVENT_LABEL = "spotlight.close.failed";
const RECONNECT_ACCESS_FAILED_EVENT_LABEL = "office.client.reconnect.access.failed";

type DropDiagnosticClient = Client & {
  _numMessagesLastSecond?: number;
  _messageCountResetsAt?: number;
  _lastMessageTime?: number;
};

type Position = { x: number; z: number };
const ACTIVITY_REFRESH_INTERVAL_MS = 60_000;
const MAP_REQUEST_INTERVAL_MS = 1_000;
const officeRooms = new OfficeRoomDirectory<OfficeRoom>();
const joinQueries = { account: getSession, officeRole: getOfficeRole };
const admission = createOfficeAdmission({ ...joinQueries, rooms: officeRooms });

export class OfficeRoom extends OfficeRoomTransport {
  private conversations?: SpatialConversations;
  private privacy?: PrivateConversations;
  private conversationActions?: ConversationActions;
  private navigationGeometryRevision = 0;
  private static routeSearchPool: RouteSearchPool | undefined;
  private routeIntentRevisionBySessionId = new Map<string, number>();
  private routeIntentSequence = 0;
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
  private readonly map = new RoomMap();
  private vehicleCollisionIndex = new VehicleCollisionIndex();
  private steppingMovement = false;
  private vehicleCollisionRefreshPending = false;
  private movementInputs = new Map<string, InputState>();
  private autoRoutes = new Map<string, AutoRoute>();
  private routeWorkLimiter = new RouteWorkLimiter();
  private readonly journeys = this.createJourneys();
  private readonly seatOffers = new SeatOffers({
    players: () => this.state.players.values(),
    seats: () => this.map.seats,
    zones: () => this.map.layout.zones,
    world: () => this.world,
    send: (id, event, payload) => this.clients.find(client => client.sessionId === id)?.send(event, payload),
  });
  private readonly shutIn = new ShutIn({
    players: () => this.state.players,
    world: () => this.world,
    search: (id, player) => this.freePlaceSearch(id, player),
    passesThrough: id => this.ghostModeBySessionId.get(id) === true,
    moved: () => { this.simulation.moved(); this.journeys.mapChanged(); },
    send: (id, event, payload) => this.clients.find(client => client.sessionId === id)?.send(event, payload),
  });
  private teleportLimiter = new TeleportLimiter();
  private ghostModeBySessionId = new Map<string, boolean>();
  private ghostHintAtBySessionId = new Map<string, number>();
  private readonly following = new FollowPeople({
    player: id => this.state.players.get(id), username: id => this.usernamesBySessionId.get(id),
    client: id => this.clients.find(client => client.sessionId === id),
    inputs: this.movementInputs, routes: this.autoRoutes, world: () => this.world,
    navigationWorld: (id, player) => this.journeyWorld(id, player),
    navigationIntent: id => this.navigationIntent(id), invalidateRouteIntent: id => this.invalidateRouteIntent(id),
    invalidateDesk: id => { this.deskTravel?.invalidate(id); }, cancelJourney: id => { this.journeys.cancel(id); },
    admit: id => this.routeWorkLimiter.admit(id), intentRevision: id => this.routeIntentRevisionBySessionId.get(id),
    geometryRevision: () => this.navigationGeometryRevision, accessSignature: id => this.zoneAccess.signature(id),
    sessionActive: (id, player) => this.routeSessionIsActive(id, player),
    search: (start, destination, id, world) => this.searchRoute(start, destination, id, world, "follow"),
  });
  private readonly waves = new Waves({
    player: (sessionId) => this.state.players.get(sessionId),
    username: (sessionId) => this.usernamesBySessionId.get(sessionId),
    send: (sessionId, event, payload) => this.clients.find((entry) => entry.sessionId === sessionId)?.send(event, payload),
  });
  private lastJumpAtBySessionId = new Map<string, number>();
  private readonly personSignals = new PersonSignals(id => this.state.players.get(id));
  private activityRefreshAtBySessionId = new Map<string, number>();
  private lastBlasterShotAtBySessionId = new Map<string, number>();
  private usernamesBySessionId = new Map<string, string>();
  private outdoorNeighbors = new Map<string, Set<string>>();
  private proximityBySessionId = new Map<string, Set<string>>();
  private proximityGroups = new ProximityGroups();
  private readonly connectionGrace = new ConnectionGrace(CONNECTION_GRACE_MS);
  private meetingMembersBySessionId = new Set<string>();
  private privateZoneIdBySessionId = new Map<string, string>();
  private mediaZoneBySessionId = new Map<string, RoomLayoutZone>();
  private mediaIdentityBySessionId = new Map<string, string>();
  private mediaZones?: MediaZones;
  private sessionSecurity = new SessionSecurity();
  readonly places = officePlaces(() => readOfficeCapacity().people, this.state.players, this.sessionSecurity);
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
  private officeRolesBySessionId = new Map<string, string>();
  private readonly activities = new OfficeActivities(this, {
    props: () => this.map.layout.props,
    features: readPlatformFeatureFlags,
    person: id => {
      const username = this.usernamesBySessionId.get(id);
      const player = this.state.players.get(id);
      return username && player?.presence === "online" && !this.sessionSecurity.isRevoked(id) && this.sessionSecurity.activeSession(username) === id && this.officeRolesBySessionId.has(id)
        ? { x: player.x, z: player.z, rotation: player.rotation, name: username, vehicleId: player.vehicleId, sittingPropId: player.sittingPropId } : undefined;
    },
  });
  private readonly editLock = new MapEditLock({
    features: readPlatformFeatureFlags, roles: this.officeRolesBySessionId, usernames: this.usernamesBySessionId,
    publish: editorUsername => this.broadcast("map-edit-lock", { editorUsername }),
  });

  async onCreate(options: { officeId: string }) {
    if (!isOfficeId(options.officeId)) throw new Error("A valid office is required.");
    if (!officeRooms.begin(options.officeId, this)) throw refuseJoin("starting", "This office is already open. Please try again.");
    this.setMetadata({ officeId: options.officeId });
    this.officeId = options.officeId;
    this.mediaZones = new MediaZones({
      players: () => this.state.players.entries(),
      player: id => this.state.players.get(id),
      zones: () => this.map.layout.zones,
      meetingMembers: this.meetingMembersBySessionId,
      privateZones: this.privateZoneIdBySessionId,
      mediaZones: this.mediaZoneBySessionId,
      client: id => this.clients.find(client => client.sessionId === id),
      username: id => this.usernamesBySessionId.get(id),
      locked: id => this.zoneAccess.locks.has(id),
      recordActivity: (username, activity, name) => { void recordOfficeActivity(this.officeId, username, activity, name); },
    });
    this.mediaZones.registerMessages(this);
    this.activities.register();
    this.conversations = new SpatialConversations(this.officeId);
    registerConversationMessages(this, this.conversations);
    this.privacy = new PrivateConversations(this.officeId,this.conversations.roomIncarnationId, {
      onChange: () => this.zoneAccess.changed(),
      onDeparture: (sessionIds, roomName) => {
        const identities = leavingVoice(sessionIds, this.mediaIdentityBySessionId, this.shuttingDown, id => this.sessionSecurity.isRevoked(id));
        if (identities.length) void removeZoneParticipants(roomName, identities).catch(() => console.warn("Could not remove departed zone participants."));
      },
    });
    registerPrivateConversationMessages(this,this.privacy);
    this.initializeConversationActions();
    this.roomKey = "lobby";
    this.map.open(database
      ? await officeRooms.whileOpening(this.officeId, this, readOfficeMapProjection(database, this.officeId))
      : undefined);
    this.world = this.vehicleCollisionIndex.update(this.map.config, this.map.layout, this.collisionRevision, new Map());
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
      changed: (id, status) => { if (status !== "toilet") this.journeys.cancelRestroom(id); },
    });
    this.disposeAvailability = registerAvailabilityMessages(this, this.availability);
    registerSpatialStateMessages(this, id => ({
      spotlight: this.spotlight?.snapshot(), sessionIds: [...(this.proximityBySessionId.get(id) ?? [])],
      groupId: this.proximityGroups.get(id) ?? null, meetingId: this.roomKey, meetingActive: this.meetingMembersBySessionId.has(id),
      zoneIds: [...this.zoneAccess.locks], editorUsername: this.editLock.username, revision: this.map.revision,
    }), client => this.sendMediaZone(client, client.sessionId));
    // A client that missed a props patch (version gap) asks for the full map once.
    this.onMessage("request-office-map", (client: Client) => {
      const now = performance.now();
      if (now - (this.officeMapRequestAt.get(client.sessionId) ?? -Infinity) < MAP_REQUEST_INTERVAL_MS) return;
      this.officeMapRequestAt.set(client.sessionId, now);
      client.send("office-map", this.map.message());
    });
    this.onMessage("map-edit-lock", (client, payload) =>
      this.editLock.request(client.sessionId, payload, result => client.send("map-edit-lock-result", result)));
    registerAvatarMessages(this, {
      players: this.state.players, usernames: this.usernamesBySessionId, lastJump: this.lastJumpAtBySessionId,
      signals: this.personSignals, customCharacter: isCustomCharacterId, ownsCharacter: userOwnsCharacterModel,
      nickname: getAccountNickname,
      nicknameFailed: (error, username, sessionId) => logServerError("realtime", "office.nickname.refresh.failed", error, { username, sessionId }),
    });
    this.onMessage("blaster-shot", (client, payload) => blasterShot(client.sessionId, payload, {
      players: this.state.players, recipients: this.clients, world: () => this.world,
      lastShot: this.lastBlasterShotAtBySessionId, zones: this.mediaZoneBySessionId, usernames: this.usernamesBySessionId,
    }));
    this.onMessage("vehicle", (client, payload) => this.vehicles.dismount(client.sessionId, payload));
    this.onMessage("vehicle-interact", (client, payload) =>
      this.vehicles.interact(client.sessionId, payload, status => client.send("vehicle-interact-status", status)));
    this.deskTravel = new DeskMessages(this.officeId, {
      username: sessionId => this.usernamesBySessionId.get(sessionId),
      admit: sessionId => this.teleportLimiter.admit(sessionId),
      navigationIntent: sessionId => this.navigationIntent(sessionId),
      player: sessionId => this.state.players.get(sessionId),
      start: (sessionId, player, zone, requestId) => this.startDeskRoute(sessionId, player, zone, requestId),
    });
    registerRollingChairMessages(this, { player: id => this.state.players.get(id) });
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
      if (enabled && this.following.has(client.sessionId)) this.following.stop(client.sessionId);
      if (enabled) this.journeys.cancel(client.sessionId);
      else if (!player.vehicleId && !isPositionWalkable(player, this.world)) this.shutIn.free(client.sessionId, player, null);
      this.broadcastGhostMode(client.sessionId, enabled);
    });
    this.following.register(this);
    this.onMessage("wave", (client: Client, payload: unknown) => this.waves.wave(client.sessionId, payload));
    registerMovementMessages(this, {
      player: id => this.state.players.get(id), inputs: this.movementInputs,
      stopTravel: id => this.stopTravel(id),
      activity: (id, nowMs) => {
        const username = this.usernamesBySessionId.get(id);
        if (!username || nowMs - (this.activityRefreshAtBySessionId.get(id) ?? 0) < ACTIVITY_REFRESH_INTERVAL_MS) return;
        this.activityRefreshAtBySessionId.set(id, nowMs);
        void markUserActive(username).catch(() => console.warn("Could not refresh account activity."));
        void markOfficeActive(this.officeId).catch(() => console.warn("Could not refresh office activity."));
      },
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

  /** Both opening paths call the same matchmaker before a seat is given. */
  static async onAuth(_token: string, options: unknown, context: AuthContext) { return admission(options, context); }

  /** Runs when the socket opens. A seat can be a minute old by then, so access is read again. */
  onAuth(client: Client, options: unknown, context: AuthContext) {
    return authenticateOfficeArrival(client.sessionId, {
      now: () => performance.now(), readAccess: () => readJoinAccess(options, context.headers, joinQueries),
      officeId: () => this.officeId, identity: liveKitIdentity, markUserActive, markOfficeActive,
      loadAvailability: (name, maintainer) => this.availability?.load(name, maintainer),
      shuttingDown: () => this.shuttingDown || abandonedJoin(client), places: this.places, people: () => this.state.players.entries(),
      security: this.sessionSecurity, checked: (id, askedAtMs) => this.accessCheck.good(id, askedAtMs),
      replace: (id, username) => this.replaceSession(id, client, username), refuse: refuseJoin,
    });
  }

  private startDeskRoute(sessionId: string, player: PlayerState, zone: RoomLayoutZone, requestId?: string) {
    const locks = this.privacy?.lockedIds() ?? this.zoneAccess.locks;
    if (!this.map.canReturnToDesk(player.username, zone, locks, id => this.zoneAccess.canEnter(sessionId, id))) return false;
    this.following.stop(sessionId);
    this.journeys.start(sessionId, { kind: "desk", zoneId: zone.id }, { requestId });
    return true;
  }

  private replaceSession(existingSessionId: string, client: Client, username: string) {
    replaceOfficeSession(existingSessionId, client.sessionId, username, {
      revokeSpotlight: id => this.revokeSpotlightSession(id, "replace"),
      expireGrace: id => this.connectionGrace.expireNow(id), security: this.sessionSecurity,
      report: (oldId, newId, username) => logServerEvent("realtime", "office.session.replaced", { roomId: this.roomId, officeId: this.officeId, username, replacedSessionId: oldId, replacementSessionId: newId }),
      leave: id => { this.clients.find(existing => existing.sessionId === id)?.leave(SESSION_REPLACED_CLOSE_CODE, REPLACED_SESSION_REASON); },
      ghostOff: id => this.broadcastGhostMode(id, false), player: id => this.state.players.get(id), takeovers: this.placeToTakeOver,
      removePlayer: id => { this.state.players.delete(id); }, refreshVehicles: () => this.refreshVehicleCollisionWorlds(),
      clearSession: id => this.clearSessionState(id),
    });
  }

  private broadcastGhostMode(sessionId: string, enabled: boolean) {
    const payload = { sessionId, enabled };
    for (const client of this.clients) client.send("ghost-mode-status", payload);
  }

  onJoin(client: Client, options: unknown, auth: ArrivingPerson & { mediaIdentity: string }) {
    measureOfficeFrames(client);
    const spawn = arrivalSpawn(client.sessionId, auth.username, options, this.state.players.entries(), () => this.zoneAccess.world(client.sessionId, this.world), this.placeToTakeOver);
    if (!spawn) {
      this.sessionSecurity.finish(auth.username, client.sessionId);
      throw refuseJoin("full", NO_PLACE_LABEL);
    }
    const player = arrivingPlayer(auth, spawn, this.worldVersion);
    this.state.players.set(client.sessionId, player);
    this.usernamesBySessionId.set(client.sessionId, auth.username);
    this.officeRolesBySessionId.set(client.sessionId, auth.officeRole);
    this.sessionSecurity.activate(auth.username, client.sessionId);
    this.mediaIdentityBySessionId.set(client.sessionId, auth.mediaIdentity);
    this.movementInputs.set(client.sessionId, { x: 0, z: 0, receivedAt: performance.now() });
    this.ghostModeBySessionId.set(client.sessionId, false);
    this.autoRoutes.delete(client.sessionId);
    this.mapDelivery.joined(client, options);
    this.activities.send(client);
    client.send("map-edit-lock", { editorUsername: this.editLock.username });
    client.send("ghost-mode-status", { sessionId: client.sessionId, enabled: false });
    client.send(SERVER_VERSION_EVENT, { version: APP_VERSION });
    void recordOfficeActivity(this.officeId, auth.username, "office.join");
    this.updateMeetingMembership();
    this.updatePrivateMembership();
    this.updateProximity();
    logServerEvent("realtime", "office.client.joined", { roomId: this.roomId, officeId: this.officeId, sessionId: client.sessionId, username: auth.username, clientCount: this.clients.length });
  }

  private prepareSessionDeparture(sessionId: string, player: PlayerState | undefined) {
    prepareOfficeDeparture(sessionId, player, {
      removeConversation: id => { this.conversationActions?.removeSession(id); },
      removePrivateSession: (id, departed) => { this.privacy?.removeSession(id, departed); },
      mediaZoneId: id => this.mediaZoneBySessionId.get(id)?.id,
      stopFollowing: id => this.following.depart(id),
    });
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
    const username = this.usernamesBySessionId.get(client.sessionId);
    if (!holdDroppedSession(client.sessionId, username, player, this.shuttingDown, code, {
      security: this.sessionSecurity, movementInputs: this.movementInputs,
      forgetJourney: id => this.journeys.forget(id), routes: this.autoRoutes, grace: this.connectionGrace,
      departed: id => this.departAfterDrop(id), revokeSpotlight: (id, reason) => this.revokeSpotlightSession(id, reason),
    })) return;
    const reconnection = this.allowReconnection(client, RECONNECTION_SEAT_TIMEOUT_SECONDS);
    trackReconnectionSeat(reconnection, this.sessionSecurity, username!, { roomId: this.roomId, officeId: this.officeId, sessionId: client.sessionId });
  }

  /** The connection did not return in time: the seat stays reserved, but the person is away and out of voice. */
  private departAfterDrop(sessionId: string) {
    this.revokeSpotlightSession(sessionId, "drop");
    this.prepareSessionDeparture(sessionId, this.state.players.get(sessionId));
    this.outdoorNeighbors.delete(sessionId);
    this.proximityBySessionId.delete(sessionId);
    this.updateMeetingMembership();
    this.updatePrivateMembership();
    this.updateProximity();
  }

  onReconnect(client: Client) {
    measureOfficeFrames(client);
    const username = this.usernamesBySessionId.get(client.sessionId);
    return restoreOfficeSession(client.sessionId, username, {
      security: this.sessionSecurity, players: this.state.players, grace: this.connectionGrace,
      loadAvailability: (name, maintainer) => this.availability?.load(name, maintainer),
      worldVersion: () => this.worldVersion, accessWorld: id => this.zoneAccess.world(id, this.world),
      setRole: (id, role) => { this.officeRolesBySessionId.set(id, role); },
      applyAvailability: applyPlayerAvailability,
      revokeSpotlight: (id, reason) => this.revokeSpotlightSession(id, reason),
      leave: (code, reason) => { client.leave(code, reason); }, close: (id, code, reason) => { this.closeSession(id, code, reason); },
      readAccess: () => this.accessCheck.reconnect(client.sessionId, username, this.sessionSecurity.token(client.sessionId), joinQueries),
      reportAccessError: error => logServerError("realtime", RECONNECT_ACCESS_FAILED_EVENT_LABEL, error, { officeId: this.officeId, sessionId: client.sessionId }),
      restored: () => this.finishReconnection(client),
    });
  }

  private finishReconnection(client: Client) {
    this.connectionGrace.end(client.sessionId);
    this.activities.send(client);
    this.movementInputs.set(client.sessionId, { x: 0, z: 0, receivedAt: performance.now() });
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
    this.mediaZones?.disconnect(client.sessionId);
    logServerEvent("realtime", "office.client.left", { roomId: this.roomId, officeId: this.officeId, sessionId: client.sessionId, username, code, clientCount: this.clients.length });
    this.editLock.release(client.sessionId);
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
    this.activities.leave(sessionId);
    this.personSignals.forget(sessionId);
    this.invalidateRouteIntent(sessionId);
    this.accessCheck.forget(sessionId);
    this.mapDelivery.left(sessionId);
    this.routeIntentRevisionBySessionId.delete(sessionId);
    this.zoneAccess.forget(sessionId);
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
      this.outdoorNeighbors, this.proximityBySessionId, this.proximityGroups, this.meetingMembersBySessionId,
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
    for (const rooms of OfficeRoom.roomsByOffice.values()) for (const room of rooms) room.voice.addAudiences(admit);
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
    this.activities.dispose();
    this.personSignals.dispose();
    officeRooms.closed(this);
    this.connectionGrace.clear();
    this.accessCheck.stop();
    this.mediaZones?.dispose();
    OfficeRoom.routeSearchPool?.removeSnapshot(this.roomId);
    for (const sessionId of this.routeIntentRevisionBySessionId.keys()) this.invalidateRouteIntent(sessionId);
    this.routeIntentRevisionBySessionId.clear();
    this.following.dispose();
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
    if (!mayEditMap(role)) this.editLock.release(sessionId);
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
    return rooms.length ? Math.min(...rooms.map(room => room.map.desksVersion)) : null;
  }

  static async prepareDeskAssignment(fence: DeskAssignmentFence) {
    const rooms = OfficeRoom.roomsByOffice.get(fence.officeId) ?? new Set<OfficeRoom>();
    if ([...rooms].some(room => room.map.desksVersion > fence.expectedConfigVersion))
      throw new DeskAssignmentError("conflict", DESK_ASSIGNMENT_MAP_CHANGED_LABEL);
    const operation = deskAssignmentFences.prepare(fence);
    const preparations = [...rooms].map(room => {
      room.zoneAccess.refresh();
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

  static updateDeskZone(officeId: string, update: DeskUpdate) {
    const rooms = OfficeRoom.roomsByOffice.get(officeId) ?? new Set<OfficeRoom>();
    for (const room of rooms) room.applyDeskZoneUpdate(update);
    logServerEvent("realtime", "office.desk-zone.updated", { officeId, zoneId: update.id, ownerUsername: update.ownerUsername, roomCount: rooms.size });
  }

  private applyDeskZoneUpdate(update: DeskUpdate) {
    const nextZone = this.map.updateDesk(update);
    if (!nextZone) return;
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
  private readonly mapDelivery = new OfficeMapDelivery(() => this.map.message());

  /** The map for the person whose sign-in is inside this office now, or null. */
  static mapForPersonInside(officeId: string, token: string) {
    const inside = (room: OfficeRoom) => room.peopleWithAccess().some(person => person.token === token && !room.sessionSecurity.isRevoked(person.sessionId));
    return [...OfficeRoom.roomsByOffice.get(officeId) ?? []].find(inside)?.mapDelivery.read() ?? null;
  }

  private applyMapConfig(config: unknown, configVersion = this.map.configVersion, desksVersion = Math.max(configVersion, this.map.desksVersion)) {
    const result = this.map.apply({ config, configVersion, desksVersion }, {
      players: this.state.players, ghosts: this.ghostModeBySessionId,
      desks: this.deskTravel, journeys: this.journeys, shutIn: this.shutIn,
      invalidateNavigation: () => {
        this.invalidateRouteSearchRoom();
        this.navigationGeometryRevision += 1;
        this.collisionRevision += 1;
      },
      seatsChanged: () => this.seatOffers.seatsChanged(),
      privacyChanged: () => this.privacy?.mapChanged(this.privateFrame()),
      assignment: () => deskAssignmentFences.current(this.officeId),
      releaseAssignment: operationId => this.privacy?.releaseAssignment(operationId),
      refreshCollision: () => this.refreshVehicleCollisionWorlds(),
      vehicleId: id => this.vehicleCollisionIndex.vehicleIdForProp(id),
      exited: id => this.clients.find(client => client.sessionId === id)?.send("vehicle-exited", {}),
      updateWorld: (changed, zones) => {
        if (changed) this.worldVersion += 1;
        this.zoneAccess.locks = new Set([...this.zoneAccess.locks].filter(id => zones.has(id)));
        return this.worldVersion;
      },
      world: () => this.world,
      freePlace: (id, player) => this.freePlaceSearch(id, player),
      noPlace: id => this.closeSession(id, NO_PLACE_CLOSE_CODE, NO_PLACE_LABEL),
    });
    if (!result) return;
    const { impact, affectedOwners, relocatedPlayers, previousConfig } = result;
    const { worldGeometryChanged, navigationChanged, seatsChanged } = impact;
    logServerEvent("realtime", "office.map.applied", { roomId: this.roomId, officeId: this.officeId, worldGeometryChanged, navigationChanged, seatsChanged, changedPropCount: impact.changedPropIds.length, worldVersion: this.worldVersion, playerCount: this.state.players.size, relocatedPlayers });
    const patch = this.map.nextPatch(previousConfig);
    this.mapDelivery.changed(this.clients, (event, payload, options) => this.broadcast(event, payload, options as never), patch);
    this.updatePrivateMembership();
    this.updateProximity();
    sendDeskAssignmentNotices(this.clients, this.usernamesBySessionId, affectedOwners, this.officeId, this.map.desksVersion);
  }

  /** Keep collision footprints aligned with movable vehicle props in the scene. */
  private refreshVehicleCollisionWorlds() {
    if (this.steppingMovement) {
      this.vehicleCollisionRefreshPending = true;
      return;
    }
    const movedProps = vehiclePoseOverrides(this.state.players.values());

    const previousWorld = this.world;
    this.world = this.vehicleCollisionIndex.update(this.map.config, this.map.layout, this.collisionRevision, movedProps);
    if (previousWorld !== this.world) {
      this.dynamicCollisionRevision += 1;
    }
    this.vehicleCollisionRefreshPending = false;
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
    const snapshot = { roomId: this.roomId, revision, world: this.world, seatLayout: { props: this.map.layout.props, zones: this.map.layout.zones } };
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

  private initializeConversationActions() {
    if (!this.conversations) return;
    this.conversationActions = new ConversationActions(this.officeId,this,{players:this.state.players,security:this.sessionSecurity,conversations:this.conversations,
      editingSessionId:()=>this.editLock.sessionId,
      place: () => ({ zones: this.map.layout.zones, lockedZoneIds: this.privacy?.lockedIds() ?? this.zoneAccess.locks, mayEnter: (sessionId, zoneId) => this.zoneAccess.canEnter(sessionId, zoneId) }),
      walk: (sessionId, aim, options) => this.travel(sessionId, aim, options),
      canReachRoom: (sessionIds, zoneId) => this.journeys.canReachRoom(sessionIds, zoneId),
      lockForMeeting: (zoneId, sessionIds) => this.zoneAccess.lockForMeeting(zoneId, sessionIds, Date.now()),
      send:(id,event,payload)=>{this.clients.find(client=>client.sessionId===id)?.send(event,payload);},broadcast:(event,payload)=>this.broadcast(event,payload)});
  }

  private privateFrame() { return privateAccessFrame(this.map.layout.zones,this.state.players,this.sessionSecurity,this.mediaZoneBySessionId); }

  private readonly zoneAccess = new RoomZoneAccess({
    privacy: () => this.privacy, zones: () => this.map.layout.zones,
    frame: () => this.privateFrame(), sessions: () => this.state.players.keys(),
    invalidateIntent: id => this.invalidateRouteIntent(id),
    invalidateRoutes: () => this.invalidateRouteSearchRoom(),
    geometryChanged: () => { this.navigationGeometryRevision += 1; },
    project: () => { this.updateMeetingMembership(); this.updateProximity(); },
    publish: locks => this.broadcast("zone-locks", { zoneIds: [...locks] }),
    deliver: events => deliverPrivateAccessEvents(this, events),
  });

  private routeSessionIsActive(sessionId: string, player: PlayerState) {
    return !player.username || (!this.sessionSecurity.isRevoked(sessionId) && this.sessionSecurity.activeSession(player.username) === sessionId);
  }

  private readonly voice = new RoomConversations({
    players: this.state.players, usernames: this.usernamesBySessionId, identities: this.mediaIdentityBySessionId,
    zones: this.mediaZoneBySessionId, meetings: this.meetingMembersBySessionId, privateZones: this.privateZoneIdBySessionId,
    security: this.sessionSecurity, privacy: () => this.privacy,
    group: id => this.proximityGroups.get(id), groupName: id => proximityRoomName(this.officeId, id),
    spotlight: username => this.spotlight?.grant(username, false)?.roomName,
    refresh: () => this.refreshConversations(), snapshot: id => this.conversations?.snapshot(id),
  });

  private refreshConversations() {
    if (!this.conversations) return;
    this.zoneAccess.refresh();
    const changed = this.conversations.reconcile(this.voice.members());
    if (changed) for (const client of this.clients) client.send(CONVERSATION_SNAPSHOT_EVENT, this.conversations.snapshot(client.sessionId));
    this.conversationActions?.refresh(changed);
  }

  static getConversationMediaGrant(officeId: string, username: string, identity: string) {
    for (const room of OfficeRoom.roomsByOffice.get(officeId) ?? []) {
      const id = room.voice.activeId(username, identity);
      if (id) return room.voice.grant(id, username);
    }
    return Promise.resolve(null);
  }

  static getConversationSnapshot(officeId: string, username: string, identity: string): ConversationSnapshot | null {
    for (const room of OfficeRoom.roomsByOffice.get(officeId) ?? []) {
      const snapshot = room.voice.snapshot(username, identity);
      if (snapshot) return snapshot;
    }
    return null;
  }

  private updateMeetingMembership() {
    this.updatePrivateMembership();
  }

  static isMeetingMember(officeId: string, username: string, identity: string, roomKey = "lobby") {
    for (const room of OfficeRoom.roomsByOffice.get(officeId) ?? []) {
      if (room.voice.isMeetingMember(username, identity, roomKey)) return true;
    }
    return false;
  }

  static getProximityGroupId(officeId: string, username: string, identity: string) {
    for (const room of OfficeRoom.roomsByOffice.get(officeId) ?? []) {
      const group = room.voice.proximityGroup(username, identity);
      if (group) return group;
    }
    return null;
  }

  static getPrivateVoiceZoneId(officeId: string, username: string, identity: string) {
    for (const room of OfficeRoom.roomsByOffice.get(officeId) ?? []) {
      const zone = room.voice.privateZone(username, identity);
      if (zone !== undefined) return zone;
    }
    return null;
  }

  static async getVoiceRoomForModeration(officeId: string, actorUsername: string, actorIdentity: string, targetUsername?: string) {
    const grant = await OfficeRoom.getConversationMediaGrant(officeId, actorUsername, actorIdentity);
    return moderationAudience(grant, actorIdentity, id => proximityRoomName(officeId, id), targetUsername);
  }

  private updatePrivateMembership() {
    this.mediaZones?.reconcile();
  }

  private sendMediaZone(client: Client, sessionId: string) {
    this.mediaZones?.sendSnapshot(client, sessionId);
  }

  private updateProximity() {
    const online = [...this.state.players.entries()].filter(([sessionId, player]) => player.presence === "online" && !this.meetingMembersBySessionId.has(sessionId) && !this.privateZoneIdBySessionId.has(sessionId));
    const { neighbors, indoor, candidatePairCount, possiblePairCount } = voiceNeighbors(online, this.outdoorNeighbors, this.world.proximityRadius, this.map.layout);
    this.outdoorNeighbors = neighbors;
    const next = voiceAudienceNeighbors(neighbors, indoor, this.proximityBySessionId);
    realtimeRuntimeMetrics.increment("proximityPairChecks", candidatePairCount);
    realtimeRuntimeMetrics.increment("proximityPossiblePairs", possiblePairCount);
    for (const [sessionId, nearby] of next) {
      const previous = this.proximityBySessionId.get(sessionId) ?? new Set<string>();
      if (!sameSet(previous, nearby)) {
        this.clients.find((client) => client.sessionId === sessionId)?.send("proximity", { sessionIds: [...nearby] });
      }
    }
    this.proximityBySessionId = next;

    const { moves, leavers } = this.proximityGroups.update(neighbors, performance.now(), indoor);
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
    this.following.stop(sessionId);
    this.journeys.start(sessionId, aim, options);
  }

  /** The person stops: with a key, with the Stop button, or by moving on their own. */
  private stopTravel(sessionId: string) {
    this.deskTravel?.invalidate(sessionId, { status: "cancelled" });
    this.navigationIntent(sessionId);
    this.following.stop(sessionId);
    this.journeys.cancel(sessionId);
  }

  /** What decides where this person can be put when the own place is closed. */
  private freePlaceSearch(sessionId: string, player: PlayerState) {
    return {
      world: this.zoneAccess.world(sessionId, worldForVehicle(player, this.world)),
      others: [...this.state.players.entries()].filter(([id]) => id !== sessionId).map(([, { x, z }]) => ({ x, z })),
      zones: this.map.layout.zones,
      heightAt: groundHeight(this.map.layout),
    };
  }

  /** Office size, parked cars and locked rooms as they count for this person now. A driver takes the car along. */
  private journeyWorld(sessionId: string, player: PlayerState) {
    return this.zoneAccess.world(sessionId, player.vehicleId
      ? { ...worldForVehicle(player, this.world), playerRadius: Math.max(this.world.playerRadius, VEHICLE_COLLISION_RADIUS_M) }
      : this.world);
  }

  private createJourneys() {
    return new Journeys({
      nowMs: () => performance.now(),
      player: id => { const player = this.state.players.get(id); return player?.presence === "online" && this.routeSessionIsActive(id, player) ? player : undefined; },
      people: () => [...this.state.players.entries()].filter(([, player]) => player.presence === "online"),
      zones: () => this.map.layout.zones,
      seatPosition: seatId => this.map.seats.has(seatId) ? this.map.layout.props.find(prop => prop.id === parseRoomPropSeatReference(seatId).propId) : undefined,
      mayEnter: (id, zoneId) => this.zoneAccess.canEnter(id, zoneId),
      searchDelayMs: id => this.routeWorkLimiter.admit(id) ? 0 : this.routeWorkLimiter.delayMs(id),
      farthestTalkM: () => farthestTalkM(this.world),
      search: (id, player, journey) => this.submitRouteSearch({ start: { x: player.x, z: player.z }, sessionId: id, world: this.journeyWorld(id, player), priority: "interactive", journey }),
      wayIsFree: (id, player, from, points) => routeIsWalkable(from, points, this.journeyWorld(id, player)),
      walk: (id, player, points, aim) => {
        this.movementInputs.set(id, { x: 0, z: 0, receivedAt: performance.now() });
        const route = createJourneyRoute(player, points, this.world.movementSpeed, aim);
        this.autoRoutes.set(id, route);
        return route;
      },
      halt: id => { if (!this.autoRoutes.get(id)?.followTargetSessionId) this.autoRoutes.delete(id); },
      leaveVehicle: (id, player) => this.exitVehicle(id, player),
      sit: (_id, player, seatId) => takeSeat(player, seatId, this.map.layout.props, this.state.players.values()),
      freeShutIn: (id, player) => this.shutIn.free(id, player, "shut-in"),
      send: (id, status) => this.clients.find(client => client.sessionId === id)?.send(JOURNEY_STATUS_EVENT, status),
    });
  }

  private previousTickStartedAtMs: number | undefined;
  private readonly simulation = new OfficeSimulation({
    players: this.state.players, inputs: this.movementInputs, routes: this.autoRoutes,
    ghosts: this.ghostModeBySessionId, lastHint: this.ghostHintAtBySessionId, mediaZones: this.mediaZoneBySessionId,
    seatOffers: this.seatOffers, journeys: this.journeys, following: this.following,
    nowMs: () => performance.now(), freeTrapped: now => this.shutIn.tick(now),
    deadlineDue: () => this.privacy?.deadlineDue() ?? false,
    world: () => this.world, zones: () => this.map.layout.zones,
    accessWorld: (id, world) => this.zoneAccess.world(id, world),
    canEnter: (id, zone) => this.zoneAccess.canEnter(id, zone),
    hint: id => this.clients.find(client => client.sessionId === id)?.send("ghost-mode-hint", {}),
    vehiclesMoved: () => this.refreshVehicleCollisionWorlds(),
    project: () => { this.updateMeetingMembership(); this.updateProximity(); },
    count: skip => realtimeRuntimeMetrics.increment(skip),
  });

  private step(deltaSeconds: number) {
    const startedAtMs = performance.now();
    const previousStartedAtMs = this.previousTickStartedAtMs;
    this.previousTickStartedAtMs = startedAtMs;
    this.steppingMovement = true;
    const occupied = this.state.players.size > 0;
    try { this.simulation.tick(deltaSeconds); this.activities.tick(); }
    finally {
      this.steppingMovement = false;
      if (this.vehicleCollisionRefreshPending) this.refreshVehicleCollisionWorlds();
      realtimeRuntimeMetrics.recordTick(performance.now() - startedAtMs, previousStartedAtMs === undefined ? undefined : startedAtMs - previousStartedAtMs, occupied);
    }
  }

  private readonly vehicles = new OfficeVehicles({
    players: this.state.players, props: () => this.map.layout.props,
    invalidateDesk: id => this.deskTravel?.invalidate(id),
    cancelTravel: id => { this.navigationIntent(id); this.journeys.cancel(id); },
    clearRoute: id => this.autoRoutes.delete(id),
    refreshCollision: () => this.refreshVehicleCollisionWorlds(),
    exitWorld: (id, player) => this.zoneAccess.world(id, worldForVehicle(player, this.world)),
    moved: () => this.simulation.moved(),
    activity: (id, action, vehicle) => {
      const username = this.usernamesBySessionId.get(id);
      if (username) void recordOfficeActivity(this.officeId, username, action, vehicle);
    },
    exited: id => this.clients.find(client => client.sessionId === id)?.send("vehicle-exited", {}),
  });

  private exitVehicle(id: string, player: PlayerState) {
    return this.vehicles.exit(id, player);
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
