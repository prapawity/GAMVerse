import { isMovementSequence, type MovementInput } from "./inputDelivery.js";

export function isValidMovementInput(value: unknown): value is MovementInput {
  if (typeof value !== "object" || value === null) return false;
  const input = value as Record<string, unknown>;
  return (
    typeof input.x === "number" &&
    Number.isFinite(input.x) &&
    typeof input.z === "number" &&
    Number.isFinite(input.z) &&
    Math.abs(input.x) <= 1 &&
    Math.abs(input.z) <= 1 &&
    (input.sprint === undefined || typeof input.sprint === "boolean") &&
    (input.moveSeq === undefined || (isMovementSequence(input.moveSeq) && input.moveSeq > 0)) &&
    (input.facingYaw === undefined || (typeof input.facingYaw === "number" && Number.isFinite(input.facingYaw)))
  );
}

