import { gestureOf, poseClip, isHandThingId, type PersonActivity } from "@gammyverse/shared";

export type PersonSignals = { gestureId?: string; gestureStartedAtMs?: number; gestureLocalStartedAtMs?: number; handThingId?: string; weaponId?: string };
type SignalActivity = Pick<PersonActivity, "gesture" | "thing"> & { gestureStill?: boolean };
const REST: SignalActivity = {};

/** A missing clock hides old gestures until the server time arrives. Things do not depend on a clock. */
export function personSignals(person: PersonSignals, nowMs: number, reduceMotion = false): SignalActivity {
  if (person.weaponId || (!person.handThingId && !person.gestureId)) return REST;
  const thing = isHandThingId(person.handThingId) ? person.handThingId : undefined;
  const clip = person.gestureId ? gestureOf(person.gestureId) : undefined, start = person.gestureLocalStartedAtMs;
  const elapsedS = start === undefined ? undefined : Math.max(0, nowMs - start) / 1000;
  const gesture = clip && elapsedS !== undefined && (clip.lasts === "loop" || elapsedS < clip.lasts) ? { id: clip.id, elapsedS: reduceMotion ? clip.iconAt * poseClip(clip.clip)!.lengthS : elapsedS } : undefined;
  return thing || gesture ? { thing, gesture, gestureStill: gesture && reduceMotion ? true : undefined } : REST;
}

/** Both views receive the same moment, and authoritative snapshots are never changed. */
export class PersonSignalFrames<T extends PersonSignals> {
  private readonly rendered = new Map<string, T & SignalActivity>();
  frame(players: ReadonlyMap<string, T>, nowMs: number, reduceMotion = false): ReadonlyMap<string, T & SignalActivity> {
    let active = false;
    for (const [id, person] of players) {
      const signals = personSignals(person, nowMs, reduceMotion);
      if (signals.thing || signals.gesture) {
        if (!active) { this.rendered.clear(); for (const entry of players) this.rendered.set(...entry); active = true; }
        this.rendered.set(id, { ...person, ...signals });
      }
    }
    if (!active) { this.rendered.clear(); return players; }
    return this.rendered;
  }
}
