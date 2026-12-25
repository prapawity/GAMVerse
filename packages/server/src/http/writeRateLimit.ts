/**
 * Fixed-window limiter. A person saving props a few times a second or mistyping a password is fine; a script or a stuck
 * client is not, because every save holds a row lock and every password check costs a hash.
 */
export function createWriteRateLimiter(limit: number, windowMs: number, now: () => number = () => Date.now()) {
  const windows = new Map<string, { startedAt: number; count: number }>();
  return {
    /** Counts one request. Returns 0 when it may proceed, otherwise the seconds to wait. */
    check(key: string): number {
      const time = now();
      if (windows.size > 5_000) for (const [id, entry] of windows) if (time - entry.startedAt >= windowMs) windows.delete(id);
      const entry = windows.get(key);
      if (!entry || time - entry.startedAt >= windowMs) {
        windows.set(key, { startedAt: time, count: 1 });
        return 0;
      }
      if (entry.count >= limit) return Math.max(1, Math.ceil((entry.startedAt + windowMs - time) / 1000));
      entry.count += 1;
      return 0;
    },
    /** Takes one counted request back, for example a sign-in that turned out to be right. */
    release(key: string) {
      const entry = windows.get(key);
      if (entry && entry.count > 0) entry.count -= 1;
    },
  };
}

/** "Try again in 40 seconds." or "Try again in 12 minutes." */
export function retryText(seconds: number) {
  const minutes = Math.ceil(seconds / 60), hours = Math.ceil(minutes / 60);
  if (minutes > 90) return `Try again in ${hours} hours.`;
  return seconds < 60 ? `Try again in ${seconds} ${seconds === 1 ? "second" : "seconds"}.` : `Try again in ${minutes} ${minutes === 1 ? "minute" : "minutes"}.`;
}
