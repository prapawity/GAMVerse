import { requestJson } from "../entry/plainRequest";

export type PlatformFeatureKey = "mapEditing" | "propEditing" | "googleSignIn" | "officeCreation" | "registration";
export type PlatformFeatures = { mapEditing: boolean; propEditing: boolean; officeCreation: boolean; registration?: boolean; googleSignIn?: boolean; googleConfigured?: boolean };
type Request = { signal?: AbortSignal; fetcher?: typeof fetch };

const FEATURE_PATHS: Record<PlatformFeatureKey, string> = { mapEditing: "map-editing", propEditing: "prop-editing", googleSignIn: "google-sign-in", officeCreation: "office-creation", registration: "registration" };
export const SWITCH_WORDS = {
  notLoaded: "Could not read the switches. Try again.", notSaved: "Could not change this. Nothing was switched. Try again.",
  undo: "Undo", saving: "Saving…", cancel: "Cancel",
};
/** `on` and `off` say what is true now, `effect` what switching off does to other people. */
export const FEATURE_SWITCHES: Record<PlatformFeatureKey, { title: string; on: string; off: string; effect: string }> = {
  registration: { title: "New accounts", on: "On. Everybody can create an account.", off: "Off. Nobody can create an account.", effect: "New people cannot create an account, also not with an invitation. People with an account notice nothing." },
  officeCreation: { title: "New offices", on: "On. Everybody can create an office.", off: "Off. Nobody can create an office.", effect: "Nobody can create an office. The offices that exist stay as they are." },
  mapEditing: { title: "Change maps", on: "On. Owners and admins can change the map of their office.", off: "Off. Nobody can change a map.", effect: "No owner or admin in any office can change a map. People who are changing one right now cannot save it." },
  propEditing: { title: "Move furniture", on: "On. Members can place and move furniture.", off: "Off. Nobody can place or move furniture.", effect: "Nobody in any office can place or move furniture. People who are doing it right now cannot save it." },
  googleSignIn: { title: "Sign in with Google", on: "On. People can sign in with Google.", off: "Off. People sign in with their password.", effect: "People who only use Google cannot sign in any more. They need a link for a password first." },
};
export const GOOGLE_NOT_READY_TEXT = "Off. Google is not set up on the server yet.";

export const readPlatformFeatures = (endpoint: string, request: Request = {}) => requestJson<PlatformFeatures>(`${endpoint}/offices/platform-features`, { failure: SWITCH_WORDS.notLoaded, ...request });

/** Sends the state that the person asked for, so that pressing twice or an old page never does the opposite. */
export const setPlatformFeature = (endpoint: string, feature: PlatformFeatureKey, enabled: boolean, request: Request = {}) =>
  requestJson<PlatformFeatures>(`${endpoint}/api/maintainer/features/${FEATURE_PATHS[feature]}`, { method: "PATCH", body: { enabled }, failure: SWITCH_WORDS.notSaved, ...request });

/** What a press on the switch does. Switching off takes something away from everybody, so it asks. Switching on does not. */
export const pressSwitch = (isOn: boolean): { step: "ask" } | { step: "set"; enabled: true } => isOn ? { step: "ask" } : { step: "set", enabled: true };
export function switchState(features: PlatformFeatures, key: PlatformFeatureKey): string {
  if (key === "googleSignIn" && features.googleConfigured === false && !features.googleSignIn) return GOOGLE_NOT_READY_TEXT;
  return features[key] ? FEATURE_SWITCHES[key].on : FEATURE_SWITCHES[key].off;
}
export const switchedText = (key: PlatformFeatureKey, enabled: boolean) => `${FEATURE_SWITCHES[key].title}: ${enabled ? "on" : "off"} for all offices now.`;
