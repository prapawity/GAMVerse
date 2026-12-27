import { journeyPresentation } from "./chairTravel";
import type { IconName } from "../kit/icons";
import { clock, MINUTE_MS, minutesUntil } from "./clock";
import { inTalk, talkCount } from "./talkRoster";
import type { Appointment, FrameState, Matter, PanelName } from "./frameState";
import type { Wish } from "./frameWishes";
import type { Said } from "./said";

export interface Act { readonly icon: IconName; readonly word: Said; readonly wish: Wish }
/** What happens now, the sentence for it, and what one can do. */
export interface Step {
  readonly id: string;
  /** Its place in ORDER; a smaller number is more important. */
  readonly rank: number;
  readonly icon: IconName; readonly off?: boolean; readonly look?: "live" | "problem";
  readonly text: Said; readonly sub: readonly Said[];
  /** The same for a narrow bar. */
  readonly brief?: { readonly text: Said; readonly sub: readonly Said[] };
  /** The one next step. */
  readonly main?: Act;
  readonly others?: readonly Act[];
  /** Somebody waits for an answer, or something does not work: it stands on the map, always at the same place. */
  readonly asks?: boolean;
}

/**
 * The most important thing comes first. What waits for me stands before what I do, and that before what is only good to know. That I hear
 * nobody lasts for hours, so it does not hide a knock or a call; the bar says it meanwhile (inBar).
 */
export const ORDER = [
  "lost", "elsewhere", "soundHeld", "deviceProblem", "ownMic", "ownShare", "recordAsk", "knock", "call", "askSpeak", "onAir", "wave", "noAnswer", "micNews",
  "noWay", "trouble", "locked", "calling", "knocking", "walkingTo", "walking", "following", "followed", "hearsNobody", "speech", "deskGiven", "news", "shareNews",
  "besideTalk", "freeDesk", "weak", "seatHint", "furnish", "talk", "appointment", "notFree", "seat", "none",
] as const;
type StepKind = (typeof ORDER)[number];

/** An appointment is the next step from this time on (min before it begins). */
export const GO_BEFORE_MIN = 60;
/** From this many minutes before the start, the appointment comes before Free again. */
const APPOINTMENT_FIRST_MIN = 5;

type Draft = Omit<Step, "rank" | "id"> & { readonly kind: StepKind; readonly of?: string };
const step = ({ kind, of, ...rest }: Draft): Step => ({ id: of ? `${kind} ${of}` : kind, rank: ORDER.indexOf(kind), ...rest });
const act = (icon: IconName, word: Said, ...wish: Wish): Act => ({ icon, word, wish });
const freeAgain = act("tick", ["me.freeAgain"], "setMyState", "free");
const rejoin = (listening: boolean, meeting = false) => act("inTalk", [listening ? "talk.join" : meeting ? "meeting.back" : "talk.back"], "joinTalk");
const notNow = (id: string): Act => act("close", ["notNow"], "putAway", id);
const away = (id: string): Act => act("tick", ["step.gotIt"], "putAway", id);

const PROBLEMS = {
  mic: { blocked: ["mic.blockedHelp"], missing: ["step.micMissing"], inUse: ["step.micInUse"] },
  camera: { blocked: ["camera.blockedHelp"], missing: ["step.cameraMissing"], inUse: ["step.cameraInUse"] },
} as const satisfies Record<"mic" | "camera", Record<string, Said>>;
const PROBLEM_HELP = { blocked: ["step.allowHelp"], missing: ["step.missingHelp"], inUse: ["step.inUseHelp"] } as const satisfies Record<string, Said>;

function ofMatter(matter: Matter, { map, myRoom }: FrameState): Step {
  const rolling = map.chairRide?.state === "riding";
  switch (matter.kind) {
    case "soundHeld": return step({ kind: matter.kind, icon: "sound", off: true, look: "problem", asks: true, text: ["step.soundHeld"], sub: [["step.soundHeldHelp"]], main: act("sound", ["step.soundOn"], "unlockSound") });
    case "deviceProblem": return step({ kind: matter.kind, of: `${matter.device} ${matter.why}`, icon: matter.device, off: true, look: "problem", asks: true, text: PROBLEMS[matter.device][matter.why], sub: [PROBLEM_HELP[matter.why]], main: act("turn", ["tryAgain"], "tryDeviceAgain", matter.device), others: [act("close", ["notNow"], "putAway", `deviceProblem ${matter.device} ${matter.why}`)] });
    case "ownMic": case "micNews": return step({ kind: matter.kind, of: matter.id, icon: "mic", off: true, look: matter.kind === "ownMic" ? "problem" : undefined, asks: true, text: matter.text, sub: [], main: matter.acts[0], others: matter.acts.slice(1) });
    case "ownShare": case "shareNews": return step({ kind: matter.kind, of: matter.id, icon: "share", asks: matter.kind === "ownShare", text: matter.text, sub: [], brief: { text: matter.text, sub: [] }, main: matter.acts[0], others: matter.acts.slice(1) });
    case "recordAsk": return step({ kind: matter.kind, of: matter.id, icon: "record", asks: true, text: ["step.recordAsk", { name: matter.name }], sub: [["step.recordAskHelp"], ["record.what", { name: matter.name }], ["record.limit", { name: matter.name }]], main: act("tick", ["step.agree"], "answerRecording", matter.id, true), others: [act("close", ["step.decline"], "answerRecording", matter.id, false)] });
    case "knock": return step({ kind: matter.kind, of: matter.id, icon: "bell", asks: true, text: ["step.knock", { name: matter.name }], sub: [["step.knockHelp"]], main: act("tick", ["door.letIn"], "answerKnock", matter.id, true), others: [act("close", ["notNow"], "answerKnock", matter.id, false)] });
    case "call": return step({ kind: matter.kind, of: matter.id, icon: "bell", asks: true, text: [matter.inRoom ? "meet.wants" : "step.call", { name: matter.name }], sub: [...(matter.inRoom ? [["meet.wantsHelp"] as const] : []), ["step.callUntil", { time: clock(matter.untilMs) }]], main: act("walk", ["call.goNow"], "answerCall", matter.id, "go"), others: [act("letter", ["call.answerInWriting"], "answerCall", matter.id, "write"), act("close", ["notNow"], "answerCall", matter.id, "no")] });
    case "askSpeak": return step({ kind: matter.kind, of: matter.id, icon: "sound", asks: true, text: ["step.askSpeak", { name: matter.name }], sub: [["step.askSpeakHelp"]], main: act("tick", ["step.allow"], "answerSpeaking", matter.id, true), others: [act("close", ["notNow"], "answerSpeaking", matter.id, false)] });
    case "wave": return step({ kind: matter.kind, of: matter.id, icon: "wave", asks: true, text: ["step.wave", { name: matter.name }], sub: [], main: act("wave", ["people.waveBack"], "wave", matter.id), others: [act("walk", ["people.walkTo", { name: matter.name }], "walkTo", matter.id), away(`wave ${matter.id}`)] });
    case "noAnswer": return step({ kind: matter.kind, of: matter.person, icon: "clock", asks: true, text: ["step.noAnswer", { name: matter.name }], sub: [["step.noAnswerHelp"]], main: act("letter", ["people.write"], "write", matter.person), others: [away(`noAnswer ${matter.person}`)] });
    case "noWay": return step({ kind: matter.kind, icon: "warn", text: ["step.noWay"], sub: [["step.noWayHelp"]], main: away("noWay") });
    case "locked": return step({ kind: matter.kind, of: matter.room, icon: "lock", text: ["step.locked", { name: matter.name }], sub: [["step.lockedHelp"]], main: act("hand", ["door.knock"], "knock", matter.room) });
    case "calling": return step({ kind: matter.kind, of: matter.id, icon: "bell", text: [matter.inRoom ? "meet.asked" : "step.calling", { name: matter.name }], sub: [["step.callUntil", { time: clock(matter.untilMs) }]], main: act("close", ["call.stop"], "stopCalling", matter.id) });
    case "knocking": return step({ kind: matter.kind, of: matter.room, icon: "clock", text: ["step.knocking", { name: matter.name }], sub: [["step.knockingHelp"]], main: act("close", ["step.stopKnocking"], "stopKnocking", matter.room) });
    case "walkingTo": return step({ kind: matter.kind, of: matter.person, ...journeyPresentation(matter.name, rolling, true) });
    case "walking": return step({ kind: matter.kind, ...journeyPresentation(matter.to, rolling) });
    case "following": return step({ kind: matter.kind, of: matter.person, icon: "walk", text: ["step.following", { name: matter.name }], sub: [["step.walkingHelp"]], brief: { text: ["step.following", { name: matter.name }], sub: [] }, main: act("close", ["people.stopFollowing"], "follow", null) });
    case "followed": return step({ kind: matter.kind, of: matter.id, icon: "people", text: ["step.followed", { name: matter.name }], sub: [], main: act("close", ["step.notFollowed"], "stopFollower", matter.id), others: [away(`followed ${matter.id}`)] });
    case "speech": return step({ kind: matter.kind, of: matter.id, icon: "sound", look: "live", text: ["step.speech", { name: matter.name }], sub: [], main: act("close", ["step.stopHearing"], "stopHearingSpeech", matter.id) });
    case "deskGiven": return step({ kind: matter.kind, icon: "desk", text: ["step.deskGiven"], sub: [["step.deskGivenHelp"]], main: act("walk", ["me.seeMyDesk"], "goToMyDesk"), others: [away("deskGiven")] });
    case "freeDesk": return step({ kind: matter.kind, of: matter.desk, icon: "desk", text: ["step.freeDesk"], sub: [["step.freeDeskHelp"]], asks: true, main: act("tick", ["me.makeDeskMine"], "takeDesk", matter.desk), others: [notNow(`freeDesk ${matter.desk}`)] });
    case "seat": return step({ kind: matter.kind, of: matter.state, icon: "chair", text: [matter.state === "sitting" ? "seat.sitting" : matter.state === "freeBed" ? "seat.freeBed" : "seat.free"], sub: [], main: matter.state === "sitting" ? act("up", ["seat.stand"], "standUp") : act("chair", [matter.state === "freeBed" ? "seat.lie" : "seat.sit"], "sitDown"), others: matter.state === "sitting" ? [] : [act("close", ["notNow"], "putAway", "seat")] });
    case "besideTalk": return step({
      kind: matter.kind, icon: "people",
      text: [matter.listening ? "talk.onlyListening" : myRoom?.meeting ? "meeting.outside" : "talk.outside"],
      sub: matter.listening ? [] : [["talk.outsideHelp"]],
      brief: !matter.listening && myRoom?.meeting ? { text: ["meeting.outsideShort"], sub: [] } : undefined,
      main: rejoin(matter.listening, myRoom?.meeting),
    });
    case "notFree": return step({ kind: matter.kind, of: matter.state, icon: "person", text: [`person.${matter.state}`], sub: [[matter.hearsNobody ? "me.notFreeHelp" : "me.othersSee"]], main: freeAgain });
    case "trouble": return step({ kind: matter.kind, of: matter.id, icon: "warn", look: "problem", asks: matter.voiceLine || matter.act?.wish[0] === "setMic", text: matter.text, sub: matter.sub ? [matter.sub] : [], main: matter.act ?? (matter.leave ? act("close", matter.leave, "putAway", `trouble ${matter.id}`) : away(`trouble ${matter.id}`)), others: matter.act ? [act("close", matter.leave ?? ["close"], "putAway", `trouble ${matter.id}`)] : [] });
    case "news": return step({ kind: matter.kind, of: matter.id, icon: matter.icon, text: matter.text, sub: matter.sub ? [matter.sub] : [], brief: { text: matter.text, sub: [] }, main: matter.act, asks: matter.voiceLine && Boolean(matter.act), others: matter.voiceLine && matter.act ? [act("close", ["close"], "putAway", `news ${matter.id}`)] : undefined });
    case "seatHint": return step({ kind: matter.kind, icon: "chair", text: ["step.seatHint"], sub: [], main: act("chair", ["chair.roll"], "setChairRide", true) });
  }
}

function ofTalk({ talk, shared, nowMs }: FrameState): Step | null {
  if (!talk) return null;
  const count = talkCount({ talk }), alone = count === 1;
  const speaker = talk.people.find(person => inTalk(person) && person.talking);
  const sharing = shared && (shared.by === "me" ? shared.said ?? (["shared.mine"] as const) : (["shared.isSharing", { name: shared.name }] as const));
  const text: Said = speaker ? ["talk.isTalking", { name: speaker.name }] : sharing ?? (alone ? ["talk.alone"] : ["step.nobodyTalks"]);
  const minutes = Math.floor((nowMs - talk.sinceMs) / MINUTE_MS);
  const duration: Said = minutes < 1 ? ["talk.justStarted"] : ["talk.minutes", { count: minutes }];
  const people: Said = alone ? ["talk.alone"] : ["talk.people", { count }];
  const until: Said | null = talk.untilMs ? ["step.until", { time: clock(talk.untilMs) }] : null;
  const about: Said[] = talk.recording ? [["step.beingRecorded"]] : [];
  if (talk.kind === "meeting") {
    if (talk.title && !talk.recording) about.push(talk.title);
    else if (!talk.recording && (!alone || sharing)) about.push(people);
    if (until) about.push(until);
  } else {
    if (!alone || sharing) about.push(people);
    about.push(duration);
  }
  const brief = talk.recording ? [["step.beingRecorded"] as const] : until ? [until] : alone && !sharing ? [] : [people];
  return step({ kind: "talk", icon: speaker ? "talking" : talk.recording ? "record" : "people", look: speaker ? "live" : undefined, text, sub: about, brief: { text, sub: brief } });
}

/** The appointment that comes next, or that runs now. */
export const nextAppointment = (appointments: readonly Appointment[], nowMs: number): Appointment | null =>
  [...appointments].sort((a, b) => a.fromMs - b.fromMs).find((entry) => entry.toMs > nowMs) ?? null;

function ofAppointment(next: Appointment, { nowMs, office }: FrameState): Step {
  const minutes = minutesUntil(next.fromMs, nowMs), soon = minutes <= GO_BEFORE_MIN;
  const text: Said = minutes <= 0 ? ["step.appointmentNow", { name: next.title }] : soon ? ["rooms.inMinutes", { name: next.title, count: minutes }] : next.title;
  return step({ kind: "appointment", of: next.id, icon: "calendar", text, brief: soon && minutes > 0 ? { text: next.title, sub: [["step.inMinutes", { count: minutes }]] } : soon ? undefined : { text, sub: [["step.atTime", { time: clock(next.fromMs) }], next.place] }, sub: soon ? [["rooms.fromTo", { from: clock(next.fromMs), to: clock(next.toMs) }], next.place] : [["step.yourNextAt", { time: clock(next.fromMs) }], next.place], main: soon && next.room && office.place !== next.place ? act("walk", ["rooms.goThere"], "goToRoom", next.room) : undefined });
}

/** The directory includes me and members who are away. A new arrival may
 * appear on the live line before the next directory refresh. */
export const firstInvite = ({ office, people, may }: Pick<FrameState, "office" | "people" | "may">): boolean =>
  may.invite && office.all === 1 && people.state === "ready" && people.items.length === 0;

function idleAction(state: FrameState): Act {
  if (firstInvite(state)) return act("add", ["invite.title"], "open", "invite");
  if (!state.me.hasDesk) return act("desk", ["desk.choose"], "open", "desks");
  if (!state.me.atDesk) return act("walk", ["me.goToMyDesk"], "goToMyDesk");
  return act("people", ["step.findPeople"], "open", "people");
}

function ofNothing(state: FrameState, editing: boolean): Step {
  const { office, appointments } = state;
  const free = !editing && appointments.state === "ready";
  return step({
    kind: "none", icon: free ? "calendar" : "pin", text: free ? ["step.noAppointments"] : ["step.atPlace", { name: office.place }], sub: office.here === null ? [] : [["step.hereNow", { count: office.here }]], brief: free ? { text: ["step.noAppointments"], sub: [] } : undefined,
    main: editing ? undefined : idleAction(state),
  });
}

/** Everything that is true now, the most important first. There is always at least one. */
export function steps(state: FrameState, editing = false): readonly Step[] {
  const { line, audience, furnish, matters, nowMs, appointments } = state;
  const next = !editing && appointments.state === "ready" ? nextAppointment(appointments.items, nowMs) : null;
  const appointment = next && ofAppointment(next, state);
  const found = matters.map(matter => {
    const shown = ofMatter(matter, state);
    if (matter.kind === "notFree" && next && minutesUntil(next.fromMs, nowMs) > APPOINTMENT_FIRST_MIN)
      return { ...shown, rank: ORDER.indexOf("appointment") - 0.5 };
    // Device and consent choices keep their rank.
    return !state.talk && appointment && "voiceLine" in matter && matter.voiceLine
      ? { ...shown, rank: appointment.rank + 0.5 } : shown;
  });
  if (line.state === "lost") {
    const seconds = line.nextTryAtMs === null ? 0 : Math.ceil((line.nextTryAtMs - nowMs) / 1000);
    found.push(step({ kind: "lost", icon: "clock", text: ["line.try", { number: line.tries }], sub: seconds > 0 ? [["line.nextTry", { seconds }]] : [] }));
  }
  if (line.state === "elsewhere") found.push(step({ kind: "elsewhere", icon: "screen", text: ["step.elsewhere"], sub: [] }));
  if (line.state === "weak") found.push(step({ kind: "weak", icon: "line", look: "problem", text: ["line.weak"], sub: [], brief: { text: ["line.weakShort"], sub: [] } }));
  const sends = audience.toAll || audience.allSee === true;
  if (sends || audience.onAir) found.push(step({ kind: "onAir", icon: "sound", look: sends ? "live" : undefined, asks: true, text: [sends ? "step.onAir" : "step.onAirQuiet"], sub: [[sends ? "step.onAirHelp" : "step.onAirQuietHelp"]], main: act("close", ["step.stopSpeaking"], "stopSpeakingToAll") }));
  // Alone it is no problem, and the next appointment matters more.
  if (state.me.hearsNobody && (state.talk || matters.some((matter) => matter.kind === "speech"))) found.push(step({ kind: "hearsNobody", icon: "sound", off: true, look: "problem", text: ["step.hearsNobody"], sub: [], main: act("sound", ["voice.hearAgain"], "hearOthers", true) }));
  if (furnish) found.push(step({ kind: "furnish", icon: "furnish", text: furnish.placing ? ["step.furnish"] : ["step.furnishChoose"], sub: [["step.furnishHelp"]], brief: { text: furnish.placing ? ["step.furnish"] : ["step.furnishChoose"], sub: [] } }));
  for (const more of [ofTalk(state), appointment, ofNothing(state, editing)]) if (more) found.push(more);
  return found.sort((a, b) => a.rank - b.rank);
}

/** Where the one main button stands. mic: the next step in a talk is to be heard. */
export type MainPlace = "card" | "panel" | "bar" | "mic" | "none";
/** These panels have their own main button. */
const WITH_MAIN: ReadonlySet<PanelName> = new Set(["people", "rooms", "furnish", "settings", "invite", "desks", "leave", "chat"]);

export function onCard(shown: Step, state: Pick<FrameState, "line" | "talk" | "open">, phone: boolean): boolean {
  if (shown.id === "none") return false;
  if (state.line.state === "lost" || state.line.state === "elsewhere") return true;
  if (!shown.main) return false;
  if (shown.asks) return true;
  // The bar of a talk is full of its tools, and the bar of a phone has no sentence at all.
  return phone ? state.open === null : state.talk !== null;
}

/** The bar can say this one too: while somebody waits for an answer on the card, I must still see that I hear nobody. */
export const inBar = (shown: Step, state: Pick<FrameState, "line" | "talk" | "open">, phone: boolean): boolean => !onCard(shown, state, phone) || shown.id === "hearsNobody";

/** What the two places show: the card one thing that needs buttons, the bar the most important of the rest. */
export function placeSteps(all: readonly Step[], state: Pick<FrameState, "line" | "talk" | "open">, phone: boolean, dismissed: readonly string[] = []) {
  const first = all.find(entry => !dismissed.includes(entry.id) || !onCard(entry, state, phone))!;
  const card = onCard(first, state, phone) ? first : null;
  const bar = state.line.state === "lost" || state.line.state === "elsewhere" ? first
    : all.find(entry => entry !== card && inBar(entry, state, phone)) ?? first;
  // Count other questions, never the ongoing talk, travel, broadcast or daily schedule.
  const waiting = card ? all.filter(entry => entry !== card && entry.asks && entry.id !== "onAir" && !dismissed.includes(entry.id)).length : 0;
  return { card, bar, waiting };
}
/** While a panel is open the way to an appointment waits; everything that answers somebody or stops something stays. */
export function barAct(shown: Step, open: PanelName | null): Act | undefined {
  if (shown.main?.wish[0] === "setMyState") return shown.main;
  if (shown.id === "none" && shown.main?.wish[0] === "open" &&
      ((open === "me" && shown.main.wish[1] === "desks") || (open === "menu" && shown.main.wish[1] === "invite"))) return undefined;
  // The dock, Menu and Me already offer the idle desk shortcut.
  if (shown.main?.wish[0] === "goToMyDesk" && ((shown.id === "none" && !open) || open === "menu" || open === "me")) return undefined;
  if (open && WITH_MAIN.has(open) && open !== "chat" && shown.rank >= ORDER.indexOf("appointment")) return undefined;
  return shown.main;
}

/** Keep a way back even when the card or the sentence belongs to something else.
 * Use the actual displayed sentence, which can stay up while a new one waits. */
export function returnActions(state: FrameState, phone: boolean, card: Step | null, bar: Step): readonly Act[] {
  const inCard = card?.main?.wish[0];
  const inBar = !phone && !state.talk ? barAct(bar, state.open)?.wish[0] : undefined;
  const result: Act[] = [];
  if (state.me.state !== "free" && inCard !== "setMyState" && inBar !== "setMyState") result.push(freeAgain);
  const beside = state.matters.find(matter => matter.kind === "besideTalk");
  if (beside && inCard !== "joinTalk" && inBar !== "joinTalk") result.push(rejoin(beside.listening, state.myRoom?.meeting));
  return result;
}

export function mainPlace(shown: Step, state: Pick<FrameState, "line" | "talk" | "open" | "mic">, phone: boolean): MainPlace {
  if (onCard(shown, state, phone)) return "card";
  if (state.open && WITH_MAIN.has(state.open)) return "panel";
  if (state.talk) return state.mic.state === "off" ? "mic" : "none";
  return !phone && barAct(shown, state.open) ? "bar" : "none";
}
