import { useEffect, useLayoutEffect, useMemo, useState, useRef, type CSSProperties, type RefObject } from "react";
import { CAMPUS_WORLD, countMeetingRoomSeats, type Position, type RoomLayout } from "@gammyverse/shared";
import { useShownSettings } from "../../settings/browserSettings";
import { villagePathPreview } from "../../villagePathPreview";
import { useWords } from "../words/useWords";
import { buildZoneMapRegions, zoneMapViewBox } from "./zoneMapModel";
import { pressedPlace } from "./mapPress";
import { overviewLabels, OVERVIEW_LETTERS_PX } from "./overviewLabels";
import "./zoneColours.css";
import "./zoneMapPicture.css";
import "./pairedWholeMap.css";

const LOOK_EVERY_MS = 200;
/** Height of the names, as a part of the width of the map. */
const LETTERS_PART = 0.0155;
const SEAT_GAP_M = 0.6;
const LEGEND = ["team", "meeting", "townhall", "common", "restroom"] as const;

/** The whole office at once: teams, rooms, and where I stand. */
export function ZoneMapPicture({ layout, playersRef, localSessionIdRef, destination = null, onWalkTo }: { layout: RoomLayout | null; destination?: Position | null; onWalkTo(place: Position): void; playersRef: RefObject<ReadonlyMap<string, { x: number; z: number }>>; localSessionIdRef: RefObject<string | null> }) {
  const say = useWords(), { language, letters: textScale } = useShownSettings(), regions = useMemo(() => buildZoneMapRegions(layout?.zones ?? [], layout ?? undefined, language), [layout, language]), view = zoneMapViewBox(layout, CAMPUS_WORLD), letters = view.width * LETTERS_PART;
  const paired = regions.some(region => region.teamNumber !== undefined), canvas = useRef<HTMLDivElement>(null), [box, setBox] = useState({width: 600, height: 600});
  const scale = Math.max(0.01, Math.min(box.width / view.width, box.height / view.depth));
  const fontPx = OVERVIEW_LETTERS_PX * textScale / 100;
  const readable = useMemo(() => overviewLabels(regions, scale, fontPx, box.width >= 600), [regions, scale, fontPx, box.width]);
  const paths = useMemo(() => paired && layout ? villagePathPreview(layout) : [], [paired, layout]);
  const seats = useMemo(() => layout ? countMeetingRoomSeats(layout.zones, layout.props) : {}, [layout]);
  useLayoutEffect(() => {
    const element = canvas.current;
    if (!element || !paired) return;
    // Size the numbers for this screen before the first paint, including on slow phones.
    const measure = () => {
      const { width, height } = element.getBoundingClientRect();
      if (width > 0 && height > 0) setBox(old => old.width === width && old.height === height ? old : { width, height });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [paired]);
  const [me, setMe] = useState<{ x: number; z: number } | null>(null);
  useEffect(() => {
    const look = () => { const player = playersRef.current.get(localSessionIdRef.current ?? ""); setMe((before) => !player ? null : before?.x === player.x && before.z === player.z ? before : { x: player.x, z: player.z }); };
    look();
    const timer = window.setInterval(look, LOOK_EVERY_MS);
    return () => window.clearInterval(timer);
  }, [playersRef, localSessionIdRef]);
  return <div className={`zone-map${paired ? " is-paired" : ""}`} style={paired ? { "--overview-min-height": `${Math.ceil(view.depth * Math.max(1.3, fontPx / 20))}px` } as CSSProperties : undefined}>
    {paired && <p className="zone-map-scroll-hint">{say("map.press")} · {say("map.scroll")}</p>}
    <div className="zone-map-canvas" ref={canvas}>
    <svg viewBox={`${view.minX} ${view.minZ} ${view.width} ${view.depth}`} preserveAspectRatio="xMidYMid meet" role="img" aria-label={say("menu.wholeMap")} onClick={(event) => { const place = pressedPlace(event.currentTarget, event); if (place) onWalkTo(place); }}>
      <rect className="zone-map-ground" x={view.minX} y={view.minZ} width={view.width} height={view.depth} />
      {paths.map(path => <rect key={path.id} className="zone-map-path" x={path.x} y={path.z} width={path.width} height={path.depth} rx={path.round ? Math.min(path.width,path.depth)/2 : 0} />)}
      {regions.map((region) => <g key={region.id} className={`zone-map-region zone-map-${region.category}`}>
        <title>{region.label}</title>
        <rect className="zone-map-footprint" x={region.x - region.width / 2} y={region.z - region.depth / 2} width={region.width} height={region.depth} rx={1} />
        {region.seats.map((seat) => <rect key={seat.id} className="zone-map-seat" x={seat.x - seat.width / 2 + SEAT_GAP_M} y={seat.z - seat.depth / 2 + SEAT_GAP_M} width={seat.width - SEAT_GAP_M * 2} height={seat.depth - SEAT_GAP_M * 2} rx={0.6} />)}
        {!paired && region.category !== "room" && <text className="zone-map-label" x={region.x} y={region.z - region.depth / 2 + letters * 1.1} fontSize={letters} textAnchor="middle">{region.label}</text>}
      </g>)}
      {paired && readable.map(label => <g key={label.id} className={`zone-map-number zone-map-${label.category}`} aria-label={regions.find(region => region.id === label.id)?.label}>
        <rect x={label.x - label.widthM / 2} y={label.z - label.heightM / 2} width={label.widthM} height={label.heightM} rx={label.category === "meeting" ? label.heightM / 2 : 0.5} />
        <text x={label.x} y={label.z} fontSize={fontPx / scale} textAnchor="middle" dominantBaseline="central">{label.text}</text>
      </g>)}
      {destination && <circle className="zone-map-goal" cx={destination.x} cy={destination.z} r={letters * 0.8} />}
      {me && <g className="zone-map-me" transform={`translate(${me.x} ${me.z})`}><circle r={letters * 1.1} /><circle className="zone-map-me-dot" r={letters * 0.55} /></g>}
    </svg>
    </div>
    {paired && <details className="zone-map-names">
      <summary>{say("map.team")} · {say("map.meeting")}</summary>
      <ol>{regions.filter(region => region.category === "team" && region.teamNumber !== undefined).map(team => {
        const room = regions.find(region => region.category === "meeting" && region.teamNumber === team.teamNumber);
        return <li key={team.id}><strong>{team.label}</strong>{room && <span>{room.label} · {say("rooms.seats", {count: seats[room.id] ?? 0})}</span>}</li>;
      })}</ol>
    </details>}
    <ul className="zone-map-legend">{LEGEND.filter((category) => regions.some((region) => region.category === category)).map((category) => <li key={category}><i className={`zone-map-${category}`} />{say(`map.${category}`)}</li>)}<li><i className="zone-map-you" />{say("map.you")}</li></ul>
  </div>;
}
