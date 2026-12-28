import {
  isValidJumpInput, isValidMediaActivity, JUMP_DURATION_MS, KENNEY_BLASTER_IDS, KENNEY_CHARACTER_IDS,
  KENNEY_PET_IDS, type KenneyBlasterId, type KenneyCharacterId, type PlayerState,
} from "@gammyverse/shared";
import type { PersonSignals } from "./personSignals.js";

type AvatarEvents = {
  onMessage(event: string, handler: (sender: { sessionId: string }, payload: unknown) => void): void;
  broadcast(event: string, payload: unknown): void;
};
type AvatarState = {
  players: ReadonlyMap<string, PlayerState>;
  usernames: ReadonlyMap<string, string>;
  lastJump: Map<string, number>;
  signals: Pick<PersonSignals, "register">;
  customCharacter(id: string): boolean;
  ownsCharacter(username: string, id: string): Promise<boolean>;
  nickname(username: string): Promise<string | null>;
  nicknameFailed(error: unknown, username: string, id: string): void;
};

export function registerAvatarMessages(events: AvatarEvents, state: AvatarState) {
  events.onMessage("character", async ({ sessionId }, payload: unknown) => {
    const player = state.players.get(sessionId);
    if (!player || typeof payload !== "string") return;
    if (!KENNEY_CHARACTER_IDS.includes(payload as KenneyCharacterId)) {
      if (!state.customCharacter(payload) || !(await state.ownsCharacter(state.usernames.get(sessionId) ?? "", payload))) return;
    }
    player.characterId = payload;
  });
  events.onMessage("nickname", async ({ sessionId }) => {
    const player = state.players.get(sessionId);
    const username = state.usernames.get(sessionId);
    if (!player || !username) return;
    try { player.displayName = (await state.nickname(username))?.trim() || username; }
    catch (error) { state.nicknameFailed(error, username, sessionId); }
  });
  events.onMessage("pet", ({ sessionId }, payload: unknown) => {
    const player = state.players.get(sessionId);
    if (!player || typeof payload !== "string") return;
    if (payload !== "" && !KENNEY_PET_IDS.includes(payload as (typeof KENNEY_PET_IDS)[number])) return;
    player.petId = payload;
  });
  state.signals.register(events);
  events.onMessage("jump", ({ sessionId }, payload: unknown) => {
    if (!isValidJumpInput(payload)) return;
    const player = state.players.get(sessionId);
    if (!player || player.presence !== "online" || player.vehicleId || player.sittingPropId || player.ridingHorse) return;
    const now = performance.now();
    if (now - (state.lastJump.get(sessionId) ?? -JUMP_DURATION_MS) < JUMP_DURATION_MS) return;
    state.lastJump.set(sessionId, now);
    events.broadcast("player-jump", { sessionId });
  });
  events.onMessage("weapon-equip", ({ sessionId }, payload: unknown) => {
    const player = state.players.get(sessionId);
    if (!player || (payload !== "" && (typeof payload !== "string" || !KENNEY_BLASTER_IDS.includes(payload as KenneyBlasterId)))) return;
    player.weaponId = payload as string;
  });
  events.onMessage("media-activity", ({ sessionId }, payload: unknown) => {
    const player = state.players.get(sessionId);
    if (!player || !isValidMediaActivity(payload)) return;
    player.microphoneEnabled = payload.microphone;
    player.cameraEnabled = payload.camera;
    player.screenShareEnabled = payload.screenShare;
  });
}
