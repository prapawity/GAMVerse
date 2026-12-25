/**
 * A place for a word that changes. It is as wide as the longest word that can stand there, so that nothing beside it moves
 * when "Turn on mic" becomes "Turn off mic".
 */
export function Slot({ word, words = [] }: { word: string; words?: readonly string[] }) {
  const others = [...new Set(words)].filter((other) => other !== word);
  if (others.length === 0) return <span>{word}</span>;
  return <span className="k-slot"><span>{word}</span>{others.map((other) => <span key={other} aria-hidden="true">{other}</span>)}</span>;
}
