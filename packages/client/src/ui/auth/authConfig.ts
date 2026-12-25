import { normalizeHelpContact } from "@gammyverse/shared";

/** `helpContact` says whom to ask, for example for a new password. A maintainer writes it. */
export type AuthConfig = { google: boolean; registration: boolean; helpContact: string | null };
/** Used until the server has answered. New accounts stay possible then; the server refuses them itself when they are off. */
export const AUTH_CONFIG_DISABLED: AuthConfig = { google: false, registration: true, helpContact: null };

/** Only an explicit `google: true` enables the button, and only an explicit `registration: false` hides new accounts. */
export function parseAuthConfig(value: unknown): AuthConfig {
  if (typeof value !== "object" || value === null) return AUTH_CONFIG_DISABLED;
  const { google, registration, helpContact } = value as Record<string, unknown>;
  return { google: google === true, registration: registration !== false, helpContact: normalizeHelpContact(helpContact) ?? null };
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
