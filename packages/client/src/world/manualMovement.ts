import type { OfficeConnection } from "../connection/officeConnection";
import { ManualCollision } from "./manualCollision";
import { replayManualRuns, paceManualTarget } from "./manualReplay";
import {
  InputSendGate,
  SIT_EVENT,
  isJourneyStatus,
  type MovementInput,
  type Position,
  type RoomLayout,
  type WorldConfig,
} from "@gammyverse/shared";

export const MANUAL_PREDICTION_LIMIT_MS = 1200;
const MAX_TRAIL_COUNT = 96,
  CORRECTION_RETAIN_MS = 300,
  BACKLOG_CORRECTION_WAIT_MS = 300;
type Command = {
  seq: number;
  atMs: number;
  input: MovementInput;
  ghost: boolean;
};
type Walker = Position & {
  lastMoveSeq?: number;
  ridingHorse?: boolean;
  vehicleId?: string;
  sittingPropId?: string;
  presence?: string;
  hasDetailedPosition?: boolean;
  vehiclePropId?: string;
  vehiclePropX?: number;
  vehiclePropZ?: number;
  vehiclePropRotation?: number;
};
type InputRoom = Pick<OfficeConnection, "send" | "isOpen">;
const TRAVEL_ACTIONS: readonly string[] = [
  "auto-move",
  "auto-move-to-player",
  "return-to-desk",
  SIT_EVENT,
  "follow-player",
  "vehicle-interact",
];
/** Sequence zero means no manual command yet. Other sequence numbers wrap from uint32 max back to one. */
export function sequenceBefore(candidate: number, takeover: number): boolean {
  if (candidate === 0) return takeover !== 0;
  const behind = (takeover - candidate) >>> 0;
  return behind > 0 && behind < 0x80000000;
}
const moving = (input: MovementInput | undefined) =>
  Boolean(input && (input.x !== 0 || input.z !== 0));

/** Presentation only. Every command is the intent actually sent through the gate, and every replay starts at the office's position. */
export class ManualMovement {
  private gate = new InputSendGate();
  private seq = 0;
  private sentTranslation = false;
  private ghost = false;
  private vehicle = false;
  private vehiclePendingUntilMs = 0;
  private session: string | null = null;
  private permitted = false;
  private trail: Command[] = [];
  private latest: Command | undefined;
  private shown: Position | null = null;
  private stopSeq = 0;
  private ack = 0;
  private stopPosition: Position | null = null;
  private correctionUntilMs = 0;
  private behindSinceMs: number | null = null;
  private readonly collision = new ManualCollision();
  private world: WorldConfig | undefined;
  private latestMovingSeq = 0;
  private activeJourney = false;
  private pendingDeskRequestId: string | null = null;
  // Speed intent only: an old automatic-chair snapshot remains visually authoritative.
  private footTakeoverSeq = 0;
  private presentedAtMs: number | null = null;
  private presentedCommand: Command | undefined;

  reset(session: string | null = null): void {
    this.gate = new InputSendGate();
    this.sentTranslation = false;
    this.ghost = false;
    this.vehicle = false;
    this.vehiclePendingUntilMs = 0;
    this.session = session;
    this.clearPrediction();
  }
  available(on: boolean): void {
    if (this.permitted && !on) this.reset(this.session);
    this.permitted = on;
  }
  /** A new route/seat/vehicle request supersedes pending manual presentation before its delayed reply arrives. */
  action(
    room: Pick<InputRoom, "send"> | null | undefined,
    event: string,
    payload: unknown,
    nowMs = performance.now(),
  ): void {
    if (!room) return;
    if (TRAVEL_ACTIONS.includes(event)) this.clearPrediction(event !== "vehicle-interact");
    if (event === "return-to-desk" && this.activeJourney && payload &&
        typeof payload === "object" && "requestId" in payload && typeof payload.requestId === "string") {
      this.pendingDeskRequestId = payload.requestId;
    }
    if (
      event === "vehicle-interact" &&
      payload &&
      typeof payload === "object" &&
      "vehicleId" in payload &&
      payload.vehicleId
    )
      this.vehiclePendingUntilMs = nowMs + MANUAL_PREDICTION_LIMIT_MS;
    if (
      event === "ghost-mode" &&
      payload &&
      typeof payload === "object" &&
      "enabled" in payload &&
      typeof payload.enabled === "boolean"
    )
      this.ghost = payload.enabled;
    room.send(event, payload);
  }
  journeyStarted(payload: unknown): void {
    if (!isJourneyStatus(payload)) return;
    if (payload.status !== "started") {
      // Desk lookup admission can fail without replacing the existing route.
      // A real route refusal has aim/reason and must still end the old context.
      const deskLookupRefused = payload.status === "unreachable" &&
        this.pendingDeskRequestId !== null && payload.requestId === this.pendingDeskRequestId &&
        payload.aim === undefined && payload.reason === undefined && typeof payload.message === "string";
      this.pendingDeskRequestId = null;
      if (!deskLookupRefused) this.activeJourney = false;
      return;
    }
    if (this.latestMovingSeq !== 0) {
      if (payload.lastMoveSeq === undefined) {
        // An older server cannot order its report against a local takeover. Preserve pending manual input until its bounded acknowledgment wait ends.
        if (
          this.latest &&
          (moving(this.latest.input) || this.ack !== this.stopSeq)
        )
          return;
      } else if (sequenceBefore(payload.lastMoveSeq, this.latestMovingSeq)) return;
    }
    this.clearPrediction();
    this.activeJourney = true;
  }
  startTravel(): void {
    this.clearPrediction(true);
  }
  vehicleStatus(status: string): void {
    if (status !== "entered") this.vehiclePendingUntilMs = 0;
  }
  private clearPrediction(keepJourneyContext = false): void {
    this.trail = [];
    this.latest = undefined;
    this.shown = null;
    this.stopSeq = 0;
    this.ack = 0;
    this.stopPosition = null;
    this.correctionUntilMs = 0;
    this.behindSinceMs = null;
    this.latestMovingSeq = 0;
    // Replacement requests clear old presentation, not the provenance of an
    // in-flight automatic-chair snapshot. Only an accepted journey/takeover
    // supplies this context; an idle manual chair never creates it.
    this.activeJourney = keepJourneyContext && (this.activeJourney || this.footTakeoverSeq !== 0);
    this.footTakeoverSeq = 0;
    this.pendingDeskRequestId = null;
    this.presentedAtMs = null;
    this.presentedCommand = undefined;
  }
  send(
    room: InputRoom | null | undefined,
    input: MovementInput,
    nowMs: number,
    reconnecting: boolean,
  ): void {
    if (!room?.isOpen || reconnecting) return;
    const next = this.gate.take(input, nowMs);
    if (!next) return;
    const stamp = moving(next) || this.sentTranslation;
    this.sentTranslation = moving(next);
    if (!stamp) {
      room.send("input", next);
      return;
    }
    this.seq = this.seq === 0xffffffff ? 1 : this.seq + 1;
    const command: Command = {
      seq: this.seq,
      atMs: nowMs,
      input: { ...next, moveSeq: this.seq },
      ghost: this.ghost,
    };
    if (this.permitted) {
      if (moving(next) && !this.vehicle && nowMs >= this.vehiclePendingUntilMs) {
        const leavingJourney = this.activeJourney;
        if (this.latestMovingSeq === 0) this.clearPrediction();
        if (leavingJourney) {
          this.footTakeoverSeq = command.seq;
          this.activeJourney = false;
        }
        // Each moving heartbeat cancels a journey in the room. A stop alone leaves a newer journey intact.
        this.latestMovingSeq = command.seq;
      }
      this.trail.push(command);
      if (this.latestMovingSeq !== 0) {
        this.latest = command;
        this.stopSeq = moving(next) ? 0 : command.seq;
        this.stopPosition = null;
        this.correctionUntilMs = 0;
      }
      this.trail = this.trail
        .filter((one) => nowMs - one.atMs <= MANUAL_PREDICTION_LIMIT_MS)
        .slice(-MAX_TRAIL_COUNT);
    }
    room.send("input", command.input);
  }

  frame<Person extends Walker>(
    people: ReadonlyMap<string, Person>,
    ownId: string | null,
    layout: RoomLayout | null,
    nowMs: number,
  ): ReadonlyMap<string, Person & { manualMoving?: boolean }> {
    const own = ownId ? people.get(ownId) : undefined;
    if (
      !this.permitted ||
      ownId !== this.session ||
      !own ||
      !layout ||
      own.presence === "away" ||
      own.hasDetailedPosition === false
    ) {
      this.clearPrediction();
      return people;
    }
    if (own.vehicleId || nowMs < this.vehiclePendingUntilMs) {
      this.clearPrediction();
      this.vehicle = Boolean(own.vehicleId);
      return people;
    }
    if (this.vehicle) {
      this.clearPrediction();
      this.vehicle = false;
      return people;
    }
    // A pressed direction asks the server to stand. Keep those commands while the old seated snapshot is in flight.
    if (own.sittingPropId) return people;
    if (!this.latest) {
      this.shown = { x: own.x, z: own.z };
      return people;
    }

    this.world = this.collision.world(layout, people);
    const ack = own.lastMoveSeq ?? 0;
    if (this.footTakeoverSeq !== 0 && ack !== 0 &&
        (ack === this.footTakeoverSeq || sequenceBefore(this.footTakeoverSeq, ack))) {
      this.footTakeoverSeq = 0;
    }
    const acknowledged = this.trail.findIndex((one) => one.seq === ack);
    if (acknowledged >= 0) {
      this.trail.splice(0, acknowledged + 1);
      this.ack = ack;
    }
    const stopped = !moving(this.latest.input);
    const waitingForStop =
      stopped &&
      this.stopSeq !== 0 &&
      this.ack !== this.stopSeq &&
      nowMs - this.latest.atMs <= MANUAL_PREDICTION_LIMIT_MS;
    if (stopped && !this.stopPosition) {
      // Freeze what was already presented; a newly arrived old snapshot must not
      // rebuild a different release endpoint before the stop is acknowledged.
      this.stopPosition =
        this.shown ?? this.replay(own, layout, this.latest.atMs);
    }
    let target = waitingForStop
      ? this.stopPosition!
      : this.replay(own, layout, nowMs);
    const shown = this.shown ?? { x: own.x, z: own.z };
    // Hold back a brief out-of-order-looking correction, but never hide a server correction indefinitely.
    const behind =
      !stopped &&
      (target.x - shown.x) * this.latest.input.x +
        (target.z - shown.z) * this.latest.input.z <
        0;
    if (behind) {
      this.behindSinceMs ??= nowMs;
      if (nowMs - this.behindSinceMs < BACKLOG_CORRECTION_WAIT_MS)
        target = shown;
    } else this.behindSinceMs = null;
    if (!stopped && this.shown && this.presentedAtMs !== null && this.presentedCommand &&
        this.presentedCommand.input.x === this.latest.input.x &&
        this.presentedCommand.input.z === this.latest.input.z &&
        this.presentedCommand.input.sprint === this.latest.input.sprint &&
        this.presentedCommand.ghost === this.latest.ghost) {
      target = paceManualTarget(this.shown, target, this.latest.input, this.latest.ghost,
        Boolean(own.ridingHorse) && this.footTakeoverSeq === 0, layout, this.world, nowMs - this.presentedAtMs);
    }
    this.shown = target;
    this.presentedAtMs = nowMs;
    this.presentedCommand = this.latest;
    if (stopped && !waitingForStop) {
      this.correctionUntilMs ||= nowMs + CORRECTION_RETAIN_MS;
      if (nowMs >= this.correctionUntilMs) {
        this.clearPrediction();
        return people;
      }
    }
    return new Map(people).set(ownId!, {
      ...own,
      ...target,
      manualMoving: !stopped,
    });
  }
  private replay(own: Walker, layout: RoomLayout, nowMs: number): Position {
    return replayManualRuns(this.footTakeoverSeq ? { x: own.x, z: own.z, ridingHorse: false } : own, this.trail, layout, this.world!, nowMs, MANUAL_PREDICTION_LIMIT_MS);
  }
}
