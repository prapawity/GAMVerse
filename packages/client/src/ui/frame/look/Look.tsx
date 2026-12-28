import { PreviewMiniMap } from "./PreviewMiniMap";
import { EMPTY_INVITE, withoutLink } from "../../workspace/officeShareLinks";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useShownSettings } from "../../../settings/browserSettings";
import { LeaveQuestionDialog } from "../../editing/EditorQuestions";
import { LeaveGuard } from "../../editing/leaveGuard";
import { awayName } from "../../office/matters";
import { stateConfirmation } from "../../office/people";
import { sayer } from "../../words/words";
import { copyMeetingRoom } from "../../meetings/invitationText";
import { WalkPad } from "../../office/WalkPad";
import { useWords } from "../../words/useWords";
import type { ChatMessage, Done, FrameState } from "../frameState";
import { FrameStore } from "../frameStore";
import type { FrameViews, FrameWishes } from "../frameWishes";
import type { PixelBox } from "../freePart";
import { OfficeFrame } from "../OfficeFrame";
import { pictureOf } from "./people";
import { figuresOf, StillMap } from "./StillMap";
import { stateOf, talkOf, withStatus, type StateName } from "./states";

declare global { interface Window { frameStore?: FrameStore; frameWishes?: string[] } }
const MAP_START: PixelBox = { left: 0, top: 0, right: 1000, bottom: 700 };

/** The frame in one state with invented people. Buttons work as far as the state can change without a server. */
export function Look({ name }: { name: StateName }) {
  const { language } = useShownSettings(), store = useMemo(() => new FrameStore(stateOf(name, language, window.innerWidth <= 800)), [name, language]), [free, setFree] = useState(MAP_START);
  useEffect(() => { window.frameStore = store; window.frameWishes = []; }, [store]);
  // Just as in the app, the owner (not the furnishing panel) guards a request to stop.
  const guard = useMemo(() => new LeaveGuard(() => {
    const work = store.get().furnish;
    return work?.changed ? { kind: "props", what: work.room, save: async () => true, drop: () => {} } : null;
  }), [store]);
  const wishes = useMemo(() => pretend(store, setFree, language, guard, name), [store, language, guard, name]);
  const views: FrameViews = {
    walkPad: <PreviewPad store={store} />,
    map: <LiveMap store={store} free={free} />, camera: (person) => <img src={pictureOf(person === "me" ? "camera-0" : `camera-${person.slice(1)}`)} alt="" />,
    shared: () => <img src={pictureOf(`sheet-${language}`)} alt="" />, myScreen: () => <img src={pictureOf(`sheet-${language}`)} alt="" />, trialCamera: () => <img src={pictureOf("camera-0")} alt="" />, thing: () => null, thingNote: () => null, miniMap: () => <PreviewMiniMap store={store} />, wholeMap: () => <img src={pictureOf("whole-map")} alt="" />,
  };
  const initialWalkPad = name === "pad-on" ? true : name === "pad-off" ? false : undefined;
  return <>
    <OfficeFrame editing={name === "editing"} initialWalkPad={initialWalkPad} store={store} wishes={wishes} views={views} />
    <LeaveQuestionDialog guard={guard} />
  </>;
}

function PreviewPad({ store }: { store: FrameStore }) {
  const keys = useRef(new Set<string>()), state = useSyncExternalStore(store.subscribe, store.get);
  return <WalkPad turns={state.map.view === "eyes"} off={false} heldKeysRef={keys}
    onChange={() => window.frameWishes?.push(JSON.stringify(["keys", ...keys.current]))} />;
}

function LiveMap({ store, free }: { store: FrameStore; free: PixelBox }) {
  const say = useWords(), { light } = useShownSettings(), state = useSyncExternalStore(store.subscribe, store.get), figures = figuresOf(state, say("tile.me"));
  const walk = () => {
    window.frameWishes?.push(JSON.stringify(["floor"]));
    store.change({ matters: [{ kind: "walking", to: null }] });
  };
  return <StillMap onFloor={walk} free={free} figures={figures} chosen={state.chosen} inTalk={state.talk !== null} evening={light === "evening"} />;
}

/** How long the invented server needs (ms). */
const SERVER_MS = 120;

function pretend(store: FrameStore, setFree: (box: PixelBox) => void, language: "th" | "en", guard: LeaveGuard, name: StateName): FrameWishes {
  const set = (change: (state: FrameState) => Partial<FrameState>) => store.change(change(store.get()));
  const leaveTalk = () => set(({ matters, talk }) => ({
    talk: null, shared: null, mic: { state: "off" }, camera: { state: "off" }, open: null,
    matters: talk ? [...matters, { kind: "besideTalk", listening: false }] : matters,
  }));
  const say = (text: Done["text"], more: Partial<Done> = {}) => ({ done: { id: String(performance.now()), text, ...more } });
  let taken = name === "book-taken", refused = name === "book-refused";
  /** Books the room, or gives it back, as a server does: a moment later, and everything together. */
  const book: FrameWishes["book"] = ({ room, about, people, ...span }) => {
    set(({ booking }) => ({ booking: { ...booking, busy: true } }));
    setTimeout(() => set(({ booking }) => {
      const items = booking.rooms.state === "ready" ? booking.rooms.items : [], done = { id: `mine ${span.fromMs}`, room, title: about, place: items.find((one) => one.id === room)?.name ?? "", people, mine: true, ...span };
      const rooms = { state: "ready" as const, items: items.map((one) => one.id === room ? { ...one, taken: [...one.taken, span] } : one) };
      if (taken) {
        taken = false;
        return { booking: { ...booking, busy: false, rooms }, ...say(["booking.takenMeanwhile"], { problem: true }) };
      }
      return { booking: { ...booking, busy: false, done, mine: [...booking.mine, done], rooms } };
    }), SERVER_MS);
  };
  const giveBack: FrameWishes["giveBack"] = (id) => set(({ booking }) => ({ booking: { ...booking, mine: booking.mine.filter((entry) => entry.id !== id) }, ...say(["done.givenBack", { name: booking.mine.find((entry) => entry.id === id)?.place ?? "" }]) }));
  const addMessages = (add: (items: readonly ChatMessage[]) => readonly ChatMessage[]) => set(({ chat }) => ({ chat: { ...chat, talk: chat.talk?.messages.state === "ready" ? { ...chat.talk, messages: { state: "ready", items: add(chat.talk.messages.items) } } : chat.talk } }));
  const does: Partial<FrameWishes> = {
    copyRoomLink: (booking) => copyMeetingRoom({ booking, here: "one" }, language, window.location.origin, "11111111-2222-3333-4444-555555555555",
      () => set(() => say(["done.linkCopied"])), async (text) => {
        if (refused) { refused = false; throw new Error("Clipboard refused"); }
        window.frameWishes?.push(JSON.stringify(["invitation", text]));
      }),
    chooseLink: kind => set(({ invite }) => ({ invite: { ...EMPTY_INVITE, kind, links: invite.links } })),
    makeLink: () => set(({ invite }) => {
      const createdAt = new Date(), expiresAt = new Date(createdAt);
      expiresAt.setDate(expiresAt.getDate() + 7);
      const link = { kind: invite.kind, id: String(createdAt.getTime()), createdAt: createdAt.toISOString(), expiresAt: expiresAt.toISOString() };
      return { invite: { ...EMPTY_INVITE, kind: invite.kind, copiedId: link.id, links: [link, ...invite.links] } };
    }),
    copyLink: () => set(({ invite }) => ({ invite: { ...invite, manual: null, copiedId: invite.manual?.id ?? null } })),
    revokeLink: (id, kind) => set(({ invite }) => ({ invite: withoutLink(invite, id, kind) })),
    chooseDesk: async id => {
      await new Promise(resolve => setTimeout(resolve, SERVER_MS));
      const { desks } = store.get();
      if (desks.state !== "ready") return "failed";
      const taken = name === "desks-taken" && id === "desk-0";
      set(({ me }) => ({ desks: { state: "ready", items: desks.items.filter(desk => desk.id !== id) }, me: { ...me, hasDesk: !taken } }));
      return taken ? "taken" : "mine";
    },
    walkToClaimedDesk: () => set(() => ({ open: null, matters: [{ kind: "walking", to: null }] })),
    goToRoom: () => set(() => ({ open: null, matters: [{ kind: "walking", to: null }] })),
    walkToPlace: () => set(({ map }) => ({ open: null, map: { ...map, whole: false }, matters: [{ kind: "walking", to: null }] })),
    book, giveBack, hearOthers: (on) => set(frame => withStatus(frame, on ? "free" : "busy")), putAway: id => set(({ done, matters }) => id === `done ${done?.id}` ? { done: null } : { matters: matters.filter(matter => awayName(matter) !== id) }),
    answerKnock: id => set(({ matters }) => ({ matters: matters.filter(matter => matter.kind !== "knock" || matter.id !== id) })),
    answerRecording: id => set(({ matters }) => ({ matters: matters.filter(matter => matter.kind !== "recordAsk" || matter.id !== id) })),
    answerSpeaking: id => set(({ matters }) => ({ matters: matters.filter(matter => matter.kind !== "askSpeak" || matter.id !== id) })),
    askToCome: (id) => set(({ people }) => say(["done.asked", { name: people.state === "ready" ? people.items.find((one) => one.id === id)?.name ?? "" : "" }], { undo: ["stopCalling", id] })),
    send: (_, text) => addMessages((items) => [...items, { id: `sent ${items.length}`, mine: true, name: "", picture: null, atMs: store.get().nowMs, text, way: "sent" }]),
    loadEarlier: () => { setTimeout(() => addMessages((items) => [...[1, 2, 3].map((at) => ({ ...items[0], id: `${items[0].id} before ${at}` })), ...items]), SERVER_MS); },
    mapRoom: setFree, open: (open) => set((state) => ({ open, invite: { ...EMPTY_INVITE, links: state.invite.links }, furnish: open === "furnish" ? state.furnish : null, chat: open === "chat" ? state.chat : { ...state.chat, talk: null } })), choose: (chosen) => set(() => ({ chosen })),
    setMic: (on) => set(() => ({ mic: { state: on ? "on" : "off" } })), setCamera: (on) => set(() => ({ camera: { state: on ? "on" : "off" } })),
    setMyState: state => set(frame => ({ ...withStatus(frame, state), ...say(stateConfirmation(state, sayer(language))) })), leaveTalk, leaveOffice: leaveTalk,
    walkTo: () => set(() => ({ talk: talkOf(language), open: null, chosen: null, audience: { hear: 5, see: 5, toAll: false } })), raiseHand: (myHandUp) => set(({ talk }) => ({ talk: talk && { ...talk, myHandUp } })), showShared: (shown) => set(({ shared }) => ({ shared: shared && { ...shared, shown } })),
    stopWalking: () => set(() => ({ matters: [] })),
    seeLarge: (large) => set(() => ({ large })),
    openToys: () => {},
    turnWithMe: (behindMe) => set(({ map }) => ({ map: { ...map, behindMe } })),
    showWholeMap: (whole) => set(({ map }) => ({ map: { ...map, whole } })), setView: (view) => set(({ map }) => ({ map: { ...map, view, behindMe: map.behindMe ?? true } })), tryLineAgain: () => set(() => ({ line: { state: "fine" }, mic: { state: "on" }, camera: { state: "on" }, ...say(["line.back"]) })),
    openChat: (id) => set((state) => ({ chat: { ...state.chat, talk: id === null ? null : stateOf("chat", language, false).chat.talk } })), write: () => set(() => ({ ...stateOf("chat", language, false), talk: store.get().talk })), startFurnishing: () => set(() => ({ open: "furnish", furnish: stateOf("furnish", language, false).furnish })), furnish: act => {
      if (act === "stop") guard.ask(() => set(() => ({ open: null, furnish: null })));
      if (act === "save") set(() => ({ open: null, furnish: null, ...say(["done.roomSaved"]) }));
    },
    placeThing: (placing) => set(({ furnish }) => ({ furnish: furnish && { ...furnish, placing } })), seeDay: (dayMs) => set(({ booking }) => ({ booking: { ...booking, dayMs } })), setLoudness: (id, loudness) => set(({ talk }) => ({ talk: talk && { ...talk, people: talk.people.map((person) => person.id === id ? { ...person, loudness } : person) } })),
    setBehind: (behind) => set(({ settings }) => ({ settings: { ...settings, behind } })), setLessNoise: (lessNoise) => set(({ settings }) => ({ settings: { ...settings, lessNoise } })), setMessageSound: (messageSound) => set(({ settings }) => ({ settings: { ...settings, messageSound } })), lockRoom: (locked) => set(({ talk }) => ({ talk: talk && { ...talk, locked } })),
  };
  return new Proxy({} as FrameWishes, { get: (_, wish: string) => (...values: unknown[]) => { if (wish !== "mapRoom") window.frameWishes?.push(JSON.stringify([wish, ...values])); return (does[wish as keyof FrameWishes] as ((...values: unknown[]) => unknown) | undefined)?.(...values); } });
}
