import { useLayoutEffect, useRef, useState } from "react";

const LABEL_PADDING_M = 0.3, LABEL_HEIGHT_EM = 1.4;

/** Measure the actual Thai or English letters so the paper always covers the art behind the whole name. */
export function RoomNameLabel({ text, x, z, fontM }: { text: string; x: number; z: number; fontM: number }) {
  const letters = useRef<SVGTextElement>(null), [measured, setMeasured] = useState<{ text: string; fontM: number; widthM: number } | null>(null);
  useLayoutEffect(() => {
    let alive = true;
    const measure = () => {
      if (!alive || !letters.current) return;
      const widthM = letters.current.getBBox().width;
      if (widthM > 0) setMeasured(before => before?.text === text && before.fontM === fontM && before.widthM === widthM ? before : { text, fontM, widthM });
    };
    measure();
    void document.fonts.ready.then(measure);
    return () => { alive = false; };
  }, [text, fontM]);
  const widthM = (measured?.text === text && measured.fontM === fontM ? measured.widthM : text.length * fontM) + LABEL_PADDING_M * 2;
  return <g className="zone-map-number" transform={`translate(${x} ${z})`}>
    <rect x={-widthM / 2} y={-fontM * LABEL_HEIGHT_EM / 2} width={widthM} height={fontM * LABEL_HEIGHT_EM} rx={LABEL_PADDING_M} />
    <text ref={letters} fontSize={fontM} textAnchor="middle" dominantBaseline="central">{text}</text>
  </g>;
}
