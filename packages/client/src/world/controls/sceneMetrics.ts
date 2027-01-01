/** User timing stays dormant on the default 2D path. Only one switch can be pending. */
const PREFIX = "gamverse:3d:";
const PHASES = ["code", "handoff", "first-frame"] as const;
let pending = false;

/** Preparation precedes the editor lock. Report it separately from switching views. */
export async function measureEditorPreparation(prepare: () => Promise<boolean>): Promise<boolean> {
  const started = performance.now();
  const ready = await prepare();
  const name = PREFIX + "editor-preparation";
  performance.clearMeasures(name);
  if (ready) performance.measure(name, { start: started });
  return ready;
}

export function beginSceneSwitch(): void {
  pending = true;
  for (const phase of PHASES) performance.clearMeasures(PREFIX + phase);
  performance.clearMarks(PREFIX + "requested");
  performance.mark(PREFIX + "requested");
}

export function recordScenePhase(phase: "code" | "handoff"): void {
  if (pending) performance.measure(PREFIX + phase, PREFIX + "requested");
}

export function recordSceneFrame(): void {
  if (!pending) return;
  performance.measure(PREFIX + "first-frame", PREFIX + "requested");
  pending = false;
  performance.clearMarks(PREFIX + "requested");
}

export function cancelSceneSwitch(): void {
  pending = false;
  performance.clearMarks(PREFIX + "requested");
}
