import { Client, Pool } from "pg";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

// Resolved from the package root: tsx runs src/ while the esbuild bundle runs from dist/, so a file-relative URL differs between them.
const MIGRATIONS_DIRECTORY = join(process.cwd(), "migrations");

const databaseUrl = process.env.DATABASE_URL;
const hasDatabaseConfig = Boolean(databaseUrl || process.env.PGHOST || process.env.PGDATABASE);
if (process.env.NODE_ENV === "production" && !hasDatabaseConfig) {
  throw new Error("Set DATABASE_URL or PostgreSQL connection environment variables in production.");
}

const dbPoolMax = Number(process.env.DB_POOL_MAX ?? 10);
if (!Number.isInteger(dbPoolMax) || dbPoolMax < 1 || dbPoolMax > 100) {
  throw new Error("DB_POOL_MAX must be an integer between 1 and 100.");
}

const CONNECT_LIMIT_MS = 5_000;
/** A connection can die without a word, for example when the database moves to another machine. Without a limit a query on it never ends. */
export const QUERY_LIMIT_MS = 5_000;

const connection = {
  ...(databaseUrl ? { connectionString: databaseUrl } : {}),
  connectionTimeoutMillis: CONNECT_LIMIT_MS,
  keepAlive: true,
  application_name: "gammyverse-office",
};
export const database = hasDatabaseConfig
  ? new Pool({ ...connection, max: dbPoolMax, idleTimeoutMillis: 30_000, query_timeout: QUERY_LIMIT_MS, statement_timeout: QUERY_LIMIT_MS })
  : null;

database?.on("error", () => console.error("Unexpected idle PostgreSQL client error."));
// A transaction gives its connection back also after a query without an answer. The next query would wait behind that
// one, so the connection is closed instead of kept.
database?.on("release", (_error, client) => {
  if ((client as unknown as { readyForQuery?: boolean }).readyForQuery === false) void client.end().catch(() => undefined);
});

export async function initializeDatabase() {
  if (!database) return;
  const migrations = [
    { version: 1, file: "001_production.sql" },
    { version: 2, file: "002_offices_and_roles.sql" },
    { version: 3, file: "003_account_recovery.sql" },
    { version: 4, file: "004_private_voice_zones.sql" },
    { version: 5, file: "005_office_rooms.sql" },
    { version: 6, file: "006_shared_layout_rooms.sql" },
    { version: 7, file: "007_single_office_map.sql" },
    { version: 8, file: "008_remove_office_maps.sql" },
    { version: 9, file: "009_character_profiles.sql" },
    { version: 10, file: "010_blocky_character_profiles.sql" },
    { version: 11, file: "011_user_character_models.sql" },
    { version: 12, file: "012_office_activity.sql" },
    { version: 13, file: "013_office_map_layouts.sql" },
    { version: 14, file: "014_protagonist_character_profiles.sql" },
    { version: 15, file: "015_expand_character_id.sql" },
    { version: 16, file: "016_remove_protagonist_characters.sql" },
    { version: 17, file: "017_add_quaternius_zombie_character.sql" },
    { version: 18, file: "018_office_owned_props.sql" },
    { version: 19, file: "019_user_nickname.sql" },
    { version: 20, file: "020_maintainer_audit.sql" },
    { version: 21, file: "021_account_suspension.sql" },
    { version: 22, file: "022_office_chat_messages.sql" },
    { version: 23, file: "023_polygonal_mind_character_presets.sql" },
    { version: 24, file: "024_kaykit_character_presets.sql" },
    { version: 25, file: "025_office_user_availability_compat.sql" },
    { version: 26, file: "026_office_desks_compat.sql" },
    { version: 27, file: "027_character_presets_compat.sql" },
    { version: 28, file: "028_office_share_links.sql" },
    { version: 29, file: "029_office_share_link_creator_cleanup.sql" },
    { version: 30, file: "030_runtime_diagnostics.sql" },
    { version: 31, file: "031_platform_feature_flags.sql" },
    { version: 32, file: "032_meeting_reservations.sql" },
    { version: 33, file: "033_meeting_reservation_attendees.sql" },
    { version: 34, file: "034_character_model_upload_limit.sql" },
    { version: 35, file: "035_google_identities.sql" },
    { version: 36, file: "036_google_sign_in_flag.sql" },
    { version: 37, file: "037_hero_character_presets.sql" },
    { version: 38, file: "038_anime_character_presets.sql" },
    { version: 39, file: "039_more_anime_presets.sql" },
    { version: 40, file: "040_attack_titan_presets.sql" },
    { version: 41, file: "041_office_creation_flag.sql" },
    { version: 42, file: "042_office_history_and_undo.sql" },
    { version: 43, file: "043_office_handover.sql" },
    { version: 44, file: "044_office_chat_reads.sql" },
    { version: 45, file: "045_registration_flag.sql" },
    { version: 46, file: "046_kept_work.sql" },
    { version: 47, file: "047_help_contact.sql" },
    { version: 48, file: "048_booking_notices.sql" },
    { version: 49, file: "049_village_transfers.sql" },
    { version: 50, file: "050_revision_layout_kind.sql" },
    { version: 51, file: "051_ten_team_village_history.sql" },
    { version: 52, file: "052_password_recovery_requests.sql" },
    { version: 53, file: "053_back_soon_availability.sql" },
    { version: 54, file: "054_original_guilds.sql" },
    { version: 55, file: "055_supplied_characters.sql" },
    { version: 56, file: "056_pirate_characters.sql" },
    { version: 57, file: "057_activity_flags.sql" },
    { version: 58, file: "058_badminton.sql" },
    { version: 59, file: "059_pingpong.sql" },
    { version: 60, file: "060_golf.sql" },
    { version: 61, file: "061_football.sql" },
    { version: 62, file: "062_tennis.sql" },
    { version: 63, file: "063_kart.sql" },
  ];
  // A connection of its own without a time limit: a migration may take long, and two processes wait for each other here.
  const client = new Client(connection);
  await client.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(724031105)");
    await client.query(`CREATE TABLE IF NOT EXISTS app_schema_migrations (
      version integer PRIMARY KEY,
      applied_at timestamptz NOT NULL DEFAULT now()
    )`);
    for (const migration of migrations) {
      const applied = await client.query("SELECT version FROM app_schema_migrations WHERE version = $1", [migration.version]);
      if (applied.rowCount === 0) {
        const sql = await readFile(join(MIGRATIONS_DIRECTORY, migration.file), "utf8");
        await client.query(sql);
        await client.query("INSERT INTO app_schema_migrations(version) VALUES ($1)", [migration.version]);
      }
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    await client.end();
  }
}

export async function databaseIsReady() {
  if (!database) return process.env.NODE_ENV !== "production";
  await database.query("SELECT 1");
  return true;
}

export async function closeDatabase() {
  await database?.end();
}
