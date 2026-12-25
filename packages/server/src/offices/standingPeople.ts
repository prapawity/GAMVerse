import type { PlayerState } from "@gammyverse/shared";
import { requestRealtimeControl } from "../infra/realtimeControl.js";

export type StandingPerson = { username: string; x: number; z: number };
/** A save waits no longer than this for the answer. */
const PEOPLE_TIMEOUT_MS = 500;

/** Everybody whose figure stands or walks on the floor. Whoever sits, drives or walks through things needs no free floor. */
export function standingPeople(players: Iterable<readonly [string, PlayerState]>, passesThrough: (sessionId: string) => boolean): StandingPerson[] {
  return [...players].filter(([sessionId, player]) => player.presence === "online" && !player.sittingPropId && !player.vehicleId && !passesThrough(sessionId))
    .map(([, { username, x, z }]) => ({ username, x, z }));
}

const isPerson = (value: unknown): value is StandingPerson => typeof value === "object" && value !== null
  && "username" in value && typeof value.username === "string" && "x" in value && Number.isFinite(value.x) && "z" in value && Number.isFinite(value.z);

/** Asks the realtime process where people stand. Without an answer the save goes on, because the office frees people who are shut in anyway. */
export async function askForStandingPeople(officeId: string, request: typeof requestRealtimeControl = requestRealtimeControl): Promise<StandingPerson[]> {
  try {
    const answer = await request("offices/people", { officeId }, PEOPLE_TIMEOUT_MS);
    const people = typeof answer === "object" && answer !== null && "people" in answer ? answer.people : [];
    return Array.isArray(people) ? people.filter(isPerson) : [];
  } catch { return []; }
}
