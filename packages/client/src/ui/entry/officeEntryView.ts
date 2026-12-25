import { connectionBannerView, type ConnectionBannerView, type ConnectionStatus } from "../connection/connectionBannerView";
import type { ConnectionProblem } from "../connection/officeRejoin";
import { sayNow } from "../words/sayNow";
import { serverText } from "../words/serverText";
import { WAIT_TEXT } from "./waitText";

/** What stands over the office before the first entry. From the first failure or 5 seconds on there is a way back. */
export function officeEntryView(name: string, status: ConnectionStatus, problem: ConnectionProblem | null, slow: boolean): ConnectionBannerView {
  if (!problem) return { text: `${sayNow("wait.office", { name })}${slow ? ` ${WAIT_TEXT.slow}` : ""}`, waiting: true, actions: slow ? ["lobby"] : [] };
  const said = connectionBannerView(status === "connected" ? "connecting" : status, problem)!, view = { ...said, text: serverText(said.text) };
  return view.waiting ? { ...view, actions: ["tryNow", "lobby"] } : view;
}
