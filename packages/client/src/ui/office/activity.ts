import type { MissedEntry } from "../frame";
import type { Said } from "../frame/said";
import type { WordKey } from "../words/words";

export const ACTIVITY_WORDS = {
  "office.join": "missed.came", "office.leave": "missed.left", "meeting.enter": "missed.inRoom", "meeting.leave": "missed.outOfRoom", "private.enter": "missed.inRoom", "private.leave": "missed.outOfRoom",
  "bubble.enter": "missed.inTalk", "bubble.leave": "missed.outOfTalk", "vehicle.enter": "missed.drives", "vehicle.leave": "missed.parked",
} as const satisfies Record<string, WordKey>;
export type Activity = { readonly id: string; readonly actorUsername: string; readonly activityType: string; readonly locationName: string | null; readonly occurredAt: string };

/** A place that only the program calls so is no name for a person. */
const readable = (name: string | null): string | undefined => !name || /^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(name) || /^(campus-car|vehicle|car|desk|office|room|zone)-/i.test(name) ? undefined : name;

/** What happened while I was not looking: who came and went, and who waved. The newest stands first. */
export function missedOf(activities: readonly Activity[], waves: readonly { readonly senderUsername: string; readonly senderName: string; readonly at: number }[], me: string, nameOfUser: (username: string) => string, pictureOfUser: (username: string) => string | null, speak: (said: Said) => string, includeOwn = false): readonly MissedEntry[] {
  const seen = activities.flatMap((entry): MissedEntry[] => {
    const word = ACTIVITY_WORDS[entry.activityType as keyof typeof ACTIVITY_WORDS], sub = readable(entry.locationName);
    // An activity that this page does not know yet is left out, never shown by its technical name.
    return !word || !Number.isFinite(Date.parse(entry.occurredAt)) || !includeOwn && entry.actorUsername === me ? [] : [{ id: `activity ${entry.id}`, atMs: Date.parse(entry.occurredAt), text: speak([word, { name: nameOfUser(entry.actorUsername) }]), ...(sub ? { sub } : {}), person: entry.actorUsername, picture: pictureOfUser(entry.actorUsername), icon: "people" }];
  });
  const waved = waves.map((wave): MissedEntry => ({ id: `wave ${wave.senderUsername} ${wave.at}`, atMs: wave.at, text: speak(["missed.wave", { name: wave.senderName }]), person: wave.senderUsername, picture: pictureOfUser(wave.senderUsername), icon: "wave" }));
  return [...seen, ...waved].sort((a, b) => b.atMs - a.atMs);
}
