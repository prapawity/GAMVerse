import { focusVillageElement } from "./villageFocus";
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { VILLAGE_SHELF_NAME, type VillageStatus } from "@gammyverse/shared";
import { Button } from "../kit";
import { useShownSettings } from "../../settings/browserSettings";
import { useWords } from "../words/useWords";
import { villageApi, type VillagePreviewSelection } from "./villageClient";
import { VillageOffice, ownsVillageOffice } from "./villageOffice";
import { VillageShelf } from "./VillageShelf";
import { VillageMoveReview } from "./VillageMoveReview";
import { VillageHistory } from "./VillageHistory";

export interface VillagePanelHandle {
  beforeClose(): boolean;
}
interface Props {
  endpoint: string;
  officeId: string;
  ownerUsername: string;
  username: string;
  onChanged(): void;
  onLocate?(point: NonNullable<VillageStatus["placedProp"]>): void;
}
const Panel = forwardRef<VillagePanelHandle, Props>(function VillagePanel(
  { endpoint, officeId, onChanged, onLocate },
  ref,
) {
  const say = useWords(),
    { language } = useShownSettings(),
    callbacks = useRef({ onChanged, onLocate });
  callbacks.current = { onChanged, onLocate };
  const [office] = useState(
    () =>
      new VillageOffice(villageApi(endpoint, officeId), () =>
        callbacks.current.onChanged(),
      ),
  );
  const view = useSyncExternalStore(office.subscribe, office.read, office.read),
    openButton = useRef<HTMLButtonElement>(null),
    heading = useRef<HTMLHeadingElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null),
    wasPreview = useRef(false),
    attemptedLanguage = useRef<string | null>(null),
    notice = useRef<HTMLParagraphElement>(null),
    problemBox = useRef<HTMLDivElement>(null);
  useEffect(() => {
    office.start();
    return () => office.dispose();
  }, [office]);
  useImperativeHandle(ref, () => ({ beforeClose: office.beforeClose }), [
    office,
  ]);
  useLayoutEffect(() => {
    if (view.preview && !wasPreview.current)
      focusVillageElement(heading.current);
    else if (!view.preview && wasPreview.current)
      focusVillageElement(
        returnFocus.current?.isConnected
          ? returnFocus.current
          : openButton.current,
      );
    wasPreview.current = view.preview !== null;
  }, [view.preview]);
  useLayoutEffect(() => {
    if (view.notice && view.notice !== "read")
      focusVillageElement(notice.current);
  }, [view.notice]);
  useEffect(() => {
    if (view.preview?.language === language) attemptedLanguage.current = null;
    else if (
      view.preview &&
      !view.pending &&
      attemptedLanguage.current !== language
    ) {
      attemptedLanguage.current = language;
      void office.preview(language, view.selection ?? undefined);
    }
  }, [office, view.preview, view.selection, view.pending, language]);
  useLayoutEffect(() => {
    if (view.problem) focusVillageElement(problemBox.current);
  }, [view.problem]);
  const { status, preview, pending, problem } = view,
    busy = pending !== null,
    writing = pending === "switch" || pending === "place";
  const denied = problem === "denied" || problem === "unknown",
    action =
      status?.state === "village"
        ? "restore"
        : status?.state === "restored"
          ? "return"
          : "move";
  const requestPreview = (selection?: VillagePreviewSelection) => {
    returnFocus.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    void office.preview(language, selection);
  };
  return (
    <section className="calm-part village-office" aria-busy={busy}>
      <h3>{say("village.title")}</h3>
      {problem && (
        <div
          ref={problemBox}
          tabIndex={-1}
          className="village-feedback"
          role="alert"
        >
          <p>{say(`village.problem.${problem}`)}</p>
          <Button
            icon="turn"
            word={say("village.readCurrent")}
            busy={busy}
            onPress={() => void office.load()}
          />
        </div>
      )}
      {view.notice === "read" && <p role="status">{say("village.read")}</p>}
      {view.notice === "placed" && (
        <div className="village-actions">
          <p ref={notice} tabIndex={-1} role="status">
            {say("village.saved.placed", { name: view.placedName ?? "" })}
          </p>
          {view.placed && onLocate && (
            <Button
              icon="map"
              word={say("village.locate")}
              onPress={() => callbacks.current.onLocate?.(view.placed!)}
            />
          )}
        </div>
      )}
      {view.notice && view.notice !== "placed" && view.notice !== "read" && (
        <p ref={notice} tabIndex={-1} role="status">
          {say(`village.saved.${view.notice}`)}
        </p>
      )}
      {writing ? (
        <p role="status">{say("village.saving")}</p>
      ) : pending === "preview" ? (
        <div className="village-actions">
          <p role="status">{say("village.previewLoading")}</p>
          <Button word={say("cancel")} onPress={office.beforeClose} />
        </div>
      ) : pending === "load" ? (
        <p role="status">{say("village.loading")}</p>
      ) : null}
      {status && (
        <p>
          {say("village.current", {
            name: say(
              status.tenTeams
                ? "village.layout.ten-teams"
                : status.state === "village" || status.state === "native"
                  ? "village.village"
                  : "village.original",
            ),
          })}
        </p>
      )}
      {preview && (
        <VillageMoveReview
          preview={preview}
          status={status}
          busy={busy}
          writing={writing}
          problem={problem}
          heading={heading}
          cancel={office.beforeClose}
          confirm={() => void office.confirm()}
        />
      )}
      {status && (
        <div className="village-options" hidden={!!preview}>
          {status.tenTeams ? (
            <p>{say("village.tenUsing")}</p>
          ) : (
            <Button
              buttonRef={status.state === "native" ? openButton : undefined}
              wide
              icon="map"
              word={say("village.tenPreview")}
              stopped={busy || denied}
              onPress={() => requestPreview({ action: "expand" })}
            />
          )}
          {status.state === "native" ? (
            <p>
              {say(
                status.history?.length
                  ? "village.nativeHistory"
                  : "village.native",
              )}
            </p>
          ) : (
            <>
              <p>{say("village.help", { name: VILLAGE_SHELF_NAME })}</p>
              <p>
                {say(
                  status.state === "village"
                    ? "village.keepVillage"
                    : "village.keepOriginal",
                )}
              </p>
              <Button
                buttonRef={openButton}
                icon={action === "move" ? "map" : "undo"}
                word={say(
                  action === "move" ? "village.preview" : `village.${action}`,
                )}
                stopped={busy || denied}
                onPress={() => requestPreview()}
              />
            </>
          )}
          {status.state === "village" && view.shelf && (
            <VillageShelf
              shelf={view.shelf}
              busy={busy || problem === "denied"}
              unknown={problem === "unknown"}
              place={(id, name) => void office.place(id, name)}
            />
          )}
          {status.history && (
            <VillageHistory
              entries={status.history}
              busy={busy || denied}
              preview={(archiveId) =>
                requestPreview({ action: "history", archiveId })
              }
            />
          )}
        </div>
      )}
    </section>
  );
});
/** The actual owner guard prevents reads as well as writes for other administrators and maintainers. */
export const OfficeVillagePanel = forwardRef<VillagePanelHandle, Props>(
  function OfficeVillagePanel(props, ref) {
    return ownsVillageOffice(props.ownerUsername, props.username) ? (
      <Panel key={`${props.endpoint}:${props.officeId}`} ref={ref} {...props} />
    ) : null;
  },
);
