import { useWords } from "../words/useWords";
import type { officeLayoutPreview } from "./officeLayoutPreview";

/** A passive map shared by creation and owner previews. */
export function OfficeLayoutMap({
  preview,
  label,
}: {
  preview: ReturnType<typeof officeLayoutPreview>;
  label?: string;
}) {
  const say = useWords();
  return (
    <>
      <div
        className="office-layout-map"
        role="img"
        aria-label={[label ?? say("create.previewDescription"), preview.sports.length ? say("create.previewSports", { count: preview.sports.length }) : ""].filter(Boolean).join(". ")}
      >
        <svg
          aria-hidden="true"
          viewBox={`${-preview.width / 2} ${-preview.depth / 2} ${preview.width} ${preview.depth}`}
          preserveAspectRatio="none"
        >
          {preview.paths.map((path) =>
            path.round ? (
              <ellipse
                className="office-preview-path"
                key={path.id}
                cx={path.x + path.width / 2}
                cy={path.z + path.depth / 2}
                rx={path.width / 2}
                ry={path.depth / 2}
              />
            ) : (
              <rect
                className="office-preview-path"
                key={path.id}
                x={path.x}
                y={path.z}
                width={path.width}
                height={path.depth}
              />
            ),
          )}
          {preview.rectangles.map((rect) => (
            <rect
              key={rect.id}
              x={rect.x}
              y={rect.z}
              width={rect.width}
              height={rect.depth}
              data-kind={rect.kind}
            />
          ))}
          {preview.sports.map(sport => (
            <rect key={sport.id} x={sport.x} y={sport.z} width={sport.width} height={sport.depth} rx={2}
              transform={`rotate(${sport.rotationDeg} ${sport.x + sport.width / 2} ${sport.z + sport.depth / 2})`}
              data-kind="sport" />
          ))}
        </svg>
        {preview.square && (
          <span
            className="office-preview-square"
            aria-hidden="true"
            style={{
              left: `${(preview.square.x / preview.width + 0.5) * 100}%`,
              top: `${(preview.square.z / preview.depth + 0.5) * 100}%`,
            }}
          >
            {say("create.previewSquare")}
          </span>
        )}
        {preview.teams.map((team) => {
          const office = preview.rectangles
            .filter(
              (rect) => rect.team === team.number && rect.kind === "office",
            )
            .sort((a, b) => b.width * b.depth - a.width * a.depth)[0];
          return (
            office && (
              <span
                aria-hidden="true"
                key={team.id}
                style={{
                  left: `${((office.x + office.width / 2) / preview.width + 0.5) * 100}%`,
                  top: `${((office.z + office.depth / 2) / preview.depth + 0.5) * 100}%`,
                }}
              >
                {team.number}
              </span>
            )
          );
        })}
      </div>
      <p className="office-layout-legend">
        {preview.sports.length > 0 && <span><i data-kind="sport" />{say("create.previewSports", { count: preview.sports.length })}</span>}
        <span>
          <i className="office-preview-path" />
          {say("create.previewPaths")}
        </span>
        <span>
          <i />
          {say("create.previewHouse")}
        </span>
        <span>
          <i data-kind="meeting" />
          {say("create.previewMeeting")}
        </span>
      </p>
    </>
  );
}
