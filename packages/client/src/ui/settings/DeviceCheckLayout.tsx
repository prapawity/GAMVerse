import type { ReactNode } from "react";

interface DeviceCheckLayoutProps {
  preview: ReactNode; devices: ReactNode; note: ReactNode; background: ReactNode; noise: ReactNode; line: ReactNode;
  /** Only the office entry uses this column arrangement. Settings retains its existing order. */
  entryAside?: ReactNode;
}
export function DeviceCheckLayout({ preview, devices, note, background, noise, line, entryAside }: DeviceCheckLayoutProps) {
  if (entryAside !== undefined) return <div className="way-in-device-columns">
    <div className="way-in-preview">{entryAside}<div className="e-check">{preview}</div>{line}</div>
    <div className="way-in-options">{devices}{note}{background}{noise}</div>
  </div>;
  return <><div className="e-check is-pair">{preview}{devices}</div>{note}{background}{noise}{line}</>;
}
