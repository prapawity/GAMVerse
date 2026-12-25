/** The latest waves are kept, one for each person. */
const WAVES_KEPT = 20;
/** Nobody waits longer than this for an answer to a wave. */
const WAVE_KEPT_MS = 7 * 24 * 60 * 60 * 1000;
export const WAVES_SHOWN = 3;
export const WAVE_NOTICE_MS = 4_000;

export type Wave = { senderUsername: string; senderSessionId: string; senderName: string; at: number };
type Place = Pick<Storage, "getItem" | "setItem" | "removeItem">;
const browserPlace = (): Place | null => { try { return window.localStorage; } catch { return null; } };

const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
export const WAVE_WORDS = {
  region: "Waves and news for you",
  waved: (name: string) => `${name} waved to you`,
  when: (at: number, now = Date.now()) => {
    const then = new Date(at);
    return new Intl.DateTimeFormat("en", { timeStyle: "short", ...(sameDay(then, new Date(now)) ? {} : { dateStyle: "medium" }) }).format(then);
  },
  gone: "Not here now. Write a message.",
  walkTo: (name: string) => `Walk to ${name}`,
  close: "Close",
  more: (count: number) => `${count} more ${count === 1 ? "person" : "people"} waved to you`,
};

/** What the sender reads. Null for an answer this page does not know. */
export function waveAnswerText(payload: unknown): string | null {
  const { status, targetName } = (typeof payload === "object" && payload !== null ? payload : {}) as Record<string, unknown>;
  const name = typeof targetName === "string" && targetName ? targetName : "This person";
  if (status === "sent") return `Your wave reached ${name}.`;
  if (status === "waiting") return `${name} is busy and will see your wave later.`;
  return status === "not-here" ? `${name} is not here now. Your wave did not arrive. Write a message instead.` : null;
}

export function readWave(payload: unknown, at: number): Wave | null {
  const { senderSessionId, senderName, senderUsername } = (typeof payload === "object" && payload !== null ? payload : {}) as Record<string, unknown>;
  if (typeof senderSessionId !== "string" || typeof senderName !== "string") return null;
  return { senderSessionId, senderName, senderUsername: typeof senderUsername === "string" ? senderUsername : senderSessionId, at };
}

/** A second wave of the same person takes the place of the first. */
export const withWave = (waves: readonly Wave[], wave: Wave): Wave[] => [...waves.filter((item) => item.senderUsername !== wave.senderUsername), wave].slice(-WAVES_KEPT);

/** Nothing is shown to somebody busy; all of it is there when the status ends. The newest stand first. */
export function shownWaves(waves: readonly Wave[], busy: boolean): { shown: Wave[]; more: number } {
  return busy ? { shown: [], more: 0 } : { shown: waves.slice(-WAVES_SHOWN).reverse(), more: Math.max(0, waves.length - WAVES_SHOWN) };
}

/** Waves nobody has looked at yet, for one person in one office, also after a reload. */
export function storedWaves(officeId: string, username: string, place: Place | null = browserPlace()) {
  const key = `gammyverse.waves.${officeId}.${username}`;
  return {
    read(now = Date.now()): Wave[] {
      try {
        const value = JSON.parse(place?.getItem(key) ?? "[]") as unknown;
        return Array.isArray(value) ? value.filter((wave): wave is Wave => readWave(wave, 0) !== null && typeof wave.senderUsername === "string" && typeof wave.at === "number" && now - wave.at < WAVE_KEPT_MS) : [];
      } catch { return []; }
    },
    write(waves: readonly Wave[]) {
      try { if (waves.length) place?.setItem(key, JSON.stringify(waves)); else place?.removeItem(key); } catch { /* They are still in memory. */ }
    },
  };
}
