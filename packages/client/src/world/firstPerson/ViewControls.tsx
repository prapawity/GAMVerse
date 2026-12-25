import { LOOK_ZOOM_FOV_DEG } from "./lookZoom";
import type { FirstPersonState } from "./useFirstPerson";
import { useViewLabels } from "./viewLabels";
import "./firstPerson.css";

const LINES = { "aria-hidden": true, viewBox: "0 0 24 24", width: 24, height: 24, fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" } as const;

/** What one can do while looking through one's own eyes: bring the picture nearer, and take a toy. */
export function EyeLevelTools({ state }: { state: Pick<FirstPersonState, "zoom" | "zoomBy" | "toyBoxOpen" | "setToyBox"> }) {
  const labels = useViewLabels();
  return <>
    <button type="button" className={`world-control-trigger has-words${state.toyBoxOpen ? " is-active" : ""}`} aria-expanded={state.toyBoxOpen} title={labels.toysHint} onClick={() => state.setToyBox(!state.toyBoxOpen)}>
      <svg {...LINES}><path d="M4 9h16v10H4zM4 13h16M9 9V6.5a3 3 0 0 1 6 0V9M12 13v3" /></svg>
      <span>{labels.toys}</span>
    </button>
    <div className="world-control-group look-zoom" role="group" aria-label={labels.zoom}>
      <button type="button" className="world-control-trigger has-words" disabled={state.zoom === 0} onClick={() => state.zoomBy(-1)}><svg {...LINES}><path d="M5 12h14" /></svg><span>{labels.farther}</span></button>
      <button type="button" className="world-control-trigger has-words" disabled={state.zoom === LOOK_ZOOM_FOV_DEG.length - 1} onClick={() => state.zoomBy(1)}><svg {...LINES}><path d="M5 12h14M12 5v14" /></svg><span>{labels.nearer}</span></button>
    </div>
  </>;
}
