/**
 * A worker that starts at its first use. The returned function gives null where it cannot run, for example when an
 * update has removed its file from the server: then `failed` is called once and the page does the work itself.
 */
export function sideThread<Answer>(start: () => Worker, answered: (answer: Answer) => void, failed: () => void): () => Worker | null {
  let thread: Worker | null | undefined;
  return () => {
    if (thread !== undefined) return thread;
    if (typeof Worker === "undefined") return (thread = null);
    const worker = start();
    worker.onmessage = ({ data }: MessageEvent<Answer>) => answered(data);
    worker.onerror = () => { thread = null; worker.terminate(); failed(); };
    return (thread = worker);
  };
}
