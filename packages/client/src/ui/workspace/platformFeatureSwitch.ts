export type PlatformFeatureKey = "mapEditing" | "propEditing" | "googleSignIn" | "officeCreation" | "registration";
export type PlatformFeatures = { mapEditing: boolean; propEditing: boolean; officeCreation: boolean; registration?: boolean; googleSignIn?: boolean; googleConfigured?: boolean };

const FEATURE_PATHS: Record<PlatformFeatureKey, string> = { mapEditing: "map-editing", propEditing: "prop-editing", googleSignIn: "google-sign-in", officeCreation: "office-creation", registration: "registration" };

/** Check that the API supports the switch before sending an update. */
export async function togglePlatformFeature(endpoint: string, feature: PlatformFeatureKey, fetcher: typeof fetch = fetch): Promise<PlatformFeatures> {
  const currentResponse = await fetcher(`${endpoint}/offices/platform-features`, { credentials: "include", cache: "no-store" });
  const current = await currentResponse.json() as Partial<PlatformFeatures> & { error?: string };
  if (!currentResponse.ok) throw new Error(current.error ?? "Could not check the current feature setting.");
  if (typeof current[feature] !== "boolean") throw new Error("The API does not report this feature. Update and restart the API service, then try again.");
  const response = await fetcher(`${endpoint}/api/maintainer/features/${FEATURE_PATHS[feature]}`, {
    method: "PATCH", credentials: "include", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ enabled: !current[feature] }),
  });
  const result = await response.json() as PlatformFeatures & { error?: string };
  if (!response.ok) throw new Error(result.error ?? "Could not update feature.");
  return result;
}
