export type MapShortcut = "desk" | "center" | "people" | "rooms";
type Press = {
  code: string;
  repeat: boolean;
  defaultPrevented: boolean;
  isComposing: boolean;
  keyCode?: number;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
};
const KEYS: Readonly<Record<string, MapShortcut>> = {
  KeyH: "desk",
  KeyF: "center",
  KeyP: "people",
  KeyR: "rooms",
};
/** Physical key codes also work when the keyboard is set to Thai. */
export function mapShortcut(
  event: Press,
  blocked: boolean,
): MapShortcut | null {
  return blocked ||
    event.defaultPrevented ||
    event.repeat ||
    event.isComposing ||
    event.keyCode === 229 ||
    event.ctrlKey ||
    event.metaKey ||
    event.altKey ||
    event.shiftKey
    ? null
    : (KEYS[event.code] ?? null);
}
export const deskShortcut = (
  hasDesk: boolean,
  atDesk: boolean,
): "go" | "missing" | "here" => (!hasDesk ? "missing" : atDesk ? "here" : "go");
export const isMapShortcutCode = (code: string): boolean =>
  Object.hasOwn(KEYS, code);
type FocusControl = {
  closest(selector: string): unknown;
  isContentEditable?: boolean;
};
export type MapShortcutContext = {
  available: boolean;
  panelOpen: boolean;
  wholeMap: boolean;
  furnishing: boolean;
  largeView: boolean;
  sharing: boolean;
  hasDialog: boolean;
  target: FocusControl | null;
  focus: FocusControl | null;
};
const LETTER_CONTROL_SELECTOR =
  'input,textarea,select,[contenteditable],[role="slider"]';
/** Buttons keep focus after a click or a panel closes, but do not consume letter keys. */
export function mapShortcutBlocked(context: MapShortcutContext): boolean {
  return (
    !context.available ||
    context.panelOpen ||
    context.wholeMap ||
    context.furnishing ||
    context.largeView ||
    context.sharing ||
    context.hasDialog ||
    [context.target, context.focus].some((control) =>
      Boolean(
        control?.isContentEditable || control?.closest(LETTER_CONTROL_SELECTOR),
      ),
    )
  );
}
