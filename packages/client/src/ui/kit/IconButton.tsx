import { Icon } from "./Icon";
import type { IconName } from "./icons";

/** A familiar tool with the same spoken name and a visible hint on focus or touch. */
export function IconButton({ icon, word, kind, busy = false, stopped, submit, onPress }: { icon: IconName; word: string; kind?: "danger"; busy?: boolean; stopped?: boolean; submit?: boolean; onPress?(): void }) {
  const disabled = busy || stopped;
  return <button type={submit && !disabled ? "submit" : "button"} className={`k-tool-button${kind ? ` is-${kind}` : ""}`} aria-label={word} title={word} aria-disabled={disabled || undefined} aria-busy={busy || undefined} onClick={disabled ? undefined : onPress}>
    <Icon name={icon} /><span className="k-tool-hint" aria-hidden="true">{word}</span>
  </button>;
}
