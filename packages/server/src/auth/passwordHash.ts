import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { PASSWORD_MAX_CHARACTERS, PASSWORD_MIN_CHARACTERS } from "@gammyverse/shared";

const scrypt = promisify(scryptCallback);
const HASH_BYTES = 64;
const SALT_BYTES = 16;
/** Checked when an account does not exist or has no password, so that the answer takes as long as for a real one. */
export const NOBODY_SALT = "0".repeat(SALT_BYTES * 2);

export function validPassword(value: unknown): value is string {
  return typeof value === "string" && value.length >= PASSWORD_MIN_CHARACTERS && value.length <= PASSWORD_MAX_CHARACTERS;
}

export async function hashPassword(password: string, salt: string): Promise<Buffer> {
  return await scrypt(password, salt, HASH_BYTES) as Buffer;
}

/** A new salt and the hash that goes with it, as the database keeps them. */
export async function newPasswordHash(password: string) {
  const salt = randomBytes(SALT_BYTES).toString("hex");
  return { salt, passwordHash: (await hashPassword(password, salt)).toString("hex") };
}

export async function passwordMatches(password: string, salt: string, passwordHash: string) {
  const submitted = await hashPassword(password, salt), expected = Buffer.from(passwordHash, "hex");
  return submitted.length === expected.length && timingSafeEqual(submitted, expected);
}
