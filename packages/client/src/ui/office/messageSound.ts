type Place = Pick<Storage, "getItem" | "setItem">;
const KEY = "gamverse.message-sound", OFF = "off";
const browserPlace = (): Place | null => { try { return window.localStorage; } catch { return null; } };

/** Whether a new message makes a sound on this computer. It does until somebody switches it off. */
export const storedMessageSound = {
  isOn(place: Place | null = browserPlace()): boolean { try { return place?.getItem(KEY) !== OFF; } catch { return true; } },
  set(on: boolean, place: Place | null = browserPlace()): void { try { place?.setItem(KEY, on ? "on" : OFF); } catch { /* It holds until this page is closed. */ } },
};
