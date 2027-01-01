import type { PoolClient, Pool } from "pg";
import { database } from "./db.js";

export type PlatformFeatureFlags = { activityRace: boolean; activityChess: boolean; activityBasketball: boolean; activityBadminton: boolean; activityKart: boolean; activityTennis: boolean; activityFootball: boolean; activityGolf: boolean; activityPingpong: boolean; mapEditing: boolean; propEditing: boolean; googleSignIn: boolean; officeCreation: boolean; registration: boolean };
export const DEFAULT_PLATFORM_FEATURES: PlatformFeatureFlags = { activityRace: true, activityChess: true, activityBasketball: true, activityBadminton: true, activityKart: true, activityTennis: true, activityFootball: true, activityGolf: true, activityPingpong: true, mapEditing: true, propEditing: true, googleSignIn: false, officeCreation: true, registration: true };
const FEATURE_KEYS = { activityRace: "activity_race", activityChess: "activity_chess", activityBasketball: "activity_basketball", activityBadminton: "activity_badminton", activityKart: "activity_kart", activityTennis: "activity_tennis", activityFootball: "activity_football", activityGolf: "activity_golf", activityPingpong: "activity_pingpong", mapEditing: "map_editing", propEditing: "prop_editing", googleSignIn: "google_sign_in", officeCreation: "office_creation", registration: "registration" } as const;

export async function readPlatformFeatureFlags(store: Pool | PoolClient | null | undefined = database): Promise<PlatformFeatureFlags> {
  if (!store) return DEFAULT_PLATFORM_FEATURES;
  const result = await store.query<{ feature_key: string; enabled: boolean }>("SELECT feature_key, enabled FROM app_platform_feature_flags");
  const flags = { ...DEFAULT_PLATFORM_FEATURES };
  const byKey = new Map(result.rows.map(row => [row.feature_key, row.enabled]));
  for (const key of Object.keys(FEATURE_KEYS) as (keyof PlatformFeatureFlags)[]) {
    flags[key] = byKey.get(FEATURE_KEYS[key]) ?? flags[key];
  }
  return flags;
}

export async function setPlatformFeatureFlag(key: keyof PlatformFeatureFlags, enabled: boolean): Promise<PlatformFeatureFlags> {
  if (!database) throw new Error("Platform feature switches require the database.");
  await database.query("INSERT INTO app_platform_feature_flags(feature_key, enabled) VALUES ($1, $2) ON CONFLICT (feature_key) DO UPDATE SET enabled = EXCLUDED.enabled, updated_at = now()", [FEATURE_KEYS[key], enabled]);
  return readPlatformFeatureFlags();
}
