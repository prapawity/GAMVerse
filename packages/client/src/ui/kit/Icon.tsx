import { useId } from "react";
import { ICONS, STATE_ICONS, type Drawing, type IconName, type PersonState } from "./icons";

export type IconSize = "s" | "m" | "l";
const LINE = 2.1, LINE_ON_DISC = 2.6, SLASH = 2.5, SLASH_GROUND = 6.4; // in units of the grid of 24

const Shapes = ({ drawing, line }: { drawing: Drawing; line: number }) => <>
  {drawing.fill && <path d={drawing.fill} fill="currentColor" />}
  {drawing.line && <path d={drawing.line} fill="none" stroke="currentColor" strokeWidth={line} strokeLinecap="round" strokeLinejoin="round" />}
</>;

function Crossed({ drawing }: { drawing: Drawing }) {
  const id = `k-cut-${useId().replace(/\W/g, "")}`;
  return <>
    <mask id={id} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24"><path fill="#fff" d="M0 0h24v24H0z" /><path d="M1 1l22 22" stroke="#000" strokeWidth={SLASH_GROUND} /></mask>
    <g mask={`url(#${id})`}><Shapes drawing={drawing} line={LINE} /></g>
    <path d="M3 3l18 18" fill="none" stroke="currentColor" strokeWidth={SLASH} strokeLinecap="round" />
  </>;
}

/** A picture beside a word. The word says what it means, so screen readers do not hear the picture. off: crossed out. */
export function Icon({ name, size = "s", off = false }: { name: IconName; size?: IconSize; off?: boolean }) {
  return <svg className={`k-icon is-${size}`} viewBox="0 0 24 24" aria-hidden="true">{off ? <Crossed drawing={ICONS[name]} /> : <Shapes drawing={ICONS[name]} line={LINE} />}</svg>;
}

export function StateIcon({ state }: { state: PersonState }) {
  const drawing = STATE_ICONS[state];
  return <svg className="k-icon is-state" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" style={{ fill: `var(--st-${drawing.disc})` }} /><g style={{ color: "var(--st-ink)" }}><Shapes drawing={drawing} line={LINE_ON_DISC} /></g></svg>;
}
