import { useLayoutEffect, useState, useSyncExternalStore } from "react";
import { OfficeShareLinks, type ShareOffice } from "./officeShareLinks";
import { ShareOfficeDialog } from "./ShareOfficeDialog";

export function useOfficeShareLinks(endpoint: string, origin: string, sessionKey: string | null) {
  const [shares] = useState(() => new OfficeShareLinks(endpoint, origin));
  const state = useSyncExternalStore(shares.subscribe, shares.read);
  const [listed, setListed] = useState(false);
  useLayoutEffect(() => () => shares.close(), [shares, sessionKey]);
  return {
    /** The window with every link that works now. */
    open: (office: ShareOffice) => { setListed(true); void shares.open(office); },
    /** Makes a link without that window. */
    make: async (office: ShareOffice, kind: "once" | "many") => { setListed(false); if (state.office?.id !== office.id) await shares.open(office); await (kind === "once" ? shares.createOneTime() : shares.create()); },
    /** The newest one-time link, else the link for many. */
    link: listed ? null : state.oneTimeUrl ?? state.url, busy: state.busy !== null, failed: !listed && state.error !== null, forget: shares.close,
    dialog: listed && state.office && <ShareOfficeDialog state={state} onClose={shares.close} onCreate={() => void shares.create()}
      onCreateOneTime={() => void shares.createOneTime()}
      onCopy={() => void shares.copy(url => navigator.clipboard.writeText(url))}
      onCopyOneTime={() => void shares.copyOneTime(url => navigator.clipboard.writeText(url))}
      onRevoke={id => void shares.revoke(id)} onRefresh={() => void shares.refresh()} />,
  };
}
