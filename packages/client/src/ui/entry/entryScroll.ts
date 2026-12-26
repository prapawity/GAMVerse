const SCROLL_REMAINDER_PX = 1;
const SCROLL_STEP_MIN_PX = 50, SCROLL_VIEWPORT_SHARE = 0.75;
export function moreEntryContent(topPx: number, contentHeightPx: number, viewportHeightPx: number): boolean {
  return contentHeightPx - viewportHeightPx - Math.max(0, topPx) > SCROLL_REMAINDER_PX;
}
export const entryScrollStepPx = (viewportHeightPx: number): number => Math.max(SCROLL_STEP_MIN_PX, viewportHeightPx * SCROLL_VIEWPORT_SHARE);

/** Reserve no height for the cue when deciding whether the page actually needs it. */
export function entryNeedsScrollCue(topPx: number, contentHeightPx: number, viewportHeightPx: number, heightWithoutCuePx: number): boolean {
  return moreEntryContent(0, contentHeightPx, heightWithoutCuePx) && moreEntryContent(topPx, contentHeightPx, viewportHeightPx);
}

/** Keep the focus ring on the footer. Repeated Enter presses must not activate Back or Go in. */
export function keepEntryCueFocus(cue: HTMLElement, more: boolean): void {
  if (more || !cue.contains(cue.ownerDocument.activeElement)) return;
  const footer = cue.parentElement;
  if (!footer) return;
  footer.tabIndex = -1;
  footer.focus({ preventScroll: true });
}
