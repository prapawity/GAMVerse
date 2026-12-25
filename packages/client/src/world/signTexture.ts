import { CanvasTexture, Sprite, SpriteMaterial } from "three";
import { ROOM_SIGN } from "./roomSign";

const TEXT_PX = 60, HEIGHT_PX = 112, PADDING_PX = 34, FRAME_PX = 8, MAX_WIDTH_PX = 900, STRIPE_PX = 18;
const FONT = `700 ${TEXT_PX}px "IBM Plex Sans Thai Looped", "IBM Plex Sans", system-ui, sans-serif`;
const COLOUR = /^#[0-9a-f]{6}$/i;

/** A wooden sign with light words, `heightM` high; `colour` is the room's own colour, shown as a stripe. */
export function makeSign(text: string, heightM: number, colour?: string): Sprite {
  const canvas = document.createElement("canvas"), context = canvas.getContext("2d")!;
  context.font = FONT;
  const stripe = colour && COLOUR.test(colour) ? STRIPE_PX : 0;
  canvas.width = Math.min(MAX_WIDTH_PX, Math.ceil(context.measureText(text).width) + PADDING_PX * 2 + stripe);
  canvas.height = HEIGHT_PX;
  context.fillStyle = ROOM_SIGN.frame;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = ROOM_SIGN.board;
  context.fillRect(FRAME_PX, FRAME_PX, canvas.width - FRAME_PX * 2, canvas.height - FRAME_PX * 2);
  if (stripe) {
    context.fillStyle = colour!;
    context.fillRect(FRAME_PX, FRAME_PX, stripe, canvas.height - FRAME_PX * 2);
  }
  context.font = FONT;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillStyle = ROOM_SIGN.words;
  context.fillText(text, (canvas.width + stripe) / 2, canvas.height / 2 + 4, canvas.width - PADDING_PX * 2 - stripe);
  const sprite = new Sprite(new SpriteMaterial({ map: new CanvasTexture(canvas), transparent: true, depthTest: false }));
  sprite.scale.set((heightM * canvas.width) / canvas.height, heightM, 1);
  return sprite;
}
