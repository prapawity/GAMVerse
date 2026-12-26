import { tokenHash } from "../infra/tokenHash.js";
import { ENTRY_REFUSAL, normalizeAccountUsername as normalizeUsername, normalizeDisplayName, similarUsernames, USERNAME_RULE_TEXT } from "@gammyverse/shared";
import { randomBytes } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { database } from "../infra/db.js";
import { recordAuditEvent } from "../infra/audit.js";
import { signInsEnded } from "./endedSignIns.js";
import { DEFAULT_CHARACTER_ID, KENNEY_CHARACTER_IDS, type KenneyCharacterId } from "@gammyverse/shared";
import { isCustomCharacterId, userOwnsCharacterModel } from "./characterModels.js";
import { extendedSessionEnd, SESSION_IDLE_MS } from "./sessionLifetime.js";
import { logServerError } from "../infra/logger.js";
import { ACCOUNT_PAUSED_LABEL } from "./endedSession.js";
import { hashPassword, newPasswordHash, NOBODY_SALT, passwordMatches, validPassword } from "./passwordHash.js";

export { tokenHash } from "../infra/tokenHash.js";
export { completePasswordReset, createPasswordResetLink } from "./passwordResets.js";

const usersFile = process.env.AUTH_USERS_FILE ?? join(process.cwd(), "data", "auth-users.json");
const activityWriteIntervalMs = 24 * 60 * 60 * 1000;
/** How many names close to a taken one are looked up at once. */
const SIMILAR_NAMES_COUNT = 98;
const sessions = new Map<string, { username: string; role: PlatformRole; createdAt: number; expiresAt: number }>();
const lastActivityWriteAt = new Map<string, number>();
export type PlatformRole = "maintainer" | "user";
type UserRecord = { username: string; salt: string | null; passwordHash: string | null; createdAt: string; lastActiveAt?: string; isMaintainer?: boolean; email?: string | null; characterId?: string | null; nickname?: string | null; suspendedAt?: string | null };
let userRecordsPromise: Promise<UserRecord[]> | undefined;
let writeQueue = Promise.resolve();

async function users(): Promise<UserRecord[]> {
  userRecordsPromise ??= readFile(usersFile, "utf8")
    .then((contents) => JSON.parse(contents) as UserRecord[])
    .catch(async (error: NodeJS.ErrnoException) => {
      if (error.code !== "ENOENT") throw error;
      await mkdir(dirname(usersFile), { recursive: true });
      return [];
    });
  return userRecordsPromise;
}

async function saveUsers(records: UserRecord[]) {
  await mkdir(dirname(usersFile), { recursive: true });
  const temporaryFile = `${usersFile}.tmp`;
  await writeFile(temporaryFile, JSON.stringify(records, null, 2), { mode: 0o600 });
  await rename(temporaryFile, usersFile);
  userRecordsPromise = Promise.resolve(records);
}

function enqueueUserWrite<T>(operation: () => Promise<T>): Promise<T> {
  const result = writeQueue.then(operation);
  writeQueue = result.then(() => undefined, () => undefined);
  return result;
}



function normalizeCharacterId(characterId: string | null | undefined) {
  if (characterId == null) return null;
  if (isCustomCharacterId(characterId)) return characterId;
  return KENNEY_CHARACTER_IDS.includes(characterId as KenneyCharacterId) ? characterId : DEFAULT_CHARACTER_ID;
}

export async function issueSession(username: string, role: PlatformRole, characterId: string | null = DEFAULT_CHARACTER_ID, nickname: string | null = null) {
  const sessionToken = randomBytes(32).toString("base64url");
  const createdAt = Date.now();
  const expiresAt = new Date(createdAt + SESSION_IDLE_MS);
  if (database) {
    await database.query(
      "INSERT INTO app_sessions(username, token_hash, expires_at) VALUES ($1, $2, $3)",
      [username, tokenHash(sessionToken), expiresAt],
    );
  } else {
    sessions.set(sessionToken, { username, role, createdAt, expiresAt: expiresAt.getTime() });
  }
  return { sessionToken, user: { username, nickname, role, characterId: normalizeCharacterId(characterId) } };
}

/** A free name close to the taken one, so that nobody has to guess. */
async function usernameTaken(username: string) {
  const close = similarUsernames(username, SIMILAR_NAMES_COUNT);
  const taken = new Set(database
    ? (await database.query<{ username: string }>("SELECT username FROM app_users WHERE username = ANY($1)", [close])).rows.map((row) => row.username)
    : (await users()).map((record) => record.username));
  const suggestion = close.find((name) => !taken.has(name));
  return { error: `This sign-in name is not free.${suggestion ? ` Try ${suggestion}.` : " Choose another one."}`, ...(suggestion ? { suggestion } : {}) };
}

/** displayName is what other people see, in any language. Without one they see the sign-in name. */
export async function registerAccount(usernameValue: unknown, passwordValue: unknown, displayName: unknown = null) {
  const username = normalizeUsername(usernameValue);
  const nickname = normalizeDisplayName(displayName);
  if (nickname === undefined) return { error: "The name others see can have up to 32 characters." };
  if (!username) return { error: `This sign-in name does not work. ${USERNAME_RULE_TEXT}` };
  if (!validPassword(passwordValue)) return { error: "The password needs at least 8 characters." };

  const { salt, passwordHash } = await newPasswordHash(passwordValue);
  const now = new Date();
  if (database) {
    try {
      await database.query(
        "INSERT INTO app_users(username, nickname, password_salt, password_hash, created_at, last_active_at, character_id) VALUES ($1, $2, $3, $4, $5, $5, NULL)",
        [username, nickname, salt, passwordHash, now],
      );
    } catch (error) {
      if ((error as { code?: string }).code === "23505") return usernameTaken(username);
      throw error;
    }
  } else {
    return enqueueUserWrite(async () => {
      const records = await users();
      if (records.some((record) => record.username === username)) return usernameTaken(username);
      records.push({ username, nickname, salt, passwordHash, createdAt: now.toISOString(), lastActiveAt: now.toISOString(), characterId: null });
      await saveUsers(records);
      lastActivityWriteAt.set(username, now.getTime());
      return issueSession(username, "user", null, nickname);
    });
  }
  lastActivityWriteAt.set(username, now.getTime());
  return issueSession(username, "user", null, nickname);
}

/**
 * One door for everybody: "any" lets people in who look after GAMVerse, with their rights. "maintainer" is what tabs
 * from before this rule still ask for.
 */
export async function loginAccount(usernameValue: unknown, passwordValue: unknown, door: "any" | "maintainer" = "any") {
  const username = normalizeUsername(usernameValue);
  if (!username || !validPassword(passwordValue)) return { error: "The sign-in name or the password is not right." };
  const record = database
    ? (await database.query<UserRecord>(
      "SELECT username, nickname, password_salt AS salt, password_hash AS \"passwordHash\", created_at AS \"createdAt\", last_active_at AS \"lastActiveAt\", is_maintainer AS \"isMaintainer\", COALESCE('custom-' || custom_character_model_id::text, character_id) AS \"characterId\", suspended_at AS \"suspendedAt\" FROM app_users WHERE username = $1",
      [username],
    )).rows[0]
    : (await users()).find((item) => item.username === username);
  // Google-only accounts have no password and cannot sign in this way.
  if (!record?.salt || !record.passwordHash) {
    await hashPassword(passwordValue, NOBODY_SALT);
    return { error: "The sign-in name or the password is not right." };
  }
  if (!await passwordMatches(passwordValue, record.salt, record.passwordHash)) return { error: "The sign-in name or the password is not right." };
  // Only the person with the right password learns that the account is paused.
  if (record.suspendedAt) return { error: ACCOUNT_PAUSED_LABEL, reason: ENTRY_REFUSAL.paused };
  const role: PlatformRole = record.isMaintainer ? "maintainer" : "user";
  if (door === "maintainer" && role !== "maintainer") return { error: "This account is not a maintainer account." };
  await markUserActive(username);
  return issueSession(username, role, record.characterId === undefined ? DEFAULT_CHARACTER_ID : record.characterId, record.nickname ?? null);
}

export async function changeAccountPassword(usernameValue: unknown, currentPassword: unknown, newPassword: unknown) {
  const username = normalizeUsername(usernameValue);
  if (!username || !validPassword(currentPassword)) return { error: "Current password is incorrect." };
  if (!validPassword(newPassword)) return { error: "New password must be between 8 and 128 characters." };
  const record = database
    ? (await database.query<UserRecord>("SELECT username, nickname, is_maintainer AS \"isMaintainer\", password_salt AS salt, password_hash AS \"passwordHash\", COALESCE('custom-' || custom_character_model_id::text, character_id) AS \"characterId\" FROM app_users WHERE username = $1", [username])).rows[0]
    : (await users()).find((item) => item.username === username);
  if (!record || !record.salt || !record.passwordHash) return { error: "Current password is incorrect." };
  if (!await passwordMatches(currentPassword, record.salt, record.passwordHash)) return { error: "Current password is incorrect." };
  const { salt, passwordHash } = await newPasswordHash(newPassword);
  if (database) {
    const client = await database.connect();
    try {
      await client.query("BEGIN");
      await client.query("UPDATE app_users SET password_salt = $2, password_hash = $3 WHERE username = $1", [username, salt, passwordHash]);
      await client.query("UPDATE app_sessions SET revoked_at = now() WHERE username = $1 AND revoked_at IS NULL", [username]);
      await client.query("UPDATE app_password_resets SET revoked_at = now() WHERE username = $1 AND used_at IS NULL AND revoked_at IS NULL", [username]);
      await client.query("COMMIT");
    } catch (error) { await client.query("ROLLBACK"); throw error; }
    finally { client.release(); }
  } else {
    await enqueueUserWrite(async () => {
      const records = await users();
      const user = records.find((item) => item.username === username);
      if (!user) throw new Error("Account no longer exists.");
      user.salt = salt; user.passwordHash = passwordHash;
      await saveUsers(records);
      for (const [token, session] of sessions) if (session.username === username) sessions.delete(token);
    });
  }
  signInsEnded(username);
  return issueSession(username, database ? (record.isMaintainer ? "maintainer" : "user") : "user", record.characterId === undefined ? DEFAULT_CHARACTER_ID : record.characterId, record.nickname ?? null);
}

/** Lets a passwordless (Google-only) account set its first password. Refused when a password already exists; use changeAccountPassword then. All sessions are revoked and a fresh one is issued. */
export async function setInitialAccountPassword(usernameValue: unknown, newPassword: unknown, pool: Pick<NonNullable<typeof database>, "connect"> | null | undefined = database) {
  const username = normalizeUsername(usernameValue);
  if (!validPassword(newPassword)) return { error: "New password must be between 8 and 128 characters." };
  if (!username || !pool) return { error: "Could not set a password for this account." };
  const { salt, passwordHash } = await newPasswordHash(newPassword);
  const client = await pool.connect();
  let record: { isMaintainer: boolean; characterId: string | null; nickname: string | null } | undefined;
  try {
    await client.query("BEGIN");
    const updated = await client.query<{ isMaintainer: boolean; characterId: string | null; nickname: string | null }>(
      "UPDATE app_users SET password_salt = $2, password_hash = $3 WHERE username = $1 AND password_hash IS NULL AND suspended_at IS NULL RETURNING is_maintainer AS \"isMaintainer\", nickname, COALESCE('custom-' || custom_character_model_id::text, character_id) AS \"characterId\"",
      [username, salt, passwordHash]);
    record = updated.rows[0];
    if (!record) {
      // Sessions of suspended users are normally rejected earlier; this tells the two refusals apart if one slips through.
      const state = await client.query<{ suspended: boolean }>("SELECT (suspended_at IS NOT NULL) AS suspended FROM app_users WHERE username = $1", [username]);
      await client.query("ROLLBACK");
      return state.rows[0]?.suspended ? { error: ACCOUNT_PAUSED_LABEL, code: "suspended" as const } : { error: "This account already has a password.", code: "has_password" as const };
    }
    await client.query("UPDATE app_sessions SET revoked_at = now() WHERE username = $1 AND revoked_at IS NULL", [username]);
    await recordAuditEvent(client as never, { actorUsername: username, action: "account.password_set", targetType: "account", targetId: username });
    await client.query("COMMIT");
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
  signInsEnded(username);
  // The password is already committed and old sessions revoked; a failure here must not look like a failed change.
  try { return await issueSession(username, record.isMaintainer ? "maintainer" : "user", record.characterId, record.nickname ?? null); }
  catch { return { reauth: true as const }; }
}

export async function listAccountsForMaintainer() {
  if (!database) return (await users()).map(({ username, email = null, lastActiveAt = null, suspendedAt = null, isMaintainer = false }) => ({ username, email, googleLinked: false, googleEmail: null, lastActiveAt, suspendedAt, role: isMaintainer ? "maintainer" as const : "user" as const }));
  const result = await database.query<{ username: string; email: string | null; googleEmail: string | null; lastActiveAt: string | null; suspendedAt: string | null; isMaintainer: boolean }>(
    `SELECT users.username, users.email, identities.email AS "googleEmail", users.last_active_at AS "lastActiveAt", users.suspended_at AS "suspendedAt", users.is_maintainer AS "isMaintainer"
     FROM app_users users LEFT JOIN app_user_identities identities ON identities.username = users.username AND identities.provider = 'google' ORDER BY users.username`,
  );
  return result.rows.map(({ username, email, googleEmail, lastActiveAt, suspendedAt, isMaintainer }) => ({ username, email, googleLinked: googleEmail !== null, googleEmail, lastActiveAt, suspendedAt, role: isMaintainer ? "maintainer" as const : "user" as const }));
}

export { setAccountPlatformRole } from "./platformRole.js";

/** Suspend or reactivate an account without deleting it. Suspension revokes every session. */
export async function setAccountSuspended(actorValue: unknown, usernameValue: unknown, suspended: unknown) {
  const actor = normalizeUsername(actorValue);
  const username = normalizeUsername(usernameValue);
  if (!actor || !username) return { error: "Account not found." };
  if (typeof suspended !== "boolean") return { error: "Suspension status must be true or false." };
  if (suspended && actor === username) return { error: "You cannot suspend your own account." };
  if (!database) return { error: "Account suspension requires the PostgreSQL audit store." };

  const client = await database.connect();
  try {
      await client.query("BEGIN");
      // Serialize maintainer suspension decisions so concurrent requests cannot suspend the final maintainer.
      await client.query("SELECT pg_advisory_xact_lock(724031106)");
      const target = await client.query<{ is_maintainer: boolean; suspended_at: Date | null }>(
        "SELECT is_maintainer, suspended_at FROM app_users WHERE username = $1 FOR UPDATE",
        [username],
      );
      const account = target.rows[0];
      if (!account) { await client.query("ROLLBACK"); return { error: "Account not found." }; }
      const currentlySuspended = account.suspended_at !== null;
      if (currentlySuspended === suspended) { await client.query("COMMIT"); return { suspendedAt: account.suspended_at?.toISOString() ?? null }; }
      if (suspended && account.is_maintainer) {
        const activeMaintainers = await client.query<{ count: string }>(
          "SELECT count(*)::text AS count FROM app_users WHERE is_maintainer = TRUE AND suspended_at IS NULL",
        );
        if (Number(activeMaintainers.rows[0]?.count ?? 0) <= 1) {
          await client.query("ROLLBACK");
          return { error: "The last active maintainer cannot be suspended." };
        }
      }
      const updated = await client.query<{ suspended_at: Date | null }>(
        "UPDATE app_users SET suspended_at = CASE WHEN $2 THEN now() ELSE NULL END WHERE username = $1 RETURNING suspended_at",
        [username, suspended],
      );
      if (suspended) {
        await client.query("UPDATE app_sessions SET revoked_at = now() WHERE username = $1 AND revoked_at IS NULL", [username]);
      }
      await recordAuditEvent(client, {
        actorUsername: actor,
        action: suspended ? "account.suspended" : "account.reactivated",
        targetType: "account",
        targetId: username,
      });
      await client.query("COMMIT");
      return { suspendedAt: updated.rows[0]?.suspended_at?.toISOString() ?? null };
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
}

export async function markUserActive(usernameValue: unknown, now = Date.now()) {
  if (typeof usernameValue !== "string") return;
  const username = usernameValue;
  if (now - (lastActivityWriteAt.get(username) ?? 0) < activityWriteIntervalMs) return;
  lastActivityWriteAt.set(username, now);
  if (database) {
    await database.query("UPDATE app_users SET last_active_at = $2 WHERE username = $1", [username, new Date(now)]);
    return;
  }
  await enqueueUserWrite(async () => {
    const records = await users();
    const record = records.find((item) => item.username === username);
    if (record) {
      record.lastActiveAt = new Date(now).toISOString();
      await saveUsers(records);
    }
  });
}

/** Reads the person behind a session token. Using a session extends it, up to SESSION_MAX_MS. */
export async function getSession(value: unknown) {
  if (typeof value !== "string") return null;
  if (database) {
    const result = await database.query<{ username: string; nickname: string | null; is_maintainer: boolean; character_id: string | null; created_at: Date; expires_at: Date }>(
      "SELECT users.username, users.nickname, users.is_maintainer, sessions.created_at, sessions.expires_at, COALESCE('custom-' || users.custom_character_model_id::text, users.character_id) AS character_id FROM app_sessions sessions JOIN app_users users USING (username) WHERE sessions.token_hash = $1 AND sessions.revoked_at IS NULL AND sessions.expires_at > now() AND users.suspended_at IS NULL",
      [tokenHash(value)],
    );
    const user = result.rows[0];
    const end = user && extendedSessionEnd(user.created_at.getTime(), user.expires_at.getTime(), Date.now());
    // A failed extension must not turn a valid request away; the next request tries again.
    if (end) await database.query("UPDATE app_sessions SET expires_at = $2 WHERE token_hash = $1 AND revoked_at IS NULL AND expires_at < $2", [tokenHash(value), end])
      .catch((error: unknown) => logServerError("api", "session.extend.failed", error));
    return user ? { username: user.username, nickname: user.nickname, role: user.is_maintainer ? "maintainer" as const : "user" as const, characterId: normalizeCharacterId(user.character_id) } : null;
  }
  const session = sessions.get(value);
  if (!session) return null;
  if (session.expiresAt <= Date.now()) {
    sessions.delete(value);
    return null;
  }
  const record = (await users()).find((item) => item.username === session.username);
  if (!record || record.suspendedAt) return null;
  session.expiresAt = extendedSessionEnd(session.createdAt, session.expiresAt, Date.now())?.getTime() ?? session.expiresAt;
  return { username: session.username, nickname: record.nickname ?? null, role: session.role, characterId: normalizeCharacterId(record.characterId === undefined ? DEFAULT_CHARACTER_ID : record.characterId) };
}

export async function updateAccountNickname(usernameValue: unknown, nicknameValue: unknown) {
  const username = normalizeUsername(usernameValue);
  const nickname = normalizeDisplayName(nicknameValue);
  if (!username) return { error: "Account not found." };
  if (nickname === undefined) return { error: "Nickname must be 1–32 characters and cannot contain control characters." };
  if (database) {
    const result = await database.query("UPDATE app_users SET nickname = $2 WHERE username = $1", [username, nickname]);
    if (!result.rowCount) return { error: "Account not found." };
  } else {
    return enqueueUserWrite(async () => {
      const records = await users();
      const record = records.find((item) => item.username === username);
      if (!record) return { error: "Account not found." };
      record.nickname = nickname;
      await saveUsers(records);
      return { nickname };
    });
  }
  return { nickname };
}

export async function getAccountNickname(usernameValue: unknown) {
  const username = normalizeUsername(usernameValue);
  if (!username) return null;
  if (database) {
    const result = await database.query<{ nickname: string | null }>("SELECT nickname FROM app_users WHERE username = $1", [username]);
    return result.rows[0]?.nickname ?? null;
  }
  return (await users()).find((record) => record.username === username)?.nickname ?? null;
}

export async function updateAccountCharacter(usernameValue: unknown, characterValue: unknown) {
  const username = normalizeUsername(usernameValue);
  const isPreset = typeof characterValue === "string" && KENNEY_CHARACTER_IDS.includes(characterValue as KenneyCharacterId);
  const isCustom = isCustomCharacterId(characterValue);
  if (!username || (!isPreset && !isCustom)) {
    return { error: "Choose a character from the available collection." };
  }
  const characterId = characterValue as string;
  if (isCustom && !(await userOwnsCharacterModel(username, characterId))) return { error: "That custom model belongs to another account or no longer exists." };
  if (database) {
    const result = await database.query("UPDATE app_users SET character_id = CASE WHEN $2 THEN character_id ELSE $3 END, custom_character_model_id = CASE WHEN $2 THEN $4::uuid ELSE NULL END WHERE username = $1", [username, isCustom, isPreset ? characterId : DEFAULT_CHARACTER_ID, isCustom ? characterId.slice("custom-".length) : null]);
    if (!result.rowCount) return { error: "Account not found." };
  } else {
    return enqueueUserWrite(async () => {
      const records = await users();
      const record = records.find((item) => item.username === username);
      if (!record) return { error: "Account not found." };
      record.characterId = characterId;
      await saveUsers(records);
      return { characterId };
    });
  }
  return { characterId };
}

export async function revokeSession(value: unknown) {
  if (typeof value !== "string") return;
  if (database) {
    // Only the first revocation starts removal work; the notifier retries outages in the background.
    const result = await database.query<{ username: string }>("UPDATE app_sessions SET revoked_at = now() WHERE token_hash = $1 AND revoked_at IS NULL RETURNING username", [tokenHash(value)]);
    if (result.rows[0]) signInsEnded(result.rows[0].username);
  } else {
    const session = sessions.get(value);
    sessions.delete(value);
    if (session) signInsEnded(session.username);
  }
}
