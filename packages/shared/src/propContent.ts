const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

function stable(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stable).join(",")}]`;
  if (isRecord(value)) return `{${Object.keys(value).filter((key) => value[key] !== undefined).sort().map((key) => `${JSON.stringify(key)}:${stable(value[key])}`).join(",")}}`;
  return JSON.stringify(value);
}

/** The server owns collision and footprint, so they never decide whether two copies match. */
function editable(prop: unknown) {
  if (!isRecord(prop)) return prop;
  const { collision: _collision, width: _width, depth: _depth, ...rest } = prop;
  void _collision; void _width; void _depth;
  return { ...rest, elevation: typeof rest.elevation === "number" && rest.elevation > 0 ? rest.elevation : undefined };
}

/** Decides on both sides whether two copies of a piece of furniture are the same: for conflicts, and for a save whose answer was lost. */
export const samePropContent = (first: unknown, second: unknown) => stable(editable(first)) === stable(editable(second));
