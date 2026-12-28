import { OfficeLayoutMap } from "../workspace/OfficeLayoutMap";
import { officeLayoutPreview } from "../workspace/officeLayoutPreview";
import { useMemo } from "react";
import {
  pairedVillageTeamIds,
  CAMPUS_WORLD,
  type RoomLayout,
} from "@gammyverse/shared";
import { buildZoneMapRegions, zoneMapViewBox } from "../zoneMap/zoneMapModel";
import { useWords } from "../words/useWords";

/** A passive 2D overview of the server's target. It cannot move people or modify the plan. */
export function VillagePreviewMap({ layout }: { layout: RoomLayout }) {
  const say = useWords(),
    view = zoneMapViewBox(layout, CAMPUS_WORLD),
    regions = buildZoneMapRegions(layout.zones),
    numbered = useMemo(
      () => (pairedVillageTeamIds(layout).length ? officeLayoutPreview(layout) : null),
      [layout],
    );
  if (numbered)
    return (
      <OfficeLayoutMap preview={numbered} label={say("village.previewMap")} />
    );
  return (
    <figure className="village-map">
      <svg
        className="village-preview-map"
        viewBox={`${view.minX} ${view.minZ} ${view.width} ${view.depth}`}
        role="img"
        aria-label={say("village.previewMap")}
      >
        <rect
          className="village-preview-ground"
          x={view.minX}
          y={view.minZ}
          width={view.width}
          height={view.depth}
        />
        {regions.map((region) => (
          <g key={region.id}>
            <title>{region.label}</title>
            <rect
              className="village-preview-room"
              x={region.x - region.width / 2}
              y={region.z - region.depth / 2}
              width={region.width}
              height={region.depth}
            />
            {region.seats.map((seat) => (
              <rect
                className="village-preview-desk"
                key={seat.id}
                x={seat.x - seat.width / 2}
                y={seat.z - seat.depth / 2}
                width={seat.width}
                height={seat.depth}
              />
            ))}
          </g>
        ))}
        {layout.props.map((prop) => (
          <circle
            className="village-preview-object"
            key={prop.id}
            cx={prop.x}
            cy={prop.z}
            r={view.width / 500}
          />
        ))}
      </svg>
      <figcaption>
        <ul className="village-map-key">
          <li>
            <i className="is-room" aria-hidden="true" />
            {say("village.keyRooms")}
          </li>
          <li>
            <i className="is-desk" aria-hidden="true" />
            {say("village.keyDesks")}
          </li>
          <li>
            <i className="is-object" aria-hidden="true" />
            {say("village.keyObjects")}
          </li>
        </ul>
      </figcaption>
    </figure>
  );
}
