import { DeskMapShortcut } from "./DeskMapShortcut";
import { useWords } from "../words/useWords";
import { Button, Icon } from "../kit";
import { useFrame, useRoom, useViews, useWishes } from "./frameContext";
import { speak } from "./said";

/** At the lower right corner of the map, where the thumb of a phone reaches: the quick way to travel. */
export function MapTools() {
  const say = useWords(), wishes = useWishes(), { phone, tight, low } = useRoom(), chair = useFrame((state) => state.map.chairRide), view = useFrame((state) => state.map.view), whole = useFrame((state) => state.map.whole), furnishing = useFrame((state) => state.furnish !== null), offline = useFrame((state) => state.line.state === "lost" || state.line.state === "elsewhere");
  const hasDeskReturn = useFrame(state => state.me.hasDesk && !state.me.atDesk);
  if (whole || furnishing || offline) return null;
  const desk = hasDeskReturn && !(phone && low) ? <div className="f-desk-return" data-covers-map><DeskMapShortcut /></div> : null;
  if (!chair && view === "2d") return desk;
  const riding = chair?.state === "riding";
  return <>{phone ? desk : null}<div className="f-map-tools" role="group" aria-label={say("map.tools")} data-covers-map={phone && !tight ? undefined : true}>
    {view !== "2d" && <Button icon="map" word={say("menu.fromAbove")} after={view === "eyes" && !phone ? <kbd>Esc</kbd> : undefined} onPress={() => wishes.setView("2d")} />}
    {chair && <Button icon={riding ? "walk" : "chair"} word={say(riding ? "chair.walk" : "chair.roll")} words={[say("chair.walk"), say("chair.roll")]} sub={!phone && chair.state !== "unavailable" ? say(riding ? "step.standHint" : "step.seatHint") : undefined} why={chair.state === "unavailable" ? chair.why : undefined} after={phone || chair.state === "unavailable" ? undefined : <kbd>Shift</kbd>} onPress={() => wishes.setChairRide(!riding)} />}
    {!phone && desk}
  </div></>;
}

/** Somebody shares, and I look at the map: the way back. Or my own screen goes out: what the others see. */
export function SharedOnMap() {
  const say = useWords(), wishes = useWishes(), views = useViews(), { phone } = useRoom(), shared = useFrame((state) => state.shared), paused = useFrame((state) => state.share?.state === "lost");
  if (!shared || shared.shown || (phone && shared.by === "me")) return null;
  if (shared.by === "me") return <figure className={`f-mine${paused ? " is-paused" : ""}`} data-covers-map>{views.myScreen()}<figcaption><Icon name="share" />{speak(say, shared.said ?? ["shared.mine"])}</figcaption></figure>;
  return <div className="f-shared-back" data-covers-map><Button icon="screen" word={say("shared.see", { name: shared.name })} onPress={() => wishes.showShared(true)} /></div>;
}

export function WholeMap() {
  const say = useWords(), wishes = useWishes(), views = useViews(), place = useFrame((state) => state.office.place);
  return <section className="f-whole-map k-area" aria-label={say("menu.wholeMap")}>
    <header><h2>{say("menu.wholeMap")}</h2><span>{say("step.atPlace", { name: place })}</span><Button icon="close" word={say("close")} onPress={() => wishes.showWholeMap(false)} /></header>
    <div className="f-whole-map-room">{views.wholeMap()}</div>
  </section>;
}
