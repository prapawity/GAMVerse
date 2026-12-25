import { CAMPUS_WORLD } from "@gammyverse/shared";
import type { VoiceTarget } from "./voiceTarget";

export type RemoteSound = { username: string; kind: VoiceTarget["kind"]; source: "microphone" | "screen_share_audio"; muted?: boolean };

export function remoteSoundSource(source: unknown): RemoteSound["source"] { return String(source) === "screen_share_audio" ? "screen_share_audio" : "microphone"; }

/** Full volume close by, silence at the edge of the voice radius, and no audible step in between. */
export function proximityFade(distance: number): number {
  const { proximityRadius, voiceFullVolumeRadius } = CAMPUS_WORLD;
  const fade = Math.max(0, Math.min(1, (proximityRadius - distance) / (proximityRadius - voiceFullVolumeRadius)));
  return fade * fade * (3 - 2 * fade);
}

/**
 * How loud one sound plays. Somebody on the spotlight can also be in the listener's own conversation: then only the
 * spotlight copy plays, at full volume, because the same voice twice is an echo.
 */
export function remoteSoundVolume(sound: RemoteSound, others: Iterable<RemoteSound>, person: { level: number; fade: number }, spotlightOff: boolean): number {
  if (sound.kind === "spotlight") return spotlightOff ? 0 : person.level;
  if (sound.source === "microphone" && !spotlightOff)
    for (const other of others)
      if (other.kind === "spotlight" && other.source === "microphone" && !other.muted && other.username === sound.username) return 0;
  return person.level * (sound.kind === "proximity" ? person.fade : 1);
}
