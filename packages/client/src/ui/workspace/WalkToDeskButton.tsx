type Props = { hasDesk: boolean; atDesk: boolean; disabled: boolean; onWalkToDesk(): void };

/** The action remains visible when unavailable so its location is consistent in 2D and 3D. */
export function WalkToDeskButton({ hasDesk, atDesk, disabled, onWalkToDesk }: Props) {
  const label = !hasDesk ? "Claim a desk to use Walk to desk" : atDesk ? "Already at your desk" : "Walk to desk";
  return <button type="button" className="dock-button" aria-label={label} title={label} disabled={disabled || !hasDesk || atDesk} onClick={onWalkToDesk}>
    <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 11h18M5 11v9m14-9v9M7 11V4h10v7M10 7h4"/></svg>
  </button>;
}
