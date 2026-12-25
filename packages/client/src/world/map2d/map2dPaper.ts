import { NAME_TAG } from "../people/personTag";
import { fitName, type NameRect } from "../people/nameLayout";

// Names and other words over the map stand on paper in a wooden frame, so that they can be read on every floor.

export const paperFont = (sizePx: number): string => `600 ${sizePx}px "IBM Plex Sans Thai Looped", "IBM Plex Sans", system-ui, sans-serif`;
export const PAPER_FONT = paperFont(NAME_TAG.fontPx);
const MAX_NOTE_WIDTH_PX = 260, MAX_LINES = 3, LINE_HEIGHT_PX = 22, NOTE_PADDING_PX = 6;

export function drawPaper(ctx: CanvasRenderingContext2D, { leftPx, topPx, widthPx, heightPx }: NameRect, colour: string, frame: string = NAME_TAG.frame, radiusPx: number = NAME_TAG.radiusPx): void {
  ctx.beginPath();
  ctx.roundRect(leftPx, topPx, widthPx, heightPx, radiusPx);
  ctx.fillStyle = colour;
  ctx.fill();
  ctx.strokeStyle = frame;
  ctx.lineWidth = NAME_TAG.frameWidthPx;
  ctx.stroke();
}

/** Breaks a text between words, also in languages without spaces. What does not fit the last line is cut with "…". */
export function noteLines(text: string, maxWidthPx: number, measure: (text: string) => number): string[] {
  const words = Array.from(new Intl.Segmenter(undefined, { granularity: "word" }).segment(text.trim()), ({ segment }) => segment), lines = [""];
  for (const word of words) {
    const line = lines.at(-1)! + word;
    if (lines.length < MAX_LINES && lines.at(-1) && measure(line.trimEnd()) > maxWidthPx) lines.push(word.trimStart());
    else lines[lines.length - 1] = line;
  }
  return lines.map((line) => fitName(line.trim(), maxWidthPx, measure)).filter(Boolean);
}

/** Draws words in the middle of `xPx` with their lower edge at `bottomPx`, or as near to it as the screen allows. */
export function drawMap2dNote(ctx: CanvasRenderingContext2D, screen: { widthPx: number; heightPx: number }, text: string, xPx: number, bottomPx: number): void {
  ctx.save();
  ctx.font = PAPER_FONT;
  const measure = (words: string) => ctx.measureText(words).width, lines = noteLines(text, Math.min(MAX_NOTE_WIDTH_PX, screen.widthPx - NAME_TAG.paddingPx * 2), measure);
  if (lines.length) {
    const widthPx = Math.round(Math.max(...lines.map(measure)) + NAME_TAG.paddingPx * 2), heightPx = lines.length * LINE_HEIGHT_PX + NOTE_PADDING_PX;
    const leftPx = Math.round(Math.max(0, Math.min(screen.widthPx - widthPx, xPx - widthPx / 2))), topPx = Math.round(Math.max(0, Math.min(screen.heightPx, bottomPx) - heightPx));
    drawPaper(ctx, { leftPx, topPx, widthPx, heightPx }, NAME_TAG.paper);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = NAME_TAG.ink;
    lines.forEach((line, i) => ctx.fillText(line, leftPx + widthPx / 2, topPx + NOTE_PADDING_PX / 2 + (i + 0.5) * LINE_HEIGHT_PX + 1));
  }
  ctx.restore();
}
