import type { ConversationKind, RoomLayoutZone, UserStatus } from "@gammyverse/shared";
import type { Appointment, Chats, Done, FrameState, Invite, Large, Listed, Matter, MissedEntry, PanelName, Person } from "../frame";
import type { WalkablePlace } from "../places/walkablePlaces";
import type { Said } from "../frame/said";
import type { ConnectionProblem } from "../connection/officeRejoin";
import type { MapLook } from "../../world/controls/mapControls";
import { appointmentsToday, bookingsToManage, meetingNow, roomsOf, type Reservations } from "./bookings";
import { peopleList, placeName, stateOf, type Here, type OfficePerson } from "./people";
import { isCapturing, type ShareView } from "../media/share/shareView";
import { goesOut, type OnAir } from "../social/onAir";
import { ownScreen, unseenNames } from "./ownShare";
import { audienceOf, deviceOf, keepFast, lineOf, sharedOf, talkOf, type Screen, type TalkSource } from "./talk";

export type OfficeRole = "owner" | "admin" | "user" | "maintainer";
/** Everything the office knows now, as it comes from the line, the tracks and the server. Nothing in here is a wish. */
export interface OfficeSource {
  readonly ridingHorse?: boolean; readonly nowMs: number;
  readonly office: { readonly name: string; readonly role: OfficeRole };
  readonly me: { readonly username: string; readonly name: string; readonly characterId: string | null; readonly status: UserStatus; readonly maintainer: boolean; readonly google: boolean; readonly mayInstall: boolean };
  readonly line: { readonly status: "connecting" | "connected" | "reconnecting" | "disconnected"; readonly problem: ConnectionProblem | null; readonly nextTryAtMs: number | null };
  readonly here: Here;
  readonly members: readonly string[] | null;
  readonly zones: readonly RoomLayoutZone[]; readonly places: readonly WalkablePlace[]; readonly seats: Readonly<Record<string, number>>;
  /** Where I am, by the rule of the office; zoneOf: where somebody stands. */ readonly myZone: RoomLayoutZone | null; zoneOf(person: OfficePerson): RoomLayoutZone | null;
  readonly myDeskZone: string | null; readonly following: string | null; readonly speaking: { readonly now: readonly string[]; readonly asked: readonly string[]; /** What of mine goes to the whole office; null while I do not speak to everybody. */ readonly air: OnAir | null };
  readonly conversation: { readonly kind: ConversationKind; readonly members: NonNullable<TalkSource["conversation"]>["members"] } | null; readonly mode: TalkSource["mode"]; readonly talkSinceMs: number;
  readonly locked: boolean | null; readonly mayLock: boolean;
  readonly recording: { readonly name: string; readonly mine: boolean } | null;
  readonly voice: { /** Who is in the voice room with me; null while I am not connected. */ readonly present: ReadonlySet<string> | null; readonly mic: boolean; /** My mic is on, but delivers nothing now. */ readonly micUnheard: boolean; readonly camera: boolean; /** My shared screen in the talk. */ readonly screen: ShareView; readonly mayShare: boolean; /** The line of the office is gone, but the one of the sound still runs. */ readonly held: boolean; /** The office line has only just gone, so nobody knows yet whether the sound stays. */ readonly unsure: boolean; /** Why the browser does not give a device, when it is so now. */ readonly trouble: { readonly mic?: string; readonly camera?: string } };
  readonly screens: readonly Screen[]; readonly seenScreen: string | null;
  readonly reservations: Reservations; readonly bookingBusy: boolean; readonly booked: Appointment | null; readonly dayMs: number;
  chats(people: readonly Person[]): Chats; readonly matters: readonly Matter[]; readonly missed: Listed<MissedEntry>; readonly activities?: Listed<MissedEntry>; readonly invite: Invite; readonly desks: FrameState["desks"];
  readonly settings: Omit<FrameState["settings"], "level">;
  readonly furnish: FrameState["furnish"]; readonly look: MapLook; readonly throughEyes: boolean;
  loudnessOf(username: string): number; pictureOf(characterId: string): string | null; speak(said: Said): string;
}
/** What is open in this window; nobody else sees it. */
export interface OpenNow { readonly roomsStart?: "book" | "walk"; readonly panel: PanelName | null; readonly chosen: string | null; readonly whole: boolean; readonly large: Large | null; readonly sharedShown: boolean; readonly done: Done | null }

const RUNS_OFFICE: ReadonlySet<OfficeRole> = new Set(["owner", "admin", "maintainer"]), LEADS_TALKS: ReadonlySet<OfficeRole> = new Set(["owner", "admin"]);
export const runsOffice = (role: OfficeRole): boolean => RUNS_OFFICE.has(role);

export function officeFrameState(source: OfficeSource, open: OpenNow, before: FrameState): FrameState {
  const { nowMs, here, me, voice, conversation, mode, myZone, office } = source;
  const lost = source.line.status !== "connected", nameOfUser = (username: string) => here.find(([, person]) => person.username === username)?.[1].displayName || username;
  const placeOf = (zone: RoomLayoutZone | null) => source.speak(placeName(zone, me.username, nameOfUser));
  const deskOwners = new Set(source.zones.flatMap((zone) => zone.kind === "private" && zone.ownerUsername ? [zone.ownerUsername] : []));
  const people = peopleList({
    here, me: me.username, members: source.members, deskOwners, following: source.following, speaking: new Set([...source.speaking.now, ...source.speaking.asked]),
    pictureOf: source.pictureOf, placeOf: (person) => placeOf(source.zoneOf(person)),
  }, nowMs);
  const { air } = source.speaking, sent = { mic: goesOut(voice.mic, air?.mic), camera: goesOut(voice.camera, air?.camera) }, screenOut = goesOut(voice.screen.state === "on", air?.share), capturing = isCapturing(voice.screen);
  const airAudience = { toAll: air?.mic ?? false, allSee: air !== null && (air.camera || air.share), onAir: air !== null };
  const silent = lost && !voice.held;
  // Speaking to everybody has a line of its own. Otherwise a mic is green only while its sound reaches the voice room.
  const micSilent = silent || (!air?.mic && voice.present === null);
  const locked = source.mayLock || source.locked ? source.locked : null;
  const talk = lost && !conversation ? before.talk : talkOf({
    here, me: me.username, conversation, mode, sinceMs: source.talkSinceMs, nowMs, place: myZone ? placeOf(myZone) : null, meeting: meetingNow(source.reservations, myZone?.id ?? null, nowMs),
    locked, recording: source.recording, present: voice.present, busyAlone: source.recording !== null || voice.camera || capturing, loudnessOf: source.loudnessOf, pictureOf: source.pictureOf,
  }, before.talk);
  const nearby = new Set(here.filter(([, person]) => person.nearby).map(([session]) => session)), own = here.find(([, person]) => person.username === me.username)?.[1];
  const runs = runsOffice(office.role), leads = LEADS_TALKS.has(office.role), { trouble } = voice;
  return keepFast({
    nowMs, office: { name: office.name, place: placeOf(myZone), here: lost ? null : here.filter(([, person]) => person.presence === "online").length, all: source.members?.length ?? null },
    me: { id: me.username, name: me.name, picture: me.characterId ? source.pictureOf(me.characterId) : null, state: stateOf(me.status), hasDesk: source.myDeskZone !== null || deskOwners.has(me.username), atDesk: source.myDeskZone !== null && myZone?.id === source.myDeskZone, hearsNobody: me.status === "do-not-disturb", handUp: own?.handRaised ?? false },
    mic: deviceOf(sent.mic, micSilent || (voice.mic && voice.micUnheard), trouble.mic), camera: deviceOf(sent.camera, silent, trouble.camera), share: voice.mayShare ? deviceOf(screenOut || capturing, silent || !screenOut) : null,
    audience: voice.held && !conversation ? before.audience : { ...(silent ? { hear: 0, see: 0 } : audienceOf({ conversation, me: me.username, mode, present: voice.present, nearby, unseen: unseenNames(voice.screen) })), ...airAudience },
    line: lineOf(source.line.status, source.line.problem, source.line.nextTryAtMs, voice.held && voice.unsure ? "unsure" : voice.held), talk, myRoom: myZone && !lost && (locked !== null || myZone.kind === "meeting") ? { name: placeOf(myZone), meeting: myZone.kind === "meeting", locked } : null, shared: sharedOf({ screens: source.screens, selected: source.seenScreen, mine: ownScreen(voice.screen, air?.share ?? false, source.speak), shown: open.sharedShown }),
    large: largeOf(open.large, talk, me.username), matters: source.matters, done: open.done, appointments: appointmentsToday(source.reservations, me.username, nowMs), chat: source.chats(people), open: open.panel,
    // Whoever has not come yet is no news: until the first picture of the office is there, nobody is known.
    people: lost && here.length === 0 ? { state: "offline" } : { state: "ready", items: people }, chosen: open.chosen,
    booking: { initialTab: open.roomsStart ?? "book", dayMs: source.dayMs, rooms: roomsOf(source.reservations, source.zones, source.seats), mine: bookingsToManage(source.reservations, me.username, nowMs, runs), busy: source.bookingBusy, problem: null, done: source.booked },
    map: { view: source.look.view === "2d" ? "2d" : source.throughEyes ? "eyes" : "3d", whole: open.whole, ridingHorse: source.ridingHorse, behindMe: source.look.view === "2d" || source.throughEyes ? null : source.look.behindMe, loading3d: source.look.loading3d, has3d: source.look.has3d },
    places: source.places, furnish: source.furnish, settings: { ...source.settings, level: 0 }, account: { signInName: me.username, google: me.google, mayInstall: me.mayInstall }, invite: source.invite, desks: lost ? { state: "offline" } : source.desks, missed: source.missed, activities: source.activities,
    may: { invite: runs && source.invite.error !== "state.noRight", furnish: runs || office.role === "user", runOffice: runs, lookAfterSystem: me.maintainer, speakToAll: leads, hostTalk: leads && people.length > 0, record: conversation?.kind === "meeting" },
  }, before);
}
/** A large face is there only while its person is in my talk. */
export const largeOf = (large: Large | null, talk: FrameState["talk"], me: string): Large | null =>
  talk && (large === null || large.person === null || large.person === me || talk.people.some((person) => person.id === large.person)) ? large : null;
/** Why mic, camera and screen do nothing now; null when they work. A press then says it, so that no button is dead. */
export function whyNoVoice({ others, statusAllows, joined, connected }: { others: boolean; statusAllows: boolean; joined: boolean; connected: boolean }): Said | null {
  if (!statusAllows) return ["talk.needsFree"];
  if (!others) return ["talk.needed"];
  if (!joined) return ["talk.outside"];
  return connected ? null : ["talk.connecting"];
}
