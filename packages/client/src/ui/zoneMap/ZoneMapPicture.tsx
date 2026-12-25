import { useEffect, useMemo, useState, type RefObject } from "react";
import { CAMPUS_WORLD, type RoomLayout } from "@gammyverse/shared";
import { useWords } from "../words/useWords";
import { buildZoneMapRegions, zoneMapViewBox } from "./zoneMapModel";
import "./zoneMapPicture.css";

const LOOK_EVERY_MS = 200;
/** Height of the names, as a part of the width of the map. */
const LETTERS_PART = 0.0155;
const SEAT_GAP_M = 0.6;
const LEGEND = ["team", "meeting", "townhall", "common", "restroom"] as const;

/** The whole office at once: teams, rooms, and where I stand. */
export function ZoneMapPicture({ layout, playersRef, localSessionIdRef }: { layout: RoomLayout | null; playersRef: RefObject<ReadonlyMap<string, { x: number; z: number }>>; localSessionIdRef: RefObject<string | null> }) {
  const say = useWords(), regions = useMemo(() => buildZoneMapRegions(layout?.zones ?? []), [layout]), view = zoneMapViewBox(layout, CAMPUS_WORLD), letters = view.width * LETTERS_PART;
  const [me, setMe] = useState<{ x: number; z: number } | null>(null);
  useEffect(() => {
    const look = () => { const player = playersRef.current.get(localSessionIdRef.current ?? ""); setMe((before) => !player ? null : before?.x === player.x && before.z === player.z ? before : { x: player.x, z: player.z }); };
    look();
    const timer = window.setInterval(look, LOOK_EVERY_MS);
    return () => window.clearInterval(timer);
  }, [playersRef, localSessionIdRef]);
  return <div className="zone-map">
    <svg viewBox={`${view.minX} ${view.minZ} ${view.width} ${view.depth}`} preserveAspectRatio="xMidYMid meet" role="img" aria-label={say("menu.wholeMap")}>
      <rect className="zone-map-ground" x={view.minX} y={view.minZ} width={view.width} height={view.depth} />
      {regions.map((region) => <g key={region.id} className={`zone-map-region zone-map-${region.category}`}>
        <rect x={region.x - region.width / 2} y={region.z - region.depth / 2} width={region.width} height={region.depth} rx={1} />
        {region.seats.map((seat) => <rect key={seat.id} className="zone-map-seat" x={seat.x - seat.width / 2 + SEAT_GAP_M} y={seat.z - seat.depth / 2 + SEAT_GAP_M} width={seat.width - SEAT_GAP_M * 2} height={seat.depth - SEAT_GAP_M * 2} rx={0.6} />)}
        {region.category !== "room" && <text className="zone-map-label" x={region.x} y={region.z - region.depth / 2 + letters * 1.1} fontSize={letters} textAnchor="middle">{region.label}</text>}
      </g>)}
      {me && <g className="zone-map-me" transform={`translate(${me.x} ${me.z})`}><circle r={letters * 1.1} /><circle className="zone-map-me-dot" r={letters * 0.55} /></g>}
    </svg>
    <ul className="zone-map-legend">{LEGEND.filter((category) => regions.some((region) => region.category === category)).map((category) => <li key={category}><i className={`zone-map-${category}`} />{say(`map.${category}`)}</li>)}<li><i className="zone-map-you" />{say("map.you")}</li></ul>
  </div>;
}
