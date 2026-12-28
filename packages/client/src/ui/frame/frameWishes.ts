import type { InviteActions } from "../workspace/officeShareLinks";
import type { DeskChoice } from "../workspace/officeDesks";
import type { RoomsTab } from "./roomEntry";
import type { ReactNode } from "react";
import type { MicrophoneAct } from "../media/microphoneNotice";
import type { ShareAction } from "../media/share/shareView";
import type { PersonState } from "../kit/icons";
import type { Appointment, Behind, Large, PanelName, Span } from "./frameState";
import type { PixelBox } from "./freePart";

/** What the person wants. The frame never does it itself; the state changes when it has really happened. */
export interface FrameWishes extends InviteActions {
  setMic(on: boolean): void; setCamera(on: boolean): void; setShare(on: boolean): void; /** The answer about my own shared screen in the talk. */ ownScreen(act: ShareAction): void; hearOthers(on: boolean): void;
  open(panel: PanelName | null, roomsStart?: RoomsTab): void; setMyState(state: PersonState): void;

  choose(person: string | null): void; walkTo(person: string): void; write(person: string): void; askToCome(person: string): void; wave(person: string): void;
  follow(person: string | null): void; askToSpeakToAll(person: string): void; goToDeskOf(person: string): void; setLoudness(person: string, loudness: number): void;
  /** The map shows where somebody is, however far away. */ showOnMap(person: string): void; /** Both walk to a free meeting room. */ meetInRoom(person: string): void;
  sitDown(): void; standUp(): void; giveDeskBack(): void;
  goToRoom(room: string): void; /** A place in metres that was pressed on a map. */ walkToPlace(place: { readonly x: number; readonly z: number }): void; goToMyDesk(): void; stopWalking(): void;

  gesture(id: string): void; handThing(id: string): void; raiseHand(up: boolean): void; react(emoji: string): void; leaveTalk(): void; /** Back into the talk I stand beside. */ joinTalk(): void;
  allMicsOff(): void; allCamerasOff(): void; /** Of one person in the talk; they can turn it on again. */ turnOff(person: string, what: "microphone" | "camera" | "screen_share"): void; lockRoom(on: boolean): void; record(on: boolean): void; roomNotes(): void;
  /** Without a booking, copy the link for the current room. Return any invitation that needs copying by hand. */
  copyRoomLink(booking?: Appointment): Promise<string | null>;
  /** The faces of the talk in place of the map; null: the map again. */ seeLarge(large: Large | null): void; /** Of everybody in the talk. */ allScreensOff(): void;
  showShared(on: boolean): void; nextShared(): void;

  openChat(chat: string | null): void; send(chat: string, text: string): void; sendAgain(message: string): void; attach(chat: string): void; loadEarlier(chat: string): void;

  seeDay(dayMs: number): void; markRoom(room: string | null): void; book(booking: Span & { room: string; about: string; people: number }): void; giveBack(booking: string): void; undoGiveBack(booking: string): void; addToCalendar(booking: string): void;

  setView(view: "2d" | "3d" | "eyes"): void; showWholeMap(on: boolean): void; openToys(): void; zoom(step: 1 | -1): void; backToMe(): void; turnWithMe(on: boolean): void;
  startFurnishing(): void; furnish(act: "undo" | "redo" | "turn" | "colour" | "oneMore" | "delete" | "save" | "stop"): void; chooseKind(kind: string): void; findThing(words: string): void; placeThing(thing: string): void;

  chooseDesk(id: string): Promise<DeskChoice>; refreshDesks(): void; walkToClaimedDesk(id: string): void;
  runOffice(tool: OfficeTool): void; lookAfterSystem(): void; leaveOffice(): void; otherOffice(): void;
  /** While the part "Sound and camera" is open: the trial picture and the level of the mic. */ tryDevices(on: boolean): void;
  chooseDevice(kind: "camera" | "mic" | "speaker", id: string): void; setBehind(behind: Behind): void; setLessNoise(on: boolean): void; setMessageSound(on: boolean): void; playSound(): void;
  account(tool: AccountTool): void; /** What has its own window and is needed rarely. */ openTool(tool: OtherTool): void;

  tryLineAgain(): void; tryVoiceAgain(): void; /** Somebody finds no way to me, so I go. */ visitInstead(session: string): void; useHere(): void; unlockSound(): void; tryDeviceAgain(device: "mic" | "camera"): void; /** The answer to what is wrong with my mic. */ helpMic(act: MicrophoneAct): void;
  answerRecording(id: string, yes: boolean): void; answerKnock(id: string, letIn: boolean): void; answerCall(id: string, answer: "go" | "write" | "no"): void; stopCalling(id: string): void;
  answerSpeaking(id: string, yes: boolean): void; stopSpeakingToAll(): void; stopHearingSpeech(id: string): void; stopFollower(id: string): void;
  knock(room: string): void; stopKnocking(room: string): void; takeDesk(desk: string): void;
  /** Read, and gone; what is about me stays in "What I missed". */ putAway(step: string): void;
  /** The part of the map that nothing covers, in px of the map; my figure and the chosen colleague belong there. */ mapRoom(box: PixelBox): void;
}
export type OfficeTool = "members" | "desks" | "map" | "name" | "speakToAll" | "delete";
export type OtherTool = "talks" | "moreSettings" | "permissions" | "connection" | "dance";
export type AccountTool = "name" | "password" | "google" | "install" | "signOut" | "figure" | "notes";

/** A wish as data, so that rules can choose one and tests can compare it: ["walkTo", "manee"]. */
export type Wish = { [K in keyof FrameWishes]: [name: K, ...values: Parameters<FrameWishes[K]>] }[keyof FrameWishes];
export function grant(wishes: FrameWishes, [name, ...values]: Wish, fromStep?: string): void {
  // Only "See my desk" acknowledges an assignment. A shortcut or automatic walk may precede the notice.
  if (fromStep === "deskGiven" && name === "goToMyDesk") wishes.putAway(fromStep);
  (wishes[name] as (...values: readonly unknown[]) => void)(...values);
}

/** The moving pictures. The frame says where they stand, their owner draws them. */
export interface FrameViews {
  readonly map: ReactNode;
  /** Speaking to everybody: who asks and who speaks. It has a running line of its own, so it stays whatever opens. */
  readonly speech?: ReactNode;
  /** Arrows for a finger; a phone shows them over the map. */
  readonly walkPad?: ReactNode;
  /** The running camera of a colleague, or of me. */
  camera(person: string): ReactNode;
  /** The picture that is shared now. */
  shared(): ReactNode;
  /** My own shared screen, small. */
  myScreen(): ReactNode;
  /** My camera in the settings, with what stands behind me. Only I see it. */
  trialCamera(): ReactNode;
  wholeMap(): ReactNode;
  /** Low-cost overview geometry and my current position. */
  miniMap(): ReactNode;
  /** A thing of the list for furnishing, small. */
  thing(id: string): ReactNode;
  /** What stands on a thing in the room: a note, a link. */
  thingNote(id: string): ReactNode;
}
