import { mayEditMap } from "./memberAccess.js";

type LockResult = { granted: true } | { granted: false; error: string } | { granted: false; editorUsername: string | null };
type LockState = {
  features(): Promise<{ mapEditing: boolean }>;
  roles: ReadonlyMap<string, string>;
  usernames: ReadonlyMap<string, string>;
  publish(username: string | null): void;
};

export class MapEditLock {
  sessionId: string | null = null;
  username: string | null = null;

  constructor(private readonly state: LockState) {}

  release(id: string) {
    if (this.sessionId !== id) return;
    this.sessionId = null;
    this.username = null;
    this.state.publish(null);
  }

  async request(id: string, payload: unknown, reply: (result: LockResult) => void) {
    if (typeof payload !== "object" || payload === null || !("active" in payload) || typeof payload.active !== "boolean") return;
    if (!payload.active) return this.release(id);
    try {
      if (!(await this.state.features()).mapEditing) {
        reply({ granted: false, error: "Map editing is disabled platform-wide." });
        return;
      }
    } catch {
      reply({ granted: false, error: "Could not verify platform feature settings." });
      return;
    }
    if (!mayEditMap(this.state.roles.get(id))) {
      reply({ granted: false, error: "Only the office owner, an admin, or a maintainer can edit the map." });
      return;
    }
    if (this.sessionId && this.sessionId !== id) {
      reply({ granted: false, editorUsername: this.username });
      return;
    }
    this.sessionId = id;
    this.username = this.state.usernames.get(id) ?? null;
    this.state.publish(this.username);
    reply({ granted: true });
  }
}
