import { isIPv6 } from "node:net";
import type { HttpRequest } from "./middleware.js";

const IPV6_GROUPS = 8;
/** 4 groups of 16 bits: the first 64 bits name the network of one home or office. Each computer in it picks the other 64 as it likes. */
const IPV6_NETWORK_GROUPS = 4;

/**
 * What the limits count as one address. An IPv4 address stays as it is. For IPv6 it is the network: one person has
 * billions of addresses in it, so a count per address would limit nothing.
 */
export function networkOf(address: string) {
  const plain = address.split("%")[0]!;
  if (!isIPv6(plain)) return plain;
  // URL writes every form of one address the same way: small letters, no leading zeros, an IPv4 part as two groups.
  const [start = "", end] = new URL(`http://[${plain}]`).hostname.slice(1, -1).split("::");
  const groupsOf = (text: string) => (text ? text.split(":") : []);
  const first = groupsOf(start), last = groupsOf(end ?? "");
  const groups = [...first, ...Array<string>(IPV6_GROUPS - first.length - last.length).fill("0"), ...last];
  if (groups.slice(0, 5).every((group) => group === "0") && groups[5] === "ffff") {
    // ::ffff:a.b.c.d is the IPv4 address a.b.c.d on a socket that takes both kinds.
    return groups.slice(6).flatMap((group) => { const bits = parseInt(group, 16); return [bits >> 8, bits & 255]; }).join(".");
  }
  return `${groups.slice(0, IPV6_NETWORK_GROUPS).join(":")}::/64`;
}

/**
 * The address a request comes from, for rate limits. The socket address is used unless TRUST_PROXY_HEADERS=1, because
 * X-Forwarded-For is client-controlled when the API is reached directly. Behind Caddy, which rewrites X-Forwarded-For
 * for untrusted clients, set TRUST_PROXY_HEADERS=1 so every user does not share the proxy's address.
 */
export function clientKey(request: HttpRequest, env: NodeJS.ProcessEnv = process.env) {
  if (env.TRUST_PROXY_HEADERS === "1") {
    const forwarded = request.header("x-forwarded-for")?.split(",")[0]?.trim();
    if (forwarded) return networkOf(forwarded);
  }
  return networkOf((request as HttpRequest & { socket?: { remoteAddress?: string } }).socket?.remoteAddress ?? "unknown");
}
