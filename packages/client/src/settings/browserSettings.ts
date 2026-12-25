import { useSyncExternalStore } from "react";
import { pageMarks, putPageMarks } from "./pageMarks";
import { PersonSettingsStore, readSettings, type Computer, type PersonSettings, type SettingsPlace } from "./personSettings";

const SETTINGS_KEY = "gamverse.person-settings";
const OLD_THEME_KEY = "gammyverse.workspace.theme";
const DARK = "(prefers-color-scheme: dark)", LESS_MOTION = "(prefers-reduced-motion: reduce)";

const media = (query: string): MediaQueryList | null => typeof matchMedia === "function" ? matchMedia(query) : null;

/** Storage that is switched off or full must not stop the choice: it then holds until the tab is closed. */
export function browserPlace(storage: () => Pick<Storage, "getItem" | "setItem">, computer: () => Computer): SettingsPlace {
  let unkept: PersonSettings | null = null;
  return {
    read() {
      if (unkept) return unkept;
      try { return readSettings(storage().getItem(SETTINGS_KEY), storage().getItem(OLD_THEME_KEY)); } catch { return readSettings(null, null); }
    },
    write(settings) {
      try { storage().setItem(SETTINGS_KEY, JSON.stringify(settings)); unkept = null; } catch { unkept = settings; }
    },
    computer,
  };
}

export const personSettings = new PersonSettingsStore(browserPlace(() => localStorage, () => ({
  languages: typeof navigator === "undefined" ? [] : navigator.languages ?? [navigator.language].filter(Boolean),
  dark: media(DARK)?.matches ?? false,
  lessMotion: media(LESS_MOTION)?.matches ?? false,
})));

/** Called once before the first picture. From then on every change is on the page at once, also one made in another tab. */
export function startPersonSettings(): void {
  const put = () => putPageMarks(document.documentElement, pageMarks(personSettings.shown()));
  put();
  personSettings.subscribe(put);
  window.addEventListener("storage", personSettings.look);
  window.addEventListener("languagechange", personSettings.look);
  for (const query of [DARK, LESS_MOTION]) media(query)?.addEventListener("change", personSettings.look);
}

export const usePersonSettings = () => useSyncExternalStore(personSettings.subscribe, personSettings.settings, personSettings.settings);
export const useShownSettings = () => useSyncExternalStore(personSettings.subscribe, personSettings.shown, personSettings.shown);
/** For drawing loops that move things without React: ask in every frame, then calm mode works at once. */
export const isCalm = (): boolean => personSettings.shown().calm;
