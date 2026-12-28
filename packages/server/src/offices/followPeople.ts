import { isValidTargetPlayerInput, type PlayerState, type Position, type WorldConfig } from "@gammyverse/shared";
import type { InputState, AutoRoute } from "./movementState.js";
import { travelSpeedMps } from "./travelSpeed.js";
import { routeIsWalkable } from "./routeWalkability.js";
import { followApproachPoint } from "./followApproach.js";
import { MOVEMENT_INPUT_TIMEOUT_MS } from "./travelSpeed.js";

const FOLLOW_REPATH_INTERVAL_MS = 350;
const FOLLOW_TARGET_DRIFT_M = 0.65;
const FOLLOW_ARRIVAL_DISTANCE_M = 1.45;

type Client = { sessionId: string; send(event: string, payload: unknown): void };
type ActiveFollow = {
  targetSessionId: string;
  nextRepathAt: number;
  lastTargetX: number;
  lastTargetZ: number;
  repathPending?: boolean;
  initialPending?: boolean;
};
interface FollowRoom {
  player(id: string): PlayerState | undefined;
  username(id: string): string | undefined;
  client(id: string): Client | undefined;
  inputs: Map<string, InputState>;
  routes: Map<string, AutoRoute>;
  world(): WorldConfig;
  navigationWorld(id: string, player: PlayerState): WorldConfig;
  navigationIntent(id: string): void;
  invalidateRouteIntent(id: string): void;
  invalidateDesk(id: string): void;
  cancelJourney(id: string): void;
  admit(id: string): boolean;
  intentRevision(id: string): number | undefined;
  geometryRevision(): number;
  accessSignature(id: string): string;
  sessionActive(id: string, player: PlayerState): boolean;
  search(start: Position, destination: Position, id: string, world: WorldConfig): Promise<Position[] | null>;
}

/** The room keeps movement authority; this service owns following and the lifetime of its route searches. */
export class FollowPeople {
  private readonly active = new Map<string, ActiveFollow>();
  constructor(private readonly room: FollowRoom) {}
  has(id: string) {
    return this.active.has(id);
  }
  register(room: { onMessage(event: string, handler: (client: Client, payload: unknown) => void): unknown }) {
    room.onMessage("follow-player", this.request.bind(this));
    room.onMessage("follow-stop", (client: Client) => {
      this.room.navigationIntent(client.sessionId);
      this.stop(client.sessionId, "stopped");
    });
    room.onMessage("follow-cancel", (client: Client, payload: unknown) => {
      if (typeof payload !== "object" || payload === null || !("followerSessionId" in payload) || typeof payload.followerSessionId !== "string")
        return;
      if (this.active.get(payload.followerSessionId)?.targetSessionId === client.sessionId) {
        this.stop(payload.followerSessionId, "cancelled");
      }
    });
  }
  depart(id: string) {
    this.stop(id, "stopped");
    for (const [followerId, follow] of this.active) if (follow.targetSessionId === id) this.stop(followerId, "target-left");
  }
  dispose() {
    this.active.clear();
  }
  tick(now: number) {
    for (const [followerSessionId, follow] of this.active) {
      const follower = this.room.player(followerSessionId);
      const target = this.room.player(follow.targetSessionId);
      if (!follower || !target || target.presence !== "online" || follower.vehicleMode === "manual") {
        this.stop(followerSessionId, "target-left");
        continue;
      }
      const targetMoved = Math.hypot(target.x - follow.lastTargetX, target.z - follow.lastTargetZ) >= FOLLOW_TARGET_DRIFT_M;
      if (now < follow.nextRepathAt || (!follow.initialPending && !targetMoved) || follow.repathPending || !this.room.admit(followerSessionId))
        continue;
      follow.nextRepathAt = now + FOLLOW_REPATH_INTERVAL_MS;
      this.requestFollowRoute(followerSessionId, follow, follower, target);
    }
  }
  private request(client: Client, payload: unknown) {
    const player = this.room.player(client.sessionId);
    if (!player) return;
    if (!isValidTargetPlayerInput(payload)) return;
    if (!this.room.admit(client.sessionId)) return;
    this.room.navigationIntent(client.sessionId);
    this.start(client.sessionId, payload.targetSessionId);
  }

  private start(followerSessionId: string, targetSessionId: string) {
    this.room.invalidateDesk(followerSessionId);
    const follower = this.room.player(followerSessionId);
    const target = this.room.player(targetSessionId);
    const followerClient = this.room.client(followerSessionId);
    if (!follower || !target || target.presence !== "online" || followerSessionId === targetSessionId || follower.vehicleMode === "manual") {
      followerClient?.send("follow-status", { status: "unavailable", targetSessionId });
      return;
    }
    follower.rollingChair = false;
    follower.ridingHorse = false;
    this.stop(followerSessionId);
    this.room.cancelJourney(followerSessionId);
    const destination = followApproachPoint(followerSessionId, follower, target, this.room.world().playerRadius);
    const now = performance.now();
    const follow: ActiveFollow = {
      targetSessionId,
      nextRepathAt: now + FOLLOW_REPATH_INTERVAL_MS,
      lastTargetX: target.x,
      lastTargetZ: target.z,
      initialPending: true,
    };
    this.active.set(followerSessionId, follow);
    const targetName = target.displayName || this.room.username(targetSessionId) || "Someone";
    followerClient?.send("follow-status", { status: "started", targetSessionId, targetName });
    this.room.inputs.set(followerSessionId, { x: 0, z: 0, receivedAt: now });
    if (Math.hypot(destination.x - follower.x, destination.z - follower.z) <= FOLLOW_ARRIVAL_DISTANCE_M) {
      this.finishInitialFollow(followerSessionId, follow, follower, target);
      return;
    }
    this.requestFollowRoute(followerSessionId, follow, follower, target);
  }

  private finishInitialFollow(
    followerSessionId: string,
    follow: ActiveFollow,
    follower: InstanceType<typeof PlayerState>,
    target: InstanceType<typeof PlayerState>,
  ) {
    follow.initialPending = false;
    follow.lastTargetX = target.x;
    follow.lastTargetZ = target.z;
    follow.nextRepathAt = performance.now() + FOLLOW_REPATH_INTERVAL_MS;
    const followerName = follower.displayName || this.room.username(followerSessionId) || "Someone";
    this.room.client(follow.targetSessionId)?.send("follow-alert", { followerSessionId, followerName });
  }

  private requestFollowRoute(
    followerSessionId: string,
    follow: ActiveFollow,
    follower: InstanceType<typeof PlayerState>,
    target: InstanceType<typeof PlayerState>,
  ) {
    if (follow.repathPending || this.active.get(followerSessionId) !== follow) return;
    const start = { x: follower.x, z: follower.z };
    const targetPosition = { x: target.x, z: target.z };
    const destination = followApproachPoint(followerSessionId, follower, target, this.room.world().playerRadius);
    const distance = Math.hypot(destination.x - start.x, destination.z - start.z);
    if (distance <= FOLLOW_ARRIVAL_DISTANCE_M) {
      if (follow.initialPending) this.finishInitialFollow(followerSessionId, follow, follower, target);
      else {
        follow.lastTargetX = target.x;
        follow.lastTargetZ = target.z;
        follow.nextRepathAt = performance.now() + FOLLOW_REPATH_INTERVAL_MS;
        const route = this.room.routes.get(followerSessionId);
        if (route?.followTargetSessionId === follow.targetSessionId) this.room.routes.delete(followerSessionId);
      }
      return;
    }
    const intentRevision = this.room.intentRevision(followerSessionId);
    const geometryRevision = this.room.geometryRevision();
    const accessSignature = this.room.accessSignature(followerSessionId);
    const navigationWorld = this.room.navigationWorld(followerSessionId, follower);
    const searchStartedAtMs = performance.now();
    const targetSpeedMps = this.speedMps(follow.targetSessionId);
    follow.repathPending = true;
    void this.room.search(start, destination, followerSessionId, navigationWorld).then((points) => {
      if (this.active.get(followerSessionId) !== follow) return;
      follow.repathPending = false;
      const currentFollower = this.room.player(followerSessionId);
      const currentTarget = this.room.player(follow.targetSessionId);
      if (currentFollower !== follower || currentTarget !== target || target.presence !== "online") {
        this.stop(followerSessionId, "target-left");
        return;
      }
      if (
        this.room.intentRevision(followerSessionId) !== intentRevision ||
        this.room.geometryRevision() !== geometryRevision ||
        !this.room.sessionActive(followerSessionId, follower) ||
        this.room.accessSignature(followerSessionId) !== accessSignature
      ) {
        follow.nextRepathAt = performance.now();
        return;
      }
      const nowMs = performance.now();
      const targetDriftM = Math.hypot(target.x - targetPosition.x, target.z - targetPosition.z);
      const expectedTravelM = (Math.max(targetSpeedMps, this.speedMps(follow.targetSessionId)) * (nowMs - searchStartedAtMs)) / 1000;
      if (targetDriftM > FOLLOW_TARGET_DRIFT_M + expectedTravelM || (!points && targetDriftM > FOLLOW_TARGET_DRIFT_M)) {
        follow.nextRepathAt = nowMs;
        return;
      }
      if (!points) {
        if (follow.initialPending) {
          this.active.delete(followerSessionId);
          this.room.client(followerSessionId)?.send("follow-status", { status: "unreachable", targetSessionId: follow.targetSessionId });
        } else follow.nextRepathAt = performance.now() + FOLLOW_REPATH_INTERVAL_MS;
        return;
      }
      const currentRouteWorld = this.room.navigationWorld(followerSessionId, follower);
      if (!routeIsWalkable({ x: follower.x, z: follower.z }, points, currentRouteWorld)) {
        follow.nextRepathAt = performance.now();
        return;
      }
      follow.nextRepathAt = performance.now() + FOLLOW_REPATH_INTERVAL_MS;
      if (points.length)
        this.room.routes.set(followerSessionId, { points, index: 0, stalledTicks: 0, followTargetSessionId: follow.targetSessionId });
      else {
        const route = this.room.routes.get(followerSessionId);
        if (route?.followTargetSessionId === follow.targetSessionId) this.room.routes.delete(followerSessionId);
      }
      if (follow.initialPending) this.finishInitialFollow(followerSessionId, follow, follower, target);
      // Repath again if the target moved while the search was in flight.
      follow.lastTargetX = targetPosition.x;
      follow.lastTargetZ = targetPosition.z;
    });
  }

  stop(followerSessionId: string, reason: "stopped" | "cancelled" | "target-left" | "blocked" = "stopped") {
    this.room.invalidateRouteIntent(followerSessionId);
    this.room.invalidateDesk(followerSessionId);
    const follow = this.active.get(followerSessionId);
    if (!follow) return;
    this.active.delete(followerSessionId);
    const route = this.room.routes.get(followerSessionId);
    if (route?.followTargetSessionId === follow.targetSessionId) this.room.routes.delete(followerSessionId);
    const followerClient = this.room.client(followerSessionId);
    followerClient?.send("follow-status", { status: reason, targetSessionId: follow.targetSessionId });
    if (!follow.initialPending) this.room.client(follow.targetSessionId)?.send("follow-ended", { followerSessionId, reason });
  }

  speedMps(targetSessionId: string): number {
    const target = this.room.player(targetSessionId);
    const input = this.room.inputs.get(targetSessionId);
    return travelSpeedMps(
      this.room.world().movementSpeed,
      Boolean(target?.vehicleId),
      Boolean(target?.ridingHorse),
      this.room.routes.get(targetSessionId)?.speedMps,
      Boolean(input?.sprint && performance.now() - input.receivedAt <= MOVEMENT_INPUT_TIMEOUT_MS),
    );
  }
}
