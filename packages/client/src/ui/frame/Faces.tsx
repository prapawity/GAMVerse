import { memo, useLayoutEffect, useRef, useState } from "react";
import { useWords } from "../words/useWords";
import { Button, CameraTile, type TileVoice } from "../kit";
import { faceGrid, largeFace, shownFaces, type FaceGrid } from "./facePlaces";
import { facesWidth, type FacesPlace } from "./frameRoom";
import { useFrame, useRoom, useViews, useWishes } from "./frameContext";
import type { TalkPerson } from "./frameState";

type FaceSize = "usual" | "large" | "small";
const PHONE_SMALL_FACES = 5;
const voiceOf = (person: Pick<TalkPerson, "talking" | "handUp" | "mic">): TileVoice => person.talking ? "talking" : person.handUp ? "handUp" : person.mic ? "micOn" : "micOff";

/** One colleague. Only this one is drawn when they speak, raise a hand or switch something. */
const PersonFace = memo(function PersonFace({ id, size = "usual" }: { id: string; size?: FaceSize }) {
  const views = useViews(), { wide } = useRoom(), person = useFrame((state) => state.talk?.people.find((one) => one.id === id)), lost = useFrame((state) => state.line.state === "lost");
  if (!person) return null;
  const voice = voiceOf(person);
  return <div className={`f-face is-${size} is-${voice}`}><CameraTile brief={size === "small" || (size === "usual" && !wide)} name={person.name} voice={voice} lineLost={lost || person.lineLost} face={person.picture}>{person.camera ? views.camera(id) : undefined}</CameraTile></div>;
});

function MyFace({ size = "usual" }: { size?: FaceSize }) {
  const say = useWords(), views = useViews(), { wide } = useRoom(), id = useFrame((state) => state.me.id), picture = useFrame((state) => state.me.picture), lost = useFrame((state) => state.line.state === "lost");
  const mic = useFrame((state) => state.mic.state === "on"), camera = useFrame((state) => state.camera.state === "on" || state.camera.state === "lost"), handUp = useFrame((state) => state.talk?.myHandUp ?? false);
  const voice = voiceOf({ talking: false, handUp, mic });
  return <div className={`f-face is-${size} is-${voice}`}><CameraTile name={say(camera || !wide ? "tile.me" : "tile.meCameraOff")} voice={voice} lineLost={lost} face={picture}>{camera ? views.camera(id) : undefined}</CameraTile></div>;
}

function useShownFaces(places: number): readonly string[] {
  const shown = useRef<readonly string[]>([]);
  return useFrame((state) => (shown.current = shownFaces(state.talk?.people ?? [], places, shown.current)));
}

function MoreFaces({ count }: { count: number }) {
  const say = useWords(), wishes = useWishes();
  return count > 0 ? <Button icon="people" word={say("talk.morePeople", { count })} onPress={() => wishes.open("talk")} /> : null;
}

/** The people of the talk at the right edge, on a phone above the map. My own face is always the last. */
export function Faces({ place }: { place: Exclude<FacesPlace, "none"> }) {
  return place === "top" ? <PhoneFaces /> : <SideFaces look={place} />;
}

function SideFaces({ look }: { look: "slim" | "wide" }) {
  const say = useWords(), tray = useRef<HTMLElement>(null), count = useFrame((state) => (state.talk?.people.length ?? 0) + 1), [grid, setGrid] = useState<FaceGrid>({ columns: 1, places: 1 });
  useLayoutEffect(() => {
    const box = tray.current!, measure = () => {
      const style = getComputedStyle(box), rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize), room = box.clientHeight - Number.parseFloat(style.paddingTop) - Number.parseFloat(style.paddingBottom);
      const next = faceGrid(room, rem, look, count);
      setGrid((now) => now.columns === next.columns && now.places === next.places ? now : next);
    };
    const watch = new ResizeObserver(measure);
    watch.observe(box);
    measure();
    return () => watch.disconnect();
  }, [look, count]);
  const shown = useShownFaces(grid.places - 1);
  return <aside ref={tray} className={`f-faces is-${look} k-area`} aria-label={say("talk.inIt")} style={{ width: facesWidth(look, window.innerWidth) }}>
    <div className="f-faces-grid" style={{ gridTemplateColumns: `repeat(${grid.columns}, minmax(0, 1fr))` }}>{shown.map((id) => <PersonFace key={id} id={id} />)}<MyFace /></div>
    <MoreFaces count={count - 1 - shown.length} />
  </aside>;
}

/** The speaker large and the others small; only small ones when a shared screen or the lost line needs the room. */
function PhoneFaces() {
  const say = useWords(), low = useFrame((state) => state.shared !== null || state.line.state === "lost"), all = useFrame((state) => state.talk?.people.length ?? 0), last = useRef<string | null>(null);
  const large = useFrame((state) => (last.current = largeFace(state.talk?.people ?? [], last.current)));
  // My own face takes one place, and the button "3 more" another when not everybody fits.
  const rest = all - (low ? 0 : 1), small = rest < PHONE_SMALL_FACES ? rest : PHONE_SMALL_FACES - 2, before = useRef<readonly string[]>([]);
  const others = useFrame((state) => (before.current = shownFaces((state.talk?.people ?? []).filter((person) => low || person.id !== large), small, before.current))), more = rest - others.length;
  return <aside className="f-phone-faces k-area" aria-label={say("talk.inIt")}>
    {!low && large && <PersonFace id={large} size="large" />}
    <div className="f-phone-row">{others.map((id) => <PersonFace key={id} id={id} size="small" />)}<MyFace size="small" /><MoreFaces count={more} /></div>
  </aside>;
}
