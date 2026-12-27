import type { Audience, Device, FrameState, Line, SharedScreen, Talk } from "../frame";
import type { TalkPerson } from "../frame/frameState";
import { inTalk } from "../frame/talkRoster";
import type { ConversationKind } from "@gammyverse/shared";
import { nameOf, type Here } from "./people";

const VOICE_JOIN_GRACE_MS = 3_000;
type Member = { readonly username: string; readonly sessionId: string; readonly mediaIdentity: string; readonly displayName: string; readonly characterId: string };
export interface TalkSource {
  readonly here: Here; readonly me: string;
  readonly conversation: { readonly kind: ConversationKind; readonly members: readonly Member[] } | null;
  /** join: I take part. listen: I only hear. off: I stand beside it. */ readonly mode: "off" | "join" | "listen";
  readonly sinceMs: number; readonly nowMs: number;
  /** The room or desk the talk is in. */ readonly place: string | null;
  readonly meeting: { readonly title: string; readonly toMs: number } | null;
  /** A picture or a recording of mine runs, so there is something to see and to stop although nobody else is here. */ readonly busyAlone: boolean;
  readonly locked: boolean | null; readonly recording: Talk["recording"];
  /** Who is in the voice room with me; null while I am not in it myself, so nobody knows. */ readonly present: ReadonlySet<string> | null;
  loudnessOf(username: string): number; pictureOf(characterId: string): string | null;
}

/** Only a new line gets time to join. A known departure is immediate and survives a local reconnect.
 * This affects the roster only. The delivery indicators always use actual voice presence. */
function listeningState(present: TalkSource["present"], identity: string, previous: TalkPerson | undefined, nowMs: number): Pick<TalkPerson, "notListening" | "joiningUntilMs"> {
  if (present?.has(identity)) return {};
  if (previous?.notListening) return { notListening: true };
  if (!present) return { joiningUntilMs: null };
  if (previous && !previous.lineLost && previous.joiningUntilMs === undefined) return { notListening: true };
  const joiningUntilMs = previous?.joiningUntilMs ?? nowMs + VOICE_JOIN_GRACE_MS;
  return nowMs < joiningUntilMs ? { joiningUntilMs } : { notListening: true };
}

/** The talk I take part in. Alone in a room is no talk. A desk room is a talk too: nobody holds a meeting there. */
export function talkOf({ here, me, conversation, mode, sinceMs, nowMs, place, meeting, locked, recording, busyAlone, present, loudnessOf, pictureOf }: TalkSource, before: Talk | null): Talk | null {
  if (!conversation || mode !== "join") return null;
  const others = conversation.members.filter((member) => member.username !== me), inRoom = conversation.kind === "meeting";
  if (others.length === 0 && !busyAlone) return null;
  const sessions = new Map(here), prior = new Map(before?.sinceMs === sinceMs ? before.people.map(person => [person.id, person]) : []);
  const title = meeting?.title ?? (inRoom ? place ?? undefined : undefined);
  return {
    kind: inRoom ? "meeting" : "talk", ...(title ? { title } : {}), sinceMs, ...(meeting ? { untilMs: meeting.toMs } : {}),
    people: others.map((member) => {
      const person = sessions.get(member.sessionId), lineLost = !person || person.presence === "away";
      const previous = prior.get(member.username);
      const state = lineLost ? { lineLost } : listeningState(present, member.mediaIdentity, previous, Math.max(nowMs, sinceMs));
      return {
        id: member.username, name: person ? nameOf(person) : member.displayName || member.username, picture: pictureOf(person?.characterId ?? member.characterId),
        mic: person?.microphoneEnabled ?? false, camera: person?.cameraEnabled ?? false, handUp: person?.handRaised ?? false,
        talking: !!previous?.talking && !!person?.microphoneEnabled && inTalk(state),
        ...state, loudness: loudnessOf(member.username),
      };
    }),
    myHandUp: here.find(([, person]) => person.username === me)?.[1].handRaised ?? false, locked, recording,
  };
}

/** Follow only the people counted in my talk, using the office's current session ids. */
export function talkFocusSessions(talk: Talk | null, conversation: TalkSource["conversation"]): readonly string[] {
  if (!talk || !conversation) return [];
  const partners = new Set(talk.people.filter(inTalk).map(person => person.id));
  return conversation.members.filter(member => partners.has(member.username)).map(member => member.sessionId);
}

const NOBODY: ReadonlySet<string> = new Set();

/** Who speaks now, put into a talk that stays the same otherwise. Names of the voice line are written small. */
export function withSpeakers(talk: Talk | null, speaking: ReadonlySet<string>): Talk | null {
  if (!talk) return null;
  const people = talk.people.map((person) => {
    const now = speaking.has(person.id.toLocaleLowerCase()) && inTalk(person);
    return now === person.talking ? person : { ...person, talking: now };
  });
  return people.some((person, at) => person !== talk.people[at]) ? { ...talk, people } : talk;
}

/**
 * Who gets what I send: whoever is in the voice room now and may receive it by the rule that the voice server is told (voiceAudience.ts).
 * Somebody who has left the talk or is busy still stands there, but hears nothing. present null: the voice line is not there yet.
 */
export function audienceOf({ conversation, me, mode, present, nearby, unseen = NOBODY }: { conversation: TalkSource["conversation"]; me: string; mode: TalkSource["mode"]; present: ReadonlySet<string> | null; nearby: ReadonlySet<string>; /** Who does not get my screen yet, by sign-in name. */ unseen?: ReadonlySet<string> }): Pick<Audience, "hear" | "see" | "seeScreen"> {
  const others = mode === "join" && conversation ? conversation.members.filter((member) => member.username !== me) : [];
  if (others.length === 0) return { hear: 0, see: 0 };
  if (!present) return { hear: null, see: null };
  const there = others.filter((member) => present.has(member.mediaIdentity)), hear = conversation?.kind === "proximity" ? there.filter((member) => nearby.has(member.sessionId)).length : there.length;
  return { hear, see: there.length, ...(unseen.size > 0 ? { seeScreen: there.filter((member) => !unseen.has(member.username)).length } : {}) };
}

export type DeviceTrouble = Readonly<Partial<Record<"mic" | "camera", "blocked" | "missing" | "inUse">>>;
/** What really goes out: `on` comes from the running track. A lost line stops what was on. */
export const deviceOf = (on: boolean, lineLost: boolean, trouble?: string): Device => ({ state: on ? lineLost ? "lost" : "on" : trouble === "blocked" ? "blocked" : "off" });

export interface Screen { readonly key: string; readonly username: string; readonly name: string }
/** The screen of somebody else goes before my own: I know what I show. */
export function sharedOf({ screens, selected, mine, shown }: { screens: readonly Screen[]; selected: string | null; mine: Pick<SharedScreen, "said"> | null; shown: boolean }): SharedScreen | null {
  const screen = screens.find((one) => one.key === selected) ?? screens[0];
  if (screen) return { by: screen.username, name: screen.name, shown, screens: screens.length };
  return mine && { by: "me", name: "", shown, screens: 1, ...mine };
}
/** The screen after the one that is seen, round and round. */
export const nextScreen = (screens: readonly Screen[], selected: string | null): string | null => screens.length < 2 ? null : screens[(screens.findIndex((one) => one.key === selected) + 1) % screens.length].key;

export function lineOf(status: "connecting" | "connected" | "reconnecting" | "disconnected", problem: { readonly reason: string; readonly tries: number } | null, nextTryAtMs: number | null, voiceGoesOn: boolean | "unsure" = false): Line {
  if (status === "connected") return { state: "fine" };
  if (problem && status === "disconnected") return { state: "elsewhere" };
  return { state: "lost", tries: Math.max(1, problem?.tries ?? 1), nextTryAtMs, ...(voiceGoesOn ? { voiceGoesOn } : {}) };
}
/** What changes many times a second is put in directly; the next whole description must not take it back. */
export const keepFast = (next: FrameState, now: FrameState): FrameState => ({ ...next, settings: { ...next.settings, level: now.settings.level } });
