export const SIGNAL_TIME_EVENT = "signal-time";

export function isSignalTime(value: unknown): value is { nowMs: number } {
  return (
    typeof value === "object" &&
    value !== null &&
    "nowMs" in value &&
    typeof value.nowMs === "number" &&
    Number.isFinite(value.nowMs) &&
    value.nowMs >= 0
  );
}
