import { useEffect, useState } from "react";

/** Copies a text and tells whether it worked. Null: nothing was copied yet, or the text is another one now. */
export function useCopied(about: unknown): { copied: boolean | null; copy(text: string): void } {
  const [copied, setCopied] = useState<boolean | null>(null);
  useEffect(() => setCopied(null), [about]);
  return { copied, copy: (text) => { void Promise.resolve().then(() => navigator.clipboard.writeText(text)).then(() => setCopied(true), () => setCopied(false)); } };
}
