import type { HandsActivity } from "./handPose";

/** A reaction floats over the own head, where one cannot see it from inside; the hands show it instead. */
const HANDS_OF: Readonly<Record<string, string>> = { "👋": "wave", "👍": "thumbs-up", "👏": "clap", "🎉": "cheer" };

export type FloatingSign = { sessionId: string; text: string; expiresAtMs: number };

/** Turns the newest reaction of the own person into a gesture and remembers when it began. */
export class OwnReaction {
  private sign: FloatingSign | null = null;
  private sinceMs = 0;

  gesture(signs: readonly FloatingSign[], ownId: string | null, nowMs: number): HandsActivity["gesture"] {
    let sign: FloatingSign | null = null;
    for (const one of signs) if (one.sessionId === ownId && one.expiresAtMs > nowMs && HANDS_OF[one.text] && (!sign || one.expiresAtMs >= sign.expiresAtMs)) sign = one;
    if (sign !== this.sign) { this.sign = sign; this.sinceMs = nowMs; }
    return sign ? { id: HANDS_OF[sign.text]!, elapsedS: (nowMs - this.sinceMs) / 1000 } : undefined;
  }
}
