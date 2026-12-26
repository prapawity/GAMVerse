import { useMemo } from "react";
import type { RoomLayout } from "@gammyverse/shared";
import { useWords } from "../words/useWords";
import { officeLayoutPreview } from "./officeLayoutPreview";

export function CreateLayoutPreview({ layout, loading, failed }: { layout: RoomLayout | null; loading: boolean; failed: boolean }) {
  const say = useWords(), preview = useMemo(() => layout ? officeLayoutPreview(layout) : null, [layout]);
  return <section className="calm-part office-layout-preview">
    <h3>{say("create.previewTitle")}</h3>
    {loading && <p role="status">{say("create.previewLoading")}</p>}
    {failed && <p role="alert">{say("create.previewFailed")}</p>}
    {preview && <>
      <p className="office-layout-summary">{say("create.tenSummary", { desks: preview.desks, rooms: preview.meetingRooms, seats: preview.teams[0]?.seats ?? 0 })}</p>
      <div className="office-layout-map" role="img" aria-label={say("create.previewDescription")}>
        <svg aria-hidden="true" viewBox={`${-preview.width / 2} ${-preview.depth / 2} ${preview.width} ${preview.depth}`} preserveAspectRatio="none">
          {preview.paths.map(path => path.round ? <ellipse className="office-preview-path" key={path.id} cx={path.x + path.width / 2} cy={path.z + path.depth / 2} rx={path.width / 2} ry={path.depth / 2} /> : <rect className="office-preview-path" key={path.id} x={path.x} y={path.z} width={path.width} height={path.depth} />)}
          {preview.rectangles.map(rect => <rect key={rect.id} x={rect.x} y={rect.z} width={rect.width} height={rect.depth} data-kind={rect.kind} />)}
        </svg>
        {preview.square && <span className="office-preview-square" aria-hidden="true" style={{ left: `${(preview.square.x / preview.width + 0.5) * 100}%`, top: `${(preview.square.z / preview.depth + 0.5) * 100}%` }}>{say("create.previewSquare")}</span>}
        {preview.teams.map(team => {
          const office = preview.rectangles.filter(rect => rect.team === team.number && rect.kind === "office").sort((a, b) => b.width * b.depth - a.width * a.depth)[0];
          return office && <span aria-hidden="true" key={team.id} style={{ left: `${((office.x + office.width / 2) / preview.width + 0.5) * 100}%`, top: `${((office.z + office.depth / 2) / preview.depth + 0.5) * 100}%` }}>{team.number}</span>;
        })}
      </div>
      <p className="office-layout-legend"><span><i className="office-preview-path" />{say("create.previewPaths")}</span><span><i />{say("create.previewHouse")}</span><span><i data-kind="meeting" />{say("create.previewMeeting")}</span></p>
      <p>{say("create.previewHelp")}</p>
    </>}
  </section>;
}
