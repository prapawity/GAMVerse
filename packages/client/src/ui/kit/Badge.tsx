import { badgeText } from "./found";

/** How much is new. name is what screen readers hear, for example "3 new messages". */
export function Badge({ count, name }: { count: number; name: string }) {
  const text = badgeText(count);
  return text === null ? null : <span className="k-badge"><span aria-hidden="true">{text}</span><span className="k-heard-only">{name}</span></span>;
}
