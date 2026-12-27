import { panelEntry, type RoomsTab } from "../frame/roomEntry";
import { useMemo, useRef, useState } from "react";
import type { Done, FrameState, Large, PanelName } from "../frame";
import { FrameStore } from "../frame";
import type { Said } from "../frame/said";
import type { Wish } from "../frame/frameWishes";
import { todayCard } from "./todayCard";

/** Before the office has said anything: nothing is known, so nothing is claimed. */
const NOT_YET: FrameState = {
  nowMs: Date.now(), office: { name: "", place: "", here: null, all: null }, me: { id: "", name: "", picture: null, state: "free", hasDesk: false, atDesk: false, hearsNobody: false },
  mic: { state: "off" }, camera: { state: "off" }, share: null, audience: { hear: 0, see: 0, toAll: false }, line: { state: "fine" }, talk: null, shared: null, large: null, matters: [], done: null,
  appointments: { state: "loading" }, todayShown: false, chat: { list: { state: "loading" }, talk: null, unread: 0, mayAttach: false }, open: null, people: { state: "loading" }, chosen: null, places: [],
  booking: { dayMs: Date.now(), rooms: { state: "loading" }, mine: [], busy: false, problem: null, done: null }, map: { view: "2d", whole: false, chairRide: null, behindMe: null, has3d: true }, furnish: null,
  settings: { cameras: [], mics: [], speakers: [], camera: "", mic: "", speaker: "", behind: "real", lessNoise: false, messageSound: true, trying: false, trial: { micOpen: false, faults: { mic: null, camera: null }, tries: 0 }, noCamera: "settings.noDevice", noMic: "settings.noDevice", level: 0 },
  account: { signInName: "", google: false, mayInstall: false }, invite: { link: null, busy: false, problem: null }, missed: { state: "loading" },
  may: { invite: false, furnish: false, runOffice: false, lookAfterSystem: false, speakToAll: false, hostTalk: false, record: false },
};

/** What is open in the frame, and what it has just said. It belongs to this page only; nobody else sees it. */
export function useFrameUi() {
  const [store] = useState(() => new FrameStore(NOT_YET));
  const [opening, setOpening] = useState(() => panelEntry(null)), [chosen, choose] = useState<string | null>(null), [chat, setChat] = useState<{ readonly id: string; readonly unread: number } | null>(null);
  const { panel: open, roomsStart } = opening;
  const [whole, setWhole] = useState(false), [todayShown, setTodayShown] = useState(() => todayCard.isShown(Date.now())), [sharedShown, showShared] = useState(true), [large, showLarge] = useState<Large | null>(null);
  const [done, setDone] = useState<Done | null>(null), [away, setAway] = useState<ReadonlySet<string>>(new Set()), count = useRef(0);
  const acts = useMemo(() => ({
    choose, setWhole, setAway, setDone,
    // Faces, the shared screen and the whole map take the same place, so the last one asked for has it.
    setSharedShown: (on: boolean) => { showShared(on); if (on) showLarge(null); }, seeLarge: (next: Large | null) => { showLarge(next); if (next) setWhole(false); },
    open: (panel: PanelName | null, tab?: RoomsTab) => { setOpening(panelEntry(panel, tab)); if (panel !== "people") choose(null); if (panel !== null) setWhole(false); },
    person: (person: string) => { setWhole(false); setOpening(panelEntry("people")); choose(person); },
    showChat: (id: string | null) => { setChat(id === null ? null : { id, unread: store.get().chat.list.state === "ready" ? (store.get().chat.list as { items: readonly { id: string; unread: number }[] }).items.find((entry) => entry.id === id)?.unread ?? 0 : 0 }); },
    showToday: (on: boolean) => { if (!on) todayCard.close(Date.now()); setTodayShown(on); },
    /** One sentence at a time; the newest is the one that counts. */
    tell: (text: Said, more: { problem?: boolean; undo?: Wish } = {}) => setDone({ id: String(++count.current), text, ...more }),
    putAway: (name: string) => setAway((now) => new Set(now).add(name)),
  }), [store]);
  return { store, panel: open, roomsStart, chosen, chat, whole, large, todayShown, sharedShown, done, away, ...acts };
}
export type FrameUi = ReturnType<typeof useFrameUi>;
