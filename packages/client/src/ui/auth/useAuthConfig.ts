import { useEffect, useState } from "react";
import { AUTH_CONFIG_DISABLED, fetchAuthConfig, type AuthConfig } from "./authConfig";

export function useAuthConfig(endpoint: string): AuthConfig {
  const [config, setConfig] = useState<AuthConfig>(AUTH_CONFIG_DISABLED);
  useEffect(() => {
    let active = true;
    void fetchAuthConfig(endpoint).then((value) => { if (active) setConfig(value); });
    return () => { active = false; };
  }, [endpoint]);
  return config;
}
