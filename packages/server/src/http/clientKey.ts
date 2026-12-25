import type { HttpRequest } from "./middleware.js";

/**
 * The address a request comes from, for rate limits. The socket address is used unless TRUST_PROXY_HEADERS=1, because
 * X-Forwarded-For is client-controlled when the API is reached directly. Behind Caddy, which rewrites X-Forwarded-For
 * for untrusted clients, set TRUST_PROXY_HEADERS=1 so every user does not share the proxy's address.
 */
export function clientKey(request: HttpRequest, env: NodeJS.ProcessEnv = process.env) {
  if (env.TRUST_PROXY_HEADERS === "1") {
    const forwarded = request.header("x-forwarded-for")?.split(",")[0]?.trim();
    if (forwarded) return forwarded;
  }
  return (request as HttpRequest & { socket?: { remoteAddress?: string } }).socket?.remoteAddress ?? "unknown";
}
