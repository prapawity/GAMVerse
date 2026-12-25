/**
 * What a person chooses for their own screen: the size of the letters, the language, day or evening, and calm mode.
 * Kept in this browser only, so it works before signing in. This module knows neither the page nor React.
 */
export const LETTER_SIZES = [100, 125, 150] as const; // per cent
export const LANGUAGES = ["th", "en"] as const;
export const LIGHT_CHOICES = ["day", "evening", "computer"] as const;

export type LetterSize = (typeof LETTER_SIZES)[number];
export type Language = (typeof LANGUAGES)[number];
export type LightChoice = (typeof LIGHT_CHOICES)[number];

/** null: never chosen, so the browser or the computer decides. */
export interface PersonSettings { readonly letters: LetterSize; readonly language: Language | null; readonly light: LightChoice; readonly calm: boolean | null }
/** What the browser says about the computer it runs on. */
export interface Computer { readonly languages: readonly string[]; readonly dark: boolean; readonly lessMotion: boolean }
/** What is really on the screen now. */
export interface ShownSettings { readonly letters: LetterSize; readonly language: Language; readonly light: "day" | "evening"; readonly calm: boolean }

export const DEFAULT_SETTINGS: PersonSettings = { letters: 100, language: null, light: "computer", calm: null };
const LANGUAGE_WHEN_UNKNOWN: Language = "en";
/** The colour themes that this replaces. "app" was written for everybody, so it does not count as a choice. */
const OLD_THEMES: Readonly<Record<string, LightChoice>> = { light: "day", dark: "evening" };

const oneOf = <T>(known: readonly T[], value: unknown, otherwise: T): T => known.includes(value as T) ? value as T : otherwise;

/** Takes each value only when it is a known one; a wrong value costs only itself. */
export function checkedSettings(value: unknown): PersonSettings {
  const from = (typeof value === "object" && value !== null ? value : {}) as Partial<Record<keyof PersonSettings, unknown>>;
  return {
    letters: oneOf(LETTER_SIZES, from.letters, DEFAULT_SETTINGS.letters),
    language: oneOf<Language | null>(LANGUAGES, from.language, DEFAULT_SETTINGS.language),
    light: oneOf(LIGHT_CHOICES, from.light, DEFAULT_SETTINGS.light),
    calm: typeof from.calm === "boolean" ? from.calm : DEFAULT_SETTINGS.calm,
  };
}

/** Reads what was kept. Without a record the colour theme of the older app is taken over. */
export function readSettings(kept: string | null, oldTheme: string | null): PersonSettings {
  if (kept === null) return { ...DEFAULT_SETTINGS, light: OLD_THEMES[oldTheme ?? ""] ?? DEFAULT_SETTINGS.light };
  try { return checkedSettings(JSON.parse(kept)); } catch { return DEFAULT_SETTINGS; }
}

/** The first language of the browser that we speak: "th-TH" is Thai. */
export function languageOfBrowser(languages: readonly string[]): Language {
  for (const wanted of languages) {
    const known = LANGUAGES.find((language) => wanted.toLowerCase().split("-")[0] === language);
    if (known) return known;
  }
  return LANGUAGE_WHEN_UNKNOWN;
}

export function shownSettings(settings: PersonSettings, computer: Computer): ShownSettings {
  return {
    letters: settings.letters,
    language: settings.language ?? languageOfBrowser(computer.languages),
    light: settings.light === "computer" ? (computer.dark ? "evening" : "day") : settings.light,
    calm: settings.calm ?? computer.lessMotion,
  };
}

export interface SettingsPlace {
  read(): PersonSettings;
  write(settings: PersonSettings): void;
  computer(): Computer;
}

/** The one place that holds the settings while the app runs. Everybody who shows something listens here. */
export class PersonSettingsStore {
  private now: PersonSettings;
  private seen: ShownSettings;
  private readonly listeners = new Set<() => void>();

  constructor(private readonly place: SettingsPlace) {
    this.now = place.read();
    this.seen = shownSettings(this.now, place.computer());
  }

  readonly settings = (): PersonSettings => this.now;
  readonly shown = (): ShownSettings => this.seen;
  readonly subscribe = (listener: () => void): (() => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };

  readonly change = (part: Partial<PersonSettings>): void => {
    const next = checkedSettings({ ...this.now, ...part });
    this.place.write(next);
    this.take(next);
  };

  /** Another tab changed the settings, or the computer changed its own. */
  readonly look = (): void => this.take(this.place.read());

  private take(next: PersonSettings): void {
    const seen = shownSettings(next, this.place.computer());
    if (same(next, this.now) && same(seen, this.seen)) return;
    this.now = next;
    this.seen = seen;
    for (const listener of [...this.listeners]) listener();
  }
}

function same<T extends object>(a: T, b: T): boolean {
  return (Object.keys(a) as (keyof T)[]).every((key) => a[key] === b[key]);
}
