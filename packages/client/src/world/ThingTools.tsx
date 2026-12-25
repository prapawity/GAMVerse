import type { ReactNode, Ref } from "react";
import { useWorldLabels } from "./worldLabels";

interface ThingToolsProps { at: { x: number; y: number }; menuRef: Ref<HTMLDivElement>; onMove(): void; onTurn(): void; onDelete(): void }

/** What can be done with the framed thing, right beside it. In 3D only: in 2D a thing is dragged without asking, and the tools of the frame turn and delete it. The draw loop moves and shows it. */
export function ThingTools({ at, menuRef, onMove, onTurn, onDelete }: ThingToolsProps) {
  const labels = useWorldLabels();
  const tool = (word: string, onPress: () => void, picture: ReactNode) => <button type="button" className="k-btn is-quiet" onClick={onPress}><svg className="k-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{picture}</svg><span className="k-words">{word}</span></button>;
  return <div ref={menuRef} className="prop-action-menu k-card" style={{ left: at.x, top: at.y }} role="toolbar" aria-label={labels.thing} onPointerDown={(event) => event.stopPropagation()}>
    {tool(labels.move, onMove, <path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3" />)}
    {tool(labels.turn, onTurn, <path d="M20 12a8 8 0 1 1-2.6-5.9L20 8.5M20 3.5v5h-5" />)}
    {tool(labels.remove, onDelete, <path d="M4 7h16M10 11v6m4-6v6M6 7l1 14h10l1-14M9 7V4h6v3" />)}
  </div>;
}
