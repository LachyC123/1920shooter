import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { Px } from '../src/art/px.js';
const T = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const x of b) c = T[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
export function encodePng(w, h, u32) {
  const raw = Buffer.alloc((w * 4 + 1) * h), src = Buffer.from(u32.buffer, u32.byteOffset, w * h * 4);
  for (let y = 0; y < h; y++) src.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  const chunk = (t, d) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length, 0); b.write(t, 4, 'latin1'); d.copy(b, 8); b.writeUInt32BE(crc(b.subarray(4, 8 + d.length)), 8 + d.length); return b; };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
export function savePng(path, px, scale = 1, bg = 0) {
  const w = px.w * scale, h = px.h * scale, o = new Uint32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = px.d[((y / scale) | 0) * px.w + ((x / scale) | 0)]; o[y * w + x] = c ? (c | 0xff000000) >>> 0 : bg; }
  mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, encodePng(w, h, o));
}
// Shelf-pack a list of sprites into one sheet for eyeballing.
export function sheet(list, width = 480, gap = 4, bg) {
  let x = gap, y = gap, rowH = 0; const pos = [];
  for (const p of list) { if (x + p.w + gap > width) { x = gap; y += rowH + gap; rowH = 0; } pos.push([p, x, y]); x += p.w + gap; rowH = Math.max(rowH, p.h); }
  const s = new Px(width, y + rowH + gap); if (bg) s.d.fill(bg);
  for (const [p, px, py] of pos) s.blit(p, px, py);
  return s;
}
