import type { MeetNotice, MeetOffer, PrivateZoneAccessSnapshot, SeatOffer } from "@gammyverse/shared";
import type { Matter } from "../frame";
import type { Said } from "../frame/said";
import { arrivedWithPerson, type JourneyNews, type JourneyView } from "../journeys/journeyTracker";
import type { PersonState } from "../kit/icons";
import type { VoiceNoticeView } from "../media/voiceNoticeView";
import { voiceMatter } from "./voiceMatter";
import { deviceTrouble, meetNews, recordingNews, voiceNews } from "./englishNews";

export type RecordingNow = { readonly state: "idle" | "awaiting-consent" | "consent-progress" | "recording" | "finalizing"; readonly isRequester: boolean; readonly pendingConsent: { readonly requestId: string; readonly requesterName: string } | null; readonly consentCounts: { readonly accepted: number; readonly total: number } | null; readonly error: string | null; readonly notice: string | null };

export interface MattersSource {
  readonly mySession: string; readonly myState: PersonState; readonly soundHeld: boolean;
  readonly journey: Pick<JourneyView, "active" | "news" | "problem"> & { readonly place?: string }; readonly following: { readonly person: string; readonly name: string } | null;
  readonly followers: readonly { readonly followerSessionId: string; readonly followerName: string }[];
  readonly waves: readonly { readonly senderUsername: string; readonly senderName: string }[];
  readonly offers: readonly MeetOffer[]; readonly offersNowMs: number; readonly meetNotice: MeetNotice | null; readonly meetError: string | null;
  readonly room: { readonly snapshot: Pick<PrivateZoneAccessSnapshot, "zoneId" | "access" | "pendingKnocks" | "ownKnock"> | null; readonly name: string; readonly error: string | null };
  readonly recording: RecordingNow;
  readonly voice: { /** What is wrong with the voice line now, or with the mic after a loss. */ readonly line: VoiceNoticeView | null; readonly notice: string | null; readonly error: string | null; readonly hearsNothing: boolean; /** What is wrong with my own mic, or new about it. */ readonly ownMic: Matter | null; /** What the person has to know or to decide about the own shared screen. */ readonly ownShare: Matter | null };
  readonly deskNews: { readonly changed: "given" | "gone" | null; readonly freeDesk: string | null; readonly problem: boolean };
  readonly seat: SeatOffer; readonly seated: boolean;
  /** Others are here to talk with, and I take no part. */ readonly beside: "listening" | "outside" | null;
  readonly bookings: readonly { readonly id: string; readonly title: string; readonly zoneName: string; readonly givenBackBy: string }[];
  readonly saveProblem: boolean;
}

const REASON: Readonly<Record<Extract<JourneyNews, { kind: "stopped" }>["reason"], Said>> = {
  outside: ["way.outside"], locked: ["way.locked"], "no-space": ["way.noSpace"], "no-way": ["step.noWay"], "shut-in": ["way.shutIn"], "in-the-way": ["way.inTheWay"], "person-left": ["way.personLeft"], "seat-taken": ["way.seatTaken"], busy: ["way.busy"],
};
const withName = (reason: string, name: string): Said | null => reason === "locked" ? ["way.lockedPerson", { name }] : reason === "no-space" ? ["way.noSpacePerson", { name }] : reason === "no-way" ? ["way.noWayPerson", { name }] : reason === "person-left" ? ["way.leftPerson", { name }] : null;

/** What is known about my own walk. While it goes on, the one button stops it. */
export function journeyMatter({ active, news, problem, place }: MattersSource["journey"]): Matter | null {
  if (active) return news?.kind === "walking" && news.person ? { kind: "walkingTo", person: news.person, name: news.person } : { kind: "walking", to: place ?? null };
  if (!news) return null;
  if (problem && news.kind === "stopped" && news.aim === "restroom" && ["no-way", "no-space", "outside"].includes(news.reason)) return { kind: "trouble", id: "walk", text: ["status.restroomUnavailable"] };
  if (problem) return { kind: "trouble", id: "walk", text: news.kind === "stopped" ? (news.person ? withName(news.reason, news.person) : null) ?? REASON[news.reason] : [news.kind === "mapChanged" ? "way.mapChanged" : "way.noAnswer"] };
  if (news.kind !== "arrived") return null;
  return news.person ? { kind: "news", id: "walk", icon: "tick", text: ["way.withPerson", { name: news.person }] } : null;
}

/** News about somebody whom I asked to come. */
export function meetMatter({ kind, name, sessionId }: MeetNotice): Matter {
  if (kind === "no-way") return { kind: "trouble", id: "meet", text: ["meet.noWay", { name }], sub: ["meet.noWayHelp"], act: { icon: "walk", word: ["people.walkTo", { name }], wish: ["visitInstead", sessionId] } };
  if (kind === "locked") return { kind: "trouble", id: "meet", text: ["meet.locked", { name }] };
  return { kind: "news", id: "meet", icon: kind === "here" ? "tick" : "walk", text: [`meet.${kind}`, { name }] };
}

export function mattersOf(source: MattersSource): readonly Matter[] {
  const { recording, room, voice } = source, found: Matter[] = [], add = (matter: Matter | null | false | undefined) => { if (matter) found.push(matter); };
  const trouble = (id: string, text: Said) => add({ kind: "trouble", id, text });
  add(source.soundHeld && { kind: "soundHeld" });
  const lastVoice = voice.error ?? voice.notice, device = lastVoice ? deviceTrouble(lastVoice) : null;
  add(voice.ownMic);
  add(voice.ownShare);
  // One sentence about one mic: the one that watches it knows more than the last refusal.
  if (device?.device === "mic" && voice.ownMic?.kind === "ownMic") { /* said above */ }
  else if (device) add({ kind: "deviceProblem", ...device });
  else if (lastVoice) add({ kind: "trouble", id: "voice", voiceLine: true, text: voiceNews(lastVoice) });
  add(voice.line && voiceMatter(voice.line));

  if (recording.pendingConsent) add({ kind: "recordAsk", id: recording.pendingConsent.requestId, name: recording.pendingConsent.requesterName });
  else if (recording.isRequester && (recording.state === "awaiting-consent" || recording.state === "consent-progress")) add({
    kind: "news", id: "recordWait", icon: "record", text: ["record.waiting"], ...(recording.consentCounts ? { sub: ["record.waitingCount", { count: recording.consentCounts.accepted, all: recording.consentCounts.total }] as const } : {}),
    act: { icon: "close", word: ["host.stopRecording"], wish: ["record", false] },
  });
  else if (recording.state === "finalizing") add({ kind: "news", id: "recordSave", icon: "record", text: ["record.saving"] });
  if (recording.error) trouble("record", recordingNews(recording.error));
  else if (recording.notice && recording.state === "idle") add({ kind: "news", id: "record", icon: "record", text: recordingNews(recording.notice) });

  for (const knock of room.snapshot?.pendingKnocks ?? []) if (knock.state === "pending" && knock.sessionId !== source.mySession) add({ kind: "knock", id: knock.id, name: knock.displayName || knock.username });
  if (room.snapshot?.access === "blocked") add({ kind: room.snapshot.ownKnock?.state === "pending" ? "knocking" : "locked", room: room.snapshot.zoneId, name: room.name });
  if (room.error) trouble("room", ["media.failed"]);

  for (const offer of source.offers) {
    if (offer.state !== "pending" || offer.expiresAtMs <= source.offersNowMs) continue;
    const mine = offer.from.sessionId === source.mySession, other = mine ? offer.to : offer.from, name = other.displayName || other.username, inRoom = offer.kind === "meet";
    add(mine ? { kind: "calling", id: offer.id, name, untilMs: offer.expiresAtMs, inRoom } : { kind: "call", id: offer.id, person: other.username, name, untilMs: offer.expiresAtMs, inRoom });
  }
  // The office keeps an ended offer for a while: nobody answered, or the other one cannot come.
  for (const offer of source.offers) if (offer.from.sessionId === source.mySession && (offer.state === "expired" || offer.state === "declined")) {
    const name = offer.to.displayName || offer.to.username;
    add(offer.state === "expired" ? { kind: "noAnswer", person: offer.to.username, name } : { kind: "trouble", id: `offer ${offer.id}`, text: ["meet.declined", { name }], act: { icon: "letter", word: ["people.write"], wish: ["write", offer.to.username] } });
  }
  add(source.meetNotice && meetMatter(source.meetNotice));
  if (source.meetError) trouble("call", meetNews(source.meetError));

  for (const wave of source.waves) add({ kind: "wave", id: wave.senderUsername, name: wave.senderName });
  for (const { id, givenBackBy, zoneName, title } of source.bookings) add({ kind: "trouble", id: `booking ${id}`, text: ["booking.taken", { name: givenBackBy }], sub: `${title} · ${zoneName}`, act: { icon: "calendar", word: ["booking.bookAgain"], wish: ["open", "rooms"] } });
  add(source.following && { kind: "following", ...source.following });
  for (const { followerSessionId, followerName } of source.followers) add({ kind: "followed", id: followerSessionId, name: followerName });
  // The walk's arrival can reach this window just after the person has left the talk.
  if (source.beside !== "outside" || !arrivedWithPerson(source.journey.news)) add(journeyMatter(source.journey));
  if (source.deskNews.problem) trouble("desk", ["desk.failed"]);
  add(source.deskNews.changed === "given" && { kind: "deskGiven" });
  if (source.deskNews.changed === "gone") trouble("deskGone", ["desk.none"]);
  add(source.deskNews.freeDesk !== null && { kind: "freeDesk", desk: source.deskNews.freeDesk });
  if (source.saveProblem) trouble("state", ["done.notKept"]);
  // The office already limits beside to a conversation the current status allows.
  add(source.beside && { kind: "besideTalk", listening: source.beside === "listening" });
  add(source.myState !== "free" && { kind: "notFree", state: source.myState, hearsNobody: voice.hearsNothing });
  add(source.seated ? { kind: "seat", state: "sitting" } : source.seat && { kind: "seat", state: source.seat.lie ? "freeBed" : "free" });
  return found;
}

/** The name under which the frame puts a matter away; the same as its wish `putAway` says. */
export function awayName(matter: Matter): string {
  switch (matter.kind) {
    case "freeDesk": return `freeDesk ${matter.desk}`;
    case "news": case "wave": case "followed": return `${matter.kind} ${matter.id}`;
    case "noAnswer": return `noAnswer ${matter.person}`;
    case "deviceProblem": return `deviceProblem ${matter.device} ${matter.why}`;
    case "trouble": return `trouble ${matter.id}`;
    default: return matter.kind;
  }
}

/** What was put away stays away for as long as it is true; when it happens again it is said again. */
export function shownMatters(all: readonly Matter[], away: ReadonlySet<string>): { readonly shown: readonly Matter[]; readonly away: ReadonlySet<string> } {
  const names = new Set(all.map(awayName)), still = [...away].filter((name) => names.has(name));
  return { shown: all.filter((matter) => !away.has(awayName(matter))), away: still.length === away.size ? away : new Set(still) };
}
