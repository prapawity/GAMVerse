import { useId, useRef, type ReactNode } from "react";
import { useWords } from "../words/useWords";
import { IconButton } from "./IconButton";
import { useClosingPress, useOpened } from "./usePanel";

interface PanelProps {
  title: string;
  sub?: string;
  /** The way back to the panel before, left of the title. */
  before?: ReactNode;
  /** One more door of this panel, beside "Close". */
  beside?: ReactNode;
  /** Fixed navigation above the scrollable contents. */
  tabs?: ReactNode;
  /** A short sentence and the one main button, always at the same place. */
  foot?: ReactNode;
  width?: "narrow" | "usual" | "wide";
  /** Something on the map belongs to this panel, so a press there must not close it (furnishing, booking). */
  staysOpen?: boolean;
  children: ReactNode;
  onClose(): void;
}

/** What a door of the rail opens, right beside the rail; on a phone it covers the map, but never mic, camera and share. */
export function Panel({ title, sub, before, beside, tabs, foot, width = "usual", staysOpen = false, children, onClose }: PanelProps) {
  const say = useWords(), panel = useRef<HTMLElement>(null), titleId = useId();
  useOpened(panel, onClose);
  useClosingPress(panel, onClose, !staysOpen);
  return <section ref={panel} className={`k-panel is-${width}`} role="dialog" aria-labelledby={titleId}>
    <header>{before}<h2 id={titleId} tabIndex={-1} data-panel-title>{title}{sub && <small>{sub}</small>}</h2>{beside}<IconButton busy={false} icon="close" word={say("close")} onPress={onClose} /></header>
    {tabs && <div className="k-panel-tabs">{tabs}</div>}
    <div className="k-panel-body">{children}</div>
    {foot && <footer>{foot}</footer>}
  </section>;
}

/** A part of a panel with its own heading. */
export const PanelPart = ({ title, children }: { title?: string; children: ReactNode }) => <section className="k-panel-part">{title && <h3>{title}</h3>}{children}</section>;
