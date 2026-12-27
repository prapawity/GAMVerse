import { OfficeLayoutMap } from "./OfficeLayoutMap";
import { useMemo } from "react";
import type { RoomLayout } from "@gammyverse/shared";
import { useWords } from "../words/useWords";
import { officeLayoutPreview } from "./officeLayoutPreview";

export function CreateLayoutPreview({
  layout,
  loading,
  failed,
}: {
  layout: RoomLayout | null;
  loading: boolean;
  failed: boolean;
}) {
  const say = useWords(),
    preview = useMemo(
      () => (layout ? officeLayoutPreview(layout) : null),
      [layout],
    );
  return (
    <section className="calm-part office-layout-preview">
      <h3>{say("create.previewTitle")}</h3>
      {loading && <p role="status">{say("create.previewLoading")}</p>}
      {failed && <p role="alert">{say("create.previewFailed")}</p>}
      {preview && (
        <>
          <p className="office-layout-summary">
            {say("create.tenSummary", {
              desks: preview.desks,
              rooms: preview.meetingRooms,
              seats: preview.teams[0]?.seats ?? 0,
            })}
          </p>
          <OfficeLayoutMap preview={preview} />
          <p>{say("create.previewHelp")}</p>
        </>
      )}
    </section>
  );
}
