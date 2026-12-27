import { ScreenTrial } from "../entry/ScreenTrial";
import type { ReactNode } from "react";

interface DeviceCheckLayoutProps {
  preview: ReactNode; devices: ReactNode; note: ReactNode; background: ReactNode; noise: ReactNode; line: ReactNode;
  trial?: ReactNode; previewStatus?: ReactNode;
  /** Only office entry separates capture controls from device preferences. */
  entryAside?: ReactNode;
}
export function DeviceCheckLayout({ preview, trial, previewStatus, devices, note, background, noise, line, entryAside }: DeviceCheckLayoutProps) {
  if (entryAside !== undefined) return <>
    <div className="way-in-device-columns">
      <div className="way-in-preview">
        <div className="e-check">{preview}</div>
        <div className="way-in-trials">{trial}<ScreenTrial /></div>
        {previewStatus}
      </div>
      <div className="way-in-options">{devices}{note}{background}{noise}</div>
    </div>
    <div className="way-in-entry-options">{line}{entryAside}</div>
  </>;
  return <><div className="e-check is-pair"><div>{preview}{trial}{previewStatus}</div>{devices}</div>{note}{background}{noise}{line}</>;
}
