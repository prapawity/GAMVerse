export type EnvironmentQuality = "auto" | "low" | "medium" | "high" | "ultra";
export type EnvironmentWeather = "auto" | "clear" | "rain" | "fog";
export type EnvironmentLighting = "cycle" | "day" | "sunset" | "night";
export type EnvironmentSettings = { quality: EnvironmentQuality; weather: EnvironmentWeather; lighting: EnvironmentLighting };

const STORAGE_KEY = "gamverse.environment-settings.v1";
const DEFAULTS: EnvironmentSettings = { quality: "auto", weather: "auto", lighting: "cycle" };
const listeners = new Set<() => void>();
let current: EnvironmentSettings | undefined;
let listening = false;

export function readEnvironmentSettings(raw: string | null): EnvironmentSettings {
  try {
    const input: unknown = JSON.parse(raw ?? "null");
    const value = input && typeof input === "object" ? input as Partial<EnvironmentSettings> : {};
    return {
      quality: ["auto", "low", "medium", "high", "ultra"].includes(value.quality ?? "") ? value.quality! : DEFAULTS.quality,
      weather: ["auto", "clear", "rain", "fog"].includes(value.weather ?? "") ? value.weather! : DEFAULTS.weather,
      lighting: ["cycle", "day", "sunset", "night"].includes(value.lighting ?? "") ? value.lighting! : DEFAULTS.lighting,
    };
  } catch { return { ...DEFAULTS }; }
}

function stored(): EnvironmentSettings {
  try { return readEnvironmentSettings(localStorage.getItem(STORAGE_KEY)); }
  catch { return { ...DEFAULTS }; }
}

function watchStorage() {
  if (listening || typeof window === "undefined") return;
  listening = true;
  window.addEventListener("storage", event => {
    if (event.key !== STORAGE_KEY && event.key !== null) return;
    current = stored();
    listeners.forEach(listener => listener());
  });
}

/** Rendering and settings read the same preferences. Storage failure keeps changes in this tab. */
export const environmentSettings = {
  get(): EnvironmentSettings {
    watchStorage();
    return current ??= stored();
  },
  change(patch: Partial<EnvironmentSettings>): void {
    current = readEnvironmentSettings(JSON.stringify({ ...environmentSettings.get(), ...patch }));
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(current)); } catch { /* Keep the in-memory choice. */ }
    listeners.forEach(listener => listener());
  },
  subscribe(listener: () => void): () => void {
    watchStorage();
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  },
};
