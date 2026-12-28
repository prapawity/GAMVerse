import type { JourneyReason, JourneyStatus, PlayerState, Position, RoomLayoutZone } from "@gammyverse/shared";
import { hasVoiceRoom, zoneAtWithExitMargin } from "@gammyverse/shared";
import { PERSON_SPACING_M, type JourneyGoal, type JourneySearch } from "./journeySearch.js";
import type { WalkedRoute } from "./routeProgress.js";
import type { RouteSearchResult } from "./routeSearchProtocol.js";
import { accessibleRestrooms, insideRestroom } from "./restroomJourneys.js";

/** What somebody walks to. */
export type JourneyAim =
  | { kind: "place"; at: Position; doubleClick?: boolean }
  | { kind: "person"; sessionId: string }
  | { kind: "room"; zoneId: string }
  | { kind: "restroom" }
  | { kind: "seat"; seatId: string }
  | { kind: "desk"; zoneId: string };
/** How a journey ended, for whoever asked for it. */
export type JourneyOutcome = "arrived" | "cancelled" | "replaced" | JourneyReason;
export type JourneyOptions = { requestId?: string; onStart?: () => void; onEnd?: (outcome: JourneyOutcome) => void };

/** What journeys need from the office room. The room keeps every decision about positions, locks and seats. */
export type JourneyRoom = {
  nowMs(): number;
  /** Only people who are in the office at this moment. */
  player(sessionId: string): PlayerState | undefined;
  people(): Iterable<[string, PlayerState]>;
  zones(): RoomLayoutZone[];
  /** Where a seat stands, or undefined when there is no such seat. */
  seatPosition(seatId: string): Position | undefined;
  mayEnter(sessionId: string, zoneId: string): boolean;
  /** 0 when this person may search now, else how long to wait. */
  searchDelayMs(sessionId: string): number;
  /** The farthest from a person outdoors that a visitor may stand. */
  farthestTalkM(): number;
  /** Null when the search was refused or withdrawn. */
  search(sessionId: string, player: PlayerState, search: JourneySearch): Promise<RouteSearchResult | null>;
  /** Checks a way against the office as it is now, with its locked rooms and parked cars. */
  wayIsFree(sessionId: string, player: PlayerState, from: Position, points: readonly Position[]): boolean;
  /** Sets the person walking and returns the route, which moves on from tick to tick. */
  walk(sessionId: string, player: PlayerState, points: Position[], aim: JourneyAim): WalkedRoute;
  halt(sessionId: string): void;
  leaveVehicle(sessionId: string, player: PlayerState): boolean;
  sit(sessionId: string, player: PlayerState, seatId: string): boolean;
  /** Moves somebody who is shut in to open ground. False when that was not needed or not possible. */
  freeShutIn(sessionId: string, player: PlayerState): boolean;
  send(sessionId: string, status: JourneyStatus): void;
};

type Journey = {
  sessionId: string;
  aim: JourneyAim;
  options: JourneyOptions;
  startedAtMs: number;
  /** Whoever has no way by then is told so. It counts from when the person last had one. */
  patienceEndsAtMs: number;
  searching: boolean;
  nextSearchAtMs?: number;
  /** Where the visited person stood when the way was searched last. */
  personAt?: Position;
  route?: WalkedRoute;
  destination?: Position;
  announced?: Position;
  seatId?: string;
  /** The person who is visited, also after they have left. */
  personName?: string;
  nextRefusalCheckAtMs: number;
  heldUpCount: number;
  freed: boolean;
  checkWay: boolean;
  mountedPlayer?: PlayerState;
};

const SEARCH_RETRY_MS = 200;
const SEARCH_PATIENCE_MS = 10_000;
/** Whoever is visited may walk on for this long before the visitor gives up. */
const JOURNEY_MAX_MS = 180_000;
const MAX_HELD_UP_COUNT = 3;
/** A visited person who walks this far on is followed with a new way. */
const PERSON_MOVED_M = 1.5;
/** A walk ends so near to its last point. */
const ARRIVAL_TOLERANCE_M = 0.05;
const DESTINATION_CHANGED_M = 0.5;
const WAY_CHECKS_PER_TICK = 6;
/** Whether the visited person left or the room was locked is looked up this often. */
const REFUSAL_CHECK_INTERVAL_MS = 200;
const SPOT_STEP_M = 0.3;
const SPOT_REACH_M = 3;

const distance = (a: Position, b: Position) => Math.hypot(a.x - b.x, a.z - b.z);

/**
 * The walks that the office makes for somebody: to a place, a person, a room, a seat or the own desk. A journey lasts
 * until the person has arrived, stops it, or is told why it cannot be done. It searches again when the way changes.
 */
export class Journeys {
  private readonly bySession = new Map<string, Journey>();

  constructor(private readonly room: JourneyRoom) {}

  start(sessionId: string, aim: JourneyAim, options: JourneyOptions = {}) {
    const player = this.room.player(sessionId);
    if (!player) return;
    const journey = this.replace(sessionId, aim, options);
    this.room.halt(sessionId);
    const refusal = this.refusal(journey);
    if (refusal) return this.end(journey, refusal);
    if (player.vehicleId && aim.kind !== "place" && aim.kind !== "person" && !this.room.leaveVehicle(sessionId, player)) return this.end(journey, "in-the-way");
    this.search(journey);
  }

  /** Whether all of these people find a way and each a free spot in this room. Nobody is moved for that. */
  async canReachRoom(sessionIds: readonly string[], zoneId: string): Promise<boolean> {
    const taken: Position[] = [], occupiedSeatIds: string[] = [];
    for (const sessionId of sessionIds) {
      const player = this.room.player(sessionId);
      if (!player) return false;
      const result = await this.room.search(sessionId, player, { goal: { kind: "room", zoneId }, taken: [...taken], occupiedSeatIds: [...occupiedSeatIds] }).catch(() => null);
      if (!result?.points || !result.destination) return false;
      taken.push(result.destination);
      if (result.propId) occupiedSeatIds.push(result.propId);
    }
    return true;
  }

  has(sessionId: string) { return this.bySession.has(sessionId); }

  /** A status change withdraws a restroom search without affecting another destination. */
  cancelRestroom(sessionId: string) {
    return this.bySession.get(sessionId)?.aim.kind === "restroom" && this.cancel(sessionId);
  }

  /** The person stopped it: with a key, a button, or by going somewhere else. */
  cancel(sessionId: string, message?: string): boolean {
    const journey = this.bySession.get(sessionId);
    if (!journey) return false;
    this.finish(journey, "cancelled");
    this.send(journey, { status: "cancelled", ...(message ? { message } : {}) });
    return true;
  }

  /** The person left the office or was moved by other means. Nobody walks any more, so nothing is said. */
  forget(sessionId: string) {
    const journey = this.bySession.get(sessionId);
    if (journey) this.finish(journey, "cancelled");
  }

  /** Furniture, walls or locks changed. Ways are checked a few at a time, so many walkers do not hold up a tick. */
  mapChanged() { for (const journey of this.bySession.values()) journey.checkWay = true; }

  /** The desks for whose owners a journey is under way. */
  toDesks(): Array<{ sessionId: string; zoneId: string }> {
    return [...this.bySession.values()].flatMap(({ sessionId, aim }) => aim.kind === "desk" ? [{ sessionId, zoneId: aim.zoneId }] : []);
  }

  tick() {
    const nowMs = this.room.nowMs();
    let wayChecks = 0;
    for (const journey of [...this.bySession.values()]) {
      const player = this.room.player(journey.sessionId);
      if (!player) { this.forget(journey.sessionId); continue; }
      if (nowMs >= journey.nextRefusalCheckAtMs) {
        journey.nextRefusalCheckAtMs = nowMs + REFUSAL_CHECK_INTERVAL_MS;
        const refusal = this.refusal(journey) ?? (nowMs - journey.startedAtMs > JOURNEY_MAX_MS ? "busy" : null);
        if (refusal) { this.end(journey, refusal); continue; }
      }
      if (journey.checkWay && journey.route && wayChecks < WAY_CHECKS_PER_TICK) {
        wayChecks += 1;
        journey.checkWay = false;
        if (!this.room.wayIsFree(journey.sessionId, player, player, journey.route.points.slice(journey.route.index))) { this.stand(journey); this.search(journey); continue; }
      }
      if (journey.searching) {
        // An answer that comes after that is for nobody any more.
        if (!journey.route && nowMs >= journey.patienceEndsAtMs) this.end(journey, "busy");
        continue;
      }
      if (journey.nextSearchAtMs !== undefined ? nowMs >= journey.nextSearchAtMs : this.personWalkedOn(journey)) this.search(journey);
    }
  }

  /** The walk is over: the last point is reached. */
  arrived(sessionId: string) {
    const journey = this.bySession.get(sessionId), player = this.room.player(sessionId);
    if (!journey || !player) return;
    this.dropRoute(journey);
    this.clearMount(journey);
    // The person walked on meanwhile: the new way is on its way.
    if (journey.searching || journey.nextSearchAtMs !== undefined) return;
    const person = journey.aim.kind === "person" ? this.room.player(journey.aim.sessionId) : undefined;
    if (person) {
      if (this.leftBehind(journey, player, person)) return this.search(journey);
      player.rotation = Math.atan2(person.x - player.x, person.z - player.z);
    }
    if (journey.seatId && !this.room.sit(sessionId, player, journey.seatId)) {
      if (journey.aim.kind === "seat") return this.end(journey, "seat-taken");
      return this.search(journey);
    }
    this.finish(journey, "arrived");
    this.send(journey, { status: "arrived", destination: { x: player.x, z: player.z } });
  }

  /** Something stands in the way that was not there when the way was searched. */
  heldUp(sessionId: string) {
    const journey = this.bySession.get(sessionId);
    if (!journey) return;
    journey.heldUpCount += 1;
    if (journey.heldUpCount > MAX_HELD_UP_COUNT) return this.end(journey, "in-the-way");
    this.stand(journey);
    if (!journey.searching) this.search(journey);
  }

  private replace(sessionId: string, aim: JourneyAim, options: JourneyOptions): Journey {
    const previous = this.bySession.get(sessionId);
    if (previous) this.finish(previous, "replaced");
    const nowMs = this.room.nowMs();
    const person = aim.kind === "person" ? this.room.player(aim.sessionId) : undefined;
    const journey: Journey = { sessionId, aim, options, personName: person && (person.displayName || person.username), nextRefusalCheckAtMs: nowMs + REFUSAL_CHECK_INTERVAL_MS, startedAtMs: nowMs, patienceEndsAtMs: nowMs + SEARCH_PATIENCE_MS, searching: false, heldUpCount: 0, freed: false, checkWay: false };
    this.bySession.set(sessionId, journey);
    return journey;
  }

  private zoneAt(at: Position) { return zoneAtWithExitMargin(at, this.room.zones()); }

  /** A reason that ends the journey at any time, or null. */
  private refusal({ sessionId, aim, destination }: Journey): JourneyReason | null {
    if (aim.kind === "restroom") {
      if (this.room.player(sessionId)?.status !== "toilet") return "no-way";
      const zones = this.room.zones();
      if (!zones.some(zone => zone.kind === "restroom")) return "no-way";
      const allowed = accessibleRestrooms(zones, id => this.room.mayEnter(sessionId, id));
      if (!allowed.length) return "locked";
      return destination && !insideRestroom(destination, allowed) ? "no-way" : null;
    }
    let zone: RoomLayoutZone | null | undefined;
    if (aim.kind === "person") {
      const person = this.room.player(aim.sessionId);
      if (!person || aim.sessionId === sessionId) return "person-left";
      zone = this.zoneAt(person);
    } else if (aim.kind === "place") zone = this.zoneAt(aim.at);
    else if (aim.kind === "seat") {
      const seat = this.room.seatPosition(aim.seatId);
      if (!seat) return "seat-taken";
      zone = this.zoneAt(seat);
    }
    else {
      zone = this.room.zones().find(item => item.id === aim.zoneId);
      if (!zone) return "no-way";
    }
    if (!zone || !hasVoiceRoom(zone) || this.room.mayEnter(sessionId, zone.id)) return null;
    return this.zoneAt(this.room.player(sessionId)!)?.id === zone.id ? null : "locked";
  }

  /**
   * Whether the visited person went out of reach after the way was searched. The found place itself always counts as
   * arrived, however far away it had to be in a crowd; otherwise the same search would be made again and again.
   */
  private leftBehind({ personAt }: Journey, player: Position, person: Position) {
    if (!personAt) return true;
    const room = this.zoneAt(person)?.id;
    if (room !== this.zoneAt(personAt)?.id) return true;
    return !room && distance(personAt, person) > ARRIVAL_TOLERANCE_M && distance(player, person) > this.room.farthestTalkM() + ARRIVAL_TOLERANCE_M;
  }

  private personWalkedOn({ aim, personAt }: Journey) {
    const person = aim.kind === "person" ? this.room.player(aim.sessionId) : undefined;
    return Boolean(person && personAt && distance(person, personAt) > PERSON_MOVED_M);
  }

  private search(journey: Journey) {
    const { sessionId, aim } = journey, player = this.room.player(sessionId);
    if (!player) return;
    const delayMs = this.room.searchDelayMs(sessionId);
    if (delayMs > 0) { journey.nextSearchAtMs = this.room.nowMs() + delayMs; return; }
    const person = aim.kind === "person" ? this.room.player(aim.sessionId) : undefined;
    if (aim.kind === "person" && !person) return this.end(journey, "person-left");
    const goal: JourneyGoal = aim.kind === "person" ? { kind: "beside", at: { x: person!.x, z: person!.z } }
      : aim.kind === "desk" ? { kind: "seat-in-room", zoneId: aim.zoneId }
      : aim.kind === "restroom" ? { kind: "restroom", zoneIds: accessibleRestrooms(this.room.zones(), id => this.room.mayEnter(sessionId, id)).map(zone => zone.id) } : aim;
    journey.personAt = person && { x: person.x, z: person.z };
    journey.searching = true;
    journey.nextSearchAtMs = undefined;
    const occupiedSeatIds = [...this.room.people()].flatMap(([id, other]) => id !== sessionId && other.sittingPropId ? [other.sittingPropId] : []);
    void this.room.search(sessionId, player, { goal, taken: this.taken(sessionId), occupiedSeatIds }).catch(() => null).then(result => this.found(journey, result));
  }

  private found(journey: Journey, result: RouteSearchResult | null) {
    const { sessionId, aim } = journey, player = this.room.player(sessionId);
    if (this.bySession.get(sessionId) !== journey) return;
    journey.searching = false;
    if (!player) return this.forget(sessionId);
    const refusal = this.refusal(journey);
    if (refusal) return this.end(journey, refusal);
    if (!result) return this.searchLater(journey);
    if (result.points === null) {
      // A car does not fit everywhere: the rest of the way is walked.
      if (player.vehicleId) return this.room.leaveVehicle(sessionId, player) ? this.searchLater(journey) : this.end(journey, "in-the-way");
      if (!journey.freed && result.reason === "shut-in" && this.room.freeShutIn(sessionId, player)) { journey.freed = true; return this.searchLater(journey); }
      return this.end(journey, result.reason ?? "no-way");
    }
    let points = result.points, destination = result.destination ?? points.at(-1) ?? { x: player.x, z: player.z };
    const taken = this.taken(sessionId);
    if (!result.propId && taken.some(other => distance(other, destination) < PERSON_SPACING_M)) {
      const free = this.spotBeside(destination, points.at(-2) ?? player, taken, sessionId, player, journey.personAt);
      if (!free) return this.searchLater(journey);
      destination = free; points = [...points.slice(0, -1), free];
    }
    // The person may have walked on along the old way, and the office may have changed.
    if (aim.kind === "restroom" && !insideRestroom(destination, accessibleRestrooms(this.room.zones(), id => this.room.mayEnter(sessionId, id)))) return this.searchLater(journey);
    if (!this.room.wayIsFree(sessionId, player, player, points)) { this.stand(journey); return this.searchLater(journey); }
    journey.seatId = aim.kind === "seat" || aim.kind === "desk" ? result.propId : undefined;
    this.walk(journey, player, points, destination);
  }

  private walk(journey: Journey, player: PlayerState, points: Position[], destination: Position) {
    journey.route = this.room.walk(journey.sessionId, player, points, journey.aim);
    if (player.ridingHorse) journey.mountedPlayer = player;
    journey.destination = destination;
    if (!journey.announced) journey.options.onStart?.();
    if (!journey.announced || distance(journey.announced, destination) > DESTINATION_CHANGED_M) {
      journey.announced = destination;
      this.send(journey, { status: "started", destination });
    }
    if (!points.length) { this.room.halt(journey.sessionId); this.arrived(journey.sessionId); }
  }

  /** Two people who searched at the same time may have found the same spot. The later one takes a free one near it. */
  private spotBeside(destination: Position, from: Position, taken: readonly Position[], sessionId: string, player: PlayerState, person?: Position): Position | null {
    const room = this.zoneAt(destination)?.id;
    const nearPerson = (at: Position) => !person || room !== undefined || distance(at, person) <= this.room.farthestTalkM();
    for (let reachM = SPOT_STEP_M; reachM <= SPOT_REACH_M; reachM += SPOT_STEP_M) {
      const spots = Math.ceil(2 * Math.PI * reachM / SPOT_STEP_M);
      for (let spot = 0; spot < spots; spot += 1) {
        const angle = spot / spots * 2 * Math.PI, at = { x: destination.x + Math.cos(angle) * reachM, z: destination.z + Math.sin(angle) * reachM };
        if (taken.every(other => distance(other, at) >= PERSON_SPACING_M) && this.zoneAt(at)?.id === room && nearPerson(at) && this.room.wayIsFree(sessionId, player, from, [at])) return at;
      }
    }
    return null;
  }

  /** Where other people stand, or will stand when they are walking. */
  private taken(sessionId: string): Position[] {
    return [...this.room.people()].flatMap(([id, other]) => {
      if (id === sessionId) return [];
      const journey = this.bySession.get(id), at = journey?.route && journey.destination ? journey.destination : other;
      return [{ x: at.x, z: at.z }];
    });
  }

  private searchLater(journey: Journey) {
    const nowMs = this.room.nowMs();
    // Whoever has a way walks on along it, however long another search takes.
    if (!journey.route && nowMs >= journey.patienceEndsAtMs) this.end(journey, "busy");
    else journey.nextSearchAtMs = nowMs + SEARCH_RETRY_MS;
  }

  /** The person has no way any more, so the patience for the next one begins. */
  private dropRoute(journey: Journey) {
    if (journey.route) journey.patienceEndsAtMs = this.room.nowMs() + SEARCH_PATIENCE_MS;
    journey.route = undefined;
  }

  private stand(journey: Journey) {
    this.clearMount(journey);
    this.dropRoute(journey);
    this.room.halt(journey.sessionId);
  }

  private end(journey: Journey, reason: JourneyReason) {
    this.finish(journey, reason);
    this.send(journey, { status: reason === "in-the-way" ? "blocked" : "unreachable", reason });
  }

  private clearMount(journey: Journey) {
    if (journey.mountedPlayer) journey.mountedPlayer.ridingHorse = false;
    journey.mountedPlayer = undefined;
  }

  private finish(journey: Journey, outcome: JourneyOutcome) {
    this.clearMount(journey);
    this.bySession.delete(journey.sessionId);
    if (outcome !== "arrived") this.room.halt(journey.sessionId);
    journey.options.onEnd?.(outcome);
  }

  private send({ sessionId, aim, options, personName }: Journey, status: JourneyStatus) {
    this.room.send(sessionId, { ...status, ...(status.status === "started" ? { lastMoveSeq: this.room.player(sessionId)?.lastMoveSeq ?? 0 } : {}), aim: aim.kind, ...(personName ? { name: personName } : {}), ...(options.requestId ? { requestId: options.requestId } : {}) });
  }
}
