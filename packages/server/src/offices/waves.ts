import { availabilityPolicy } from "@gammyverse/shared";

/** The shortest time between two waves of one person. */
const WAVE_INTERVAL_MS = 900;

type WavePlayer = { displayName: string; presence: string; status: string };
export interface WaveRoom {
  player(sessionId: string): WavePlayer | undefined;
  username(sessionId: string): string | undefined;
  send(sessionId: string, event: string, payload: unknown): void;
}

/** Passes a wave on and tells the sender the truth: seen now, waiting until the other person is free again, or not here. */
export class Waves {
  private readonly lastAt = new Map<string, number>();
  constructor(private readonly room: WaveRoom, private readonly now: () => number = () => performance.now()) {}

  wave(senderId: string, payload: unknown) {
    if (typeof payload !== "object" || payload === null || !("targetSessionId" in payload) || typeof payload.targetSessionId !== "string" || payload.targetSessionId === senderId) return;
    const sender = this.room.player(senderId), target = this.room.player(payload.targetSessionId);
    if (!sender) return;
    if (this.now() - (this.lastAt.get(senderId) ?? -Infinity) < WAVE_INTERVAL_MS) return;
    this.lastAt.set(senderId, this.now());
    if (!target || target.presence !== "online") { this.room.send(senderId, "wave-status", { status: "not-here", targetName: target?.displayName ?? null }); return; }
    const senderUsername = this.room.username(senderId);
    this.room.send(payload.targetSessionId, "wave-notification", { senderSessionId: senderId, senderUsername, senderName: sender.displayName || senderUsername || "Someone" });
    // A busy person's page keeps the wave and shows it when the status ends (client/src/ui/social/waves.ts).
    this.room.send(senderId, "wave-status", { status: availabilityPolicy(target.status).suppressInterruptions ? "waiting" : "sent", targetName: target.displayName });
  }

  forget(sessionId: string) { this.lastAt.delete(sessionId); }
}
