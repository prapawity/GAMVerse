import { createContext, useContext, type ReactNode } from "react";
import { createPortal } from "react-dom";

/** A host outside the map keeps the choice reachable while a side panel covers the map on a phone. */
export const SceneNoticeTarget = createContext<HTMLElement | null>(null);

export function SceneNotice({ children }: { children: ReactNode }) {
  const target = useContext(SceneNoticeTarget);
  const note = <div className="world-scene-note k-card">{children}</div>;
  return target ? createPortal(note, target) : note;
}
