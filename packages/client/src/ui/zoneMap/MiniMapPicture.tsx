import { useEffect, useMemo, useRef, type RefObject } from "react";
import { isVillagePathFloor, type Position, type RoomLayout } from "@gammyverse/shared";
import { buildZoneMapRegions } from "./zoneMapModel";
import { miniMapHeadingDeg, miniMapLocalView, MINIMAP_LOCAL_SPAN_M, miniMapRotationDeg } from "./miniMapGeometry";

const POSITION_POLL_INTERVAL_MS = 1000 / 60;
const COMPASS_RADIUS_M = MINIMAP_LOCAL_SPAN_M * .405;
const COMPASS_POINTS = [["N", 0, -1], ["E", 1, 0], ["S", 0, 1], ["W", -1, 0]] as const;
const MARKER_RADIUS_M = 2.4;
export interface MiniMapPlayer { readonly x: number; readonly z: number; readonly rotation: number }

/** Local geometry follows the authoritative player. The 3D compass follows the displayed camera bearing. */
export function MiniMapPicture({ layout, playersRef, localSessionIdRef, cameraYawRef, destination = null }: {
  /** Where the own person is walking to. */
  destination?: Position | null;
  layout: RoomLayout | null;
  playersRef: RefObject<ReadonlyMap<string, MiniMapPlayer>>;
  localSessionIdRef: RefObject<string | null>;
  cameraYawRef?: RefObject<number>;
}) {
  const regions = useMemo(() => buildZoneMapRegions(layout?.zones ?? [], layout ?? undefined), [layout]);
  const canvas = useRef<SVGSVGElement>(null), marker = useRef<SVGGElement>(null), geography = useRef<SVGGElement>(null), goal = useRef<SVGGElement>(null), compass = useRef<SVGGElement>(null), paper = useRef<SVGCircleElement>(null);
  const initial = miniMapLocalView(layout?.spawnPoint ?? { x: 0, z: 0 });
  useEffect(() => {
    let last = "";
    const update = () => {
      const own = playersRef.current.get(localSessionIdRef.current ?? ""), dot = marker.current, svg = canvas.current;
      if (!dot || !svg) return;
      dot.setAttribute("visibility", own ? "visible" : "hidden");
      compass.current?.setAttribute("visibility", own ? "visible" : "hidden");
      if (!own) return;
      const yaw = cameraYawRef?.current ?? 0, rotation = miniMapRotationDeg(yaw);
      const key = `${own.x} ${own.z} ${own.rotation} ${yaw}`;
      if (last === key) return;
      last = key;
      const view = miniMapLocalView(own);
      paper.current?.setAttribute("cx", String(own.x));
      paper.current?.setAttribute("cy", String(own.z));
      svg.setAttribute("viewBox", `${view.x} ${view.z} ${view.width} ${view.depth}`);
      for (const turned of [geography, goal]) turned.current?.setAttribute("transform", `rotate(${rotation} ${own.x} ${own.z})`);
      compass.current?.setAttribute("transform", `translate(${own.x} ${own.z}) rotate(${rotation})`);
      for (const [i, point] of COMPASS_POINTS.entries()) compass.current?.children[i]?.setAttribute("transform", `rotate(${-rotation} ${point[1] * COMPASS_RADIUS_M} ${point[2] * COMPASS_RADIUS_M})`);
      dot.setAttribute("transform", `translate(${own.x} ${own.z}) rotate(${miniMapHeadingDeg(own.rotation, yaw)})`);
    };
    update();
    const timer = window.setInterval(update, POSITION_POLL_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [playersRef, localSessionIdRef, cameraYawRef, layout]);
  return <svg ref={canvas} viewBox={`${initial.x} ${initial.z} ${MINIMAP_LOCAL_SPAN_M} ${MINIMAP_LOCAL_SPAN_M}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
    <g ref={geography} className="f-minimap-geography">
      <circle ref={paper} className="f-minimap-paper" cx={initial.x + MINIMAP_LOCAL_SPAN_M / 2} cy={initial.z + MINIMAP_LOCAL_SPAN_M / 2} r={MINIMAP_LOCAL_SPAN_M / 2} />
      {(layout?.floors ?? []).map(floor => <rect key={floor.id} className={isVillagePathFloor(floor) ? "f-minimap-path" : "f-minimap-floor"} x={floor.x - floor.width / 2} y={floor.z - floor.depth / 2} width={floor.width} height={floor.depth} rx={floor.shape === "round" ? Math.min(floor.width, floor.depth) / 2 : 0} style={floor.color ? {fill:floor.color} : undefined} />)}
      {(layout?.roadways ?? []).map(road => <rect key={road.id} className="f-minimap-path" x={road.x - road.width / 2} y={road.z - road.depth / 2} width={road.width} height={road.depth} />)}
      {regions.map(region => <rect key={region.id} className={`f-minimap-region is-${region.category}`} x={region.x - region.width / 2} y={region.z - region.depth / 2} width={region.width} height={region.depth} rx={.5} />)}
      {(layout?.walls ?? []).map(wall => <line key={wall.id} className="f-minimap-wall" x1={wall.x - (wall.axis === "horizontal" ? wall.length / 2 : 0)} x2={wall.x + (wall.axis === "horizontal" ? wall.length / 2 : 0)} y1={wall.z - (wall.axis === "vertical" ? wall.length / 2 : 0)} y2={wall.z + (wall.axis === "vertical" ? wall.length / 2 : 0)} />)}
    </g>
    {/* Turns with the ground, at its full strength. */}
    <g ref={goal}>{destination && <circle className="f-minimap-goal" cx={destination.x} cy={destination.z} r={MARKER_RADIUS_M} />}</g>
    <g ref={compass} className="f-minimap-compass" visibility="hidden">{COMPASS_POINTS.map(([label, x, y]) => <text key={label} x={x * COMPASS_RADIUS_M} y={y * COMPASS_RADIUS_M}>{label}</text>)}</g>
    <g ref={marker} className="f-minimap-me" visibility="hidden"><circle r={MARKER_RADIUS_M * 2.1} className="f-minimap-halo" /><path d={`M 0 ${-MARKER_RADIUS_M * 2} L ${MARKER_RADIUS_M * 1.4} ${MARKER_RADIUS_M * 1.5} L 0 ${MARKER_RADIUS_M * .65} L ${-MARKER_RADIUS_M * 1.4} ${MARKER_RADIUS_M * 1.5} Z`} /></g>
  </svg>;
}