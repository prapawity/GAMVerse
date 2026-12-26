/** Generated desk labels carry the team's full name before their individual desk number. Custom labels are left alone. */
export function teamNameFromDeskName(name: string): string | null {
  return /^(.+?)\s+(?:Office|·)\s+\d+$/i.exec(name)?.[1] ?? null;
}
