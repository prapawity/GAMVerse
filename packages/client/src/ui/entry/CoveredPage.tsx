import type { ReactNode } from "react";

/** A page that is not ready yet stays under its cover: no mouse, no keyboard and no screen reader gets to it. */
export function CoveredPage({ cover, className, children }: { cover: ReactNode; className: string; children: ReactNode }) {
  return <><main inert={Boolean(cover)} className={className}>{children}</main>{cover}</>;
}
