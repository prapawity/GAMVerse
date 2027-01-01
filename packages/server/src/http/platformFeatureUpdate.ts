import type { PlatformFeatureFlags } from "../infra/platformFeatures.js";

const FEATURE_KEYS: Record<string, keyof PlatformFeatureFlags> = {
  "activity-race": "activityRace",
  "activity-chess": "activityChess",
  "activity-basketball": "activityBasketball",
  "activity-kart": "activityKart",
  "activity-tennis": "activityTennis",
  "activity-badminton": "activityBadminton",
  "activity-golf": "activityGolf",
  "activity-football": "activityFootball",
  "activity-pingpong": "activityPingpong",
  "map-editing": "mapEditing", "prop-editing": "propEditing", "google-sign-in": "googleSignIn", "office-creation": "officeCreation", registration: "registration",
};

/** Accept only a known feature and a real JSON boolean. */
export function parsePlatformFeatureUpdate(feature: string, body: unknown) {
  const key = Object.hasOwn(FEATURE_KEYS, feature) ? FEATURE_KEYS[feature] : undefined;
  if (!key) return { error: "Unknown platform feature. Check that the API service is up to date." } as const;
  if (typeof body !== "object" || body === null || !("enabled" in body) || typeof body.enabled !== "boolean")
    return { error: "The enabled field must be a boolean." } as const;
  return { key, enabled: body.enabled } as const;
}
