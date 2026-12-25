import type { Said } from "../frame/said";

export type MediaSource = "microphone" | "camera" | "screen_share";
const ALL_OFF = { microphone: "media.allMicsOff", camera: "media.allCamerasOff", screen_share: "media.allScreensOff" } as const;

/** Asks the server to turn something off for one colleague, or for everybody when person is null. The server decides who may. Gives the sentence about how it went. */
export async function turnOffOthers(endpoint: string, officeId: string, source: MediaSource, person: { readonly username: string; readonly name: string } | null, send: typeof fetch = fetch): Promise<{ readonly text: Said; readonly problem: boolean }> {
  try {
    const response = await send(`${endpoint}/media/moderate`, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ officeId, targetUsername: person?.username, source, all: person === null }) });
    if (response.ok) return { text: person ? ["media.otherOff", { name: person.name }] : [ALL_OFF[source]], problem: false };
  } catch { /* said below */ }
  return { text: ["media.moderateFailed"], problem: true };
}
