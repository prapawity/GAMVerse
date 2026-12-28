import { pressedPlace } from "../zoneMap/mapPress";
import { useWords } from "../words/useWords";
import { useViews, useWishes } from "./frameContext";
import "./officeMiniMap.css";

/** A press walks to the place below it. The keyboard has no place to press, so it opens the whole map. */
export function OfficeMiniMap() {
  const say = useWords(), wishes = useWishes(), views = useViews();
  return <button type="button" className="f-minimap" data-covers-map aria-label={say("menu.wholeMap")} data-tooltip={say("map.press")} onClick={(event) => {
    const place = pressedPlace(event.currentTarget.querySelector<SVGGElement>(".f-minimap-geography"), event);
    if (place) wishes.walkToPlace(place);
    else { wishes.open(null); wishes.showWholeMap(true); }
  }}>
    {views.miniMap()}
  </button>;
}
