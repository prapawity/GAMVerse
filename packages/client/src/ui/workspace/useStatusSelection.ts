import { useEffect, useRef, useState } from "react";
import type { UserStatus } from "@gammyverse/shared";
import { stateConfirmation, stateOf } from "../office/people";
import type { Say } from "../words/words";
import type { Said } from "../frame/said";
import { StatusSelection } from "./statusSelection";

type Options = {
  officeId: string | null;
  room: { readonly sessionId: string } | null;
  save(status: UserStatus): Promise<boolean>;
  journeys: { toRestroom(): boolean; cancelRestroom(): void };
  tell(text: Said): void;
  say: Say;
};
export function useStatusSelection(options: Options) {
  const current = useRef(options);
  current.current = options;
  const [selection] = useState(() => new StatusSelection({
    context: () => current.current.officeId && current.current.room ? current.current.officeId + "/" + current.current.room.sessionId : null,
    save: status => current.current.save(status),
    saved: status => current.current.tell(stateConfirmation(stateOf(status), current.current.say)),
    visitRestroom: () => current.current.journeys.toRestroom(),
    cancelRestroom: () => current.current.journeys.cancelRestroom(),
    visitFailed: () => current.current.tell(["status.restroomFailed"]),
  }));
  useEffect(() => () => selection.invalidate(), [options.officeId, options.room, selection]);
  return selection.select;
}
