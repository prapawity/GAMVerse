import type { ActivityFeature } from "@gammyverse/shared";
import { sayNow } from "../words/sayNow";
import { requestJson } from "../entry/plainRequest";

export type PlatformFeatureKey =
  | ActivityFeature
  | "mapEditing"
  | "propEditing"
  | "googleSignIn"
  | "officeCreation"
  | "registration";
export type PlatformFeatures = Partial<Record<ActivityFeature, boolean>> & {
  mapEditing: boolean;
  propEditing: boolean;
  officeCreation: boolean;
  registration?: boolean;
  googleSignIn?: boolean;
  googleConfigured?: boolean;
};
type Request = { signal?: AbortSignal; fetcher?: typeof fetch };

const FEATURE_PATHS: Record<PlatformFeatureKey, string> = {
  activityRace: "activity-race",
  activityChess: "activity-chess",
  activityBasketball: "activity-basketball",
  activityKart: "activity-kart",
  activityTennis: "activity-tennis",
  activityBadminton: "activity-badminton",
  activityPingpong: "activity-pingpong",
  activityGolf: "activity-golf",
  activityFootball: "activity-football",
  mapEditing: "map-editing",
  propEditing: "prop-editing",
  googleSignIn: "google-sign-in",
  officeCreation: "office-creation",
  registration: "registration",
};
export const PLATFORM_FEATURE_KEYS: readonly PlatformFeatureKey[] = [
  "registration",
  "officeCreation",
  "mapEditing",
  "propEditing",
  "activityRace",
  "activityChess",
  "activityBasketball",
  "activityKart",
  "activityTennis",
  "activityBadminton",
  "activityPingpong",
  "activityGolf",
  "activityFootball",
  "googleSignIn",
];

export const readPlatformFeatures = (endpoint: string, request: Request = {}) =>
  requestJson<PlatformFeatures>(`${endpoint}/offices/platform-features`, {
    failure: sayNow("maint.loadFailed"),
    ...request,
  });

/** Sends the state that the person asked for, so that pressing twice or an old page never does the opposite. */
export const setPlatformFeature = (
  endpoint: string,
  feature: PlatformFeatureKey,
  enabled: boolean,
  request: Request = {},
) =>
  requestJson<PlatformFeatures>(
    `${endpoint}/api/maintainer/features/${FEATURE_PATHS[feature]}`,
    {
      method: "PATCH",
      body: { enabled },
      failure: sayNow("maint.failed"),
      ...request,
    },
  );

/** What a press on the switch does. Switching off takes something away from everybody, so it asks. Switching on does not. */
export const pressSwitch = (
  isOn: boolean,
): { step: "ask" } | { step: "set"; enabled: true } =>
  isOn ? { step: "ask" } : { step: "set", enabled: true };
