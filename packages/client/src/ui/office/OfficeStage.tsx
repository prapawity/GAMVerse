import { useNotificationHistory, NOTIFICATION_REFRESH_MS } from "./useNotificationHistory";
import { mergeNotifications, messageNotifications, nudgeNotifications } from "./notificationHistory";
import { deskList } from "./freeDesks";
import type { OfficeDesksState } from "../workspace/officeDesks";
import { useMapShortcuts } from "./useMapShortcuts";
import { withTenTeamNames } from "../../tenTeamLabels";
import { useShownSettings } from "../../settings/browserSettings";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { availabilityPolicy, type RoomLayout, type RoomLayoutZone, type UserStatus } from "@gammyverse/shared";
import type { MapLook } from "../../world/controls/mapControls";
import { characterFaceUrl } from "../../assets/characterPortraitPaths";
import type { OfficeConversationsModel } from "../conversations/useOfficeConversations";
import type { ConnectionStatus } from "../connection/connectionBannerView";
import type { ConnectionProblem } from "../connection/officeRejoin";
import { useVoiceWhileLost } from "../connection/voiceWhileLost";
import { OfficeFrame, type Behind } from "../frame";
import type { RoomLinkTarget } from "../meetings/invitationText";
import type { Language } from "../../settings/personSettings";
import { startOfDay } from "../frame/clock";
import { speak, type Said } from "../frame/said";
import type { useJourneys } from "../journeys/useJourneys";
import type { CameraBackgroundMode } from "../media/cameraBackground";
import type { LocalPreviewTile } from "../media/localPreviewTile";
import type { MicrophoneFacts, MicrophoneInUse } from "../media/microphoneCare";
import type { MicrophoneAfterLoss } from "../media/officeVoiceIntent";
import { isCapturing } from "../media/share/shareView";
import type { MyScreen } from "../media/share/useScreenShare";
import type { useRemoteMediaViewer } from "../media/useRemoteMediaViewer";
import { useVoiceNotice } from "../media/useVoiceNotice";
import type { VoiceProblem } from "../media/voiceProblem";
import type { useMeetingRecording } from "../meetings/useMeetingRecording";
import type { ChatMessage, ChatTransport } from "../social/chatTypes";
import type { useOfficeSocial } from "../social/useOfficeSocial";
import { useOfficeChat } from "../social/useOfficeChat";
import type { OnAir } from "../social/onAir";
import type { useWaves } from "../social/useWaves";
import type { SendProblem } from "../social/chatDrafts";
import { useOfficeDirectory } from "../workspace/useOfficeDirectory";
import { useWords } from "../words/useWords";
import { sayer } from "../words/words";
import { OfficePictureProvider } from "../zoneMap/useOfficePicture";
import { MiniMapPicture } from "../zoneMap/MiniMapPicture";
import { ZoneMapPicture } from "../zoneMap/ZoneMapPicture";
import { missedOf } from "./activity";
import { chatsOf } from "./chats";
import { deviceTrouble } from "./englishNews";
import { mattersOf, shownMatters } from "./matters";
import { deliversNothing, ownMicMatter, ownMicNotice } from "./ownMic";
import { shareMatter } from "./ownShare";
import { officeFrameState, whyNoVoice, type OfficeRole, type OfficeSource } from "./officeFrameState";
import { withCampusNames } from "../places/campusNames";
import { shownZones } from "../places/shownZones";
import { destinationPlaceName, walkablePlaces, type WalkablePlace } from "../places/walkablePlaces";
import { officeFrameWishes, type OfficeActs } from "./officeFrameWishes";
import { nameOf, stateOf, type Here, type OfficePerson } from "./people";
import { CameraPicture, MyScreenPicture, PictureShelf, SharedPicture, TrialPicture } from "./pictures";
import { nextScreen, talkFocusSessions, type Screen } from "./talk";
import { storedMessageSound } from "./messageSound";
import { useActivity } from "./useActivity";
import { useDevices } from "./useDevices";
import type { FrameUi } from "./useFrameUi";
import { useFurnishing, type FurnishingNow } from "./useFurnishing";
import { useNow } from "./useNow";
import { useOfficeBookings } from "./useOfficeBookings";

/** People walk on; where they are is looked up again after this time (ms). */
const PLACES_EVERY_MS = 2_000;
const BEHIND = { off: "real", blur: "blurred", image: "picture" } as const satisfies Record<CameraBackgroundMode, Behind>;

type Room = ChatTransport & { readonly sessionId: string };
export interface OfficeStageProps {
  readonly ui: FrameUi;
  readonly endpoint: string;
  readonly office: { readonly id: string; readonly name: string; readonly role: OfficeRole };
  readonly user: { readonly username: string; readonly nickname: string | null; readonly role: string; readonly characterId: string | null };
  /** The map itself. */ readonly map: ReactNode; /** Speaking to everybody: what is asked, and who speaks. */ readonly speech: ReactNode; readonly walkPad: ReactNode;
  /** The map is changed with an editor of its own: only the bar stays. */ readonly editing: boolean;
  readonly furnishing: FurnishingNow | null;
  readonly line: { readonly status: ConnectionStatus; readonly problem: ConnectionProblem | null; readonly nextTryAtMs: number | null; /** null while it is lost. */ readonly room: Room | null; readonly mySession: string | null };
  readonly here: Here;
  /** Where everybody is at this moment. */ readonly playersRef: RefObject<ReadonlyMap<string, OfficePerson & { readonly rotation: number }>>; readonly mySessionRef: RefObject<string | null>;
  readonly myStatus: UserStatus; readonly saveProblem: boolean;
  readonly layout: RoomLayout | null; readonly seats: Readonly<Record<string, number>>;
  /** The room or desk whose sound I am in, as the office says it. */ readonly voiceZoneId: string | null; readonly doorZoneId: string | null;
  readonly desk: { readonly source: OfficeDesksState; readonly myZoneId: string | null; readonly freeZoneId: string | null; readonly news: boolean; readonly problem: boolean };
  readonly conversations: OfficeConversationsModel; readonly journeys: ReturnType<typeof useJourneys>;
  readonly following: { readonly sessionId: string; readonly name: string } | null; readonly followers: readonly { readonly followerSessionId: string; readonly followerName: string }[];
  readonly waves: ReturnType<typeof useWaves>["waves"]; readonly social: ReturnType<typeof useOfficeSocial>; readonly air: OnAir | null;
  readonly recording: ReturnType<typeof useMeetingRecording>; readonly viewer: ReturnType<typeof useRemoteMediaViewer>;
  readonly voice: { readonly connected: boolean; readonly busy: boolean; readonly reconnecting: boolean; readonly problem: VoiceProblem | null; readonly micAfterLoss: MicrophoneAfterLoss | null; /** The office line is lost, and the sound still gets through. */ readonly held: boolean; readonly mic: boolean; readonly micFacts: MicrophoneFacts; micInUse(): MicrophoneInUse | null; readonly camera: boolean; readonly screen: Pick<MyScreen, "view" | "picture">; readonly own: readonly LocalPreviewTile[]; readonly notice: string | null; readonly error: string | null; readonly soundBlocked: boolean; loudnessOf(username: string): number };
  readonly devices: { readonly camera: string; readonly mic: string; readonly speaker: string; readonly background: CameraBackgroundMode; readonly lessNoise: boolean };
  readonly invite: OfficeSource["invite"];
  readonly displayedCameraYawRef: RefObject<number>;
  readonly look: MapLook; readonly throughEyes: boolean; readonly google: boolean; readonly mayInstall: boolean;
  readonly acts: StageActs;
}
/** What this module cannot do itself. */
export type StageActs = Omit<OfficeActs, "chat" | "bookings" | "devices" | "room" | "recording" | "voice" | "app"> & {
  readonly voice: Omit<OfficeActs["voice"], "listen" | "seeScreen">;
  readonly devices: Omit<OfficeActs["devices"], "try" | "messageSound">;
  readonly app: Omit<OfficeActs["app"], "copyRoomLink">;
  copyRoomLink(target: RoomLinkTarget, language: Language): Promise<string | null>;
};
const maySharesScreen = typeof navigator !== "undefined" && Boolean(navigator.mediaDevices?.getDisplayMedia);
const SEND_PROBLEMS = { tooFast: ["chat.tooFast"], readerGone: ["chat.readerGone"], failed: ["media.failed"], lineBroke: ["chat.lineBroke"], noAnswer: ["chat.noAnswer"] } as const satisfies Record<SendProblem, Said>;

/** One office in its frame: brings together what line, tracks and server say, and hands on what the person wants. The rules are in the pure modules beside it. */
export function OfficeStage(props: OfficeStageProps) {
  const { ui, endpoint, office, user, line, here, layout, conversations, journeys, social, recording, viewer, voice, devices, acts, myStatus } = props;
  const { language } = useShownSettings();
  const say = useWords(), me = user.username, lost = line.status !== "connected", quiet = availabilityPolicy(myStatus).suppressInterruptions;
  const nowMs = useNow(lost || !!conversations.conversation?.conversation), [shelf] = useState(() => new PictureShelf()), [day, setDay] = useState(() => startOfDay(Date.now())), dayMs = Math.max(day, startOfDay(nowMs));
  // Another office begins with nothing open and nothing said.
  const { open, showChat, setWhole, setDone } = ui;
  useEffect(() => () => { open(null); showChat(null); setWhole(false); setDone(null); }, [open, showChat, setWhole, setDone]);
  const named = useMemo(() => layout && withTenTeamNames(withCampusNames(layout, say), language), [layout, say, language]), places = useMemo(() => named ? walkablePlaces(named, language) : NO_PLACES, [named, language]);
  const zones = useMemo(() => shownZones(named?.zones ?? NO_ZONES, places, (name) => say("place.tableOf", { name })), [named, places, say]);
  const { desks, loading, error, configVersion, canClaimDesk } = props.desk.source;
  const choosingDesk = ui.panel === "desks";
  const availableDesks = useMemo<OfficeSource["desks"]>(() => choosingDesk
    ? { ...deskList(named, places, { desks, loading, error, configVersion }, say), canClaimDesk } : { state: "loading" },
    [choosingDesk, named, places, desks, loading, error, configVersion, canClaimDesk, say]);
  const [, lookAgain] = useState(0);
  useEffect(() => { const timer = window.setInterval(() => lookAgain((count) => count + 1), PLACES_EVERY_MS); return () => window.clearInterval(timer); }, []);

  const [messageSound, setMessageSound] = useState(() => storedMessageSound.isOn());
  const reading = ui.panel === "chat" ? ui.chat?.id ?? null : null;
  const chat = useOfficeChat({
    room: line.room, endpoint, officeId: office.id, username: me, openThread: reading, sound: messageSound && myStatus !== "do-not-disturb",
    onNearby: (message: ChatMessage) => social.nearbyMessage(message), onProblem: (problem) => ui.tell(SEND_PROBLEMS[problem], { problem: true }),
  });
  const notifications = useNotificationHistory({ endpoint, officeId: office.id, me, room: line.room, waves: props.waves, messages: chat.messages, looking: ui.panel === "activities" || ui.panel === "missed" });
  const bookings = useOfficeBookings({ endpoint, office, username: me, zones, room: line.room, looking: ui.panel === "rooms" || ui.panel === "today", tell: ui.tell });
  const activities = useActivity(endpoint, office.id, ui.panel === "activities" || ui.panel === "missed");
  const members = useOfficeDirectory(endpoint, office.id, line.status).members;
  const tried = useDevices({ looking: ui.panel === "settings", ...devices, store: ui.store, shelf, micOn: voice.micFacts.held, micInUse: voice.micInUse });

  // Where everybody is: the rule of the office for me, their own place for the others.
  const zoneAt = (person: Pick<OfficePerson, "x" | "z">) => smallestZoneAt(zones, person), mine = props.playersRef.current.get(line.mySession ?? "");
  const myZone = zones.find((zone) => zone.id === props.voiceZoneId) ?? (mine ? zoneAt(mine) : null);
  const nameOfUser = (username: string) => { const found = here.find(([, person]) => person.username === username); return found ? nameOf(found[1]) : username; };
  const pictures = new Map(here.map(([, person]) => [person.username, characterFaceUrl(person.characterId)]));
  const readingActivities = ui.panel === "activities" || ui.panel === "missed";
  const notificationNames = readingActivities ? JSON.stringify(here.map(([, person]) => [person.username, nameOf(person)])) : "";
  const notificationPeriod = Math.floor(Date.now() / NOTIFICATION_REFRESH_MS);
  const personalItems = useMemo(() => {
    if (!readingActivities) return [];
    const words = sayer(language), names = new Map<string, string>(JSON.parse(notificationNames));
    return mergeNotifications(messageNotifications([...notifications.messages, ...chat.messages], office.id, me, Date.now(), username => names.get(username) ?? username, words), nudgeNotifications(notifications.nudges, words));
  }, [readingActivities, notificationNames, notificationPeriod, notifications.messages, notifications.nudges, chat.messages, office.id, me, language]);

  const { conversation: snapshot, listening, meetOffers, privateAccess, statusVoice } = conversations, conversation = snapshot?.conversation ?? null, mode = listening.effectiveMode;
  const others = conversation?.members.some((member) => member.username !== me) ?? false, talkKey = conversation && mode === "join" ? conversation.id : null;
  const since = useRef({ key: talkKey, atMs: Date.now() });
  if (since.current.key !== talkKey && !(talkKey === null && voice.held)) since.current = { key: talkKey, atMs: Date.now() };

  const screens = viewer.availableTiles.filter((tile) => tile.source === "screen_share").map((tile): Screen => ({ key: tile.key, username: here.find(([, person]) => person.username.toLocaleLowerCase() === tile.username)?.[1].username ?? tile.username, name: nameOfUser(tile.name) }));
  const seenScreen = viewer.selected?.source === "screen_share" ? viewer.selected.key : null;
  useLayoutEffect(() => {
    const camera = voice.own[0]?.track ?? props.air?.cameraTrack ?? null;
    const cameras = Object.fromEntries(viewer.tiles.filter((tile) => tile.source === "camera").map((tile) => [tile.username, tile.track]));
    shelf.put({ cameras: camera ? { ...cameras, [me.toLocaleLowerCase()]: camera } : cameras, shared: viewer.tiles.find((tile) => tile.key === seenScreen)?.track ?? null, myScreen: voice.screen.picture ?? props.air?.screenTrack ?? null });
  }, [shelf, viewer.tiles, seenScreen, voice.own, voice.screen.picture, props.air, me]);
  const { large } = ui;
  useEffect(() => { viewer.pin(large?.person?.toLocaleLowerCase() ?? null); });
  // A new screen is shown at once, also when I looked at the map during the last one.
  const newest = screens[0]?.key ?? (isCapturing(voice.screen.view) || props.air?.share ? "mine" : null), { setSharedShown } = ui;
  useEffect(() => { setSharedShown(newest !== null && newest !== "mine"); }, [newest, setSharedShown]);

  const door = privateAccess.snapshot?.zoneId === props.doorZoneId ? privateAccess.snapshot : null, lastVoice = voice.error ?? voice.notice, trouble = lastVoice ? deviceTrouble(lastVoice) : null;
  const beside = others && mode !== "join" && statusVoice === "join" ? mode === "listen" ? "listening" : "outside" : null;
  const noVoice = whyNoVoice({ others: others || conversation?.kind === "meeting", statusAllows: statusVoice === "join", joined: mode === "join", connected: voice.connected });
  const voiceWhileLost = useVoiceWhileLost(lost, voice.held);
  const voiceLine = useVoiceNotice({ busy: voice.busy, reconnecting: voice.reconnecting, problem: voice.problem, microphone: voice.micAfterLoss, canTurnOn: noVoice === null, voiceOff: statusVoice === "off" });
  const all = mattersOf({
    mySession: line.mySession ?? "", myState: stateOf(myStatus), soundHeld: voice.soundBlocked, journey: { ...journeys.view, place: destinationPlaceName(journeys.view.destination, places) },
    following: props.following && { person: here.find(([session]) => session === props.following!.sessionId)?.[1].username ?? props.following.sessionId, name: props.following.name }, followers: quiet ? [] : props.followers,
    waves: quiet ? [] : props.waves, offers: meetOffers.offers, offersNowMs: meetOffers.nowMs, meetNotice: meetOffers.notice, meetError: meetOffers.error,
    room: { snapshot: door, name: door ? speakPlace(zones.find((zone) => zone.id === door.zoneId)) : "", error: privateAccess.error }, recording,
    voice: { line: lost ? null : voiceLine, notice: voice.notice, error: voice.error, hearsNothing: statusVoice === "off", ownMic: ownMicMatter(ownMicNotice(voice.micFacts, voice.micAfterLoss !== null), say("sound.unnamed")), ownShare: shareMatter(voice.screen.view, (said) => speak(say, said)) },
    deskNews: { changed: props.desk.news ? props.desk.myZoneId ? "given" : "gone" : null, freeDesk: ui.panel === "desks" ? null : props.desk.freeZoneId, problem: ui.panel !== "desks" && props.desk.problem },
    seat: journeys.seat, seated: Boolean(here.find(([session]) => session === line.mySession)?.[1].sittingPropId), beside, bookings: bookings.news, saveProblem: props.saveProblem,
  });
  const { shown: matters, away } = shownMatters(all, ui.away), { setAway } = ui;
  useEffect(() => { setAway(away); }, [away, setAway]);
  function speakPlace(zone: RoomLayoutZone | undefined): string { return zone ? zone.kind === "private" && zone.ownerUsername ? say("place.deskOf", { name: nameOfUser(zone.ownerUsername) }) : zone.name : ""; }

  const furnishing = useFurnishing(props.furnishing, myZone ? speakPlace(myZone) : office.name, ui.open);
  const source: OfficeSource = {
    ridingHorse: here.find(([session]) => session === line.mySession)?.[1].ridingHorse,
    nowMs, office, me: { username: me, name: user.nickname ?? me, characterId: user.characterId, status: myStatus, maintainer: user.role === "maintainer", google: props.google, mayInstall: props.mayInstall },
    line, here, members: members?.map((member) => member.username) ?? null, zones, places, seats: props.seats, myZone, zoneOf: (person) => zoneAt([...props.playersRef.current.values()].find((one) => one.username === person.username) ?? person),
    myDeskZone: props.desk.myZoneId, following: props.following?.sessionId ?? null, speaking: { now: social.spotlight.usernames, asked: social.spotlightRequests.outgoing.map((request) => request.targetUsername), air: props.air },
    conversation, mode, talkSinceMs: since.current.atMs, locked: door?.locked ?? null, mayLock: Boolean(door?.capabilities.lock || door?.capabilities.unlock),
    recording: recording.state === "recording" || recording.state === "finalizing" ? { name: recording.isRequester ? user.nickname ?? me : recording.requesterName, mine: recording.isRequester } : null,
    voice: { ...voice, screen: voice.screen.view, micUnheard: deliversNothing(voice.micFacts), unsure: voiceWhileLost === "unsure", present: voice.connected ? viewer.present : null, mayShare: maySharesScreen, trouble: trouble ? { [trouble.device]: trouble.why } : {} }, screens, seenScreen,
    reservations: bookings.reservations, bookingBusy: bookings.busy, booked: bookings.done, dayMs, matters, invite: props.invite, desks: availableDesks,
    chats: (people) => chatsOf({ ...chat, me, people, openId: reading, online: !lost, newWhenOpened: ui.chat?.unread ?? 0 }),
    activities: activities.state === "ready" ? { state: "ready", items: missedOf(activities.items, [], me, nameOfUser, (username) => pictures.get(username) ?? null, said => speak(say, said), true) } : activities,
    missed: personalItems.length || notifications.state === "ready" ? { state: "ready", items: personalItems } : { state: notifications.state },
    settings: { ...tried.shown, behind: BEHIND[devices.background], lessNoise: devices.lessNoise, messageSound },
    furnish: furnishing.state, look: props.look, throughEyes: props.throughEyes, loudnessOf: voice.loudnessOf, pictureOf: characterFaceUrl, speak: (said) => speak(say, said),
  };
  // The whole description each time; the store tells only those parts that really say something new.
  useLayoutEffect(() => {
    const frame = officeFrameState(source, props.furnishing ? { ...ui, panel: "furnish" } : ui, ui.store.get());
    ui.mapFocusSessionIdsRef.current = talkFocusSessions(frame.talk, conversation);
    ui.store.put(frame);
  });

  const wishes = { ...officeFrameWishes({
    me, here, zones, places, seat: journeys.seat, meetNotice: meetOffers.notice, callers: Object.fromEntries(meetOffers.offers.map((offer) => [offer.id, offer.from.username])), speaking: social.spotlight.usernames, asked: social.spotlightRequests.outgoing,
    noVoice, onAir: props.air !== null, has3d: props.look.has3d, nextScreen: nextScreen(screens, seenScreen),
  }, ui, {
    ...acts, room: privateAccess, chat, recording: { ask: recording.requestRecording, stop: recording.stopRecording, answer: recording.respondToConsent },
    voice: { ...acts.voice, listen: listening.setMode, seeScreen: viewer.open },
    bookings: { seeDay: (next) => { setDay(next); void bookings.load(); }, book: (booking) => void bookings.book(booking), giveBack: (id) => void bookings.giveBack(id), undoGiveBack: (id) => void bookings.undoGiveBack(id), addToCalendar: bookings.addToCalendar, closeNews: (id) => void bookings.closeNews(id) },
    devices: { ...acts.devices, try: tried.tryDevices, messageSound: (on) => { storedMessageSound.set(on); setMessageSound(on); if (!on) ui.tell(["sound.off"]); } },
    app: { ...acts.app, copyRoomLink: (booking) => acts.copyRoomLink({ booking, here: myZone?.id }, language) },
  }), ...furnishing.wishes };
  const goHome = useMapShortcuts({store:ui.store,wishes,tell:ui.tell,available:line.status === "connected" && !props.editing && !props.furnishing});
  const views = useMemo(() => ({
    camera: (person: string) => <CameraPicture shelf={shelf} person={person.toLocaleLowerCase()} mirrored={person === me} />, shared: () => <SharedPicture shelf={shelf} />, myScreen: () => <MyScreenPicture shelf={shelf} />, trialCamera: () => <TrialPicture shelf={shelf} />,
  }), [shelf, me]);
  return <OfficePictureProvider layout={layout}><OfficeFrame store={ui.store} wishes={{...wishes,goToMyDesk:goHome}} drafts={chat.drafts} editing={props.editing}
    views={{ ...views, ...furnishing.views, map: props.map, speech: props.speech, walkPad: props.walkPad, miniMap: () => <MiniMapPicture layout={named} playersRef={props.playersRef} localSessionIdRef={props.mySessionRef} cameraYawRef={props.look.view === "3d" ? props.displayedCameraYawRef : undefined} destination={journeys.view.destination} />, wholeMap: () => <ZoneMapPicture layout={named} playersRef={props.playersRef} localSessionIdRef={props.mySessionRef} destination={journeys.view.destination} onWalkTo={wishes.walkToPlace} /> }} /></OfficePictureProvider>;
}
const NO_ZONES: readonly RoomLayoutZone[] = [], NO_PLACES: readonly WalkablePlace[] = [];
/** Rooms lie inside of larger places; the smaller one says more. */
function smallestZoneAt(zones: readonly RoomLayoutZone[], { x, z }: { readonly x: number; readonly z: number }): RoomLayoutZone | null {
  let found: RoomLayoutZone | null = null;
  for (const zone of zones) if (Math.abs(x - zone.x) <= zone.width / 2 && Math.abs(z - zone.z) <= zone.depth / 2 && (!found || zone.width * zone.depth < found.width * found.depth)) found = zone;
  return found;
}
