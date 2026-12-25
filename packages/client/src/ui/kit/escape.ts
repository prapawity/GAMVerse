/** Esc closes what was opened last, and only that. */
export interface EscapeKey { readonly key: string; readonly defaultPrevented: boolean; readonly isComposing?: boolean; preventDefault(): void; stopPropagation(): void }

export class EscapeStack {
  private readonly open: (() => void)[] = [];
  add(close: () => void): () => void {
    this.open.push(close);
    return () => { const at = this.open.lastIndexOf(close); if (at >= 0) this.open.splice(at, 1); };
  }
  readonly press = (event: EscapeKey): void => {
    const close = this.open.at(-1);
    if (event.key !== "Escape" || event.defaultPrevented || event.isComposing || !close) return;
    event.preventDefault();
    event.stopPropagation();
    close();
  };
}
