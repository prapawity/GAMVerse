import { ActivitiesPanel } from "./ActivitiesPanel";
import { OfficeTooltips } from "./OfficeTooltips";
import { DeskPanel } from "./DeskPanel";
import "./pairedTools.css";
import "./officeSidebar.css";
import { useCompactComposerViewport } from "./useCompactComposerViewport";
import { SceneNoticeTarget } from "../../world/controls/sceneNotice";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useShownSettings } from "../../settings/browserSettings";
import { useWords } from "../words/useWords";
import { ChatPanel } from "./ChatPanel";
import { anyCamera, hasShare } from "./facePlaces";
import { Faces } from "./Faces";
import { FrameProvider, RoomProvider, useFrame, useWishes, type Drafts } from "./frameContext";
import { facesPlace, frameRoom, roomForDock, isShortPhoneLandscape, hasCompactPhoneTools, type FrameRoom } from "./frameRoom";
import type { PanelName } from "./frameState";
import { StepsProvider, useCardStep } from "./frameSteps";
import type { FrameStore } from "./frameStore";
import type { FrameViews, FrameWishes } from "./frameWishes";
import { freePart, type PixelBox } from "./freePart";
import { FurnishLow, FurnishPanel, FurnishTools } from "./FurnishPanel";
import { readHudPreference, saveHudPreference } from "./hudPreference";
import { LargeFaces } from "./LargeFaces";
import { MapDock } from "./mapDock";
import { SharedOnMap, WholeMap } from "./MapParts";
import { MenuPanel } from "./MenuPanel";
import { OfficeBar, ReturnActions } from "./OfficeBar";
import { OfficePopover, isPopup } from "./OfficePopover";
import { ProfileButton, ProfilePanel } from "./ProfilePanel";
import { OfficeRail, PhoneTop } from "./OfficeRail";
import { PanelGuard } from "./PanelGuard";
import { PeoplePanel } from "./PeoplePanel";
import { RoomsPanel } from "./RoomsPanel";
import { SettingsPanel } from "./SettingsPanel";
import { SharedStage } from "./SharedStage";
import { HelpPanel, InvitePanel, LeaveQuestion, MePanel, ReactPanel, RunPanel, TalkPanel } from "./SmallPanels";
import { DoneLine, StepCard } from "./StepCard";

interface OfficeFrameProps { initialWalkPad?: boolean; store: FrameStore; wishes: FrameWishes; views: FrameViews; /** Where unsent messages are kept; without it they last as long as the frame. */ drafts?: Drafts; /** Somebody builds with an editor of its own: map, bar, what waits for an answer and the panels of the bar stay, the rest makes room. */ editing?: boolean }

/**
 * The frame of the office: rail and bar, the map between them, one panel beside the rail and the conversation strip at the top.
 * It shows what the store says and asks for what the person wants. The map fills the whole middle and lies below panel and faces, so
 * it never changes its size when something opens; the wish mapRoom says which part of it can be seen.
 */
export function OfficeFrame({ store, wishes, views, drafts, initialWalkPad, editing = false }: OfficeFrameProps) {
  const { map, walkPad, speech, ...others } = views, room = useWindowRoom();
  return <FrameProvider store={store} wishes={wishes} views={others} drafts={drafts}><RoomProvider value={room}><StepsProvider store={store} phone={room.phone} editing={editing}><FrameLayout initialWalkPad={initialWalkPad} room={room} map={map} walkPad={walkPad} speech={speech} editing={editing} /></StepsProvider></RoomProvider></FrameProvider>;
}

function useWindowRoom(): FrameRoom {
  const { letters } = useShownSettings(), [size, setSize] = useState(() => ({ width: window.innerWidth, height: window.innerHeight }));
  useEffect(() => {
    // After a phone rotates, only the visual viewport may report the final window size.
    const viewport = window.visualViewport;
    const look = () => {
      const width = window.innerWidth, height = window.innerHeight;
      setSize(old => old.width === width && old.height === height ? old : { width, height });
    };
    look();
    window.addEventListener("resize", look);
    viewport?.addEventListener("resize", look);
    return () => {
      window.removeEventListener("resize", look);
      viewport?.removeEventListener("resize", look);
    };
  }, []);
  return useMemo(() => frameRoom(size.width, size.height, letters), [size, letters]);
}

const PANELS: Readonly<Record<Exclude<PanelName, "leave" | "furnish" | "talk">, () => ReactNode>> = {
  today: () => <RoomsPanel />, people: () => <PeoplePanel />, chat: () => <ChatPanel />, rooms: () => <RoomsPanel />, menu: () => <MenuPanel />, me: () => <MePanel />, react: () => <ReactPanel />,
  profile: () => <ProfilePanel />, settings: () => <SettingsPanel />, desks: () => <DeskPanel />, invite: () => <InvitePanel />, run: () => <RunPanel />, activities: () => <ActivitiesPanel />, missed: () => <ActivitiesPanel />, help: () => <HelpPanel />,
};
const WIDE_PANELS: ReadonlySet<PanelName> = new Set(["settings", "rooms", "today"]);

function FrameLayout({ room, map, walkPad, speech, editing, initialWalkPad }: { initialWalkPad?: boolean; room: FrameRoom; map: ReactNode; walkPad: ReactNode; speech: ReactNode; editing: boolean }) {
  const say = useWords(), { letters } = useShownSettings(), frame = useRef<HTMLDivElement>(null), stage = useRef<HTMLElement>(null);
  const numberedTeams = useFrame(state => state.places.some(place => place.teamNumber !== undefined)), mapTool = useFrame(state => state.map.whole || state.open === "rooms" || state.open === "today" || (room.phone && room.low && state.open === "menu") || (numberedTeams && state.open === "react" && isShortPhoneLandscape(room, window.innerWidth, window.innerHeight)));
  useCompactComposerViewport(frame, numberedTeams && room.phone && room.tight);
  const open = useFrame((state) => state.open), inTalk = useFrame((state) => state.talk !== null), offline = useFrame((state) => state.line.state === "lost" || state.line.state === "elsewhere"), furnish = useFrame((state) => state.furnish);
  const whole = useFrame((state) => state.map.whole), large = useFrame((state) => state.large) !== null && !editing && !furnish, everybody = useFrame((state) => state.large?.person === null), document = useFrame((state) => state.shared?.shown ?? false) && !large && !editing, asks = useCardStep() !== null;
  const anyPicture = useFrame(anyCamera), peers = useFrame(state => state.talk?.people.length ?? 0), shared = useFrame(hasShare), filled = document || large, [full, setFull] = useFullScreen(frame, filled);
  const [talkList, setTalkList] = useState(() => readHudPreference("talkList"));
  const showNames = (on: boolean) => { setTalkList(on); saveHudPreference("talkList", on); };
  const [arrows, setArrows] = useState(() => initialWalkPad ?? readHudPreference("walkPad"));
  const showArrows = (on: boolean) => { setArrows(on); saveHudPreference("walkPad", on); };
  const [sceneNotice, setSceneNotice] = useState<HTMLDivElement | null>(null);
  const [choosing, setChoosing] = useState(true), inHand = furnish ? furnish.placing ?? furnish.picked?.name ?? null : null;
  useEffect(() => { setChoosing(inHand === null); }, [inHand]);
  const onMap = room.phone && furnish !== null && !choosing;
  const panel: ReactNode = onMap ? null : furnish ? <FurnishPanel furnish={furnish} />
    : open === "talk" ? <TalkPanel showNames={talkList} onShowNames={showNames} />
    : open && open !== "leave" && open !== "furnish" ? PANELS[open]() : null;
  const popup = !furnish && isPopup(open) ? open : null;
  const sidebar = open === "today" ? "rooms" : open === "missed" ? "activities" : open;
  const personal = !furnish && open === "settings";
  const panelWidth = !panel || popup ? null : open && WIDE_PANELS.has(open) ? "wide" : "usual";
  const wishes = useWishes(), closePanel = () => { if (furnish) wishes.furnish("stop"); else wishes.open(null); };
  const place = full || editing || whole || (large && everybody) ? "none" : facesPlace(window.innerWidth, letters, room, { inTalk, anyPicture, peers, shared, document: filled, panel: panelWidth });
  // Where there is little room a question comes first, and the sentence that something is done follows it; both would cover my figure.
  const statusSaved = useFrame(state => state.done?.text[0] === "done.state");
  const showsDone = !asks || (!room.low && (!room.phone || statusSaved));
  const dock = !personal && !popup && !editing && !filled && !whole && !furnish && !offline && open !== "leave" && roomForDock(window.innerWidth, letters, panelWidth, place, asks);
  const pad = dock && room.phone && arrows ? walkPad : null;
  // Panels can take the whole stage on a phone or short screen.
  const returnsInBar = room.phone || room.low || editing;
  useMapRoom(stage, `${open} ${place} ${dock} ${Boolean(pad)} ${asks} ${onMap} ${filled} ${whole} ${Boolean(furnish?.picked)} ${editing}`);
  return <div ref={frame} data-compact-phone={hasCompactPhoneTools(room, window.innerWidth, window.innerHeight) || undefined} data-short-phone={isShortPhoneLandscape(room, window.innerWidth, window.innerHeight) || undefined} data-menu-open={open === "menu" || undefined} data-numbered-teams={numberedTeams || undefined} data-map-tool={mapTool || undefined} className={`f-frame${room.phone ? " is-phone" : ""}${full ? " is-full" : ""}${room.low ? " is-low" : ""}${room.short ? " is-short" : ""}${room.tight ? " is-tight" : ""}${(panel && !popup) || open === "leave" ? " has-panel" : ""}${furnish ? " is-furnishing" : ""}${editing ? " is-editing" : ""}`}>
    <OfficeTooltips frame={frame} />
    {!full && !editing && (!room.phone ? <OfficeRail /> : (personal || popup === "profile" || popup === "menu" || (numberedTeams && hasCompactPhoneTools(room, window.innerWidth, window.innerHeight)) || !((room.tight || (room.low && open === "react")) && panel)) && <PhoneTop />)}
    <main ref={stage} className="f-stage">
      <div className={`f-map${offline ? " is-offline" : ""}`} inert={!editing && (filled || whole || (room.phone && panel !== null))}><SceneNoticeTarget.Provider value={sceneNotice}>{map}</SceneNoticeTarget.Provider></div>
      <div className="f-nav-cover" aria-hidden="true" />
      <div className="f-dock-cover" aria-hidden="true" />
      <div className="f-over">
        {!room.phone && !full && !editing && !furnish && <ProfileButton />}
        {popup ? <OfficePopover name={popup}><PanelGuard key={popup} onClose={closePanel}>{panel}</PanelGuard></OfficePopover> : panel && <div data-sidebar={!furnish && (sidebar === "people" || sidebar === "chat" || sidebar === "rooms" || sidebar === "activities") ? sidebar : undefined} className={personal ? "f-panel f-personal" : "f-panel"} data-covers-map={!personal || undefined}><PanelGuard key={furnish ? "furnish" : sidebar} onClose={closePanel}>{panel}</PanelGuard></div>}
        <div className="f-free">
          {editing ? null : whole ? <WholeMap /> : large ? <LargeFaces full={full} onFull={setFull} /> : document && !offline ? <SharedStage full={full} onFull={setFull} /> : <>{furnish && !room.phone && <FurnishTools furnish={furnish} />}<SharedOnMap /></>}
        </div>
        <div className="f-low">
          {showsDone && <DoneLine />}
          {!returnsInBar && <ReturnActions />}
          {open === "leave" ? <LeaveQuestion /> : onMap ? <FurnishLow furnish={furnish} onChooseMore={() => setChoosing(true)} /> : <><StepCard />{dock && <MapDock arrows={arrows} onShowArrows={showArrows} />}{pad}</>}
        </div>
        {place !== "none" && <div className={`f-faces-place${place === "strip" ? " is-strip" : ""}`} data-covers-map={place !== "strip" || undefined}><Faces place={place} showNames={talkList} /></div>}
        <div key="speech" className={`f-speech${filled ? " is-below-head" : ""}`} data-covers-map>{speech}</div>
      </div>
    </main>
    <div className="f-bar" aria-label={say("bar.name")}><div ref={setSceneNotice} />{returnsInBar && <ReturnActions />}<OfficeBar strip={place === "strip"} /></div>
  </div>;
}

/** Full screen of the whole frame, so that mic, camera and share stay. Where a phone does not allow it, the document at least fills the window. */
function useFullScreen(frame: React.RefObject<HTMLDivElement | null>, filled: boolean): readonly [boolean, (on: boolean) => void] {
  const [full, setFull] = useState(false);
  const leave = () => { if (window.document.fullscreenElement) void window.document.exitFullscreen().catch(() => undefined); };
  useEffect(() => {
    const look = () => { if (!window.document.fullscreenElement) setFull(false); };
    window.document.addEventListener("fullscreenchange", look);
    return () => window.document.removeEventListener("fullscreenchange", look);
  }, []);
  useEffect(() => { if (!filled) { setFull(false); leave(); } }, [filled]);
  return [full && filled, (on) => { setFull(on); if (on) void frame.current?.requestFullscreen?.().catch(() => undefined); else leave(); }];
}

// Transient confirmations and vehicle hints come from outside the frame's controls.
const MAP_COVERS = ".f-nav-cover, .f-dock-cover, [data-covers-map], .f-low > .k-confirmation, .f-map > .world-vehicle-hint";

/** Tells the owner of the map which part of it is free, whenever something opens, closes or changes its size. */
function useMapRoom(stage: React.RefObject<HTMLElement | null>, layout: string): void {
  const wishes = useWishes(), told = useRef("");
  useLayoutEffect(() => {
    const box = stage.current!, tell = () => {
      const origin = box.getBoundingClientRect(), inMap = (element: Element): PixelBox => { const place = element.getBoundingClientRect(); return { left: place.left - origin.left, top: place.top - origin.top, right: place.right - origin.left, bottom: place.bottom - origin.top }; };
      const covers = [...box.querySelectorAll(MAP_COVERS)].filter(part => getComputedStyle(part).visibility === "visible").map(inMap);
      const free = freePart(inMap(box), covers), now = Object.values(free).map(Math.round).join(" ");
      if (now === told.current) return;
      told.current = now;
      wishes.mapRoom(free);
    };
    const watch = new ResizeObserver(tell);
    const observe = () => {
      watch.disconnect();
      for (const part of [box, ...box.querySelectorAll(MAP_COVERS)]) watch.observe(part);
      tell();
    };
    // The world and the confirmation line can add their own covers. Do not watch
    // the contents of the map, the chat or the video tiles as they update.
    const changes = new MutationObserver(observe);
    for (const layer of box.querySelectorAll(".f-map, .f-free, .f-low")) changes.observe(layer, { childList: true });
    observe();
    return () => { changes.disconnect(); watch.disconnect(); };
  }, [stage, wishes, layout]);
}
