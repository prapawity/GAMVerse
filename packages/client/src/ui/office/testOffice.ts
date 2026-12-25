import type { RoomLayoutZone } from "@gammyverse/shared";
import { EMPTY_STATE, NINE } from "../frame/look/emptyState";
import { speak } from "../frame/said";
import { sayer } from "../words/words";
import type { OfficeSource, OpenNow } from "./officeFrameState";
import type { OfficePerson } from "./people";

/** An office for the tests of this folder. */
export const en = sayer("en"), NOW = NINE;
export const person = (username: string, part: Partial<OfficePerson> = {}): OfficePerson => ({ username, displayName: username[0].toUpperCase() + username.slice(1), characterId: `c-${username}`, status: "available", presence: "online", nearby: false, handRaised: false, microphoneEnabled: false, cameraEnabled: false, screenShareEnabled: false, sittingPropId: "", x: 0, z: 0, customStatusText: "", customStatusEmoji: "", customStatusExpiresAtMs: 0, ...part });
export const zone = (id: string, part: Partial<RoomLayoutZone> = {}): RoomLayoutZone => ({ id, name: id, kind: "meeting", x: 0, z: 0, width: 4, depth: 4, color: "#fff", ...part });
export const member = (username: string) => ({ username, sessionId: `s-${username}`, mediaIdentity: `i-${username}`, displayName: username, characterId: `c-${username}` });
export const OPEN: OpenNow = { panel: null, chosen: null, whole: false, large: null, todayShown: false, sharedShown: true, done: null };
export const source = (part: Partial<OfficeSource> = {}): OfficeSource => ({
  nowMs: NOW, office: { name: "Office", role: "user" }, me: { username: "me", name: "Me", characterId: "c-me", status: "available", maintainer: false, google: false, mayInstall: false },
  line: { status: "connected", problem: null, nextTryAtMs: null }, here: [["s-me", person("me")], ["s-ann", person("ann")]], members: ["me", "ann", "bob"], zones: [], places: [], seats: {}, myZone: null, zoneOf: () => null, myDeskZone: null, following: null,
  speaking: { now: [], asked: [], air: null }, conversation: null, mode: "join", talkSinceMs: NOW, locked: null, mayLock: false, recording: null,
  voice: { present: new Set(["i-ann", "i-bob"]), mic: false, micUnheard: false, camera: false, screen: { state: "off" }, mayShare: true, headphonesOff: false, held: false, unsure: false, trouble: {} }, screens: [], seenScreen: null,
  reservations: { state: "ready", items: [] }, bookingBusy: false, booked: null, dayMs: NOW, chats: () => EMPTY_STATE.chat, matters: [], missed: { state: "loading" }, invite: { link: null, busy: false, problem: null }, settings: EMPTY_STATE.settings,
  furnish: null, look: { view: "2d", behindMe: true, has3d: true }, throughEyes: false, loudnessOf: () => 1, pictureOf: (id) => `picture ${id}`, speak: (said) => speak(en, said), ...part,
});
