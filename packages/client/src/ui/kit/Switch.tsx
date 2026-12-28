export function Switch({ word, help, on, why, onChange }: { word: string; help?: string; on: boolean; why?: string; onChange(on: boolean): void }) {
  return <button type="button" className="k-switch" role="switch" aria-checked={on} aria-disabled={why ? true : undefined} onClick={why ? undefined : () => onChange(!on)}>
    <span className="k-words">{word}{(why ?? help) && <small>{why ?? help}</small>}</span><span className="k-switch-track" aria-hidden="true" />
  </button>;
}
