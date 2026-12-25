import { connectionBannerView, type ConnectionBannerView, type ConnectionStatus } from "../connection/connectionBannerView";
import type { ConnectionProblem } from "../connection/officeRejoin";
import { WAIT_TEXT } from "./waitText";

/** What stands over the office before the first entry. From the first failure or 5 seconds on there is a way back. */
export function officeEntryView(name: string, status: ConnectionStatus, problem: ConnectionProblem | null, slow: boolean): ConnectionBannerView {
  if (!problem) return { text: `Opening ${name}…${slow ? ` ${WAIT_TEXT.slow}` : ""}`, waiting: true, actions: slow ? ["lobby"] : [] };
  const view = connectionBannerView(status === "connected" ? "connecting" : status, problem)!;
  return view.waiting ? { ...view, actions: ["tryNow", "lobby"] } : view;
}
