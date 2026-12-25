export type AuthConfig = { google: boolean; registration: boolean };
/** Used until the server has answered. New accounts stay possible then; the server refuses them itself when they are off. */
export const AUTH_CONFIG_DISABLED: AuthConfig = { google: false, registration: true };

/** Only an explicit `google: true` enables the button, and only an explicit `registration: false` hides new accounts. */
export function parseAuthConfig(value: unknown): AuthConfig {
  if (typeof value !== "object" || value === null) return AUTH_CONFIG_DISABLED;
  const { google, registration } = value as { google?: unknown; registration?: unknown };
  return { google: google === true, registration: registration !== false };
}

export function googleStartUrl(endpoint: string): string {
  return `${endpoint.replace(/\/+$/, "")}/auth/google/start?intent=login`;
}

export async function fetchAuthConfig(endpoint: string, fetcher: typeof fetch = fetch): Promise<AuthConfig> {
  try {
    const response = await fetcher(`${endpoint}/auth/config`, { credentials: "include" });
    return response.ok ? parseAuthConfig(await response.json()) : AUTH_CONFIG_DISABLED;
  } catch {
    return AUTH_CONFIG_DISABLED;
  }
}
