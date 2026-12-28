import { signalTimestampMs } from "./signalTimestamp.js";
import { gestureOf, isValidDanceInput, isValidGestureInput, isValidHandThingInput, type PlayerState } from "@gammyverse/shared";

const SIGNAL_MIN_INTERVAL_MS = 150;
type SignalRoom = {
  onMessage(event: string, handler: (client: { sessionId: string }, payload: unknown) => void): void;
};

/** Per-event limits let somebody pick a thing and gesture together. No timers survive a departing person. */
export class PersonSignals {
  private readonly lastGestureAtMs = new Map<string, number>();
  private readonly lastThingAtMs = new Map<string, number>();
  private disposed = false;
  constructor(
    private readonly player: (id: string) => PlayerState | undefined,
    private readonly nowMs = signalTimestampMs,
    private readonly monotonicMs = () => performance.now(),
  ) {}

  register(room: SignalRoom) {
    room.onMessage("dance", (client, payload) => {
      if (this.disposed || !isValidDanceInput(payload)) return;
      const player = this.player(client.sessionId);
      if (!player || player.presence !== "online") return;
      player.dancing = !player.dancing && !player.vehicleId && !player.sittingPropId && !player.ridingHorse;
      if (player.dancing) {
        player.gestureId = "";
        player.gestureStartedAtMs = 0;
      }
    });
    room.onMessage("gesture", (client, payload) => {
      if (!isValidGestureInput(payload)) return;
      const player = this.admit(client.sessionId, this.lastGestureAtMs, payload.id === "");
      if (!player) return;
      player.gestureId = payload.id;
      player.gestureStartedAtMs = payload.id ? this.nowMs() : 0;
      if (payload.id) player.dancing = false;
    });
    room.onMessage("thing", (client, payload) => {
      if (!isValidHandThingInput(payload)) return;
      const player = this.admit(client.sessionId, this.lastThingAtMs, payload.id === "");
      if (player) player.handThingId = payload.id;
    });
  }

  private admit(id: string, bucket: Map<string, number>, clearing: boolean) {
    if (this.disposed) return;
    const player = this.player(id);
    if (!player || player.presence !== "online") return;
    if (clearing) return player;
    const nowMs = this.monotonicMs(),
      lastMs = bucket.get(id);
    if (lastMs !== undefined && nowMs - lastMs < SIGNAL_MIN_INTERVAL_MS) return;
    bucket.set(id, nowMs);
    return player;
  }

  forget(id: string) {
    this.lastGestureAtMs.delete(id);
    this.lastThingAtMs.delete(id);
  }
  dispose() {
    this.disposed = true;
    this.lastGestureAtMs.clear();
    this.lastThingAtMs.clear();
  }
}

/** A looping activity ends once manual movement or an accepted route starts. */
export function clearWalkingGesture(player: PlayerState) {
  if (gestureOf(player.gestureId)?.lasts !== "loop") return;
  player.gestureId = "";
  player.gestureStartedAtMs = 0;
}

export function standForMovement(player: PlayerState) {
  player.rollingChair = false;
  player.ridingHorse = false;
  player.sittingPropId = "";
  player.dancing = false;
  clearWalkingGesture(player);
}
