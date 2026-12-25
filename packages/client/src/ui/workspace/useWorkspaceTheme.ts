import { personSettings, usePersonSettings } from "../../settings/browserSettings";
import type { LightChoice } from "../../settings/personSettings";
import "./WorkspaceShell.css";

const setTheme = (light: LightChoice): void => personSettings.change({ light });

/** Hands the setting "Colours" to the older settings window. The setting itself lives in settings/. */
export function useWorkspaceTheme() {
  return { theme: usePersonSettings().light, setTheme };
}
