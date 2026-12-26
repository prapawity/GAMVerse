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
import { villageApi } from "./villageClient";
import { VillageOffice, ownsVillageOffice } from "./villageOffice";
import { VillageShelf } from "./VillageShelf";
import { VillagePreviewMap } from "./VillagePreviewMap";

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
    heading = useRef<HTMLHeadingElement>(null),
    wasPreview = useRef(false),
    attemptedLanguage = useRef<string | null>(null);
  useEffect(() => {
    office.start();
    return () => office.dispose();
  }, [office]);
  useImperativeHandle(ref, () => ({ beforeClose: office.beforeClose }), [
    office,
  ]);
  useLayoutEffect(() => {
    if (view.preview && !wasPreview.current)
      heading.current?.focus({ preventScroll: true });
    else if (!view.preview && wasPreview.current)
      openButton.current?.focus({ preventScroll: true });
    wasPreview.current = view.preview !== null;
  }, [view.preview]);
  useEffect(() => {
    if (view.preview?.language === language) attemptedLanguage.current = null;
    else if (
      view.preview &&
      !view.pending &&
      attemptedLanguage.current !== language
    ) {
      attemptedLanguage.current = language;
      void office.preview(language);
    }
  }, [office, view.preview, view.pending, language]);
  const { status, preview, pending, problem } = view,
    busy = pending !== null;
  const problemText = problem ? say(`village.problem.${problem}`) : null;
  const action =
    status?.state === "village"
      ? "restore"
      : status?.state === "restored"
        ? "return"
        : "move";
  return (
    <section className="calm-part village-office" aria-busy={busy}>
      <h3>{say("village.title")}</h3>
      {problemText && (
        <div className="village-feedback" role="alert">
          <p>{problemText}</p>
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
          <p role="status">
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
        <p role="status">{say(`village.saved.${view.notice}`)}</p>
      )}
      {pending === "switch" || pending === "place" ? (
        <p role="status">{say("village.saving")}</p>
      ) : pending === "preview" ? (
        <p role="status">{say("village.previewLoading")}</p>
      ) : pending === "load" ? (
        <p role="status">{say("village.loading")}</p>
      ) : null}
      {status && (
        <p>
          {say("village.current", {
            name: say(
              status.state === "village" || status.state === "native"
                ? "village.village"
                : "village.original",
            ),
          })}
        </p>
      )}
      {status?.state === "native" ? (
        <p>{say("village.native")}</p>
      ) : preview ? (
        <section className="village-preview">
          <h4 ref={heading} tabIndex={-1}>
            {say("village.previewTitle")}
          </h4>
          <VillagePreviewMap layout={preview.layout} />
          <ul className="village-counts">
            <li>{say("village.desks", { count: preview.desks })}</li>
            <li>{say("village.ownedDesks", { count: preview.ownedDesks })}</li>
            {preview.action === "move" && (
              <li>{say("village.placed", { count: preview.placed })}</li>
            )}
            <li>{say("village.shelfCount", { count: preview.shelfCount })}</li>
            <li>{say("village.bookings", { count: preview.bookings })}</li>
          </ul>
          <p>
            {say(
              preview.action === "restore"
                ? "village.keepVillage"
                : "village.keepOriginal",
            )}
          </p>
          <p>{say("village.help", { name: VILLAGE_SHELF_NAME })}</p>
          <div className="village-actions">
            <Button
              word={say("village.notNow")}
              stopped={pending === "switch" || pending === "place"}
              onPress={office.beforeClose}
            />
            <Button
              icon="tick"
              kind="main"
              word={say(`village.${preview.action}`)}
              busy={pending === "switch"}
              stopped={
                busy ||
                problem === "unknown" ||
                problem === "denied" ||
                preview.language !== language
              }
              onPress={() => void office.confirm()}
            />
          </div>
        </section>
      ) : (
        status && (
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
              stopped={busy || problem === "denied" || problem === "unknown"}
              onPress={() => void office.preview(language)}
            />
          </>
        )
      )}
      {status?.state === "village" && view.shelf && !preview && (
        <VillageShelf
          shelf={view.shelf}
          busy={busy || problem === "denied"}
          unknown={problem === "unknown"}
          place={(id, name) => void office.place(id, name)}
        />
      )}
    </section>
  );
});
/** This guard also prevents reads for admins or maintainers who are not the actual owner. */
export const OfficeVillagePanel = forwardRef<VillagePanelHandle, Props>(
  function OfficeVillagePanel(props, ref) {
    return ownsVillageOffice(props.ownerUsername, props.username) ? (
      <Panel key={`${props.endpoint}:${props.officeId}`} ref={ref} {...props} />
    ) : null;
  },
);
