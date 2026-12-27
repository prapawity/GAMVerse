import type { Invite } from "../workspace/officeShareLinks";
export type { Invite } from "../workspace/officeShareLinks";
import type { BarState } from "../kit/barLook";
import type { IconName, PersonState } from "../kit/icons";
import type { MissingState } from "../kit/StateNote";
import type { Wish } from "./frameWishes";
import type { TrialState } from "../settings/trialState";
import type { PlainKey } from "../words/words";
import type { Said } from "./said";

/**
 * Everything the frame of the office shows, as plain data. Whoever feeds it says only what is true now, taken from the real line and the
 * real tracks, never from a wish. Moving pictures are no data: they come through FrameViews (frameWishes.ts). Times are ms since 1970.
 */
export interface FrameState {
  /** Changes once a minute; while the line is lost once a second. */
  readonly nowMs: number;
  readonly office: Office;
  readonly me: Me;
  readonly mic: Device;
  readonly camera: Device;
  /** null: this browser cannot share a screen, so there is no button. */
  readonly share: Device | null;
  readonly audience: Audience;
  readonly line: Line;
  /** The talk or meeting I am in. */
  readonly talk: Talk | null;
  /** Somebody's screen, or a document on it. */
  readonly shared: SharedScreen | null;
  /** The faces of the talk stand in place of the map; person null: everybody. */
  readonly large: Large | null;
  /** What is going on beside the talk, in any order; nextStep.ts chooses the most important one. */
  readonly matters: readonly Matter[];
  /** Something that has just worked, or that failed without a place of its own. It is said for 8 seconds, then comes the wish putAway("done " + id). */
  readonly done: Done | null;
  readonly appointments: Listed<Appointment>;
  readonly chat: Chats;
  readonly open: PanelName | null;
  readonly people: Listed<Person>;
  /** The colleague the open panel speaks about; the map shows this person and me. */
  readonly chosen: string | null;
  readonly myRoom?: MyRoom | null; readonly booking: Booking;
  /** Everywhere one can walk to, desks left out. */ readonly places: readonly Place[];
  readonly map: MapView;
  readonly furnish: Furnish | null;
  readonly settings: DeviceSettings;
  readonly account: Account;
  readonly invite: Invite;
  readonly desks: Listed<FreeDesk>;
  readonly missed: Listed<MissedEntry>;
  /** What this person may do here. A tool without the right has no button. */
  readonly may: Readonly<Record<"invite" | "furnish" | "runOffice" | "lookAfterSystem" | "speakToAll" | "hostTalk" | "record", boolean>>;
}

export const PANEL_NAMES = ["today", "people", "chat", "rooms", "menu", "me", "talk", "react", "settings", "furnish", "invite", "desks", "run", "missed", "help", "leave"] as const;
export type PanelName = (typeof PANEL_NAMES)[number];

export interface Place { readonly teamNumber?: number; readonly id: string; readonly name: string; readonly kind: "shared" | "meeting" | "team" | "restroom" }

export interface Large { readonly person: string | null }

/** Contents that come from somewhere: there, or missing for a reason that can be said. */
export type Listed<T> = { readonly state: "ready"; readonly items: readonly T[] } | { readonly state: Exclude<MissingState, "empty"> };

/** here: null while nobody knows, because the line is lost. place: where I am now. */
export interface Office { readonly name: string; readonly place: string; readonly here: number | null; readonly all: number | null }
export interface Me { readonly id: string; readonly name: string; readonly job?: string; readonly picture: string | null; readonly state: PersonState; readonly hasDesk: boolean; readonly atDesk: boolean; /** I have switched off the sound of all others. */ readonly hearsNobody: boolean; readonly handUp?: boolean }
export interface Device { readonly state: BarState }
/** How many people really receive my sound, and my picture or screen. null: not known yet, the sound is still being connected. */
export interface Audience { readonly hear: number | null; readonly see: number | null; /** How many get my screen, when somebody has come who does not get it yet. */ readonly seeScreen?: number; /** My sound really goes to the whole office. */ readonly toAll: boolean; /** And so does my camera or screen. */ readonly allSee?: boolean; /** I may speak to everybody now, with the mic on or off. */ readonly onAir?: boolean }
export type Line = { readonly state: "fine" } | { readonly state: "weak" } | { readonly state: "lost"; readonly tries: number; readonly nextTryAtMs: number | null; /** The sound has a line of its own and still runs: the others hear me. "unsure": it is too early to promise that. */ readonly voiceGoesOn?: boolean | "unsure" } | { readonly state: "elsewhere" };

export interface Talk {
  readonly kind: "talk" | "meeting";
  readonly title?: string;
  readonly sinceMs: number;
  readonly untilMs?: number;
  /** Without me. */
  readonly people: readonly TalkPerson[];
  readonly myHandUp: boolean;
  readonly locked: boolean | null;
  /** Who records the sound. */
  readonly recording: { readonly name: string; readonly mine: boolean } | null;
}
export interface TalkPerson {
  readonly id: string; readonly name: string; readonly picture: string | null;
  readonly mic: boolean; readonly camera: boolean; readonly talking: boolean; readonly handUp: boolean;
  /** Their line is gone; the last picture stands still. */
  readonly lineLost?: boolean;
  /** They still stand here, but have left the talk or are busy: nothing of mine reaches them. */
  readonly notListening?: boolean;
  /** The office can announce a new person before their voice line arrives. Null until my line connects. */
  readonly joiningUntilMs?: number | null;
  /** For my ears only, 0 to 1.5. */
  readonly loudness: number;
}
/** shown: the document has the window. false: I look at the map meanwhile. */
export interface SharedScreen { readonly by: string; readonly name: string; readonly title?: string; /** About my own: what goes out, or that it is paused. */ readonly said?: Said; readonly shown: boolean; readonly screens: number }

export type Matter =
  | { readonly kind: "soundHeld" }
  | { readonly kind: "deviceProblem"; readonly device: "mic" | "camera"; readonly why: "blocked" | "missing" | "inUse" }
  /** ownMic: nobody hears me, although I think so. micNews: another mic is there, or mine is off in a new talk. It ends by itself or with one of its acts. ownShare: my screen needs my word. shareNews: it is paused. */
  | { readonly kind: "ownMic" | "micNews" | "ownShare" | "shareNews"; readonly id: string; readonly text: Said; readonly acts: readonly { readonly icon: IconName; readonly word: Said; readonly wish: Wish }[] }
  | { readonly kind: "recordAsk" | "askSpeak" | "wave" | "followed" | "speech"; readonly id: string; readonly name: string }
  | { readonly kind: "knock"; readonly id: string; readonly name: string }
  /** inRoom: both would walk to a free meeting room; else the one who is called comes to the other. */
  | { readonly kind: "call"; readonly id: string; readonly person: string; readonly name: string; readonly untilMs: number; readonly inRoom?: boolean }
  | { readonly kind: "calling"; readonly id: string; readonly name: string; readonly untilMs: number; readonly inRoom?: boolean }
  | { readonly kind: "noAnswer" | "walkingTo" | "following"; readonly person: string; readonly name: string }
  | { readonly kind: "knocking" | "locked"; readonly room: string; readonly name: string }
  | { readonly kind: "walking"; readonly to: string | null }
  | { readonly kind: "noWay" | "deskGiven" | "seatHint" }
  | { readonly kind: "freeDesk"; readonly desk: string }
  /** A chair or bed beside me, or the one I am on. */
  | { readonly kind: "seat"; readonly state: "free" | "freeBed" | "sitting" }
  /** I stand with others, but take no part: I have left, or I only listen. */
  | { readonly kind: "besideTalk"; readonly listening: boolean }
  | { readonly kind: "notFree"; readonly state: PersonState; /** My state also closes my ears. */ readonly hearsNobody: boolean }
  /** Something went wrong and stays until it is read. */
  | { readonly kind: "trouble"; readonly voiceLine?: true; readonly id: string; readonly text: Said; readonly sub?: Said; readonly act?: { readonly icon: IconName; readonly word: Said; readonly wish: Wish }; /** What the button that puts it away says, when that is an answer. */ readonly leave?: Said }
  /** Good to know for a moment, then it goes by itself. */
  | { readonly kind: "news"; readonly voiceLine?: true; readonly id: string; readonly icon: IconName; readonly text: Said; readonly sub?: Said; readonly act?: { readonly icon: IconName; readonly word: Said; readonly wish: Wish } };

/** For what can be said so: the words "done.…" and "line.back" of the table. undo: only when the server can really take it back. */
export interface Done { readonly id: string; readonly text: Said; readonly undo?: Wish; readonly problem?: boolean }

export interface Appointment { readonly id: string; readonly room: string; readonly title: string; readonly place: string; readonly fromMs: number; readonly toMs: number; readonly people?: number; readonly mine: boolean }

export interface Chats { readonly list: Listed<ChatEntry>; /** The open conversation; null: the list of all. */ readonly talk: ChatTalk | null; /** How many messages are new in all conversations. */ readonly unread: number; readonly mayAttach: boolean }
export interface ChatEntry { readonly id: string; readonly kind: "near" | "office" | "person"; readonly name: string; readonly picture: string | null; readonly state?: PersonState; readonly last?: string; readonly lastMs?: number; readonly unread: number }
export interface ChatTalk { readonly id: string; readonly kind: ChatEntry["kind"]; readonly name: string; readonly job?: string; readonly picture: string | null; readonly state?: PersonState; readonly messages: Listed<ChatMessage>; readonly hasEarlier: boolean }
export interface ChatMessage {
  readonly id: string; readonly mine: boolean; readonly name: string; readonly picture: string | null; readonly atMs: number; readonly text: string; readonly isNew?: boolean;
  /** Only for my own messages. */
  readonly way?: "sending" | "sent" | "read" | "failed";
  readonly files?: readonly ChatFile[];
}
export interface ChatFile { readonly name: string; readonly about: string; readonly url: string; readonly kind: "file" | "link" }

export interface Person { readonly id: string; readonly name: string; readonly job?: string; readonly team?: string; readonly myTeam?: boolean; readonly picture: string | null; readonly state: PersonState; readonly more?: string; readonly place?: string; /** Talked with often; stands on top. */ readonly often?: boolean; readonly near?: boolean; readonly followed?: boolean; readonly hasDesk?: boolean; /** Speaks to the whole office now, or has been asked to. */ readonly speaksToAll?: boolean }

/** The room or desk that I am in, with what I may do there. locked: null, I may not lock it. */
export interface MyRoom { readonly name: string; readonly meeting: boolean; readonly locked: boolean | null }
export interface Booking { readonly initialTab?: "book" | "walk"; readonly dayMs: number; readonly rooms: Listed<BookableRoom>; readonly mine: readonly Appointment[]; readonly busy: boolean; readonly problem: string | null; /** What I have just booked. It comes together with the new list of rooms, so that the panel knows that I have taken this time and nobody else. */ readonly done: Appointment | null }
export interface BookableRoom { readonly id: string; readonly name: string; readonly seats: number; readonly taken: readonly Span[] }
export interface Span { readonly fromMs: number; readonly toMs: number }

/** eyes: 3D through my own eyes. */
export interface MapView { readonly view: "2d" | "3d" | "eyes"; readonly whole: boolean; /** null: this office has no rides by chair. */ readonly chairRide: ChairRide | null; /** The view turns with me; null where there is nothing to turn. */ readonly behindMe: boolean | null; /** false: this computer cannot show 3D. */ readonly has3d: boolean }
export type ChairRide = { readonly state: "off" | "riding" } | { readonly state: "unavailable"; readonly why: string };

export interface Furnish {
  readonly room: string; readonly kinds: readonly { readonly id: string; readonly name: string }[]; readonly kind: string; readonly find: string;
  readonly things: readonly Thing[];
  /** Its line in the list is chosen: the next press on the floor puts it there. */ readonly placing: string | null;
  readonly picked: { readonly id?: string; readonly name: string } | null; /** A place on the floor is chosen for a set of things that can still be turned. */ readonly turnsInHand?: boolean;
  /** The one thing that the next press puts down. */ readonly hand?: { readonly name: string; readonly size: string; readonly moreColours: boolean } | null;
  /** Whether it is saved, and what to do now. */ readonly note?: string;
  readonly canUndo: boolean; readonly canRedo: boolean; readonly changed: boolean; readonly saving: boolean; readonly problem: string | null;
}
/** picture: null when the office draws it itself (views.thing). */
export interface Thing { readonly id: string; readonly name: string; readonly size: string; readonly picture: string | null; /** "6 colours", when there is more than one. */ readonly colours?: string }

export type Behind = "real" | "blurred" | "picture";
export interface DeviceSettings {
  readonly cameras: readonly DeviceChoice[]; readonly mics: readonly DeviceChoice[]; readonly speakers: readonly DeviceChoice[];
  readonly camera: string; readonly mic: string; readonly speaker: string;
  readonly behind: Behind; readonly lessNoise: boolean; readonly messageSound: boolean;
  /** Camera and mic run for me alone. They start with a press, never by themselves. */ readonly trying: boolean;
  /** What the trial has shown: whether the mic hears something, and what is wrong with each device. */ readonly trial: Pick<TrialState, "micOpen" | "faults" | "tries">;
  /** Why the list of cameras or of mics is empty. */ readonly noCamera: PlainKey; readonly noMic: PlainKey;
  /** How loud the chosen mic hears me now, 0 to 1. Changes many times a second. */ readonly level: number;
}
export interface DeviceChoice { readonly id: string; readonly name: string }
export interface Account { readonly signInName: string; readonly google: boolean; readonly mayInstall: boolean }
export interface FreeDesk { readonly id: string; readonly zoneId: string; readonly name: string; readonly team?: string }
export interface MissedEntry { readonly id: string; readonly atMs: number; readonly text: string; readonly sub?: string; readonly person?: string; readonly picture?: string | null; readonly icon?: "wave" | "bell" | "letter" | "desk" | "people" }
