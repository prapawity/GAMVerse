/**
 * Stops a request when its time is over, or when the given signal says that nobody waits for it any more. Made by hand,
 * because Safari before 17.4 and other browsers in use have no AbortSignal.any, and older ones no AbortSignal.timeout.
 */
export function requestSignal(limitMs: number, given?: AbortSignal): { signal: AbortSignal; done(): void } {
  const controller = new AbortController();
  const stop = () => controller.abort(given?.reason);
  const timer = setTimeout(() => controller.abort(new DOMException("too slow", "TimeoutError")), limitMs);
  if (given?.aborted) stop();
  given?.addEventListener("abort", stop);
  return { signal: controller.signal, done: () => { clearTimeout(timer); given?.removeEventListener("abort", stop); } };
}
