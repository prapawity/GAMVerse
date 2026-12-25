/** Longer than a conversation goes on by itself after a planned restart (20 s, `PLANNED_RESTART_HOLD_MS` in the client). */
export const VOICE_REMOVAL_WATCH_MS = 30_000;
export const VOICE_REMOVAL_CHECK_MS = 1_000;

const VOICE_ROOM_NAME = /^office-([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})-/;
/** Every voice room of an office carries its id; other rooms on the same LiveKit have none. */
export const officeOfVoiceRoom = (roomName: string): string | undefined => VOICE_ROOM_NAME.exec(roomName)?.[1];

export type VoicePresence = { officeId: string; identity: string };
type Dependencies = {
  /** The names of all rooms at the media server. */
  rooms(): Promise<string[]>;
  identities(roomName: string): Promise<string[]>;
  /** Those of these people who may not be in that office any more, read from the database now. */
  withoutAccess<T extends VoicePresence>(people: readonly T[]): Promise<T[]>;
  remove(roomName: string, identities: string[]): Promise<void>;
  removed(count: number): void;
  /** Called once per outage. */
  failed(error: unknown): void;
};
const EVERY_OFFICE = "";

/**
 * Takes people whose access has ended out of the voice rooms, without the realtime service: a conversation goes on while
 * that restarts. It asks the database who may stay, so everybody else talks on, and looks again for a while, because
 * LiveKit lets somebody with an old ticket come back and may be out of reach at first. It never fails or waits for the caller.
 */
export class VoiceRemoval {
  private readonly untilMs = new Map<string, number>();
  private running = false;
  private again = false;
  private failing = false;
  private wake = () => {};
  constructor(private readonly dependencies: Dependencies) {}

  /** Call after the change is stored. Without an office every office is looked at. */
  begin(officeId: string = EVERY_OFFICE): void {
    this.untilMs.set(officeId.toLowerCase(), Date.now() + VOICE_REMOVAL_WATCH_MS);
    this.again = true;
    this.wake();
    if (!this.running) void this.run();
  }

  private async run(): Promise<void> {
    this.running = true;
    while (this.untilMs.size) {
      this.again = false;
      try { await this.look(); this.failing = false; }
      catch (error) { if (!this.failing) this.dependencies.failed(error); this.failing = true; }
      // A look that was under way when somebody was removed may have asked the database too early.
      if (!this.again) await this.pause();
      for (const [officeId, untilMs] of this.untilMs) if (untilMs <= Date.now()) this.untilMs.delete(officeId);
    }
    this.running = false;
  }

  private pause(): Promise<void> {
    return new Promise(resolve => {
      const timer = setTimeout(resolve, VOICE_REMOVAL_CHECK_MS);
      this.wake = () => { clearTimeout(timer); resolve(); };
    });
  }

  /** One room that does not answer keeps nobody in the others. */
  private async look(): Promise<void> {
    const rooms = (await this.dependencies.rooms()).flatMap(roomName => {
      const officeId = officeOfVoiceRoom(roomName);
      return officeId && (this.untilMs.has(EVERY_OFFICE) || this.untilMs.has(officeId)) ? [{ roomName, officeId }] : [];
    });
    const listed = await Promise.allSettled(rooms.map(async room => (await this.dependencies.identities(room.roomName)).map(identity => ({ ...room, identity }))));
    const present = listed.flatMap(result => result.status === "fulfilled" ? result.value : []);
    const strangers = present.length ? await this.dependencies.withoutAccess(present) : [];
    const removals = await Promise.allSettled(rooms.map(async ({ roomName }) => {
      const identities = strangers.filter(person => person.roomName === roomName).map(person => person.identity);
      if (identities.length) await this.dependencies.remove(roomName, identities);
      return identities.length;
    }));
    const count = removals.reduce((sum, result) => sum + (result.status === "fulfilled" ? result.value : 0), 0);
    if (count) this.dependencies.removed(count);
    const failure = [...listed, ...removals].find(result => result.status === "rejected");
    if (failure) throw failure.reason;
  }
}

/** What the API tells the realtime service when somebody may have lost access. */
const ENDS_ACCESS: readonly string[] = ["members/recheck", "members/kick-account", "offices/close"];
type Send<T> = (action: string, body: Record<string, unknown>) => Promise<T>;
/** The same messages also end voice directly, whether or not the realtime service hears them. */
export function alsoInVoice<T>(removal: Pick<VoiceRemoval, "begin">, send: Send<T>): Send<T> {
  return (action, body) => {
    if (ENDS_ACCESS.includes(action)) removal.begin(typeof body.officeId === "string" ? body.officeId : undefined);
    return send(action, body);
  };
}
