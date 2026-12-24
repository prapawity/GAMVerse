import { deflateSync } from "node:zlib";

/** A PNG file from 0xRRGGBB pixels, every pixel enlarged `k` times. */
export function png(source: Uint32Array, width: number, rows: number, k: number): Buffer {
  const w = width * k, h = rows * k, raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y += 1) for (let px = 0; px < w; px += 1) raw.writeUIntBE(source[Math.floor(y / k) * width + Math.floor(px / k)]!, y * (w * 3 + 1) + 1 + px * 3, 3);
  const chunk = (type: string, data: Buffer) => {
    const body = Buffer.concat([Buffer.from(type), data]), head = Buffer.alloc(4), tail = Buffer.alloc(4);
    head.writeUInt32BE(data.length); tail.writeUInt32BE(crc(body));
    return Buffer.concat([head, body, tail]);
  };
  const header = Buffer.alloc(13); header.writeUInt32BE(w, 0); header.writeUInt32BE(h, 4); header.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", header), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}
function crc(data: Buffer): number {
  let value = ~0;
  for (const byte of data) { value ^= byte; for (let bit = 0; bit < 8; bit += 1) value = value & 1 ? (value >>> 1) ^ 0xedb88320 : value >>> 1; }
  return ~value >>> 0;
}
