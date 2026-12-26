import { isGestureId } from "./people/gestures.js";
import { isHandThingId } from "./people/things/index.js";

export interface PersonSignalInput {
  id: string;
}

function hasSignalId(value: unknown): value is PersonSignalInput {
  return typeof value === "object" && value !== null && "id" in value && typeof value.id === "string";
}
export function isValidGestureInput(value: unknown): value is PersonSignalInput {
  return hasSignalId(value) && (value.id === "" || isGestureId(value.id));
}
export function isValidHandThingInput(value: unknown): value is PersonSignalInput {
  return hasSignalId(value) && (value.id === "" || isHandThingId(value.id));
}

export function isValidDanceInput(value: unknown): value is { toggle: true } {
  return typeof value === "object" && value !== null && "toggle" in value && value.toggle === true;
}
