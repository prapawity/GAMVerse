/** Yield before the next frame, including on browsers without requestIdleCallback. */
const SLICE_MS = 3, RESERVE_MS = 1;

export function idleSlice(step: (endMs: number) => void): () => void {
  let idle: number | undefined, timer: number | undefined;
  const frame = requestAnimationFrame(() => {
    if (!window.requestIdleCallback) {
      timer = window.setTimeout(() => step(performance.now() + SLICE_MS), 0);
      return;
    }
    idle = window.requestIdleCallback(deadline => {
      const available = deadline.timeRemaining() - RESERVE_MS;
      step(performance.now() + Math.max(0, Math.min(available, SLICE_MS)));
    });
  });
  return () => {
    cancelAnimationFrame(frame);
    if (idle !== undefined) window.cancelIdleCallback(idle);
    if (timer !== undefined) window.clearTimeout(timer);
  };
}
