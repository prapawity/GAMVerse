import type { ReactNode, Ref } from "react";
import { Badge } from "./Badge";
import { Icon } from "./Icon";
import type { IconName } from "./icons";

export const Rail = ({ name, children }: { name: string; children: ReactNode }) => <nav className="k-rail" aria-label={name}>{children}</nav>;
/** Free ground: what follows stands at the bottom. */
export const RailGap = () => <span className="k-rail-gap" />;

interface RailItemProps { compact?: boolean; value?: number; icon: IconName; word: string; chosen?: boolean; count?: number; countName?: string; buttonRef?: Ref<HTMLButtonElement>; onPress(): void }

/** A door of the left rail: it opens one panel right beside it. */
export function RailItem({ compact, value, icon, word, chosen = false, count = 0, countName = "", buttonRef, onPress }: RailItemProps) {
  return <button ref={buttonRef} data-tool={icon} type="button" className={`k-rail-item${chosen ? " is-chosen" : ""}`} aria-current={chosen || undefined} onClick={onPress}>
    <Icon name={icon} size="m" />
    {compact ? <><span className="k-heard-only">{word}</span><span className="k-tool-hint" aria-hidden="true">{word}</span></> : <span>{word}</span>}
    {value !== undefined && <span>{value}</span>}
    <Badge count={count} name={countName} />
  </button>;
}
