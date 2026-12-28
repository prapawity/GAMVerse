import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import type { Position, RoomLayout } from "@gammyverse/shared";
import { villagePathPreview } from "../../villagePathPreview";
import { buildZoneMapRegions } from "./zoneMapModel";
import { miniMapHeadingDeg, miniMapLocalView, MINIMAP_LOCAL_SPAN_M, miniMapRotationDeg } from "./miniMapGeometry";
import { dotsOf, teamNumbers } from "./miniMapThings";
import { useOfficePicture } from "./useOfficePicture";
import "./zoneColours.css";
import "./miniMapPicture.css";

const POSITION_POLL_INTERVAL_MS = 1000 / 60, PEOPLE_POLL_INTERVAL_MS = 250;
/** How far the mark of the north is from the middle. */
const NORTH_M = MINIMAP_LOCAL_SPAN_M * .43;
/** The paper reaches past the corners, also while the map turns in the 3D view. */
const PAPER_M = MINIMAP_LOCAL_SPAN_M * 1.5;
const MARKER_RADIUS_M = 2.6;
const NUMBER_HEIGHT_M = 12, NUMBER_WIDTH_M = 7, NUMBER_PADDING_M = 4;
export interface MiniMapPlayer { readonly x: number; readonly z: number; readonly rotation: number }

/** The real surroundings of the own person. In 3D it turns with the displayed camera; letters stay upright. */
export function MiniMapPicture({ layout, playersRef, localSessionIdRef, cameraYawRef, destination = null }: {
  /** Where the own person is walking to. */
  destination?: Position | null;
  layout: RoomLayout | null;
  playersRef: RefObject<ReadonlyMap<string, MiniMapPlayer>>;
  localSessionIdRef: RefObject<string | null>;
  cameraYawRef?: RefObject<number>;
}) {
  const canvas = useRef<SVGSVGElement>(null);
  const picture = useOfficePicture(canvas), [failedUrl, setFailedUrl] = useState<string | null>(null);
  const art = picture && picture.url !== failedUrl ? picture : null;
  const regions = useMemo(() => buildZoneMapRegions(layout?.zones ?? [], layout ?? undefined), [layout]), numbers = useMemo(() => teamNumbers(regions), [regions]);
  const paths = useMemo(() => layout ? villagePathPreview(layout) : [], [layout]);
  const marker = useRef<SVGGElement>(null), geography = useRef<SVGGElement>(null), goal = useRef<SVGGElement>(null), north = useRef<SVGGElement>(null), paper = useRef<SVGRectElement>(null), signs = useRef<SVGGElement>(null), others = useRef<SVGGElement>(null);
  const initial = miniMapLocalView(layout?.spawnPoint ?? { x: 0, z: 0 });
  useEffect(() => {
    let last = "", lastRotation: number | null = null;
    const update = () => {
      const own = playersRef.current.get(localSessionIdRef.current ?? ""), dot = marker.current, svg = canvas.current;
      if (!dot || !svg) return;
      dot.setAttribute("visibility", own ? "visible" : "hidden");
      north.current?.setAttribute("visibility", own ? "visible" : "hidden");
      if (!own) return;
      const yaw = cameraYawRef?.current ?? 0, rotation = miniMapRotationDeg(yaw);
      const key = `${own.x} ${own.z} ${own.rotation} ${yaw}`;
      if (last === key) return;
      last = key;
      const view = miniMapLocalView(own);
      paper.current?.setAttribute("x", String(own.x - PAPER_M / 2));
      paper.current?.setAttribute("y", String(own.z - PAPER_M / 2));
      svg.setAttribute("viewBox", `${view.x} ${view.z} ${view.width} ${view.depth}`);
      for (const turned of [geography, others, signs, goal]) turned.current?.setAttribute("transform", `rotate(${rotation} ${own.x} ${own.z})`);
      north.current?.setAttribute("transform", `translate(${own.x} ${own.z}) rotate(${rotation}) translate(0 ${-NORTH_M}) rotate(${-rotation})`);
      dot.setAttribute("transform", `translate(${own.x} ${own.z}) rotate(${miniMapHeadingDeg(own.rotation, yaw)})`);
      if (rotation === lastRotation) return;
      lastRotation = rotation;
      for (const sign of signs.current?.children ?? []) sign.firstElementChild?.setAttribute("transform", `rotate(${-rotation})`);
    };
    const updatePeople = () => { const dots = dotsOf(playersRef.current, localSessionIdRef.current); for (const path of others.current?.children ?? []) path.setAttribute("d", dots); };
    update();
    updatePeople();
    const timers = [window.setInterval(update, POSITION_POLL_INTERVAL_MS), window.setInterval(updatePeople, PEOPLE_POLL_INTERVAL_MS)];
    return () => timers.forEach((timer) => window.clearInterval(timer));
  }, [playersRef, localSessionIdRef, cameraYawRef, layout]);
  return <svg ref={canvas} className="mini-map" viewBox={`${initial.x} ${initial.z} ${MINIMAP_LOCAL_SPAN_M} ${MINIMAP_LOCAL_SPAN_M}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
    <g ref={geography} className="f-minimap-geography">
      <rect ref={paper} className="mini-map-ground" x={initial.x} y={initial.z} width={PAPER_M} height={PAPER_M} />
      {!art && paths.map(path => <rect key={path.id} className="mini-map-path" x={path.x} y={path.z} width={path.width} height={path.depth} rx={path.round ? Math.min(path.width, path.depth) / 2 : 0} />)}
      {!art && (layout?.roadways ?? []).map(road => <rect key={road.id} className="mini-map-path" x={road.x - road.width / 2} y={road.z - road.depth / 2} width={road.width} height={road.depth} />)}
      {art && <image href={art.url} x={-art.widthM / 2} y={-art.depthM / 2} width={art.widthM} height={art.depthM} preserveAspectRatio="none" onError={() => setFailedUrl(art.url)} />}
      {regions.map(region => <g key={region.id} className={`zone-map-${region.category}`}>
        {art && <rect className="mini-map-region-edge" x={region.x - region.width / 2} y={region.z - region.depth / 2} width={region.width} height={region.depth} rx={1} />}
        <rect className={`mini-map-region${art ? " is-picture" : ""}`} x={region.x - region.width / 2} y={region.z - region.depth / 2} width={region.width} height={region.depth} rx={1} />
      </g>)}
    </g>
    <g ref={others} className="mini-map-people"><path /><path /></g>
    <g ref={signs} className="mini-map-signs">{numbers.map(({ id, text, x, z }) => <g key={id} transform={`translate(${x} ${z})`}><g><rect x={-(text.length * NUMBER_WIDTH_M + NUMBER_PADDING_M) / 2} y={-NUMBER_HEIGHT_M / 2} width={text.length * NUMBER_WIDTH_M + NUMBER_PADDING_M} height={NUMBER_HEIGHT_M} rx={1} /><text>{text}</text></g></g>)}</g>
    <g ref={goal}>{destination && <><circle className="mini-map-goal is-edge" cx={destination.x} cy={destination.z} r={MARKER_RADIUS_M} /><circle className="mini-map-goal" cx={destination.x} cy={destination.z} r={MARKER_RADIUS_M} /></>}</g>
    <g ref={north} className="mini-map-north" visibility="hidden"><circle r={4.6} /><text>N</text></g>
    <g ref={marker} className="mini-map-me" visibility="hidden"><path d={`M 0 ${-MARKER_RADIUS_M * 2} L ${MARKER_RADIUS_M * 1.5} ${MARKER_RADIUS_M * 1.6} L 0 ${MARKER_RADIUS_M * .7} L ${-MARKER_RADIUS_M * 1.5} ${MARKER_RADIUS_M * 1.6} Z`} /></g>
  </svg>;
}
