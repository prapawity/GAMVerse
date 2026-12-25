import { createWriteRateLimiter } from "../http/writeRateLimit.js";

const MINUTE_MS = 60 * 1000;
export const SIGN_IN_WINDOW_MS = 15 * MINUTE_MS;
/** Wrong passwords for one account from one address. Not per account alone: then a stranger could lock a colleague out. */
export const WRONG_PASSWORDS_PER_ACCOUNT_AND_ADDRESS = 10;
/** Wrong passwords, and checks still running, from one address. An office of 100 people may share one address. */
export const WRONG_PASSWORDS_PER_ADDRESS = 150;
export const REGISTRATION_WINDOW_MS = 60 * MINUTE_MS;
/** Room for 100 people who register on their first morning from one address, with some second tries. */
export const REGISTRATIONS_PER_ADDRESS = 200;

/** Limits password guessing and mass registration. A password that turns out to be right does not count. */
export function createSignInGuard(now?: () => number) {
  const perAccount = createWriteRateLimiter(WRONG_PASSWORDS_PER_ACCOUNT_AND_ADDRESS, SIGN_IN_WINDOW_MS, now);
  const perAddress = createWriteRateLimiter(WRONG_PASSWORDS_PER_ADDRESS, SIGN_IN_WINDOW_MS, now);
  const registrations = createWriteRateLimiter(REGISTRATIONS_PER_ADDRESS, REGISTRATION_WINDOW_MS, now);
  return {
    /** Runs the check only when there are tries left. Each try counts from its start, so many at once do not slip through. */
    async password<T extends object>(address: string, username: unknown, check: () => Promise<T>): Promise<T | { retryAfter: number }> {
      // The address first: one that has no tries left must not make this remember every name it sends.
      const addressWait = perAddress.check(address);
      if (addressWait > 0) return { retryAfter: addressWait };
      const account = `${address} ${typeof username === "string" ? username.trim().toLowerCase().slice(0, 64) : ""}`;
      const accountWait = perAccount.check(account);
      if (accountWait > 0) { perAddress.release(address); return { retryAfter: accountWait }; }
      let wrong = false;
      try {
        const result = await check();
        wrong = "error" in result;
        return result;
      } finally { if (!wrong) { perAccount.release(account); perAddress.release(address); } }
    },
    /** 0 when one more account may be registered from this address, otherwise the seconds to wait. */
    registration: (address: string) => registrations.check(address),
    /** How many pairs of account and address are remembered. */
    rememberedAccounts: perAccount.size,
  };
}
export type SignInGuard = ReturnType<typeof createSignInGuard>;
