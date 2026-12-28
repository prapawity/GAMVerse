const HUD_DEFAULTS = { talkList: true, walkPad: false, miniVideo: false } as const;
export type HudPreference = keyof typeof HUD_DEFAULTS;
type HudStorage = Pick<Storage, "getItem" | "setItem">;

/** A page keeps each choice even when browser storage is unavailable or full. */
export function createHudPreferences(storage: () => HudStorage = () => globalThis.localStorage) {
  const choices = new Map<HudPreference, boolean>();
  return {
    read(name: HudPreference): boolean {
      const choice = choices.get(name);
      if (choice !== undefined) return choice;
      try {
        const stored = storage().getItem(`gamverse.hud.${name}`);
        if (stored === "true" || stored === "false") return stored === "true";
      } catch { /* A browser may refuse even access to localStorage. */ }
      return HUD_DEFAULTS[name];
    },
    save(name: HudPreference, on: boolean): void {
      choices.set(name, on);
      try { storage().setItem(`gamverse.hud.${name}`, String(on)); }
      catch { /* The in-memory choice lasts until the page closes. */ }
    },
  };
}

const preferences = createHudPreferences();
export const readHudPreference = preferences.read;
export const saveHudPreference = preferences.save;
