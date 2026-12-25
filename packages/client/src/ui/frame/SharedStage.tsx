import { useState } from "react";
import { useWords } from "../words/useWords";
import { Button, Icon } from "../kit";
import { useFrame, useRoom, useViews, useWishes } from "./frameContext";

/** How much larger than the window the shared picture is drawn. */
const SIZES = [1, 1.5, 2, 3] as const;

/** The shared document in place of the map: larger, over the whole screen, or back to the map. */
export function SharedStage({ full, onFull }: { full: boolean; onFull(on: boolean): void }) {
  const say = useWords(), wishes = useWishes(), views = useViews(), { phone, wide } = useRoom(), shared = useFrame((state) => state.shared), [size, setSize] = useState(0);
  if (!shared) return null;
  const sharing = shared.by === "me" ? say("shared.mine") : say("shared.isSharing", { name: shared.name });
  return <section className="f-shared k-area" aria-label={shared.title ?? sharing}>
    <header>
      <span className="f-shared-what"><Icon name="sheet" size="m" /><span><strong className="k-cut">{shared.title ?? sharing}</strong>{shared.title && <span className="k-cut">{sharing}</span>}</span></span>
      {shared.screens > 1 && <Button icon="right" word={say("shared.next")} onPress={() => wishes.nextShared()} />}
      {(size > 0 || wide) && <Button icon="further" word={say("shared.smaller")} stopped={size === 0} onPress={() => setSize(size - 1)} />}
      <Button icon="closer" word={say("shared.larger")} stopped={size === SIZES.length - 1} onPress={() => setSize(size + 1)} />
      <Button icon="fullScreen" word={say(full ? "shared.leaveFullScreen" : "shared.fullScreen")} onPress={() => onFull(!full)} />
      {!(phone && full) && <Button icon="map" word={say("shared.seeMap")} onPress={() => { onFull(false); wishes.showShared(false); }} />}
    </header>
    <div className="f-shared-room" tabIndex={size > 0 ? 0 : undefined}><div style={{ width: `${SIZES[size] * 100}%`, height: `${SIZES[size] * 100}%` }}>{views.shared()}</div></div>
  </section>;
}
