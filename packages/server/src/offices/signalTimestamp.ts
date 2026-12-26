/** Epoch milliseconds on the process clock, unaffected by later system clock corrections. */
export const signalTimestampMs = () => performance.timeOrigin + performance.now();
