import { useWords } from "../words/useWords";
import { useViews, useWishes } from "./frameContext";
import "./officeMiniMap.css";

/** Expand this live overview without moving the character. */
export function OfficeMiniMap() {
  const say = useWords(), wishes = useWishes(), views = useViews();
  return <button type="button" className="f-minimap" data-covers-map aria-label={say("menu.wholeMap")} onClick={() => { wishes.open(null); wishes.showWholeMap(true); }}>
    {views.miniMap()}
  </button>;
}