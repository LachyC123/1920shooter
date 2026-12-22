// node tools/view.mjs z tx ty [w=60] [h=36] [scale=1] [name] [season]  -> .shots/view-name.png  (flat composite; no lighting)
import { savePng } from './png.mjs';
import { WorldGen } from '../src/world/chunkgen.js';
import { sprite } from '../src/art/registry.js';
import { Px, R, Gc, B, A, rgb } from '../src/art/px.js';
import { P } from '../src/art/palettes.js';
const [z, tx, ty, w = 60, h = 36, scale = 1, name = 'view', season = 'summer'] = process.argv.slice(2).map((v, i) => (i < 6 ? +v : v));
const gen = new WorldGen(1920, season), W = w * 16, H = h * 16, out = new Px(W, H), x0 = tx * 16, y0 = ty * 16, miss = {}, draw = [], flats = [];
const t0 = Date.now(); let nc = 0; const chunks = [];
for (let cy = Math.floor(ty / 32) - 1; cy <= Math.floor((ty + h) / 32) + 1; cy++) for (let cx = Math.floor(tx / 32) - 1; cx <= Math.floor((tx + w) / 32) + 1; cx++) { const c = gen.generate(z, cx, cy, { season }); chunks.push(c); nc++; }
const t1 = Date.now();
for (const c of chunks) { const bx = c.cx * 512 - x0, by = c.cy * 512 - y0; for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) { const X = bx + x, Y = by + y; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; let p = c.rgba[y * 512 + x]; const a = A(p); if (a === 200) { const pal = B(p) >> 5, q = [P.river || P.water, P.water, P.water][0] || P.teal, d = R(p); p = [rgb(58, 120, 130), rgb(70, 92, 70), rgb(50, 170, 170), rgb(130, 170, 190), rgb(24, 60, 90), rgb(220, 90, 30), rgb(30, 80, 90)][pal] || rgb(60, 120, 130); if (Gc(p) === 255) p = rgb(210, 230, 225); if (d > 140) p = rgb(R(p) * 0.75, Gc(p) * 0.8, B(p) * 0.85); } else if (a === 201) p = rgb(190, 220, 220); out.d[Y * W + X] = (p | 0xff000000) >>> 0; }
  for (const o of c.objs) { const s = sprite(o.s, o.v, season); if (!s) { miss[o.s] = (miss[o.s] || 0) + 1; continue; } (s.flat ? flats : draw).push([s, o.x - x0, o.y - y0, o.f]); }
  for (const b of c.buildings) { const s = b.px ? b : sprite(b.land, b.v || 0, season); if (b.land && b.land[0] === '@') continue; if (!s) { miss['L:' + b.land] = (miss['L:' + b.land] || 0) + 1; continue; } draw.push([s, b.x - x0, b.y - y0, 0]); } }
draw.sort((a, b) => a[2] - b[2]); const put = ([s, x, y, f]) => { const p = s.frames ? s.frames[0] : s.px; for (let j = 0; j < p.h; j++) for (let i = 0; i < p.w; i++) { const c = p.d[j * p.w + i]; if (!(c >>> 24)) continue; const X = x + (f ? s.ax - i : i - s.ax), Y = y - s.ay + j; if (X >= 0 && Y >= 0 && X < W && Y < H) out.d[Y * W + X] = (c | 0xff000000) >>> 0; } };
flats.forEach(put); draw.forEach(put); savePng(`.shots/${name}.png`, out, scale); console.log('gen', t1 - t0, 'ms for', nc, 'chunks; draw', Date.now() - t1, 'sprites', draw.length, 'missing', JSON.stringify(miss));
