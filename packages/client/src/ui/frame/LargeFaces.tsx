import { useLayoutEffect, useRef, useState } from "react";
import { Button, Icon } from "../kit";
import { useWords } from "../words/useWords";
import { largeGrid, type FaceGrid } from "./facePlaces";
import { MyFace, PersonFace, useShownFaces } from "./Faces";
import { useFrame, useRoom, useWishes } from "./frameContext";

/** The people of the talk in place of the map: everybody, or one of them alone. */
export function LargeFaces({ full, onFull }: { full: boolean; onFull(on: boolean): void }) {
  const say = useWords(), wishes = useWishes(), { phone } = useRoom(), alone = useFrame((state) => state.large?.person ?? null), me = useFrame((state) => state.me.id);
  const name = useFrame((state) => state.talk?.people.find((person) => person.id === alone)?.name ?? null);
  return <section className="f-shared f-large k-area" aria-label={say("faces.large")}>
    <header>
      <span className="f-shared-what"><Icon name="people" size="m" /><span><strong className="k-cut">{alone === null ? say("talk.inIt") : alone === me ? say("tile.me") : name}</strong>{alone === null && <span className="k-cut">{say("faces.pressOne")}</span>}</span></span>
      {alone !== null && <Button icon="people" word={say("faces.everybody")} onPress={() => wishes.seeLarge({ person: null })} />}
      <Button icon="fullScreen" word={say(full ? "shared.leaveFullScreen" : "shared.fullScreen")} onPress={() => onFull(!full)} />
      {!(phone && full) && <Button icon="map" word={say("shared.seeMap")} onPress={() => { onFull(false); wishes.seeLarge(null); }} />}
    </header>
    {alone === null ? <Everybody /> : <div className="f-large-room">{alone === me ? <MyFace size="large" /> : <PersonFace id={alone} size="large" />}</div>}
  </section>;
}

function Everybody() {
  const box = useRef<HTMLDivElement>(null), count = useFrame((state) => (state.talk?.people.length ?? 0) + 1), [grid, setGrid] = useState<FaceGrid>({ columns: 1, places: 1 });
  useLayoutEffect(() => {
    const room = box.current!, measure = () => {
      const next = largeGrid(room.clientWidth, room.clientHeight, count);
      setGrid((now) => now.columns === next.columns && now.places === next.places ? now : next);
    };
    const watch = new ResizeObserver(measure);
    watch.observe(room);
    measure();
    return () => watch.disconnect();
  }, [count]);
  const shown = useShownFaces(grid.places - 1), say = useWords(), wishes = useWishes(), more = count - 1 - shown.length;
  return <>
    <div ref={box} className="f-large-room" style={{ gridTemplateColumns: `repeat(${grid.columns}, minmax(0, 1fr))` }}>{shown.map((id) => <PersonFace key={id} id={id} size="large" />)}<MyFace size="large" /></div>
    {more > 0 && <Button icon="people" word={say("talk.morePeople", { count: more })} onPress={() => wishes.open("talk")} />}
  </>;
}
