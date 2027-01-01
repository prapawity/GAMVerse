import { createKartState, stepKart, kartDrive, kartStandings, insideKartTrack, KART_MAX_PLAYERS, KART_RACE_TIMEOUT_MS, KART_SNAPSHOT_INTERVAL_MS } from "@gammyverse/shared";
import { createTennisState, tennisServePosition, insideTennisCourt, tennisAction, stepTennis, TENNIS_INPUT_BUFFER_MS, TENNIS_SNAPSHOT_INTERVAL_MS } from "@gammyverse/shared";
import { createFootballState, insideFootballPitch, footballTeam, footballAction, stepFootball, dropFootball, FOOTBALL_SNAPSHOT_INTERVAL_MS, type FootballPerson } from "@gammyverse/shared";
import { createPingpongState, pingpongAtEnd, insidePingpongCourt, pingpongAction, stepPingpong, pingpongServePosition, PINGPONG_INPUT_BUFFER_MS } from "@gammyverse/shared";
import { createGolfBall, golfPutt, golfMoving, stepGolf, insideGolfCourse, GOLF_MAX_PLAYERS, GOLF_SNAPSHOT_INTERVAL_MS } from "@gammyverse/shared";
import { Chess } from "chess.js";
import {
  createBadmintonState, badmintonServePosition, insideBadmintonCourt, badmintonAction, stepBadminton, BADMINTON_INPUT_BUFFER_MS, BADMINTON_SNAPSHOT_INTERVAL_MS, type BadmintonPerson,
  ACTIVITY_COUNTDOWN_MS,
  ACTIVITY_INTERACT_RADIUS_M,
  ACTIVITY_RACE_START_Z_M,
  ACTIVITY_RACE_FINISH_Z_M,
  ACTIVITY_RACE_HALF_WIDTH_M,
  ACTIVITY_RACE_TIMEOUT_MS,
  ACTIVITY_RACE_START_TOLERANCE_M,
  activityKind,
  activityLocalPosition,
  isValidActivityCommand,
  createBasketballState,
  insideBasketballCourt,
  basketballTeam,
  basketballAction,
  stepBasketball,
  dropBasketball,
  BASKETBALL_SNAPSHOT_INTERVAL_MS,
  BASKETBALL_STEAL_COOLDOWN_MS,
  BASKETBALL_BLOCK_COOLDOWN_MS,
  type BasketballPerson,
  type ActivitySnapshot,
  type ActivityKind,
  type ActivityState,
  type RoomLayoutProp,
} from "@gammyverse/shared";

const MAX_RACERS_COUNT = 16;
const MAX_SHOOTERS_COUNT = 6;
const COMMAND_INTERVAL_MS = 100;
const FEATURE_REFRESH_MS = 2_000;
const MAX_ACTIVITY_DISTANCE_M = 25;
type Person = { x: number; z: number; name: string; vehicleId?: string; sittingPropId?: string; rotation?: number };
type Features = { activityRace: boolean; activityChess: boolean; activityBasketball: boolean; activityBadminton: boolean; activityKart?: boolean; activityTennis?: boolean; activityFootball?: boolean; activityGolf?: boolean; activityPingpong?: boolean };
type Client = { sessionId: string; send(event: string, payload: unknown): void };
type Room = {
  onMessage(event: string, handler: (client: Client, payload: unknown) => void): void;
  broadcast(event: string, payload: unknown): void;
};
type Dependencies = {
  props(): readonly RoomLayoutProp[];
  person(sessionId: string): Person | undefined;
  features(): Promise<Features>;
  now?(): number;
};
type Session = {
  placement: string;
  state: ActivitySnapshot;
  chess?: Chess;
  raceArmed: Set<string>;
  shotAt: Map<string, number>;
  blockAt: Map<string, number>;
  badmintonPending: Map<string, { action: "hit" | "smash"; expiresAtMs: number }>;
  lastPosition: Map<string, { x: number; z: number }>;
};
const featureFor = (kind: ActivityKind): keyof Features =>
  kind === "kart" ? "activityKart" : kind === "tennis" ? "activityTennis" : kind === "football" ? "activityFootball" : kind === "golf" ? "activityGolf" : kind === "race" ? "activityRace" : kind === "chess" ? "activityChess" : kind === "badminton" ? "activityBadminton" : kind === "pingpong" ? "activityPingpong" : "activityBasketball";
const placement = (prop: RoomLayoutProp) =>
  JSON.stringify([prop.asset, prop.x, prop.z, prop.rotation, prop.elevation, prop.width, prop.depth]);

export class OfficeActivities {
  private readonly sessions = new Map<string, Session>();
  private readonly commandAt = new Map<string, number>();
  private refreshAtMs = 0;
  private refreshing = false;
  private basketballPublishedAtMs = 0;
  private disposed = false;
  constructor(
    private readonly room: Room,
    private readonly deps: Dependencies,
  ) {}
  private now() {
    return this.deps.now?.() ?? Date.now();
  }
  register() {
    this.room.onMessage("activity-command", (client, payload) => {
      void this.command(client, payload).catch(() =>
        client.send("activity-error", { message: "Activity unavailable. Please try again." }),
      );
    });
  }
  snapshot(): ActivityState {
    return { activities: [...this.sessions.values()].map((s) => s.state), serverTimeMs: this.now() };
  }
  send(client: Client) {
    client.send("activity-state", this.snapshot());
  }
  private publish() {
    this.room.broadcast("activity-state", this.snapshot());
  }
  async command(client: Client, payload: unknown) {
    if (!isValidActivityCommand(payload) || this.disposed) return;
    const now = this.now();
    if (
      payload.action !== "release" &&
      payload.action !== "cancel-charge" &&
      now - (this.commandAt.get(client.sessionId) ?? -Infinity) < COMMAND_INTERVAL_MS
    )
      return;
    this.commandAt.set(client.sessionId, now);
    const flags = await this.deps.features();
    const person = this.deps.person(client.sessionId);
    if (!person || this.disposed) return;
    const prop = this.deps.props().find((p) => p.id === payload.propId);
    const kind = prop && activityKind(prop.asset);
    const refuse = (message: string) => client.send("activity-error", { message });
    if (!prop || !kind || !flags[featureFor(kind)]) return refuse("This activity is disabled or has been removed.");
    let session = this.sessions.get(prop.id);
    if (session && session.placement !== placement(prop)) {
      this.sessions.delete(prop.id);
      session = undefined;
      this.publish();
    }
    if (payload.action === "leave") {
      this.leave(client.sessionId);
      return;
    }
    const local = activityLocalPosition(person, prop);
    const interactZ = kind === "race" ? ACTIVITY_RACE_START_Z_M : 0;
    if (
      kind === "kart" ? !insideKartTrack(local, 2) : kind === "tennis" ? !insideTennisCourt(local, 2) : kind === "football" ? !insideFootballPitch(local, 2) : kind === "golf" ? !insideGolfCourse(local, 2) : kind === "pingpong" ? !insidePingpongCourt(local, 2) : kind === "badminton" ? !insideBadmintonCourt(local, 2) : kind === "basketball"
        ? !insideBasketballCourt(local, 2)
        : Math.hypot(local.x, local.z - interactZ) > ACTIVITY_INTERACT_RADIUS_M
    )
      return refuse("Move closer to the activity to interact.");
    if (payload.action === "watch") {
      this.send(client);
      return;
    }
    if (person.vehicleId || person.sittingPropId) return refuse("Stand up and leave your vehicle before playing.");
    if (!session && payload.action !== "join") return refuse("Join the activity first.");
    if (!session) {
      session = {
        placement: placement(prop),
        state: {
          propId: prop.id,
          kind,
          phase: "waiting",
          players: [],
          startedAtMs: 0,
          ...(kind === "chess" ? { fen: new Chess().fen() } : {}),
        },
        raceArmed: new Set(),
        shotAt: new Map(),
        blockAt: new Map(),
        badmintonPending: new Map(),
        lastPosition: new Map(),
      };
      this.sessions.set(prop.id, session);
    }
    const { state } = session;
    const player = state.players.find((p) => p.sessionId === client.sessionId);
    if (payload.action === "join") {
      if (player) {
        this.send(client);
        return;
      }
      if ([...this.sessions.values()].some((s) => s.state.players.some((p) => p.sessionId === client.sessionId)))
        return refuse("Leave your current activity first.");
      const limit = kind === "kart" ? KART_MAX_PLAYERS : kind === "golf" ? GOLF_MAX_PLAYERS : kind === "tennis" || kind === "chess" || kind === "badminton" || kind === "pingpong" ? 2 : kind === "race" ? MAX_RACERS_COUNT : MAX_SHOOTERS_COUNT;
      if (state.players.length >= limit || (state.phase === "playing" && kind !== "basketball" && kind !== "football" && kind !== "golf"))
        return refuse("This game is full or already playing.");
      const pingpongTeam = state.players.length ? (state.players[0]!.team === "blue" ? "orange" as const : "blue" as const) : local.z < 0 ? "orange" as const : "blue" as const;
      state.players.push({
        sessionId: client.sessionId,
        name: person.name,
        score: 0,
        ...(kind === "football" ? {team: footballTeam(state.players)!} : kind === "pingpong" ? { team: pingpongTeam } : kind === "basketball" ? { team: basketballTeam(state.players)! } : (kind === "tennis" || kind === "badminton") ? { team: state.players.some(p => p.team === "blue") ? "orange" as const : "blue" as const } : {}),
      });
      if (kind === "kart") state.kart = createKartState(state.players.map(p=>p.sessionId), now);
      if (kind === "football" && !state.football) { state.football = createFootballState(now); state.phase = "playing"; state.startedAtMs = now; }
      if (kind === "golf") {
        state.golf ??= { balls: {} };
        state.golf.balls[client.sessionId] = createGolfBall(now);
        state.phase = "playing";
        state.startedAtMs ||= now;
      }
      if (kind === "basketball" && !state.basketball) {
        state.phase = "playing";
        state.basketball ??= createBasketballState(now);
      }
      if ((kind === "tennis" || kind === "badminton" || kind === "pingpong") && state.players.length === 2) {
        if (kind === "pingpong") {
          state.pingpong = createPingpongState(now);
          state.pingpong.servingTeam = state.players[0]!.team!;
        } else if (kind === "tennis") state.tennis = createTennisState(now);
        else state.badminton = createBadmintonState(now);
        session.badmintonPending.clear();
        state.phase = "playing";
        state.startedAtMs = now;
        state.winnerSessionId = undefined;
        state.message = undefined;
        this.positionServe(session, prop);
      }
      if (kind === "chess" && state.players.length === 2) {
        session.chess = new Chess();
        state.fen = session.chess.fen();
        state.legalMoves = session.chess.moves({ verbose: true }).map((m) => ({ from: m.from, to: m.to }));
        state.phase = "playing";
        state.startedAtMs = now;
        state.winnerSessionId = undefined;
        state.message = undefined;
      }
      this.publish();
      return;
    }
    if (!player) return refuse("Join the activity first.");
    if (kind === "kart" && payload.action === "drive") {
      if (state.phase === "playing" && state.kart) kartDrive(state.kart, client.sessionId, {throttle:payload.throttle!,steer:payload.steer!,drift:payload.drift!}, now);
      return;
    }
    if (kind === "golf" && state.golf && (payload.action === "putt" || payload.action === "reset")) {
      const ball = state.golf.balls[client.sessionId];
      if (!ball) return refuse("Join the activity first.");
      if (payload.action === "reset") {
        if (golfMoving(ball)) return refuse("Wait for your ball to stop.");
        state.golf.balls[client.sessionId] = createGolfBall(now);
        player.score = 0; delete player.finishedMs;
      } else {
        if (!golfPutt(ball, local, payload.yawRad!, payload.power!, now)) return refuse("Move near your stopped ball to putt.");
        player.score = ball.strokes;
      }
      this.publish(); return;
    }
    if (payload.action === "start" || payload.action === "reset") {
      if (state.phase !== (payload.action === "start" ? "waiting" : "finished"))
        return refuse("This game cannot be restarted right now.");
      if (state.players[0]?.sessionId !== client.sessionId)
        return refuse("Only the first player can start or reset this game.");
      if (kind === "kart" && state.players.length < 2) return refuse("Kart racing needs at least two players.");
      if (kind === "pingpong" && state.players.length !== 2) return refuse("Table tennis needs two players.");
      if (kind === "tennis" && state.players.length !== 2) return refuse("Tennis needs two players.");
      if (kind === "badminton" && state.players.length !== 2) return refuse("Badminton needs two players.");
      if (kind === "chess" && state.players.length !== 2) return refuse("Chess needs two players.");
      if (
        kind === "race" &&
        state.players.some((p) => {
          const position = this.deps.person(p.sessionId);
          if (!position || position.vehicleId || position.sittingPropId) return true;
          const loc = activityLocalPosition(position, prop);
          return (
            Math.abs(loc.x) > ACTIVITY_RACE_HALF_WIDTH_M ||
            Math.abs(loc.z - ACTIVITY_RACE_START_Z_M) > ACTIVITY_RACE_START_TOLERANCE_M
          );
        })
      )
        return refuse("All runners must stand near the start line.");
      state.phase = "playing";
      state.startedAtMs = now + (kind === "race" || kind === "kart" ? ACTIVITY_COUNTDOWN_MS : 0);
      state.winnerSessionId = undefined;
      state.message = undefined;
      state.kart = kind === "kart" ? createKartState(state.players.map(p=>p.sessionId), now) : undefined;
      state.football = kind === "football" ? createFootballState(now) : undefined;
      state.basketball = kind === "basketball" ? createBasketballState(now) : undefined;
      state.tennis = kind === "tennis" ? createTennisState(now) : undefined;
      state.badminton = kind === "badminton" ? createBadmintonState(now) : undefined;
      state.pingpong = kind === "pingpong" ? createPingpongState(now) : undefined;
      if (state.pingpong) state.pingpong.servingTeam = state.players[0]!.team!;
      if (kind === "tennis" || kind === "badminton" || kind === "pingpong") this.positionServe(session, prop);
      state.lastMove = undefined;
      for (const p of state.players) {
        p.score = 0;
        delete p.finishedMs;
      }
      session.raceArmed.clear();
      session.badmintonPending.clear();
      session.lastPosition.clear();
      if (kind === "chess") {
        session.chess = new Chess();
        state.fen = session.chess.fen();
        state.legalMoves = session.chess.moves({ verbose: true }).map((m) => ({ from: m.from, to: m.to }));
      }
      this.publish();
      return;
    }
    if (kind === "football" && state.football) {
      if (state.phase !== "playing") return refuse("Start the game first.");
      if (!footballAction(state.football, this.footballPeople(session, prop), client.sessionId, payload.action, now, payload.targetSessionId)) return refuse("Move to the ball or an opponent to make that play.");
      this.publish(); return;
    }
    if (state.phase !== "playing") return refuse("Start the game first.");
    if (payload.action === "move" && kind === "chess" && session.chess) {
      const index = session.chess.turn() === "w" ? 0 : 1;
      if (state.players[index]?.sessionId !== client.sessionId) return refuse("Wait for your turn.");
      try {
        session.chess.move({ from: payload.from!, to: payload.to!, promotion: payload.promotion ?? "q" });
      } catch {
        return refuse("That move is not legal.");
      }
      state.fen = session.chess.fen();
      state.legalMoves = session.chess.moves({ verbose: true }).map((m) => ({ from: m.from, to: m.to }));
      state.lastMove = { from: payload.from!, to: payload.to! };
      if (session.chess.isGameOver()) {
        state.phase = "finished";
        if (session.chess.isCheckmate()) {
          state.winnerSessionId = client.sessionId;
          player.score = 1;
          state.message = "Checkmate";
        } else state.message = "Draw";
      }
      this.publish();
      return;
    }
    if (kind === "pingpong" && state.pingpong) {
      const actor = this.badmintonPeople(session, prop).find(p => p.sessionId === client.sessionId);
      if (!actor || !pingpongAction(state.pingpong, actor, payload.action, now)) {
        if (actor && (payload.action === "hit" || payload.action === "smash") && state.pingpong.rally
          && actor.team !== state.pingpong.lastHitTeam && pingpongAtEnd(actor)) {
          session.badmintonPending.set(client.sessionId, { action: payload.action, expiresAtMs: now + PINGPONG_INPUT_BUFFER_MS });
          return;
        }
        return refuse("Wait for the bounce and move within reach of the ball.");
      }
      session.badmintonPending.delete(client.sessionId); this.publish(); return;
    }
    if (kind === "tennis" && state.tennis) {
      const actor = this.badmintonPeople(session, prop).find(p => p.sessionId === client.sessionId);
      if (!actor || !tennisAction(state.tennis, actor, payload.action, now)) {
        if (actor && (payload.action === "hit" || payload.action === "smash") && state.tennis.rally
          && actor.team !== state.tennis.lastHitTeam && insideTennisCourt(actor)
          && actor.z * (actor.team === "blue" ? 1 : -1) >= 0.3) {
          session.badmintonPending.set(client.sessionId, { action: payload.action, expiresAtMs: now + TENNIS_INPUT_BUFFER_MS });
          return;
        }
        return refuse("Stand on your half and move within reach of the ball.");
      }
      session.badmintonPending.delete(client.sessionId);
      this.publish();
      return;
    }
    if (kind === "badminton" && state.badminton) {
      const actor = this.badmintonPeople(session, prop).find(p => p.sessionId === client.sessionId);
      if (!actor || !badmintonAction(state.badminton, actor, payload.action, now)) {
        if (actor && (payload.action === "hit" || payload.action === "smash") && state.badminton.rally
          && actor.team !== state.badminton.lastHitTeam && insideBadmintonCourt(actor)
          && actor.z * (actor.team === "blue" ? 1 : -1) >= 0.3) {
          session.badmintonPending.set(client.sessionId, { action: payload.action, expiresAtMs: now + BADMINTON_INPUT_BUFFER_MS });
          return;
        }
        return refuse("Stand on your half and move within reach of the shuttle.");
      }
      session.badmintonPending.delete(client.sessionId);
      this.publish();
      return;
    }
    if (kind === "basketball" && state.basketball) {
      if (payload.action === "block") {
        if (now - (session.blockAt.get(client.sessionId) ?? -Infinity) < BASKETBALL_BLOCK_COOLDOWN_MS) return;
      }
      if (payload.action === "steal") {
        if (now - (session.shotAt.get(client.sessionId) ?? -Infinity) < BASKETBALL_STEAL_COOLDOWN_MS) return;
        session.shotAt.set(client.sessionId, now);
      }
      const people = this.basketballPeople(session, prop);
      const actor = people.find((p) => p.sessionId === client.sessionId);
      if (!actor || !basketballAction(state.basketball, actor, people, payload, now))
        return refuse("Get the ball and stay inside the court to make that play.");
      if (payload.action === "block") session.blockAt.set(client.sessionId, now);
      this.publish();
    }
  }
  private footballPeople(session: Session, prop: RoomLayoutProp): FootballPerson[] {
    return session.state.players.flatMap(player => {
      const person = this.deps.person(player.sessionId);
      return person && player.team ? [{sessionId:player.sessionId,team:player.team,...activityLocalPosition(person,prop),rotation:(person.rotation ?? 0)-prop.rotation}] : [];
    });
  }
  private badmintonPeople(session: Session, prop: RoomLayoutProp): BadmintonPerson[] {
    return session.state.players.flatMap(player => {
      const person = this.deps.person(player.sessionId);
      return person && player.team ? [{ sessionId: player.sessionId, team: player.team, ...activityLocalPosition(person, prop), rotation: (person.rotation ?? (player.team === "blue" ? Math.PI : 0)) - prop.rotation }] : [];
    });
  }
  private positionServe(session: Session, prop: RoomLayoutProp) {
    const game = session.state.tennis ?? session.state.pingpong ?? session.state.badminton;
    if (!game || game.rally) return;
    const server = this.badmintonPeople(session, prop).find(person => person.team === game.servingTeam);
    if (server && (session.state.tennis ? insideTennisCourt(server) : session.state.pingpong ? insidePingpongCourt(server) : insideBadmintonCourt(server))) game.shuttle.position = session.state.tennis ? tennisServePosition(server) : session.state.pingpong ? pingpongServePosition(server) : badmintonServePosition(server);
  }
  private basketballPeople(session: Session, prop: RoomLayoutProp): BasketballPerson[] {
    return session.state.players.flatMap((p) => {
      const person = this.deps.person(p.sessionId);
      return person && p.team ? [{ sessionId: p.sessionId, team: p.team, ...activityLocalPosition(person, prop) }] : [];
    });
  }

  leave(sessionId: string) {
    let changed = false;
    for (const [id, session] of this.sessions) {
      const { state } = session;
      if (!state.players.some((p) => p.sessionId === sessionId)) continue;
      state.players = state.players.filter((p) => p.sessionId !== sessionId);
      if (state.basketball?.ball.ownerSessionId === sessionId) dropBasketball(state.basketball);
      session.shotAt.delete(sessionId);
      if (state.football?.ball.ownerSessionId === sessionId) dropFootball(state.football);
      if (state.football) delete state.football.actions[sessionId];
      if (state.golf) delete state.golf.balls[sessionId];
      if (state.kart) delete state.kart.racers[sessionId];
      session.blockAt.delete(sessionId);
      session.badmintonPending.delete(sessionId);
      if (state.basketball?.actions) delete state.basketball.actions[sessionId];
      session.raceArmed.delete(sessionId);
      session.lastPosition.delete(sessionId);
      if (!state.players.length) this.sessions.delete(id);
      else if ((state.kind === "tennis" || state.kind === "chess" || state.kind === "badminton" || state.kind === "pingpong") && state.phase === "playing") {
        state.phase = "finished";
        state.winnerSessionId = state.players[0]!.sessionId;
        state.message = "Opponent left";
      }
      changed = true;
    }
    this.commandAt.delete(sessionId);
    if (changed) this.publish();
  }
  tick() {
    if (this.disposed) return;
    const now = this.now();
    let changed = false;
    for (const [id, session] of this.sessions) {
      const prop = this.deps.props().find((p) => p.id === id);
      if (!prop || session.placement !== placement(prop)) {
        this.sessions.delete(id);
        changed = true;
        continue;
      }
      for (const player of [...session.state.players]) {
        const person = this.deps.person(player.sessionId);
        if (
          !person ||
          person.vehicleId ||
          person.sittingPropId ||
          (session.state.kind === "kart" ? !insideKartTrack(activityLocalPosition(person, prop), 2) : Math.hypot(person.x - prop.x, person.z - prop.z) > MAX_ACTIVITY_DISTANCE_M)
        ) {
          this.leave(player.sessionId);
          continue;
        }
        if (session.state.kind !== "race" || session.state.phase !== "playing" || player.finishedMs !== undefined)
          continue;
        const local = activityLocalPosition(person, prop);
        if (now < session.state.startedAtMs) {
          if (
            Math.abs(local.x) > ACTIVITY_RACE_HALF_WIDTH_M ||
            local.z < ACTIVITY_RACE_START_Z_M - ACTIVITY_RACE_START_TOLERANCE_M
          ) {
            session.state.phase = "waiting";
            session.state.message = "False start. Return to the start line.";
            changed = true;
          }
          continue;
        }
        if (Math.abs(local.x) > ACTIVITY_RACE_HALF_WIDTH_M) {
          session.raceArmed.delete(player.sessionId);
          continue;
        }
        if (local.z >= ACTIVITY_RACE_START_Z_M - ACTIVITY_RACE_START_TOLERANCE_M)
          session.raceArmed.add(player.sessionId);
        const previous = session.lastPosition.get(player.sessionId);
        session.lastPosition.set(player.sessionId, local);
        if (
          previous &&
          session.raceArmed.has(player.sessionId) &&
          previous.z > ACTIVITY_RACE_FINISH_Z_M &&
          local.z <= ACTIVITY_RACE_FINISH_Z_M
        ) {
          player.finishedMs = now - session.state.startedAtMs;
          player.score = player.finishedMs;
          session.state.winnerSessionId ??= player.sessionId;
          changed = true;
        }
      }
      if (session.state.kind === "kart" && session.state.kart && session.state.phase === "playing") {
        const {state}=session,game=state.kart!;stepKart(game,now,state.startedAtMs);
        for(const player of state.players){const kart=game.racers[player.sessionId];if(kart){player.score=kart.lap;player.finishedMs=kart.finishedMs}}
        const order=kartStandings(game),first=order[0];
        if(first && game.racers[first]?.finishedMs!==undefined)state.winnerSessionId=first;
        if(state.players.every(p=>p.finishedMs!==undefined)||now-state.startedAtMs>KART_RACE_TIMEOUT_MS)state.phase="finished";
        if(now-this.basketballPublishedAtMs>=KART_SNAPSHOT_INTERVAL_MS||state.phase==="finished")changed=true;
      }
      if (session.state.kind === "football" && session.state.football && session.state.phase === "playing") {
        const game = session.state.football;
        stepFootball(game, this.footballPeople(session, prop), now);
        for (const player of session.state.players) if (player.team) player.score = game.scores[player.team];
        if (game.winnerTeam) { session.state.phase = "finished"; session.state.winnerSessionId = session.state.players.find(p=>p.team===game.winnerTeam)?.sessionId; }
        if (now - this.basketballPublishedAtMs >= FOOTBALL_SNAPSHOT_INTERVAL_MS || game.winnerTeam) changed = true;
      }
      if (session.state.kind === "golf" && session.state.golf) {
        const wasMoving = Object.values(session.state.golf.balls).filter(golfMoving);
        const moving = stepGolf(session.state.golf, now);
        const stopped = wasMoving.some(ball => !golfMoving(ball));
        for (const player of session.state.players) {
          const ball = session.state.golf.balls[player.sessionId];
          if (ball?.holed && player.finishedMs === undefined) { player.finishedMs = now - session.state.startedAtMs; changed = true; }
        }
        if (stopped || (moving && now - this.basketballPublishedAtMs >= GOLF_SNAPSHOT_INTERVAL_MS)) changed = true;
      }
      if (session.state.kind === "pingpong" && session.state.phase === "playing" && session.state.pingpong) {
        const game = session.state.pingpong;
        const scored = stepPingpong(game, now);
        if (scored || game.winnerTeam) session.badmintonPending.clear();
        else for (const [id, pending] of session.badmintonPending) {
          const actor = this.badmintonPeople(session, prop).find(p => p.sessionId === id);
          if (!actor || now > pending.expiresAtMs || !game.rally || game.lastHitTeam === actor.team) session.badmintonPending.delete(id);
          else if (pingpongAction(game, actor, pending.action, now)) { session.badmintonPending.delete(id); changed = true; }
        }
        this.positionServe(session, prop);
        for (const player of session.state.players) if (player.team) player.score = game.scores[player.team];
        if (game.winnerTeam) { session.state.phase = "finished"; session.state.winnerSessionId = session.state.players.find(p => p.team === game.winnerTeam)?.sessionId; }
        if (scored || now - this.basketballPublishedAtMs >= BADMINTON_SNAPSHOT_INTERVAL_MS) changed = true;
      }
      if (session.state.kind === "tennis" && session.state.phase === "playing" && session.state.tennis) {
        const game = session.state.tennis;
        const scored = stepTennis(game, now);
        if (scored || game.winnerTeam) session.badmintonPending.clear();
        else for (const [id, pending] of session.badmintonPending) {
          const actor = this.badmintonPeople(session, prop).find(person => person.sessionId === id);
          if (!actor || now > pending.expiresAtMs || !game.rally || game.lastHitTeam === actor.team) {
            session.badmintonPending.delete(id);
          } else if (tennisAction(game, actor, pending.action, now)) {
            session.badmintonPending.delete(id);
            changed = true;
          }
        }
        this.positionServe(session, prop);
        for (const player of session.state.players) if (player.team) player.score = game.scores[player.team];
        if (game.winnerTeam) {
          session.state.phase = "finished";
          session.state.winnerSessionId = session.state.players.find(p => p.team === game.winnerTeam)?.sessionId;
        }
        if (scored || now - this.basketballPublishedAtMs >= TENNIS_SNAPSHOT_INTERVAL_MS) changed = true;
      }
      if (session.state.kind === "badminton" && session.state.phase === "playing" && session.state.badminton) {
        const game = session.state.badminton;
        const scored = stepBadminton(game, now);
        if (scored || game.winnerTeam) session.badmintonPending.clear();
        else for (const [id, pending] of session.badmintonPending) {
          const actor = this.badmintonPeople(session, prop).find(person => person.sessionId === id);
          if (!actor || now > pending.expiresAtMs || !game.rally || game.lastHitTeam === actor.team) {
            session.badmintonPending.delete(id);
          } else if (badmintonAction(game, actor, pending.action, now)) {
            session.badmintonPending.delete(id);
            changed = true;
          }
        }
        this.positionServe(session, prop);
        for (const player of session.state.players) if (player.team) player.score = game.scores[player.team];
        if (game.winnerTeam) {
          session.state.phase = "finished";
          session.state.winnerSessionId = session.state.players.find(p => p.team === game.winnerTeam)?.sessionId;
        }
        if (scored || now - this.basketballPublishedAtMs >= BADMINTON_SNAPSHOT_INTERVAL_MS) changed = true;
      }
      if (session.state.kind === "basketball" && session.state.phase === "playing" && session.state.basketball) {
        const result = stepBasketball(session.state.basketball, this.basketballPeople(session, prop), now);
        const scorer = session.state.players.find((p) => p.sessionId === result.scorer);
        if (scorer) scorer.score += result.points ?? 0;
        if (session.state.basketball.winnerTeam) {
          session.state.phase = "finished";
          changed = true;
        }
        if (now - this.basketballPublishedAtMs >= BASKETBALL_SNAPSHOT_INTERVAL_MS) changed = true;
      }
      if (
        session.state.kind === "race" &&
        session.state.phase === "playing" &&
        (session.state.players.every((p) => p.finishedMs !== undefined) ||
          now - session.state.startedAtMs > ACTIVITY_RACE_TIMEOUT_MS)
      ) {
        session.state.phase = "finished";
        changed = true;
      }
    }
    if (changed) {
      this.publish();
      this.basketballPublishedAtMs = now;
    }
    if (this.sessions.size && !this.refreshing && now >= this.refreshAtMs) {
      this.refreshing = true;
      this.refreshAtMs = now + FEATURE_REFRESH_MS;
      void this.deps
        .features()
        .then((flags) => {
          if (this.disposed) return;
          let removed = false;
          for (const [id, session] of this.sessions)
            if (!flags[featureFor(session.state.kind)]) {
              this.sessions.delete(id);
              removed = true;
            }
          if (removed) this.publish();
        })
        .catch(() => {})
        .finally(() => {
          this.refreshing = false;
        });
    }
  }
  dispose() {
    this.disposed = true;
    this.sessions.clear();
    this.commandAt.clear();
  }
}
