import type { ReactNode } from "react";
import { NameTag } from "../../kit";
import { sightOf, type MapPoint, type PixelBox } from "../freePart";
import type { FrameState } from "../frameState";
import { pictureOf } from "./people";

/** A still picture of the office, only for the pictures of the frame: 32 px per metre, from x 0 and z -22. The real map is world/. */
const PX_PER_M = 32, FROM = { x: 0, z: -22 }, SIZES = [64, 48, 32, 24] as const, CELL = { w: 60, h: 76, footX: 28, footY: 62 }, FIGURES = 9;
interface Figure { readonly id: string; readonly picture: number; readonly at: MapPoint; readonly name: string; readonly look?: "me" | "live" | "pick"; readonly icon?: "mic" | "hand" | "talking"; readonly off?: boolean; readonly free?: boolean }

export function figuresOf(state: FrameState, myName: string): readonly Figure[] {
  const name = (id: string) => state.people.state === "ready" ? state.people.items.find((person) => person.id === id)?.name.split(" ")[0] ?? "" : "", me = (at: MapPoint, picture: number): Figure => ({ id: "me", picture, at, name: myName, look: "me" });
  if (state.talk) {
    const places: Record<string, readonly [number, MapPoint]> = { p2: [4, { x: 19.45, z: -12.8 }], p3: [5, { x: 20.8, z: -13.15 }], p1: [6, { x: 22.15, z: -12.8 }], p4: [7, { x: 18.65, z: -11.4 }], p6: [8, { x: 22.95, z: -11.4 }] };
    return [me({ x: 20.8, z: -10.55 }, 3), ...state.talk.people.filter((person) => places[person.id]).map((person): Figure => ({ id: person.id, picture: places[person.id][0], at: places[person.id][1], name: person.name, look: person.talking ? "live" : undefined, icon: person.talking ? "talking" : person.handUp ? "hand" : person.mic ? undefined : "mic", off: !person.talking && !person.handUp }))];
  }
  const chosen: Figure[] = state.chosen === "p3" ? [{ id: "p3", picture: 5, at: { x: 12.2, z: -6.1 }, name: name("p3"), look: "pick", free: true }] : [{ id: "p3", picture: 1, at: { x: 15.6, z: -15.62 }, name: name("p3"), free: true }];
  return [state.open === "rooms" ? me({ x: 8.65, z: -7.9 }, 3) : state.furnish ? me({ x: 22.2, z: -11.7 }, 3) : me({ x: 20.3, z: -15.62 }, 0), ...chosen, { id: "p4", picture: 2, at: { x: 17.3, z: -10.95 }, name: name("p4"), free: true }];
}

export function StillMap({ free, figures, chosen, inTalk, evening, onFloor }: { onFloor(): void; free: PixelBox; figures: readonly Figure[]; chosen: string | null; inTalk: boolean; evening: boolean }): ReactNode {
  const me = figures[0].at, others = figures.filter((figure) => inTalk || figure.id === chosen).map((figure) => figure.at), sight = sightOf(free, me, others, SIZES), scale = sight.pxPerM / PX_PER_M;
  const left = (free.left + free.right) / 2 - (sight.at.x - FROM.x) * sight.pxPerM, top = (free.top + free.bottom) / 2 - (sight.at.z - FROM.z) * sight.pxPerM;
  return <div onClick={onFloor} className={`l-map${evening ? " is-evening" : ""}`}><div style={{ transform: `translate(${Math.round(left)}px, ${Math.round(top)}px)` }}>
    <img src={pictureOf("map")} alt="" draggable={false} style={{ width: 1024 * scale, height: 704 * scale }} />
    {inTalk && <b style={{ left: (18 - FROM.x) * sight.pxPerM, top: (-14 - FROM.z) * sight.pxPerM, width: 5.6 * sight.pxPerM, height: 3.9 * sight.pxPerM }} />}
    {[...figures].sort((a, b) => a.at.z - b.at.z).map((figure) => <i key={figure.id} data-body={figure.id} style={{ left: (figure.at.x - FROM.x) * sight.pxPerM - CELL.footX * scale, top: (figure.at.z - FROM.z) * sight.pxPerM - CELL.footY * scale, width: CELL.w * scale, height: CELL.h * scale, backgroundImage: `url(${pictureOf("people")})`, backgroundSize: `${CELL.w * FIGURES * scale}px ${CELL.h * scale}px`, backgroundPosition: `${-figure.picture * CELL.w * scale}px 0` }} />)}
    {figures.map((figure) => <span key={figure.id} data-figure={figure.id} style={{ left: (figure.at.x - FROM.x) * sight.pxPerM, top: (figure.at.z - FROM.z) * sight.pxPerM - 46 * scale }}><NameTag name={figure.name} look={figure.look} state={figure.free ? "free" : undefined} icon={figure.icon} off={figure.off} /></span>)}
  </div></div>;
}
