type Focusable = { isConnected: boolean; focus(): void; closest(selector: string): { classList: { contains(name: string): boolean } } | null };
type Page = { querySelector(selector: string): unknown };

/** The button of the account drawer in the lobby and in an office. */
const DRAWER_BUTTONS = ".right-character-tab, .office-account-button";
const DRAWER = "#character-drawer", DRAWER_OPEN_CLASS = "is-open";

export const focusDrawerButton = (page: Page) => (page.querySelector(DRAWER_BUTTONS) as Focusable | null)?.focus();

/** Where the focus goes when a dialog closes: to its opener. When that stood in the drawer and the drawer has closed since, to the drawer's button. */
export function focusReturn(opener: Focusable | null, page: Page): () => void {
  const cameFromDrawer = Boolean(opener?.closest(DRAWER));
  return () => {
    if (opener?.isConnected && (!cameFromDrawer || opener.closest(DRAWER)?.classList.contains(DRAWER_OPEN_CLASS))) opener.focus();
    else if (cameFromDrawer) focusDrawerButton(page);
  };
}
