import { LOOK_ZOOM_FOV_DEG } from "./lookZoom";
import type { FirstPersonState } from "./useFirstPerson";
import { VIEW_LABELS } from "./viewLabels";
import "./firstPerson.css";

const LINES = { "aria-hidden": true, viewBox: "0 0 24 24", width: 24, height: 24, fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" } as const;

/** The way into the view and back: one press, always at the same place, never with a video camera on it. */
export function ViewButton({ firstPersonView, onToggle }: { firstPersonView: boolean; onToggle: () => void }) {
  return <button type="button" data-tutorial-target="office-own-eyes" className={`world-control-trigger has-words view-button${firstPersonView ? " is-active" : ""}`} aria-pressed={firstPersonView}
    title={firstPersonView ? VIEW_LABELS.leaveHint : VIEW_LABELS.enterHint} onClick={onToggle}>
    <svg {...LINES}><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" /><circle cx="12" cy="12" r="3" /></svg>
    <span>{firstPersonView ? VIEW_LABELS.leave : VIEW_LABELS.enter}</span>
  </button>;
}

/** What one can do while looking through one's own eyes: bring the picture nearer, and take a toy. */
export function EyeLevelTools({ state }: { state: Pick<FirstPersonState, "zoom" | "zoomBy" | "toyBoxOpen" | "setToyBox"> }) {
  return <>
    <button type="button" className={`world-control-trigger has-words${state.toyBoxOpen ? " is-active" : ""}`} aria-expanded={state.toyBoxOpen} title={VIEW_LABELS.toysHint} onClick={() => state.setToyBox(!state.toyBoxOpen)}>
      <svg {...LINES}><path d="M4 9h16v10H4zM4 13h16M9 9V6.5a3 3 0 0 1 6 0V9M12 13v3" /></svg>
      <span>{VIEW_LABELS.toys}</span>
    </button>
    <div className="world-control-group look-zoom" role="group" aria-label={VIEW_LABELS.zoom}>
      <button type="button" className="world-control-trigger has-words" disabled={state.zoom === 0} onClick={() => state.zoomBy(-1)}><svg {...LINES}><path d="M5 12h14" /></svg><span>{VIEW_LABELS.farther}</span></button>
      <button type="button" className="world-control-trigger has-words" disabled={state.zoom === LOOK_ZOOM_FOV_DEG.length - 1} onClick={() => state.zoomBy(1)}><svg {...LINES}><path d="M5 12h14M12 5v14" /></svg><span>{VIEW_LABELS.nearer}</span></button>
    </div>
  </>;
}
