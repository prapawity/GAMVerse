import type { InviteActions } from "../workspace/officeShareLinks";
import { MIC_AFTER_LOSS_ID } from "./voiceMatter";
import type { MeetNotice, MeetOfferKind, RoomLayoutZone, SeatOffer, SpotlightRequest, UserStatus } from "@gammyverse/shared";
import type { AccountTool, FrameWishes, OfficeTool, OtherTool, PixelBox } from "../frame";
import type { MapControls } from "../../world/controls/mapControls";
import type { PrivateZoneAction } from "../conversations/conversationAccessState";
import type { CameraBackgroundMode } from "../media/cameraBackground";
import type { Said } from "../frame/said";
import type { ShareAction } from "../media/share/shareView";
import type { WalkablePlace } from "../places/walkablePlaces";
import { switchDevice, type AirSource, type AirSwitch } from "../social/onAir";
import { chatIdOf } from "./chats";
import { nameOf, sessionOf, statusOf, type Here } from "./people";
import type { FrameUi } from "./useFrameUi";

type Open = Pick<FrameUi, "open" | "choose" | "person" | "showChat" | "setWhole" | "setSharedShown" | "seeLarge" | "setDone" | "tell" | "putAway">;
/** What the office knows when a wish comes. */
export interface OfficeNow {
  readonly me: string; readonly here: Here; readonly zones: readonly RoomLayoutZone[]; /** Where one can walk to. */ readonly places: readonly WalkablePlace[]; readonly seat: SeatOffer;
  readonly meetNotice: Pick<MeetNotice, "sessionId"> | null; readonly callers: Readonly<Record<string, string>>;
  readonly speaking: readonly string[]; readonly asked: readonly SpotlightRequest[];
  /** Why mic, camera and screen do nothing now. */ readonly noVoice: Said | null; /** I speak to everybody. */ readonly onAir: boolean; readonly has3d: boolean; readonly nextScreen: string | null;
}
/** What the office can do. Every one of these goes to the server, to a running track or to a window; none changes the picture by itself. */
export interface OfficeActs {
  send(event: string, payload: unknown): void;
  /** Mic, camera and share of the line to everybody. */ air: AirSwitch;
  readonly journeys: { toDesk(id: string): boolean; toPerson(session: string): boolean; toPlace(place: { x: number; z: number }): boolean; sit(seat: string): boolean; stand(): void; stop(): void; close(): void; leftTalk(): void; reset(): void };
  readonly meet: { create(kind: MeetOfferKind, session: string): boolean; act(offer: string, action: "accept" | "decline" | "cancel"): boolean; clearNotice(): void };
  readonly voice: { mic(on: boolean): void; camera(on: boolean): void; share(on: boolean): void; /** What the presenter answers about the own screen. */ ownScreen(act: ShareAction): void; listen(mode: "off" | "join"): void; again(): void; unlock(): void; loudness(person: string, level: number): void; turnOff(what: "microphone" | "camera" | "screen_share", person: string | null): void; seeScreen(key: string): void; forgetTrouble(): void; /** The mic that a loss has switched off stays off. */ leaveMicOff(): void; helpMic: FrameWishes["helpMic"] };
  readonly room: { command(action: PrivateZoneAction): boolean };
  readonly recording: { ask(): void; stop(): void; answer(yes: boolean): void };
  readonly desks: { choose: FrameWishes["chooseDesk"]; refresh(): void; goToMine(): void; take(zone: string): void; giveBack(): void; forgetNews(): void };
  readonly waves: { dismiss(person: string): void };
  readonly chat: { send(chat: string, text: string): void; sendAgain(message: string): void; loadEarlier(chat: string): void };
  readonly bookings: { seeDay(dayMs: number): void; book: FrameWishes["book"]; giveBack(id: string): void; undoGiveBack(id: string): void; addToCalendar(id: string): void; closeNews(id: string): void };
  readonly map: MapControls & { locate(session: string): void; free(box: PixelBox): void };
  readonly devices: { try(on: boolean): void; choose(kind: "camera" | "mic" | "speaker", id: string): void; background(mode: CameraBackgroundMode): void; lessNoise(on: boolean): void; messageSound(on: boolean): void; playSound(): void };
  readonly invite: InviteActions;
  readonly app: { saveStatus(status: UserStatus): void; furnish(): void; run(tool: Exclude<OfficeTool, "speakToAll">): void; lookAfterSystem(): void; leave(): void; otherOffice(): void; account(tool: AccountTool): void; tool(tool: Exclude<OtherTool, "dance">): void; rejoin(): void; notes(): void; copyRoomLink: FrameWishes["copyRoomLink"] };
}
const BACKGROUND = { real: "off", blurred: "blur", picture: "image" } as const;
const nothing = () => undefined;

/** Turns what somebody presses in the frame into what the office does. A wish that cannot be done now says so. */
export function officeFrameWishes(now: OfficeNow, ui: Open, acts: OfficeActs): FrameWishes {
  const nameOfUser = (username: string) => { const found = now.here.find(([, person]) => person.username === username); return found ? nameOf(found[1]) : username; };
  /** Does something with a person who is here; whoever has just left is no dead press. */
  const withPerson = (username: string, act: (session: string) => void) => { const session = sessionOf(now.here, username); if (session === null) ui.tell(["way.leftPerson", { name: nameOfUser(username) }], { problem: true }); else act(session); };
  const walk = (began: boolean) => { if (began) ui.open(null); };
  const toZone = (zone: { x: number; z: number } | undefined) => { if (zone) walk(acts.journeys.toPlace({ x: zone.x, z: zone.z })); else ui.tell(["way.roomGone"], { problem: true }); };
  /** Off always works; on only where somebody can receive it. */
  const device = (source: AirSource, on: boolean) => { if (on && now.noVoice && !now.onAir) ui.tell(now.noVoice, { problem: true }); else switchDevice(source, on, now.onAir ? acts.air : null, acts.voice[source]); };
  const write = (person: string) => { ui.open("chat"); ui.showChat(chatIdOf(person)); };
  const command = (action: PrivateZoneAction) => { if (!acts.room.command(action)) ui.tell(["media.failed"], { problem: true }); };
  const speaking = (username: string) => {
    const asked = now.asked.find((request) => request.targetUsername === username);
    if (asked) { acts.send("spotlight", { action: "cancel", requestId: asked.id }); return; }
    const on = now.speaking.includes(username);
    acts.send("spotlight", { action: on ? "stop" : "request", targetUsername: username });
    if (username !== now.me) ui.tell([on ? "speak.stopped" : "speak.asked", { name: nameOfUser(username) }]);
  };
  return {
    setMic: (on) => device("mic", on), setCamera: (on) => device("camera", on), setShare: (on) => device("share", on), hearOthers: on => acts.app.saveStatus(on ? "available" : "do-not-disturb"),
    // The own screen in the talk, also while I speak to everybody: "again" must never send it to the whole office.
    ownScreen: (act) => { if (act === "again" && now.noVoice) ui.tell(now.noVoice, { problem: true }); else acts.voice.ownScreen(act); },
    open: ui.open, setMyState: (state) => acts.app.saveStatus(statusOf(state)),

    choose: ui.choose, walkTo: (person) => withPerson(person, (session) => { acts.waves.dismiss(person); walk(acts.journeys.toPerson(session)); }), write,
    askToCome: (person) => withPerson(person, (session) => { acts.meet.create("join-me", session); }), meetInRoom: (person) => withPerson(person, (session) => { acts.meet.create("meet", session); }),
    wave: (person) => withPerson(person, (session) => { acts.send("wave", { targetSessionId: session }); acts.waves.dismiss(person); }),
    follow: (person) => { if (person === null) { acts.journeys.reset(); acts.send("follow-stop", undefined); } else withPerson(person, (session) => { acts.journeys.reset(); acts.send("follow-player", { targetSessionId: session }); }); },
    askToSpeakToAll: speaking, goToDeskOf: (person) => toZone(now.zones.find((zone) => zone.kind === "private" && zone.ownerUsername === person)), setLoudness: acts.voice.loudness,
    showOnMap: (person) => withPerson(person, acts.map.locate), sitDown: () => { if (now.seat) acts.journeys.sit(now.seat.seatId); }, standUp: acts.journeys.stand, giveDeskBack: acts.desks.giveBack,
    goToRoom: (room) => toZone(now.places.find((place) => place.id === room)?.at ?? now.zones.find((zone) => zone.id === room)), goToMyDesk: () => { acts.desks.goToMine(); ui.open(null); },
    walkToPlace: ({ x, z }) => { if (acts.journeys.toPlace({ x, z })) { ui.open(null); ui.setWhole(false); } }, stopWalking: acts.journeys.stop,

    gesture: (id) => acts.send("gesture", { id }), handThing: (id) => acts.send("thing", { id }),
    raiseHand: (raised) => acts.send("hand-raise", { raised }), react: (emoji) => acts.send("reaction", { emoji }),
    leaveTalk: () => { acts.voice.listen("off"); acts.journeys.leftTalk(); }, joinTalk: () => acts.voice.listen("join"),
    allMicsOff: () => acts.voice.turnOff("microphone", null), allCamerasOff: () => acts.voice.turnOff("camera", null), allScreensOff: () => acts.voice.turnOff("screen_share", null), turnOff: (person, what) => acts.voice.turnOff(what, person),
    lockRoom: (on) => command({ action: on ? "lock" : "unlock" }), record: (on) => { if (on) acts.recording.ask(); else acts.recording.stop(); }, roomNotes: acts.app.notes, copyRoomLink: acts.app.copyRoomLink,
    seeLarge: ui.seeLarge, showShared: ui.setSharedShown, nextShared: () => { if (now.nextScreen) acts.voice.seeScreen(now.nextScreen); },

    openChat: ui.showChat, send: acts.chat.send, sendAgain: acts.chat.sendAgain, attach: nothing, loadEarlier: acts.chat.loadEarlier,
    seeDay: acts.bookings.seeDay, markRoom: nothing, book: acts.bookings.book, giveBack: acts.bookings.giveBack, undoGiveBack: acts.bookings.undoGiveBack, addToCalendar: acts.bookings.addToCalendar,

    setView: (view) => { if (view !== "2d" && !now.has3d) ui.tell(["need3d"], { problem: true }); else acts.map.show(view); }, showWholeMap: ui.setWhole, openToys: acts.map.openToys, zoom: acts.map.zoom, backToMe: acts.map.backToMe, turnWithMe: acts.map.stayBehindMe,
    startFurnishing: () => { ui.open(null); acts.app.furnish(); }, furnish: nothing, chooseKind: nothing, findThing: nothing, placeThing: nothing,
    chooseDesk: acts.desks.choose, refreshDesks: acts.desks.refresh, walkToClaimedDesk: id => walk(acts.journeys.toDesk(id)),
    chooseLink: acts.invite.chooseLink, makeLink: acts.invite.makeLink, copyLink: acts.invite.copyLink, refreshLinks: acts.invite.refreshLinks, revokeLink: acts.invite.revokeLink,
    runOffice: (tool) => { ui.open(null); if (tool === "speakToAll") speaking(now.me); else acts.app.run(tool); }, lookAfterSystem: acts.app.lookAfterSystem, leaveOffice: acts.app.leave, otherOffice: acts.app.otherOffice,

    tryDevices: acts.devices.try, chooseDevice: acts.devices.choose, setBehind: (behind) => acts.devices.background(BACKGROUND[behind]), setLessNoise: acts.devices.lessNoise, setMessageSound: acts.devices.messageSound, playSound: acts.devices.playSound,
    account: acts.app.account, openTool: (tool) => { if (tool === "dance") acts.send("dance", { toggle: true }); else acts.app.tool(tool); },

    tryLineAgain: acts.app.rejoin, useHere: acts.app.rejoin, tryVoiceAgain: acts.voice.again, unlockSound: acts.voice.unlock,
    visitInstead: (session) => { acts.meet.clearNotice(); walk(acts.journeys.toPerson(session)); },
    tryDeviceAgain: (which) => { acts.voice.forgetTrouble(); device(which, true); }, helpMic: acts.voice.helpMic,
    answerRecording: (_, yes) => acts.recording.answer(yes), answerKnock: (id, letIn) => command({ action: letIn ? "admit" : "decline", knockId: id }),
    answerCall: (id, answer) => {
      if (!acts.meet.act(id, answer === "go" ? "accept" : "decline")) return;
      if (answer === "go") acts.journeys.reset();
      else if (answer === "write" && now.callers[id]) write(now.callers[id]);
    },
    stopCalling: (id) => { acts.meet.act(id, "cancel"); },
    answerSpeaking: (requestId, accept) => acts.send("spotlight", { action: "respond", requestId, accept }), stopSpeakingToAll: () => acts.send("spotlight", { action: "stop", targetUsername: now.me }), stopHearingSpeech: nothing,
    stopFollower: (followerSessionId) => acts.send("follow-cancel", { followerSessionId }), knock: () => command({ action: "knock" }), stopKnocking: () => command({ action: "cancel-knock" }), takeDesk: acts.desks.take,
    putAway, mapRoom: acts.map.free,
  };

  /** What has an owner is put away there; everything else only in this window. */
  function putAway(step: string): void {
    const [kind, about = "", id = ""] = step.split(" ");
    if (kind === "done") ui.setDone(null);
    else if (kind === "wave") acts.waves.dismiss(about);
    else if (kind === "deviceProblem" || step === "trouble voice") acts.voice.forgetTrouble();
    else if (step === `trouble ${MIC_AFTER_LOSS_ID}`) acts.voice.leaveMicOff();
    else if (kind === "deskGiven" || step === "trouble deskGone") acts.desks.forgetNews();
    else if (step === "trouble walk") acts.journeys.close();
    else if (step === "trouble meet") acts.meet.clearNotice();
    else if (kind === "trouble" && about === "booking") acts.bookings.closeNews(id);
    else ui.putAway(step);
  }
}
