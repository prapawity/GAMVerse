import { foundParts } from "../kit/found";
import type { Place } from "./frameState";

/** The places whose name holds what was typed, in their order. Nothing typed: all of them. */
export const found = (places: readonly Place[], typed: string): readonly Place[] =>
  typed.trim() ? places.filter(({ name }) => foundParts(name, typed).some((part) => part.found)) : places;
