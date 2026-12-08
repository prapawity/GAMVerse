/** Creation stays disabled while the platform setting is off or unavailable. */
export function CreateOfficeButton({ enabled, busy, onClick }: { enabled: boolean | null; busy: boolean; onClick: () => void }) {
  const reason = enabled === false ? "Office creation is turned off by a maintainer." : enabled === null ? "Office creation availability is being checked or is unavailable." : undefined;
  return <button data-tutorial-target="lobby-create-office" className="lobby-button primary" type="button" disabled={enabled !== true || busy} title={reason} onClick={onClick}>＋ Create office</button>;
}
