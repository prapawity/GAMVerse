/** Longest stretch of building before the browser gets to draw and answer clicks, and the pause it gets. */
const STRETCH_MS = 6, PAUSE_MS = 8;

type Waiting = () => void;
const waiting: Waiting[] = [];
let running = false;

function work(): void {
  const startedAt = performance.now();
  while (waiting.length && performance.now() - startedAt < STRETCH_MS) waiting.shift()!();
  running = waiting.length > 0;
  if (running) setTimeout(work, PAUSE_MS);
}

/** Runs `build` when it is its turn: when a hundred people arrive together, their figures appear one after the other instead of freezing the office. */
export function buildInTurn<T>(build: () => T): Promise<T> {
  return new Promise((resolve, reject) => {
    waiting.push(() => { try { resolve(build()); } catch (error) { reject(error); } });
    if (!running) { running = true; setTimeout(work, 0); }
  });
}
