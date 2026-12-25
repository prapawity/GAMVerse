import type { Pool } from "pg";
import { database } from "./db.js";

const HELP_CONTACT_KEY = "help_contact";

/** Name and telephone number of the person who looks after GAMVerse. Shown to people who cannot sign in. */
export async function readHelpContact(store: Pick<Pool, "query"> | null = database): Promise<string | null> {
  if (!store) return null;
  const { rows } = await store.query<{ content: string }>("SELECT content FROM app_platform_texts WHERE text_key = $1", [HELP_CONTACT_KEY]);
  return rows[0]?.content ?? null;
}

export async function saveHelpContact(contact: string | null, store: Pick<Pool, "query"> | null = database): Promise<void> {
  if (!store) throw new Error("The contact needs the database.");
  if (contact === null) await store.query("DELETE FROM app_platform_texts WHERE text_key = $1", [HELP_CONTACT_KEY]);
  else await store.query("INSERT INTO app_platform_texts(text_key, content) VALUES ($1, $2) ON CONFLICT (text_key) DO UPDATE SET content = EXCLUDED.content, updated_at = now()", [HELP_CONTACT_KEY, contact]);
}
