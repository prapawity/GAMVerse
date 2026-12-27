import { sayer } from "../../words/words";
import type { Language } from "../../../settings/personSettings";
import { voiceMatter } from "../../office/voiceMatter";
import { MINUTE_MS } from "../clock";
import type { Appointment, BookableRoom, ChatEntry, ChatMessage, ChatTalk, FrameState, Furnish, SharedScreen, Talk, TalkPerson } from "../frameState";
import { EMPTY_STATE, NINE } from "./emptyState";
import { everybody, face, fullName, jobOf, nick, pictureOf } from "./people";

/** Every state in which the frame is looked at and measured, with invented contents. */
type Make = (tell: (th: string, en: string) => string, language: Language) => Partial<FrameState>;
const at = (hour: number, minute = 0) => new Date(2026, 11, 25, hour, minute).getTime();

function base(language: Language): FrameState {
  const tell = (th: string, en: string) => language === "th" ? th : en, one = tell("ห้องประชุม 1", "Meeting room 1"), two = tell("ห้องประชุม 2", "Meeting room 2");
  const entry = (id: string, person: number, hour: number, minute: number, last: string, unread = 1): ChatEntry => ({ id, kind: "person", name: nick(person, language), picture: face(person), state: person === 8 ? "busy" : "free", last, lastMs: at(hour, minute), unread });
  const appointments: Appointment[] = [
    { id: "a", room: "one", title: tell("ประชุมทีมโครงการ", "Project meeting"), place: one, fromMs: at(9, 30), toMs: at(10, 30), people: 6, mine: true },
    { id: "b", room: "", title: tell("คุยงบอบรมพนักงาน", "Training budget"), place: tell("กับจิราพร", "With Jiraporn"), fromMs: at(13), toMs: at(13, 30), mine: false },
    { id: "c", room: "two", title: tell("สรุปยอดสิ้นปี", "Year-end figures"), place: two, fromMs: at(15, 30), toMs: at(16, 30), people: 4, mine: false },
  ];
  return {
    ...EMPTY_STATE, office: { name: tell("ออฟฟิศกลาง", "Head office"), place: tell("ห้องทีมโครงการ", "Project room"), here: 64, all: 100 },
    me: { ...EMPTY_STATE.me, name: fullName(0, language), job: jobOf(0, language), picture: face(0) }, appointments: { state: "ready", items: appointments }, people: { state: "ready", items: everybody(language) },
    chat: { ...EMPTY_STATE.chat, unread: 3, mayAttach: true, list: { state: "ready", items: [
      entry("p1", 1, 9, 1, tell("แก้ตัวเลขงบประมาณแล้วครับ", "The budget is corrected now")), entry("p2", 2, 8, 40, tell("ใบเสนอราคามาครบแล้วค่ะ", "All the offers have arrived")), entry("p8", 8, 8, 15, tell("หยุดปีใหม่ 31 ธ.ค. ถึง 3 ม.ค.", "Closed 31 Dec to 3 Jan")),
      { id: "near", kind: "near", name: "", picture: null, unread: 0 }, { id: "office", kind: "office", name: "", picture: null, unread: 0, last: tell("มานี: กาแฟมาแล้วค่ะ", "Manee: the coffee is here"), lastMs: at(8, 5) }, { ...entry("p3", 3, 17, 20, tell("พรุ่งนี้ผมปิดระบบหนึ่งชั่วโมง", "I stop the system for an hour tomorrow"), 0), lastMs: at(17, 20) - 24 * 60 * MINUTE_MS },
    ] } },
    settings: { cameras: [{ id: "a", name: tell("กล้องของเครื่องนี้", "Built-in camera") }], mics: [{ id: "a", name: tell("ชุดหูฟัง USB", "USB headset") }, { id: "b", name: tell("ไมค์ของเครื่องนี้", "Built-in mic") }], speakers: [{ id: "a", name: tell("ชุดหูฟัง USB", "USB headset") }], camera: "a", mic: "a", speaker: "a", behind: "blurred", lessNoise: true, messageSound: false, trying: true, trial: { micOpen: true, faults: { mic: null, camera: null }, tries: 1 }, noCamera: "settings.noDevice", noMic: "settings.noDevice", level: .65 },
    account: { signInName: "somsri", google: false, mayInstall: true }, may: { ...EMPTY_STATE.may, hostTalk: true, lookAfterSystem: true },
  };
}

const talker = (person: number, language: Language, part: Partial<TalkPerson> = {}): TalkPerson => ({ id: `p${person}`, name: nick(person, language), picture: face(person), mic: true, camera: true, talking: false, handUp: false, loudness: 1, ...part });
export const talkOf = (language: Language, speaker = 2): Talk => ({ kind: "talk", sinceMs: NINE - 12 * MINUTE_MS, myHandUp: false, locked: null, recording: null, people: [talker(2, language), talker(1, language), talker(3, language), talker(4, language, { mic: false }), talker(6, language, { handUp: true })].map((person) => ({ ...person, talking: person.id === `p${speaker}` })) });
const goingOut = { mic: { state: "on" }, camera: { state: "on" }, audience: { hear: 5, see: 5, toAll: false } } as const;
const talking = (language: Language, part: Partial<Talk> = {}): Partial<FrameState> => ({ ...goingOut, talk: { ...talkOf(language), ...part } });
const withoutPictures = (language: Language, count: number) => {
  const talk = talkOf(language);
  return { talk: { ...talk, people: talk.people.slice(0, count).map(person => ({ ...person, camera: false })) } };
};
const callInTalk = (language: Language): Partial<FrameState> => ({
  ...withoutPictures(language, 2),
  matters: [{ kind: "call", id: "c", person: "p3", name: nick(3, language), untilMs: NINE + MINUTE_MS }],
});
export function withStatus({ me, matters }: FrameState, state: FrameState["me"]["state"]) {
  const rest = matters.filter(matter => matter.kind !== "notFree");
  return {
    me: { ...me, state },
    matters: state === "free" ? rest : [...rest, { kind: "notFree", state, hearsNobody: me.hearsNobody } as const],
  };
}

function meetingStatus(language: Language, left: boolean): Partial<FrameState> {
  const state = base(language);
  const status = withStatus(state, "meeting");
  return {
    ...status, nowMs: at(9, 42), myRoom: { meeting: true, name: state.office.place, locked: true },
    ...(left ? { matters: [...status.matters, { kind: "besideTalk", listening: false } as const] }
      : { talk: { ...withoutPictures(language, 2).talk, kind: "meeting" as const }, mic: goingOut.mic, camera: goingOut.camera }),
  };
}
const voiceProblem = voiceMatter({ text: "voiceLine.reconnecting", actions: ["tryNow"] });
const meeting = (tell: (th: string, en: string) => string, language: Language): Partial<FrameState> => ({ nowMs: at(9, 42), camera: { state: "on" }, audience: goingOut.audience, talk: { ...talkOf(language, 1), kind: "meeting", title: tell("ประชุมทีมโครงการ", "Project meeting"), untilMs: at(10, 30), locked: false }, shared: { by: "p1", name: nick(1, language), title: tell("งบประมาณโครงการ ไตรมาส 1", "Project budget, quarter 1"), shown: true, screens: 1 } satisfies SharedScreen });
const lost = { state: "lost", tries: 2, nextTryAtMs: NINE + 5_000 } as const;

const LONG_NAME = "Wolfeschlegelsteinhausenbergerdorffstadt", realName = (tell: (th: string, en: string) => string) => tell("กัญญารัตน์ ศรีสุวรรณรัตน์", "Christopher Montgomery");
const named = (part: Partial<FrameState>, name: string): Partial<FrameState> => ({ ...part, talk: part.talk && { ...part.talk, people: part.talk.people.map((person) => ({ ...person, name })) }, shared: part.shared && { ...part.shared, name } });

const chatWith = (tell: (th: string, en: string) => string, language: Language): ChatTalk => {
  const his = { mine: false, name: nick(1, language), picture: face(1) }, mine = { mine: true, name: "", picture: null };
  const messages: ChatMessage[] = [
    { ...his, id: "0", atMs: at(16, 10) - 24 * 60 * MINUTE_MS, text: tell("พรุ่งนี้ขอคุยเรื่องงบสักครู่นะครับ", "May we talk about the budget tomorrow?") }, { ...mine, id: "0b", atMs: at(16, 12) - 24 * 60 * MINUTE_MS, text: tell("ได้ค่ะ ช่วงเช้าสะดวก", "Yes, the morning is good."), way: "read" },
    { ...his, id: "1", atMs: at(8, 52), text: tell("พี่สมศรีครับ แก้ตัวเลขตามที่คุยเมื่อวานแล้ว ขอให้ดูก่อนประชุมนะครับ", "Somsri, I corrected the figures as we said yesterday. Please have a look before the meeting."), files: [{ name: tell("งบประมาณโครงการ ไตรมาส 1", "Project budget, quarter 1"), about: tell("ตาราง · 248 KB", "Table · 248 KB"), url: "#sheet", kind: "file" }] },
    { ...mine, id: "2", atMs: at(8, 58), text: tell("ได้ค่ะ ดูแล้วจะตอบก่อนเก้าโมงครึ่งนะคะ", "Yes. You will hear from me before half past nine."), way: "read" },
    { ...his, id: "3", atMs: at(9, 1), isNew: true, text: tell("ขอบคุณครับ ขั้นตอนเบิกจ่ายแบบใหม่อยู่หน้านี้ครับ", "Thank you. The new steps for payments are on this page."), files: [{ name: tell("ขั้นตอนเบิกจ่าย", "Payment steps"), about: tell("เว็บบริษัท", "Our website"), url: "#steps", kind: "link" }] },
  ];
  return { id: "p1", kind: "person", name: fullName(1, language), job: jobOf(1, language), picture: face(1), state: "free", messages: { state: "ready", items: messages }, hasEarlier: true };
};
const inChat = (tell: (th: string, en: string) => string, language: Language, part: Partial<ChatTalk> = {}): Partial<FrameState> => ({ open: "chat", chat: { ...base(language).chat, unread: 2, talk: { ...chatWith(tell, language), ...part } } });

const rooms = (tell: (th: string, en: string) => string): readonly BookableRoom[] => ([
  ["one", tell("ห้องประชุม 1", "Meeting room 1"), 8, [[9, 30, 10, 30], [13, 0, 14, 30], [15, 30, 16, 30]]], ["two", tell("ห้องประชุม 2", "Meeting room 2"), 6, [[10, 0, 11, 30], [13, 0, 15, 0]]],
  ["large", tell("ห้องประชุมใหญ่", "Large meeting room"), 20, [[9, 0, 12, 0], [14, 0, 16, 0]]], ["small", tell("ห้องคุยเล็ก", "Small talk room"), 3, [[8, 30, 9, 0], [11, 30, 12, 30], [16, 0, 17, 0]]],
] as const).map(([id, name, seats, taken]) => ({ id, name, seats, taken: taken.map(([h, m, h2, m2]) => ({ fromMs: at(h, m), toMs: at(h2, m2) })) }));

const bookingPlan = (tell: Parameters<Make>[0], confirmed = false): Partial<FrameState> => {
  const items = rooms(tell);
  const done: Appointment | null = confirmed ? {
    id: "mine", room: "two", title: tell("วางแผนงาน", "Planning"), place: items[1].name, fromMs: at(13), toMs: at(15), mine: true,
  } : null;
  return {
    nowMs: at(10, 40), open: "rooms",
    myRoom: { name: items[0].name, meeting: true, locked: null },
    booking: { ...EMPTY_STATE.booking, dayMs: at(0), rooms: { state: "ready", items }, mine: done ? [done] : [], done },
  };
};

const furnish = (tell: (th: string, en: string) => string): Furnish => ({
  room: tell("ห้องทีมโครงการ", "Project room"), kinds: [["seat", "ที่นั่ง", "Seats"], ["desk", "โต๊ะ", "Desks"], ["shelf", "ตู้ ชั้น", "Shelves"], ["plant", "ต้นไม้", "Plants"], ["lamp", "โคมไฟ", "Lamps"]].map(([id, th, en]) => ({ id, name: tell(th, en) })), kind: "seat", find: "",
  things: ([["โซฟาเล็กพร้อมผ้าห่ม", "Small sofa with throw", "1.7 × 1.0"], ["เก้าอี้ทำงาน", "Office chair", "0.8 × 0.8"], ["เก้าอี้นวม", "Armchair", "1.1 × 1.0"], ["เก้าอี้รับแขก", "Visitor chair", "0.8 × 0.8"], ["โซฟาสองที่นั่ง", "Sofa for two", "2.3 × 1.0"], ["สตูลวางเท้า", "Footstool", "0.9 × 0.7"], ["โต๊ะทำงาน", "Desk", "1.6 × 1.0"], ["โต๊ะยืน", "Standing desk", "1.6 × 0.9"]] as const).map(([th, en, size], id) => ({ id: `t${id}`, name: tell(th, en), size: `${size} ${tell("ม.", "m")}`, picture: pictureOf(`thing-${id}`) })),
  placing: "t0", picked: { name: tell("โซฟาเล็กพร้อมผ้าห่ม", "Small sofa with throw") }, canUndo: true, canRedo: false, changed: true, saving: false, problem: null,
});

function solo(language: Language, allowed = true): Partial<FrameState> {
  const state = base(language);
  return { appointments: EMPTY_STATE.appointments, office: { ...state.office, here: 1, all: 1 },
    people: EMPTY_STATE.people, may: { ...state.may, invite: allowed, runOffice: allowed } };
}
const openLinks = (["once", "many"] as const).map((kind, at) => ({
  kind, id: String(at + 1), createdAt: new Date(NINE).toISOString(), expiresAt: new Date(2027, 0, 1, 9, 5).toISOString(),
}));
const listedInvite = { ...EMPTY_STATE.invite, links: openLinks };
function choosing(language: Language): Partial<FrameState> {
  const say = sayer(language);
  return { appointments: EMPTY_STATE.appointments, open: "desks", me: { ...base(language).me, hasDesk: false, atDesk: false },
    desks: { state: "ready", items: Array.from({ length: 12 }, (_, at) => ({
      id: "desk-" + at, zoneId: "zone-" + at, name: say("desk.number", { number: at % 6 + 2 }),
      team: at < 6 ? (language === "th" ? "ทีมโครงการ" : "Project team") : (language === "th" ? "ทีมขาย" : "Sales"),
    })) } };
}

export const STATES = {
  "lunch-26": (_, language) => ({ ...withStatus(base(language), "lunch"), nowMs: at(9, 4) }),
  "lunch-4": (_, language) => ({ ...withStatus(base(language), "lunch"), nowMs: at(9, 26) }),
  "people-lunch": (_, language) => ({ ...withStatus(base(language), "lunch"), open: "people", chosen: "p2" }),
  "meeting-status": (_, language) => meetingStatus(language, false),
  "left-meeting": (_, language) => meetingStatus(language, true),
  "left-meeting-people": (_, language) => ({ ...meetingStatus(language, true), open: "people", chosen: "p2" }),
  "talk-list": (_, language) => withoutPictures(language, 2), "talk-list-more": (_, language) => withoutPictures(language, 5),
  "talk-pair": (_, language) => ({ mic: { state: "on" }, audience: { ...goingOut.audience, hear: 1, see: 1 },
    talk: { ...withoutPictures(language, 1).talk, sinceMs: NINE - 12_000 } }),
  "talk-alone": (_, language) => ({ mic: { state: "on" }, talk: { ...talkOf(language), people: [
    talker(2, language, { camera: false, notListening: true }), talker(1, language, { camera: false, lineLost: true }),
  ] } }),
  "talk-self-preview": (_, language) => ({ ...withoutPictures(language, 2), mic: { state: "on" }, camera: { state: "on" }, audience: goingOut.audience }),
  "talk-card": (_, language) => callInTalk(language),
  "people-talk-card": (_, language) => ({ ...callInTalk(language), open: "people", chosen: "p2" }),
  "people-talk-visitor": (_, language) => ({ ...callInTalk(language), open: "people", chosen: "p4" }),
  "rooms-talk-card": (tell, language) => ({ ...callInTalk(language), open: "rooms", booking: { ...EMPTY_STATE.booking, dayMs: at(0), rooms: { state: "ready", items: rooms(tell) } } }),
  "meeting-card": (tell, language) => ({
    nowMs: at(9, 42), talk: { ...withoutPictures(language, 2).talk, kind: "meeting", title: tell("ประชุมทีมโครงการ", "Project meeting"), untilMs: at(10, 30), locked: false },
    matters: [voiceProblem],
  }),
  "voice-alone": () => ({ appointments: EMPTY_STATE.appointments, matters: [voiceProblem] }),
  "voice-appointment": () => ({ matters: [voiceProblem] }),
  "free-desk": (_, language) => ({ ...withoutPictures(language, 2), me: { ...base(language).me, atDesk: false, hasDesk: false }, matters: [{ kind: "freeDesk", desk: "d1" }] }),
  "card-queue": (_, language) => ({ ...withoutPictures(language, 2), matters: [
    { kind: "knock", id: "k", name: nick(3, language) },
    { kind: "askSpeak", id: "s", name: nick(1, language) },
    { kind: "recordAsk", id: "r", name: nick(2, language) },
  ] }),
  "camera-card": () => ({ camera: { state: "blocked" }, matters: [{ kind: "deviceProblem", device: "camera", why: "blocked" }] }),
  "mic-card": (_, language) => ({ ...withoutPictures(language, 2), matters: [voiceMatter({ text: "voiceLine.micWaiting", actions: ["turnOn", "leaveOff"] })] }),
  "share-card": (_, language) => ({ ...withoutPictures(language, 2), matters: [{ kind: "ownShare", id: "asking p3", text: ["shareLine.asking", { names: nick(3, language) }], acts: [
    { icon: "tick", word: ["shareLine.show"], wish: ["ownScreen", "show"] }, { icon: "close", word: ["shareLine.stop"], wish: ["ownScreen", "stop"] },
  ] }] }),
  editing: () => ({}),
  desk: () => ({}), "desk-closed": () => ({}),
  idle: () => ({ appointments: EMPTY_STATE.appointments }),
  "desk-none": (_, language) => ({ appointments: EMPTY_STATE.appointments, me: { ...base(language).me, atDesk: false } }),
  "pad-on": () => ({ appointments: EMPTY_STATE.appointments }),
  "pad-off": () => ({ appointments: EMPTY_STATE.appointments }),
  "idle-3d": () => ({ appointments: EMPTY_STATE.appointments, map: { ...EMPTY_STATE.map, view: "3d" } }),
  "idle-eyes": () => ({ appointments: EMPTY_STATE.appointments, map: { ...EMPTY_STATE.map, view: "eyes" } }),
  talk: (_, language) => talking(language), "talk-off": (_, language) => ({ talk: talkOf(language) }), share: (_, language) => ({ ...talking(language, { myHandUp: true }), share: { state: "on" }, shared: { by: "me", name: "", shown: false, screens: 1 } }),
  crowd: (_, language) => ({ ...talking(language), audience: { hear: 15, see: 15, toAll: false }, talk: { ...talkOf(language), people: [...talkOf(language).people, ...[7, 8, 9, 10, 11, 12, 13, 5, 14, 15].flatMap((person) => [talker(person, language, { camera: false })])] } }),
  knock: (_, language) => ({ ...talking(language), matters: [{ kind: "knock", id: "k", name: nick(3, language) }] }), call: (_, language) => ({ matters: [{ kind: "call", id: "c", person: "p2", name: nick(2, language), untilMs: NINE + MINUTE_MS }] }),
  meeting: (tell, language) => meeting(tell, language), "meeting-map": (tell, language) => ({ ...meeting(tell, language), shared: { ...meeting(tell, language).shared!, shown: false } }), "chat-in-meeting": (tell, language) => ({ ...meeting(tell, language), ...inChat(tell, language) }),
  people: () => ({ open: "people", chosen: "p3" }), "people-here": () => ({ open: "people" }), "people-off": () => ({ open: "people", chosen: "p14" }), "people-loading": () => ({ open: "people", people: { state: "loading" } }), "people-in-talk": (_, language) => ({ ...talking(language), open: "people", chosen: "p2" }),
  chat: (tell, language) => inChat(tell, language), chats: () => ({ open: "chat" }), "chat-empty": (tell, language) => inChat(tell, language, { messages: { state: "ready", items: [] }, hasEarlier: false }), "chat-in-talk": (tell, language) => ({ ...talking(language), ...inChat(tell, language) }),
  "chat-failed": (tell, language) => inChat(tell, language, { hasEarlier: false, messages: { state: "ready", items: [{ id: "1", mine: true, name: "", picture: null, atMs: at(9, 2), text: tell("ส่งใบเสนอราคาให้แล้วนะคะ", "I have sent you the offer."), way: "failed" }] } }),
  book: (tell) => bookingPlan(tell),
  "book-taken": (tell) => bookingPlan(tell),
  "book-confirmed": (tell) => bookingPlan(tell, true),
  "book-refused": (tell) => bookingPlan(tell, true),
  "book-loading": () => ({ open: "rooms", booking: { ...EMPTY_STATE.booking, rooms: { state: "loading" } } }),
  "book-failed": () => ({ open: "rooms", booking: { ...EMPTY_STATE.booking, rooms: { state: "failed" } } }),
  "book-none": () => ({ open: "rooms" }),
  furnish: (tell) => ({ open: "furnish", furnish: furnish(tell) }), "furnish-none": (tell) => ({ open: "furnish", furnish: { ...furnish(tell), things: [], picked: null, placing: null, find: "zzz", canUndo: false } }),
  settings: () => ({ open: "settings" }), lost: (_, language) => ({ ...goingOut, talk: talkOf(language, 0), mic: { state: "lost" }, camera: { state: "lost" }, line: lost, office: { ...base(language).office, here: null } }), "lost-desk": () => ({ line: lost }), elsewhere: () => ({ line: { state: "elsewhere" } }),
  blocked: () => ({ mic: { state: "blocked" }, camera: { state: "blocked" }, matters: [{ kind: "deviceProblem", device: "mic", why: "blocked" }] }), weak: (_, language) => ({ ...talking(language), line: { state: "weak" } }), walking: (_, language) => ({ matters: [{ kind: "walkingTo", person: "p3", name: nick(3, language) }] }),
  menu: () => ({ open: "menu" }), "menu-3d": () => ({ open: "menu", map: { ...EMPTY_STATE.map, view: "3d" } }), me: () => ({ open: "me" }), "in-talk": (_, language) => ({ ...talking(language), open: "talk" }), react: (_, language) => ({ ...talking(language), open: "react" }),
  deaf: (_, language) => ({ ...talking(language), me: { ...base(language).me, hearsNobody: true } }), "deaf-knock": (_, language) => ({ ...talking(language), me: { ...base(language).me, hearsNobody: true }, matters: [{ kind: "knock", id: "k", name: nick(3, language) }] }), "deaf-meeting": (tell, language) => ({ ...meeting(tell, language), me: { ...base(language).me, hearsNobody: true } }),
  "recorded-by-other": (tell, language) => ({ ...meeting(tell, language), shared: null, open: "talk", talk: { ...meeting(tell, language).talk!, people: meeting(tell, language).talk!.people.slice(0, 1), recording: { name: nick(1, language), mine: false } } }),
  asked: (tell, language) => ({ open: "people", chosen: "p2", done: { id: "d", text: ["done.asked", { name: nick(2, language) }], undo: ["stopCalling", "p2"] } }), back: (_, language) => ({ ...talking(language), done: { id: "d", text: ["line.back"] } }), "done-and-knock": (_, language) => ({ ...talking(language), matters: [{ kind: "knock", id: "k", name: nick(3, language) }], done: { id: "d", text: ["done.roomSaved"] } }),
  // Names as people really have them, and one that no line can hold.
  "talk-names": (tell, language) => named(talking(language), realName(tell)), "meeting-names": (tell, language) => named(meeting(tell, language), realName(tell)), "talk-long": (_, language) => named(talking(language), LONG_NAME), "map-names": (tell, language) => named({ ...meeting(tell, language), shared: { ...meeting(tell, language).shared!, shown: false } }, realName(tell)),
  "knock-long": (_, language) => ({ ...talking(language), matters: [{ kind: "knock", id: "k", name: LONG_NAME }] }), "people-long": (_, language) => ({ open: "people", chosen: "p2", people: { state: "ready", items: everybody(language).map((person) => person.id === "p2" ? { ...person, name: LONG_NAME } : person) } }), "in-talk-long": (_, language) => ({ ...named(talking(language), LONG_NAME), open: "talk" }),
  "invite-first": (_, language) => ({ ...solo(language), me: { ...base(language).me, hasDesk: false, atDesk: false } }),
  "invite-people": (_, language) => ({ ...solo(language), open: "people" }),
  "invite-member": (_, language) => solo(language, false),
  invite: () => ({ open: "invite", invite: listedInvite }),
  "invite-same-id": () => ({ open: "invite", invite: { ...listedInvite, links: openLinks.map(link => ({ ...link, id: "1" })) } }),
  "invite-link": () => ({ open: "invite", invite: { ...listedInvite, manual: { id: "1", url: "https://office.example/join/example-for-the-frame-only" } } }),
  "invite-busy": () => ({ open: "invite", invite: { ...listedInvite, busy: "creating" } }),
  "invite-failed": () => ({ open: "invite", invite: { ...listedInvite, error: "share.oneNotMade" } }),
  "invite-copied": () => ({ open: "invite", invite: { ...listedInvite, copiedId: "1" } }),
  "invite-many": () => ({ open: "invite", invite: { ...listedInvite, copiedId: "2", kind: "many" } }),
  "desk-choose": (_, language) => ({ ...choosing(language), open: null }),
  "desk-walking": (_, language) => ({ appointments: EMPTY_STATE.appointments, me: { ...base(language).me, atDesk: false }, matters: [{ kind: "walking", to: null }] }),
  desks: (_, language) => choosing(language),
  "desks-taken": (_, language) => choosing(language),
  "desks-empty": (_, language) => ({ ...choosing(language), desks: { state: "ready", items: [] } }),
  "desks-loading": (_, language) => ({ ...choosing(language), desks: { state: "loading" } }),
  "desks-failed": (_, language) => ({ ...choosing(language), desks: { state: "failed" } }),
  "desks-owned": () => ({ open: "desks" }),
  run: () => ({ open: "run" }), help: () => ({ open: "help" }), leave: () => ({ open: "leave" }), today: () => ({ open: "today" }),
  missed: (tell, language) => ({ open: "missed", missed: { state: "ready", items: [{ id: "1", atMs: at(8, 47), text: tell(`${nick(2, "th")} โบกมือให้คุณ`, "Manee waved to you"), person: "p2", picture: face(2) }, { id: "2", atMs: at(8, 20), text: tell(`${nick(8, "th")} เรียกให้ไปหา`, "Jiraporn asked you to come"), sub: tell("ไม่ได้ตอบ", "No answer"), person: "p8", picture: face(8) }] } }), "missed-none": () => ({ open: "missed" }),
  "whole-map": () => ({ map: { ...EMPTY_STATE.map, whole: true } }), riding: () => ({ map: { ...EMPTY_STATE.map, chairRide: { state: "riding" } } }), "no-chair": (tell) => ({ map: { ...EMPTY_STATE.map, chairRide: { state: "unavailable", why: tell("ตอนนี้คุณนั่งอยู่บนรถ", "You are in a car now") } } }),
} as const satisfies Record<string, Make>;
export type StateName = keyof typeof STATES;
export const stateOf = (name: StateName, language: Language, phone: boolean): FrameState => ({ ...base(language), ...(phone ? { share: null } : {}), ...(STATES[name] as Make)((th, en) => language === "th" ? th : en, language), ...(phone && name !== "share" ? { share: null } : {}) });
