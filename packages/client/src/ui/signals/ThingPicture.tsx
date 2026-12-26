import React, { useMemo } from "react";
import { thingSprite, type HandThingId } from "@gammyverse/shared";

/** The original catalogue sprite, with its transparent pixels omitted. */
export function ThingPicture({ id }: { id: HandThingId }) {
  const picture = useMemo(() => thingSprite(id), [id]);
  return <svg className="signal-picture" aria-hidden="true" focusable="false" viewBox={`0 0 ${picture.width} ${picture.height}`} shapeRendering="crispEdges">
    {Array.from(picture.pixels, (pixel, at) => (pixel >>> 24) === 0 ? null : <rect key={at} x={at % picture.width} y={Math.floor(at / picture.width)} width="1" height="1" fill={`#${(pixel & 0xffffff).toString(16).padStart(6, "0")}`} opacity={(pixel >>> 24) / 255} />)}
  </svg>;
}
