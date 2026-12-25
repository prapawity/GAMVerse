import { toyPictureUrl } from "./toyPicture";
import { TOYS } from "./toyNames";
import type { FirstPersonState } from "./useFirstPerson";
import { useShownSettings } from "../../settings/browserSettings";
import { useViewLabels } from "./viewLabels";
import "./firstPerson.css";

const LINES = { "aria-hidden": true, viewBox: "0 0 24 24", width: 24, height: 24, fill: "none", stroke: "currentColor", strokeWidth: 2.2, strokeLinecap: "round", strokeLinejoin: "round" } as const;

/** What lies over the picture while one looks through one's own eyes: the way back, the dot to aim with, and the toy box. */
export function FirstPersonOverlay({ state, onLeave }: { state: FirstPersonState; onLeave: () => void }) {
  const labels = useViewLabels(), { language } = useShownSettings();
  if (!state.view) return null;
  return <>
    <button type="button" className="first-person-leave" title={labels.leaveHint} onClick={onLeave}>
      <svg {...LINES}><path d="M10 6 4 12l6 6M4 12h11a5 5 0 0 1 5 5v1" /></svg>
      <span>{labels.leave}</span><kbd aria-hidden="true">Esc</kbd>
    </button>
    {state.toy && <span className="camera-aim-reticle" aria-hidden="true" />}
    {state.toyBoxOpen && <section className="weapon-inventory first-person-toys" role="dialog" aria-label={labels.toysTitle}>
      <header><h2>{labels.toysTitle}</h2><button type="button" onClick={() => state.setToyBox(false)}><svg {...LINES}><path d="m6 6 12 12M18 6 6 18" /></svg><span>{labels.closeToys}</span></button></header>
      {state.toy && <button type="button" className="first-person-put-away" onClick={() => state.takeToy("")}><svg {...LINES}><path d="M4 9h16v10H4zM12 2v10m0 0-3.5-3.5M12 12l3.5-3.5" /></svg><span>{labels.putAway}</span></button>}
      <p>{labels.toysNote}</p>
      <div className="first-person-toy-grid" role="listbox" aria-label={labels.toysTitle}>
        {TOYS.map(({ id, name }) => <button key={id} className={`first-person-toy${state.toy === id ? " is-selected" : ""}`} type="button" role="option" aria-selected={state.toy === id} onClick={() => state.takeToy(id)}>
          <img src={toyPictureUrl(id) ?? ""} alt="" />
          <span>{name[language]}</span>
          {state.toy === id && <small>{labels.inHand}</small>}
        </button>)}
      </div>
    </section>}
  </>;
}
