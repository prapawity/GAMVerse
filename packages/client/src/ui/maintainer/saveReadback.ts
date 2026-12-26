import { PlainError } from "../entry/plainRequest";

export type SaveReadback<T> =
  | { status: "saved"; value: T }
  | { status: "reread"; value: T; error: unknown }
  | { status: "refused" | "unknown"; error: unknown };

/** A lost reply does not tell us whether a write committed. Read the current server value without sending the write twice. */
export async function saveReadback<T>(
  save: () => Promise<T>,
  read: () => Promise<T>,
): Promise<SaveReadback<T>> {
  try {
    return { status: "saved", value: await save() };
  } catch (error) {
    if (
      error instanceof PlainError &&
      (error.failure.kind === "signedOut" ||
        (error.failure.kind === "refused" && (error.failure.status ?? 0) < 500))
    )
      return { status: "refused", error };
    try {
      return { status: "reread", value: await read(), error };
    } catch (readError) {
      return { status: "unknown", error: readError };
    }
  }
}

/** Do not overwrite text entered while the previous draft was being saved, or after an uncertain write. */
export function contactDraftAfterSave(
  current: string,
  submitted: string,
  saved: string | null,
  status: "saved" | "reread",
): string {
  return status === "saved" && current === submitted ? (saved ?? "") : current;
}
