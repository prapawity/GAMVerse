import { useWords } from "../words/useWords";
import { Button, Icon } from "../kit";
import { useFrame, useRoom, useViews, useWishes } from "./frameContext";
import { speak } from "./said";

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
    <header><h2>{say("menu.wholeMap")}</h2><span>{say("step.atPlace", { name: place })} · {say("map.press")}</span><Button icon="close" word={say("close")} onPress={() => wishes.showWholeMap(false)} /></header>
    <div className="f-whole-map-room">{views.wholeMap()}</div>
  </section>;
}
