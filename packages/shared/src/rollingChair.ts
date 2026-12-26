export type RollingChairInput = { seated: boolean } | { toggle: true };

export function isValidRollingChairInput(value: unknown): value is RollingChairInput {
  if (typeof value !== "object" || value === null) return false;
  const input = value as Record<string, unknown>;
  return (typeof input.seated === "boolean" && input.toggle === undefined)
    || (input.toggle === true && input.seated === undefined);
}

/** A person can use only one way of travelling or sitting at a time. */
export function canSitOnRollingChair(person: { vehicleId?: string; sittingPropId?: string }, travelling: boolean): boolean {
  return !person.vehicleId && !person.sittingPropId && !travelling;
}
