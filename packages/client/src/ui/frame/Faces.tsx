import { IconButton } from "../kit/IconButton";
import { readHudPreference, saveHudPreference } from "./hudPreference";
import "./videoTray.css";
import { memo, useLayoutEffect, useRef, useState } from "react";
import { useWords } from "../words/useWords";
import { Button, CameraTile, type TileVoice } from "../kit";
import { anyCamera, faceGrid, largeFace, shownFaces, type FaceGrid } from "./facePlaces";
import { facesWidth, type FacesPlace } from "./frameRoom";
import { useFrame, useRoom, useViews, useWishes } from "./frameContext";
import type { FrameState, TalkPerson } from "./frameState";
import { STACK_CONTROLS_BELOW_PX, stripCapacity } from "./facePlaces";
import { useParticipantPage } from "./useParticipantPage";

type FaceSize = "usual" | "large" | "small";
const PHONE_SMALL_FACES = 5;
const voiceOf = (person: Pick<TalkPerson, "talking" | "handUp" | "mic">): TileVoice => person.talking ? "talking" : person.handUp ? "handUp" : person.mic ? "micOn" : "micOff";

/** One colleague. Only this one is drawn when they speak, raise a hand or switch something. */
export const PersonFace = memo(function PersonFace({ id, size = "usual" }: { id: string; size?: FaceSize }) {
  const views = useViews(), { wide } = useRoom(), person = useFrame((state) => state.talk?.people.find((one) => one.id === id)), lost = useFrame((state) => state.line.state === "lost");
  if (!person) return null;
  const voice = voiceOf(person);
  return <div className={`f-face is-${size} is-${voice}`}><CameraTile brief={size === "small" || (size === "usual" && !wide)} name={person.name} voice={voice} lineLost={lost || person.lineLost} notListening={person.notListening} face={person.picture}>{person.camera ? views.camera(id) : undefined}</CameraTile><FacePress id={id} name={person.name} /></div>;
});

/** A press on a face shows it large, and a press on the large one shows everybody. The visible buttons for it stand below the faces and in "In the talk". */
function FacePress({ id, name }: { id: string; name: string }) {
  const say = useWords(), wishes = useWishes(), alone = useFrame((state) => state.large?.person === id);
  // Whoever furnishes needs the map.
  return useFrame((state) => state.furnish !== null) ? null : <button type="button" className="f-face-press" aria-label={alone ? say("faces.everybody") : say("faces.largeOf", { name })} onClick={() => wishes.seeLarge({ person: alone ? null : id })} />;
}

export function MyFace({ size = "usual" }: { size?: FaceSize }) {
  const say = useWords(), views = useViews(), { wide } = useRoom(), id = useFrame((state) => state.me.id), picture = useFrame((state) => state.me.picture), lost = useFrame((state) => state.line.state === "lost");
  const mic = useFrame((state) => state.mic.state === "on"), camera = useFrame((state) => state.camera.state === "on" || state.camera.state === "lost"), handUp = useFrame((state) => state.talk?.myHandUp ?? false);
  const voice = voiceOf({ talking: false, handUp, mic });
  return <div className={`f-face is-${size} is-${voice}`}><CameraTile name={say(size === "small" || camera || !wide ? "tile.me" : "tile.meCameraOff")} voice={voice} lineLost={lost} face={picture}>{camera ? views.camera(id) : undefined}</CameraTile><FacePress id={id} name={say("tile.me")} /></div>;
}

export function useShownFaces(places: number): readonly string[] {
  const shown = useRef<readonly string[]>([]);
  return useFrame((state) => (shown.current = shownFaces(state.talk?.people ?? [], places, shown.current)));
}

const mayBeLarge = (state: FrameState): boolean => state.furnish === null && anyCamera(state);

export function SeeLarge({ wide = false }: { wide?: boolean }) {
  const say = useWords(), wishes = useWishes(), on = useFrame((state) => state.large !== null);
  return <Button wide={wide} icon={on ? "map" : "closer"} word={say(on ? "shared.seeMap" : "faces.large")} onPress={() => wishes.seeLarge(on ? null : { person: null })} />;
}

/** Map sessions keep their place with or without video. */
export function Faces({ place, showNames = true }: { place: Exclude<FacesPlace, "none">; showNames?: boolean }) {
  const [mini, setMini] = useState(() => readHudPreference("miniVideo"));
  const toggle = () => { setMini(!mini); saveHudPreference("miniVideo", !mini); };
  if (place === "strip") return <SessionStrip mini={mini} toggle={toggle} showNames={showNames} />;
  return place === "top" ? <PhoneFaces mini={mini} toggle={toggle} /> : <SideFaces look={place} mini={mini} toggle={toggle} />;
}

function SessionStrip({ mini, toggle, showNames }: Tray & { showNames: boolean }) {
  const say = useWords(), wishes = useWishes(), { phone } = useRoom();
  const host = useRef<HTMLDivElement>(null), [width, setWidth] = useState(0);
  const count = useFrame(state => state.talk?.people.length ?? 0);
  const open = useFrame(state => state.open === "talk");
  const disconnected = useFrame(state => state.line.state === "lost" || state.line.state === "elsewhere");
  useLayoutEffect(() => {
    const box = host.current!, update = () => setWidth(box.clientWidth);
    const observer = new ResizeObserver(update);
    observer.observe(box);
    update();
    return () => observer.disconnect();
  }, []);
  const capacity = stripCapacity(width, phone, mini, count);
  const { shown, back, next, label, paged } = useParticipantPage(capacity);
  const stacked = width < STACK_CONTROLS_BELOW_PX;
  const canExpand = useFrame(state => state.furnish === null);
  const classes = ["f-session-strip", mini && "is-mini", !showNames && "is-anonymous", stacked && "is-stacked"].filter(Boolean).join(" ");
  return <div ref={host} className="f-session-space">
    <aside data-covers-map className={classes} aria-label={say("talk.inIt")}>
      {!stacked && back}
      <div className="f-session-tiles" style={{ gridTemplateColumns: `repeat(${(paged ? capacity : shown.length) + 1}, minmax(0, 1fr))` }}>
        {shown.map(id => <PersonFace key={id} id={id} size="small" />)}
        <MyFace size="small" />
      </div>
      <div className="f-session-actions">
        {stacked && back}
        {!stacked && next}
        {!disconnected && <IconButton icon="inTalk" word={say("talk.count", { count: count + 1 })} onPress={() => wishes.open(open ? null : "talk")} />}
        {canExpand && <IconButton icon="fullScreen" word={say("faces.large")} onPress={() => wishes.seeLarge({ person: null })} />}
        <TrayToggle mini={mini} toggle={toggle} />
        {stacked && next}
        {label}
      </div>
    </aside>
  </div>;
}

type Tray = { mini: boolean; toggle(): void };

function TrayToggle({ mini, toggle }: Tray) {
  const say = useWords();
  return <IconButton icon={mini ? "closer" : "minimize"} word={say(mini ? "faces.restore" : "faces.minimize")} onPress={toggle} />;
}

function SideFaces({ look, mini, toggle }: Tray & { look: "slim" | "wide" }) {
  const say = useWords(), tray = useRef<HTMLElement>(null), count = useFrame((state) => (state.talk?.people.length ?? 0) + 1), [grid, setGrid] = useState<FaceGrid>({ columns: 1, places: 1 }), picture = useFrame(mayBeLarge);
  useLayoutEffect(() => {
    const box = tray.current!, measure = () => {
      const style = getComputedStyle(box), rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize), room = box.clientHeight - Number.parseFloat(style.paddingTop) - Number.parseFloat(style.paddingBottom);
      const next = faceGrid(room, rem, look, count, picture);
      setGrid((now) => now.columns === next.columns && now.places === next.places ? now : next);
    };
    const watch = new ResizeObserver(measure);
    watch.observe(box);
    measure();
    return () => watch.disconnect();
  }, [look, count, picture]);
  const shown = useShownFaces(mini ? Math.min(2, grid.places - 1) : grid.places - 1);
  return <aside ref={tray} className={`f-faces is-${look} k-area${mini ? " is-mini" : ""}`} aria-label={say("talk.inIt")} style={{ width: mini ? undefined : facesWidth(look, window.innerWidth) }}>
    <div className="f-faces-grid" style={{ gridTemplateColumns: `repeat(${mini ? 1 : grid.columns}, minmax(0, 1fr))` }}>{shown.map((id) => <PersonFace key={id} id={id} />)}<MyFace /></div>
    <div className="f-tray-actions">
      <TrayToggle mini={mini} toggle={toggle} />
      <TrayMore count={count - 1 - shown.length} />
      {picture && <TrayEnlarge />}
    </div>
  </aside>;
}

/** The speaker large and the others small; only small ones when a shared screen or the lost line needs the room. */
function TrayMore({ count }: { count: number }) {
  const say = useWords(), wishes = useWishes();
  return count > 0 ? <button type="button" className="k-tool-button" aria-label={say("talk.morePeople", { count })} onClick={() => wishes.open("talk")}>+{count}</button> : null;
}

function TrayEnlarge() {
  const say = useWords(), wishes = useWishes(), on = useFrame(state => state.large !== null);
  return <IconButton icon={on ? "map" : "closer"} word={say(on ? "shared.seeMap" : "faces.large")} onPress={() => wishes.seeLarge(on ? null : { person: null })} />;
}

function PhoneFaces({ mini, toggle }: Tray) {
  const say = useWords(), low = useFrame((state) => state.shared !== null || state.large !== null || state.line.state === "lost"), all = useFrame((state) => state.talk?.people.length ?? 0), last = useRef<string | null>(null);
  const large = useFrame((state) => (last.current = largeFace(state.talk?.people ?? [], last.current)));
  // My own face takes one place, and the button "3 more" another when not everybody fits.
  const compact = mini || low, rest = all - (compact ? 0 : 1), small = Math.min(rest, PHONE_SMALL_FACES - 3), before = useRef<readonly string[]>([]);
  const others = useFrame((state) => (before.current = shownFaces((state.talk?.people ?? []).filter((person) => compact || person.id !== large), small, before.current))), more = rest - others.length;
  return <aside className="f-phone-faces k-area" aria-label={say("talk.inIt")}>
    {!compact && large && <PersonFace id={large} size="large" />}
    <div className="f-phone-row">{others.map((id) => <PersonFace key={id} id={id} size="small" />)}<MyFace size="small" /><TrayMore count={more} />{!low && <TrayToggle mini={mini} toggle={toggle} />}</div>
  </aside>;
}
