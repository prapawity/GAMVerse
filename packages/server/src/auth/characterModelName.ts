/** Encoded names allow Unicode filenames in HTTP headers. Decode exactly once. */
export function characterModelName(encoded: string | undefined, legacy: string | undefined): string | undefined | null {
  if (encoded === undefined) return legacy;
  try { return decodeURIComponent(encoded); }
  catch { return null; }
}
