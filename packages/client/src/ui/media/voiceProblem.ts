/**
 * Why there is no voice, as far as this browser can know it.
 * line: something between here and there. noAnswer: the office answers, the voice server does not.
 * blocked: the voice server answers, but no sound gets through in this network.
 */
export type VoiceProblem = "line" | "noAnswer" | "blocked";
/** How far a try came: asking for the ticket, reaching the voice server, opening the way for the sound, joined. */
export type VoiceStage = "ticket" | "server" | "path" | "joined";
/** Where voice has already worked, one failure is no proof that the network blocks it. */
const TRIES_BEFORE_BLOCKED_COUNT = { neverWorked: 1, hasWorked: 2 };

export function voiceProblem({ stage, pathTimedOut, pathFailures, hasWorked }: { stage: VoiceStage; pathTimedOut: boolean; /** In a row, with this one. */ pathFailures: number; hasWorked: boolean }): VoiceProblem {
  if (stage === "server") return "noAnswer";
  if (stage !== "path" || !pathTimedOut) return "line";
  return pathFailures >= TRIES_BEFORE_BLOCKED_COUNT[hasWorked ? "hasWorked" : "neverWorked"] ? "blocked" : "line";
}

/** Remembers over all tries of one session what is needed to name the problem. */
export class VoiceTries {
  private stage: VoiceStage = "ticket";
  private pathFailures = 0;
  private hasWorked = false;
  private pathFailed = false;
  reached(stage: VoiceStage): void {
    this.stage = stage;
    if (stage !== "joined") return;
    this.hasWorked = true;
    this.pathFailures = 0;
  }
  /** The short way did not open once in this session: every later try may use all servers that help to find a way. */
  get needsEveryServer(): boolean { return this.pathFailed; }
  get joined(): boolean { return this.stage === "joined"; }
  failed(pathTimedOut: boolean): VoiceProblem {
    const { stage } = this;
    if (stage === "path") this.pathFailed = true;
    this.pathFailures = stage === "path" && pathTimedOut ? this.pathFailures + 1 : 0;
    this.stage = "ticket";
    return voiceProblem({ stage, pathTimedOut, pathFailures: this.pathFailures, hasWorked: this.hasWorked });
  }
}
