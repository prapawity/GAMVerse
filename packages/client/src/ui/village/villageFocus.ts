const FOCUS_EDGE_GAP_PX = 8;
/** Scrolling the shared dialog itself or the page could hide its Close button. Keep movement inside its scroll body. */
export function focusVillageElement(element: HTMLElement | null): void {
  if (!element) return;
  element.focus({ preventScroll: true });
  const body = element.closest<HTMLElement>(".calm-dialog-body");
  if (body)
    body.scrollTop = Math.max(
      0,
      body.scrollTop +
        element.getBoundingClientRect().top -
        body.getBoundingClientRect().top -
        FOCUS_EDGE_GAP_PX,
    );
}
