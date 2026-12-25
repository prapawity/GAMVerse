import { KENNEY_BLASTER_IDS, WEAPON_PRESETS } from "@gammyverse/shared";
import { boxModelThumbnailUrl } from "../map2d/boxModelThumbnail";
import type { FirstPersonState } from "./useFirstPerson";
import { VIEW_LABELS } from "./viewLabels";
import "./firstPerson.css";

/** What lies over the picture while one looks through one's own eyes: the way back, the dot to aim with, and the toy box. */
export function FirstPersonOverlay({ state, onLeave }: { state: FirstPersonState; onLeave: () => void }) {
  if (!state.view) return null;
  return <>
    <button type="button" className="first-person-leave" title={VIEW_LABELS.leaveHint} onClick={onLeave}>
      <svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M10 6 4 12l6 6M4 12h11a5 5 0 0 1 5 5v1" /></svg>
      <span>{VIEW_LABELS.leave}</span><kbd aria-hidden="true">Esc</kbd>
    </button>
    {state.toy && <span className="camera-aim-reticle" aria-hidden="true" />}
    {state.toyBoxOpen && <section className="weapon-inventory first-person-toys" role="dialog" aria-label={VIEW_LABELS.toysTitle}>
      <header><h2>{VIEW_LABELS.toysTitle}</h2><button type="button" aria-label={VIEW_LABELS.closeToys} onClick={() => state.setToyBox(false)}>×</button></header>
      {state.toy && <button type="button" className="first-person-put-away" onClick={() => state.takeToy("")}>{VIEW_LABELS.putAway}</button>}
      <div className="weapon-inventory-grid" role="listbox" aria-label={VIEW_LABELS.toysTitle}>
        {KENNEY_BLASTER_IDS.map((id) => <button key={id} className={`weapon-inventory-card${state.toy === id ? " is-selected" : ""}`} type="button" role="option" aria-selected={state.toy === id} onClick={() => state.takeToy(id)}>
          <img src={boxModelThumbnailUrl(id) ?? ""} alt="" loading="lazy" />
          <span>{WEAPON_PRESETS.find((weapon) => weapon.id === id)?.name ?? `Blaster ${id.slice(-1).toUpperCase()}`}</span>
          {state.toy === id && <small>{VIEW_LABELS.inHand}</small>}
        </button>)}
      </div>
      <p>{VIEW_LABELS.toysNote}</p>
    </section>}
  </>;
}
