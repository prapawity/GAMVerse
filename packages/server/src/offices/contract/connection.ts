import type { Position } from "@gammyverse/shared";

export type Person = Position & {
  displayName: string; characterId: string; petId: string; weaponId: string; dancing: boolean; handRaised: boolean; gestureId: string; gestureStartedAtMs: number; handThingId: string; status: string; customStatusText: string; customStatusEmoji: string; customStatusExpiresAtMs: number;
  username: string; presence: string; rotation: number; lastMoveSeq: number; worldVersion: number;
  hasDetailedPosition: boolean; markerX: number; markerZ: number;
  sittingPropId: string; vehicleId: string; vehicleMode: string; vehiclePropId: string;
  microphoneEnabled: boolean; cameraEnabled: boolean; screenShareEnabled: boolean;
  vehiclePropX: number; vehiclePropZ: number; vehiclePropRotation: number;
};

/** The scenarios see only a browser's data. A different protocol can translate at this boundary. */
export interface Connection {
  id: string;
  receivedEvents(): readonly string[];
  person(id?: string): Person | undefined;
  send(event: string, payload: unknown): void;
  message<T>(event: string, accept?: (payload: T) => boolean): Promise<T>;
  dropAndReturn(): Promise<void>;
  closed(): Promise<{ code: number; reason: string }>;
  leave(): Promise<void>;
}
export type OfficeLine = "colyseus" | "office-v1" | "rust";
export type JoinTestOptions = { line?: OfficeLine; origin?: string; noCookie?: boolean; mapByHttp?: true };
export interface Office {
  join(name: string, position?: Position, comeback?: boolean, options?: JoinTestOptions): Promise<Connection>;
  notifyBookings(username: string, allOffices?: boolean): Promise<void>;
  removeMember(name: string): Promise<void>;
  setNickname(name: string, nickname: string): Promise<void>;
  setRole(name: string, role: "admin" | "user"): Promise<void>;
  media(path: string, identity: string, body: Record<string, unknown>): Promise<{ status: number; body: unknown }>;
  addWall(): Promise<void>;
  deskId(): Promise<string>;
  deskFence(body: Record<string, unknown>): Promise<{ status: number; body: unknown }>;
  assignDesk(owner: string): Promise<void>;
  clearFurniture(): Promise<void>;
  moveDecoration(): Promise<void>;
  moveMeeting(): Promise<void>;
}

const LIMIT_MS = 10_000;
const POLL_MS = 12;
export async function observe<T>(label: string, read: () => T | undefined): Promise<T> {
  const end = performance.now() + LIMIT_MS;
  for (;;) {
    const value = read();
    if (value !== undefined) return value;
    if (performance.now() >= end) throw new Error(`Timed out waiting for ${label}`);
    await new Promise(resolve => setTimeout(resolve, POLL_MS));
  }
}
