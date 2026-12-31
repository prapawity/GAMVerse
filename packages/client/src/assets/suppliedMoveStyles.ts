export type SuppliedEffectKind = "beam" | "orb" | "slash" | "lightning" | "ring" | "shield" | "shadow" | "burst" | "petals" | "ice" | "web" | "claws";
type MoveStyle = { kind: SuppliedEffectKind; colour: string; second: string; pose: number; variant: number };

// Each entry follows its numbered Action image in the user-supplied archive.
const ACTIONS: readonly (readonly string[])[] = [
  ["beam orange", "beam yellow", "beam red", "slash blue", "claws violet", "lightning green", "orb red", "shield violet", "burst yellow", "ring white"],
  ["orb blue", "lightning blue", "burst pink", "lightning white", "burst sand", "ring green", "shadow black", "shadow red", "ice white", "burst white"],
  ["slash yellow", "ice blue", "slash red", "shield yellow", "beam blue", "burst red", "slash green", "beam green", "ice blue", "petals pink"],
  ["shadow violet", "slash yellow", "claws white", "ring orange", "burst white", "slash red", "shadow white", "shield green", "slash orange", "burst red"],
  ["burst red", "orb violet", "shadow violet", "beam blue", "slash red", "claws blue", "slash yellow", "ring violet", "ring white", "beam red"],
  ["slash red", "burst pink", "lightning yellow", "ring white", "ring blue", "slash orange", "petals violet", "slash pink", "claws sand", "slash green"],
  ["beam green", "burst yellow", "ring orange", "ice blue", "orb pink", "beam blue", "ring red", "claws red", "shadow violet", "burst sand"],
  ["burst yellow", "beam orange", "ring blue", "slash white", "ring green", "ring green", "beam pink", "ring green", "shadow violet", "slash yellow"],
  ["ice white", "slash white", "burst orange", "ring white", "burst sand", "claws white", "burst white", "beam orange", "slash red", "slash yellow"],
  ["web white", "beam blue", "shield blue", "lightning blue", "burst green", "claws white", "ring orange", "claws violet", "slash red", "burst violet"],
];
const COLOURS: Record<string, string> = { orange: "#ff9f32", yellow: "#ffe98b", red: "#ed4368", blue: "#6cddff", white: "#e5f8ff", green: "#91efad", violet: "#b978ff", black: "#574270", pink: "#ff91d2", sand: "#d9b77a" };

export function suppliedMoveStyle(id: string | undefined): MoveStyle | undefined {
  const match = id?.match(/^character-supplied-(\d{2})-(\d{2})$/);
  if (!match) return;
  const group = Number(match[1]) - 1, variant = Number(match[2]) - 1;
  const entry = ACTIONS[group]?.[variant];
  if (!entry) return;
  const [kind, tone] = entry.split(" ");
  return { kind: kind as SuppliedEffectKind, colour: COLOURS[tone!]!, second: group === 4 && variant === 1 ? "#fa5d83" : "#f4faff", pose: variant % 5, variant };
}
