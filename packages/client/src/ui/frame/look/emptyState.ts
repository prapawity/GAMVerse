import { EMPTY_INVITE } from "../../workspace/officeShareLinks";
import type { FrameState } from "../frameState";

/** An office in which nothing happens. Tests and the pictures of the frame start here. */
export const NINE = new Date(2026, 11, 25, 9, 5).getTime();
export const EMPTY_STATE: FrameState = {
  nowMs: NINE, office: { name: "ออฟฟิศกลาง", place: "ห้องทีมโครงการ", here: 64, all: 100 },
  me: { id: "me", name: "สมศรี ใจดี", job: "เจ้าหน้าที่ธุรการ", picture: null, state: "free", hasDesk: true, atDesk: true, hearsNobody: false },
  mic: { state: "off" }, camera: { state: "off" }, share: { state: "off" }, audience: { hear: 0, see: 0, toAll: false }, line: { state: "fine" },
  talk: null, shared: null, large: null, matters: [], done: null, appointments: { state: "ready", items: [] },
  chat: { list: { state: "ready", items: [] }, talk: null, unread: 0, mayAttach: false }, open: null, people: { state: "ready", items: [] }, chosen: null,
  places: [],
  booking: { dayMs: NINE, rooms: { state: "ready", items: [] }, mine: [], busy: false, problem: null, done: null },
  map: { view: "2d", whole: false, chairRide: { state: "off" }, behindMe: null, has3d: true }, furnish: null,
  settings: { cameras: [], mics: [], speakers: [], camera: "", mic: "", speaker: "", behind: "real", lessNoise: true, messageSound: true, trying: false, trial: { micOpen: false, faults: { mic: null, camera: null }, tries: 0 }, noCamera: "settings.noDevice", noMic: "settings.noDevice", level: 0 },
  account: { signInName: "somsri", google: false, mayInstall: true }, invite: EMPTY_INVITE, desks: { state: "loading" }, missed: { state: "ready", items: [] },
  may: { invite: true, furnish: true, runOffice: true, lookAfterSystem: false, speakToAll: true, hostTalk: false, record: true },
};
