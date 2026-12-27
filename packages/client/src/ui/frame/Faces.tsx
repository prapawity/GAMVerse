import { memo, useLayoutEffect, useRef, useState } from "react";
import { useWords } from "../words/useWords";
import { Button, CameraTile, type TileVoice } from "../kit";
import { anyCamera, faceGrid, largeFace, shownFaces, type FaceGrid } from "./facePlaces";
import { facesWidth, type FacesPlace } from "./frameRoom";
import { useFrame, useRoom, useViews, useWishes } from "./frameContext";
import type { FrameState, TalkPerson } from "./frameState";
import { MorePeople, TalkList } from "./TalkList";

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
  return <div className={`f-face is-${size} is-${voice}`}><CameraTile name={say(camera || !wide ? "tile.me" : "tile.meCameraOff")} voice={voice} lineLost={lost} face={picture}>{camera ? views.camera(id) : undefined}</CameraTile><FacePress id={id} name={say("tile.me")} /></div>;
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

/** Without a picture only the names of colleagues stand on the map. */
export function Faces({ place, showNames = true }: { place: Exclude<FacesPlace, "none">; showNames?: boolean }) {
  if (place === "list") return <TalkList />;
  if (place === "preview") return <SelfPreview showNames={showNames} />;
  return place === "top" ? <PhoneFaces /> : <SideFaces look={place} />;
}

/** A local picture does not turn colleagues without cameras into large tiles. */
function SelfPreview({ showNames }: { showNames: boolean }) {
  const { phone } = useRoom();
  return <div className="f-self-preview" style={{ width: facesWidth("preview", window.innerWidth) }}>
    {showNames && !phone && <TalkList />}
    <MyFace />
  </div>;
}

function SideFaces({ look }: { look: "slim" | "wide" }) {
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
  const shown = useShownFaces(grid.places - 1);
  return <aside ref={tray} className={`f-faces is-${look} k-area`} aria-label={say("talk.inIt")} style={{ width: facesWidth(look, window.innerWidth) }}>
    <div className="f-faces-grid" style={{ gridTemplateColumns: `repeat(${grid.columns}, minmax(0, 1fr))` }}>{shown.map((id) => <PersonFace key={id} id={id} />)}<MyFace /></div>
    {(picture || count - 1 > shown.length) && <div className="f-faces-foot"><MorePeople count={count - 1 - shown.length} />{picture && <SeeLarge />}</div>}
  </aside>;
}

/** The speaker large and the others small; only small ones when a shared screen or the lost line needs the room. */
function PhoneFaces() {
  const say = useWords(), low = useFrame((state) => state.shared !== null || state.large !== null || state.line.state === "lost"), all = useFrame((state) => state.talk?.people.length ?? 0), last = useRef<string | null>(null);
  const large = useFrame((state) => (last.current = largeFace(state.talk?.people ?? [], last.current)));
  // My own face takes one place, and the button "3 more" another when not everybody fits.
  const rest = all - (low ? 0 : 1), small = rest < PHONE_SMALL_FACES ? rest : PHONE_SMALL_FACES - 2, before = useRef<readonly string[]>([]);
  const others = useFrame((state) => (before.current = shownFaces((state.talk?.people ?? []).filter((person) => low || person.id !== large), small, before.current))), more = rest - others.length;
  return <aside className="f-phone-faces k-area" aria-label={say("talk.inIt")}>
    {!low && large && <PersonFace id={large} size="large" />}
    <div className="f-phone-row">{others.map((id) => <PersonFace key={id} id={id} size="small" />)}<MyFace size="small" /><MorePeople count={more} /></div>
  </aside>;
}
