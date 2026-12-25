import assert from "node:assert/strict";
import test from "node:test";
import { createWriteRateLimiter, retryText } from "./writeRateLimit.js";

test("allows the limit per window, then reports how long to wait, then recovers", () => {
  let time = 1_000;
  const limiter = createWriteRateLimiter(3, 10_000, () => time);
  assert.deepEqual([1, 2, 3].map(() => limiter.check("alice")), [0, 0, 0]);
  assert.equal(limiter.check("alice"), 10);
  time += 4_000;
  assert.equal(limiter.check("alice"), 6);
  assert.equal(limiter.check("bob"), 0, "other people are unaffected");
  time += 6_000;
  assert.equal(limiter.check("alice"), 0);
});

test("a released request makes room for another one", () => {
  const limiter = createWriteRateLimiter(1, 10_000, () => 0);
  assert.equal(limiter.check("alice"), 0);
  limiter.release("alice");
  limiter.release("alice");
  assert.equal(limiter.check("alice"), 0);
  assert.equal(limiter.check("alice"), 10, "releasing twice does not give two");
});

test("waiting times read as a person would say them", () => {
  assert.deepEqual([1, 40, 60, 61, 90 * 60, 90 * 60 + 1, 24 * 60 * 60].map(retryText), ["Try again in 1 second.", "Try again in 40 seconds.", "Try again in 1 minute.", "Try again in 2 minutes.", "Try again in 90 minutes.", "Try again in 2 hours.", "Try again in 24 hours."]);
});
