import assert from "node:assert/strict";
import test from "node:test";
import { clientKey, networkOf } from "./clientKey.js";
import type { HttpRequest } from "./middleware.js";

const from = (remoteAddress: string, forwarded?: string) => ({ socket: { remoteAddress }, header: (name: string) => (name === "x-forwarded-for" ? forwarded : undefined) }) as unknown as HttpRequest;

test("every address of one IPv6 network counts as one, and other networks count for themselves", () => {
  const home = networkOf("2001:db8:1:2::1");
  for (const same of ["2001:db8:1:2:ffff:ffff:ffff:ffff", "2001:0DB8:0001:0002::abcd", "2001:db8:1:2:3::"]) assert.equal(networkOf(same), home, same);
  for (const other of ["2001:db8:1:3::1", "2001:db8:1::2", "2001:db8::1:2", "1:2::", "::1"]) assert.notEqual(networkOf(other), home, other);
});

test("an IPv4 address stays one address, also in the form an IPv6 socket reports", () => {
  assert.equal(networkOf("203.0.113.9"), "203.0.113.9");
  for (const same of ["::ffff:203.0.113.9", "::FFFF:cb00:7109", "0:0:0:0:0:ffff:203.0.113.9"]) assert.equal(networkOf(same), "203.0.113.9", same);
  assert.notEqual(networkOf("::ffff:203.0.113.10"), networkOf("::ffff:203.0.113.9"));
});

test("a request counts for its network, behind the proxy and without it; text that is no address does no harm", () => {
  const trusted = { TRUST_PROXY_HEADERS: "1" };
  assert.equal(clientKey(from("2001:db8:1:2::9"), {}), "2001:db8:1:2::/64");
  assert.equal(clientKey(from("::1", "2001:db8:1:2::9, 10.0.0.1"), trusted), "2001:db8:1:2::/64");
  assert.equal(clientKey(from("::ffff:10.0.0.7", "2001:db8:1:2::9"), {}), "10.0.0.7", "the header is not believed without the proxy");
  assert.equal(clientKey(from("9.9.9.9", "[::1"), trusted), "[::1");
  assert.equal(clientKey({ header: () => undefined } as unknown as HttpRequest, {}), "unknown");
});
