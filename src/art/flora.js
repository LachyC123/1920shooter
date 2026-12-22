// Flora and geology of Amberlow and the country underneath it. Every entry is
// { n, make(seed, season) } and obeys docs/ART.md. Small plants keep an open, unlined light side:
// they stand on grass by the thousand, and a full ink contour on each would turn a meadow into gravel.
import { Px, mix, shade, withA, A_GLOW } from './px.js';
import { P, INK } from './palettes.js';
import { Rng } from '../core/rng.js';
import { vnoise } from '../core/noise.js';
import { foliage, trunk, capSnow, conifer, willow, stump, fallenLog, bush, sapling } from './trees.js';

// ---- Shared kit (regional.js builds on these too) ---------------------------------------------
export const lift = (c) => withA(c, A_GLOW);
export const TURF = { spring: P.grass, summer: P.grass, autumn: P.meadow, winter: P.litter };
const HERB = { spring: P.lime, summer: P.oak, autumn: P.meadow, winter: P.litter };

// Trim to content (never past the anchor) and build the record.
export function rec(px, ax, ay, o = {}) {
  ax = Math.round(ax); ay = Math.round(ay);
  let x0 = ax, y0 = ay, x1 = ax, y1 = ay; const { w, h, d } = px;
  for (let y = 0, k = 0; y < h; y++) for (let x = 0; x < w; x++, k++) if (d[k]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const cut = (p) => { const q = new Px(x1 - x0 + 1, y1 - y0 + 1); for (let y = 0; y < q.h; y++) q.d.set(p.d.subarray((y0 + y) * p.w + x0, (y0 + y) * p.w + x1 + 1), y * q.w); return q; };
  const r = { px: cut(px), ax: ax - x0, ay: ay - y0, ...o };
  if (o.foot) r.foot = o.foot.map(Math.round);
  if (o.frames) { r.frames = o.frames.map(cut); r.px = r.frames[0]; }
  return r;
}
// Contour with a direction: strong on the shadow side, faint or absent on the lit side.
export function rim(px, dark = 0.66, lit = 0, ink = INK) {
  const { w, h, d } = px, add = [];
  for (let y = 0, k = 0; y < h; y++) for (let x = 0; x < w; x++, k++) {
    if (d[k]) continue;
    const n = (y > 0 && d[k - w]) || (x > 0 && d[k - 1]); // the plant is above or to the left: we are in its shade
    if (n) add.push(k, withA(mix(n, ink, dark), 255));
    else if (lit) { const m = (x < w - 1 && d[k + 1]) || (y < h - 1 && d[k + w]); if (m) add.push(k, withA(mix(m, ink, lit), 255)); }
  }
  for (let i = 0; i < add.length; i += 2) d[add[i]] = add[i + 1];
  return px;
}
export const solid = (px, t = 0.78) => px.outline(INK, t);
// Digits index R, lower case indexes R2, upper case R3. Centred on (cx, cy).
export function stamp(px, cx, cy, rows, R, R2, R3, flip = false) {
  const w = rows[0].length, x0 = Math.round(cx - (w - 1) / 2), y0 = Math.round(cy - (rows.length - 1) / 2);
  for (let j = 0; j < rows.length; j++) for (let i = 0; i < w; i++) {
    const k = rows[j].charCodeAt(flip ? w - 1 - i : i); if (k === 46 || k !== k) continue;
    px.set(x0 + i, y0 + j, k < 58 ? shade(R, k - 48) : k > 96 ? shade(R2, k - 97) : shade(R3, k - 65));
  }
}
export function blade(px, x, y, h, bend, R, lo, hi, w = 1, curl = 0) {
  const n = Math.ceil(h + Math.abs(bend) * 0.8);
  for (let i = 0; i <= n; i++) {
    const t = i / n, xx = Math.round(x + bend * t * t), yy = Math.round(y - h * (t - curl * t * t * t)), v = lo + (hi - lo) * t, ww = Math.max(1, Math.round(w * (1 - t * 0.8)));
    for (let k = 0; k < ww; k++) px.set(xx + k, yy, shade(R, Math.round(v - (k ? 1 : 0))));
  }
  return [Math.round(x + bend), Math.round(y - h * (1 - curl))];
}
// A leaf with a midrib: pointed at both ends, lit half and shaded half.
export function leafOf(px, x, y, a, len, wid, R, v = 3, bend = 0) {
  const n = Math.ceil(len * 1.4);
  for (let i = 0; i <= n; i++) {
    const t = i / n, q = Math.sin(Math.PI * Math.pow(t, 0.8)) * wid / 2, aa = a + bend * t, cx = x + Math.cos(aa) * len * t, cy = y + Math.sin(aa) * len * t, nx = -Math.sin(aa), ny = Math.cos(aa);
    const up = ny < 0 || (ny === 0 && nx < 0) ? 1 : -1;
    for (let k = -Math.ceil(q); k <= q; k++) px.set(Math.round(cx + nx * k), Math.round(cy + ny * k), shade(R, k === 0 ? v + 1 : k * up > 0 ? v : v - 1));
  }
}
// An arching fern frond. Pinnae are snapped to whole columns (or rows where the stem climbs) so the
// comb stays crisp: tooth, gap, tooth, gap. Light above the midrib, dark below it.
export function frond(px, x, y, dx, h, R, o = {}) {
  const { pin = 3, droop = 0.4, v = 3 } = o, n = Math.ceil((Math.abs(dx) + h) * 3), dir = dx < 0 ? -1 : 1, mid = [];
  let lx = null, ly = null, c = 0;
  for (let i = 0; i <= n; i++) {
    const t = i / n, ax = Math.round(x + dx * (0.3 * t + 0.7 * t * t)), ay = Math.round(y - h * (2 * (1 + droop) * t - (1 + 2 * droop) * t * t));
    if (ax === lx && ay === ly) continue;
    const slope = Math.abs(dx * (0.3 + 1.4 * t)) >= Math.abs(h * (2 * (1 + droop) - 2 * (1 + 2 * droop) * t)) * 0.8, moved = slope ? ax !== lx : ay !== ly; lx = ax; ly = ay; mid.push(ax, ay, t);
    if (!moved || t < 0.1) continue;
    const gap = c++ & 1, L = Math.max(1, Math.round(pin * Math.pow(1.04 - t, 0.6) * Math.min(1, 0.4 + t * 2.6)) - gap * 1), fall = t > 0.55 ? 1 : -1;
    for (let k = 1; k <= L; k++) {
      const q = k >> 1; // each tooth leans toward the tip
      if (slope) { px.set(ax + dir * q, ay - k, shade(R, gap ? v - 2 : k === L ? v + 2 : v + 1)); if (k < L || !gap) px.set(ax + dir * q, ay + k, shade(R, gap ? v - 3 : k === L ? v : v - 1)); }
      else { px.set(ax - k, ay + fall * q, shade(R, gap ? v - 2 : k === L ? v + 2 : v + 1)); if (k < L || !gap) px.set(ax + k, ay + fall * q, shade(R, gap ? v - 3 : k === L ? v : v - 1)); }
    }
  }
  for (let i = 0; i < mid.length; i += 3) px.set(mid[i], mid[i + 1], shade(R, mid[i + 2] < 0.2 ? v - 2 : v));
}
const tuftBase = (px, rng, cx, base, R, n, h, spread, hi = 5) => { for (let i = 0; i < n; i++) { const u = n > 1 ? i / (n - 1) * 2 - 1 : 0; blade(px, cx + u * spread * 0.45 + rng.range(-0.6, 0.6), base, h * rng.range(0.6, 1) * (1 - Math.abs(u) * 0.35), u * spread * 0.6 + rng.range(-1, 1), R, 1, rng.int(hi - 2, hi), 1, 0.12); } };
const frost = (px, rng, n = 0.3) => { const s = rng.u32(); for (let x = 0; x < px.w; x++) for (let y = 0; y < px.h; y++) if (px.get(x, y)) { if (vnoise(x * 0.7, 0, s) < n + 0.3) { px.set(x, y, P.snow[5]); if (px.get(x, y + 1)) px.set(x, y + 1, P.snow[4]); } break; } };
export const FLORA = {};
const def = (name, n, fn) => { FLORA[name] = { n, make: (seed = 1, season = 'summer') => fn(Rng.of(name, seed * 7919), season, seed) }; };

// ---- Grasses and crops ------------------------------------------------------------------------
def('grass_tuft', 6, (r, s, k) => {
  const px = new Px(24, 18), R = TURF[s], cx = 12, b = 14, wide = 5 + (k % 3) * 1.4, n = 7 + (k % 3) * 2;
  for (let i = 0; i < n; i++) { const u = (i / (n - 1)) * 2 - 1; blade(px, cx + u * wide * 0.5, b - (i % 2), r.range(6, 9.5) * (1 - Math.abs(u) * 0.3), u * wide * 0.55 + r.range(-1.2, 1.4), R, 1, i % 3 === 0 ? 6 : 5, 1, r.range(0, 0.2)); }
  for (let i = 0; i < n - 3; i++) { const u = (i / (n - 4)) * 2 - 1; blade(px, cx + u * wide * 0.55, b, r.range(3, 5), u * 2.5 + r.range(-1, 1), R, 0, 3 + (i & 1), 1); }
  if (s === 'spring' && k > 4) px.set(cx - 2, b - 8, P.gold2[4]).set(cx + 3, b - 6, P.gold2[4]);
  if (s === 'winter') frost(px, r, 0.2);
  rim(px, 0.5); return rec(px, cx, b, { sway: 1.2 });
});
def('grass_tall', 6, (r, s, k) => {
  const px = new Px(38, 30), R = s === 'autumn' ? P.meadow : s === 'winter' ? P.litter : k % 3 === 0 ? P.meadow : P.grass, H = s === 'autumn' ? P.thatch : s === 'winter' ? P.oldthatch : P.meadow, cx = 19, b = 26, h = 14 + (k % 3) * 2, wind = r.range(1, 2.5);
  const row = (n, hh, w, lo, hi, dy) => { for (let i = 0; i < n; i++) { const u = (i + r.range(0.1, 0.9)) / n * 2 - 1; blade(px, cx + u * w, b - dy - Math.round(u * u * 3 + (i & 1)), hh * r.range(0.72, 1) * (1 - u * u * 0.22), u * 3 + wind + r.range(-1.5, 1.5), R, lo, hi, 1, r.range(0, 0.22)); } };
  row(12, h * 0.95, 7, 0, 3, 2); // back
  const heads = []; for (let i = 0; i < 4 + (k & 1); i++) { const u = r.range(-1, 1), t = blade(px, cx + u * 6, b - 1, h * r.range(0.95, 1.12), u * 3 + wind * 1.3, H, 2, 4, 1, 0.08); heads.push(t); }
  row(13, h * 0.8, 8, 0, 5, 0); row(8, h * 0.45, 8.5, 0, 4, -1);
  for (const [x, y] of heads) { px.line(x, y, x + 1, y - 2, H[5]); px.set(x + 1, y - 3, H[6]); px.set(x - 1, y, H[4]).set(x + 2, y - 1, H[4]).set(x, y + 1, H[3]); }
  if (s === 'winter') frost(px, r, 0.25);
  rim(px, 0.52); return rec(px, cx, b, { sway: 1.8 });
});
// Ripe ears: bowed plump heads of paired grains. 6 = the lit shoulder of a grain, 1 = the gap behind it.
const EARS = [
  ['.5.6..', '..56..', '.565..', '.6553.', '.5643.', '.6532.', '.5432.', '..321.'],
  ['..6..', '.565.', '.6543', '.5643', '.6532', '.5431', '..32.'],
  ['.55....', '565.5..', '.6554..', '.56543.', '..55432', '...3421', '....32.'],
  ['...6.5', '..565.', '.5654.', '.6543.', '56432.', '4532..', '.32...'],
];
const YOUNG = { spring: P.birch }, STRAW = P.wheat[0];
def('wheat', 4, (r, s, k) => {
  if (s === 'winter') return stubble(r, s, 12, 6);
  const px = new Px(34, 36), R = YOUNG[s] || P.wheat, G = s === 'spring' ? P.lime : P.wheat, cx = 16, b = 32;
  for (let i = 0; i < 15; i++) { const u = (i / 14) * 2 - 1; blade(px, cx + u * 8, b - r.int(0, 2), r.range(12, 17), r.range(-1, 2), G, i % 3 ? 0 : 1, 2 + (i % 3 === 0 ? 1 : 0)); }
  for (let i = 0; i < 6; i++) { const u = r.range(-1, 1); blade(px, cx + u * 7.5, b - r.int(0, 2), r.range(7, 12), (u < 0 ? -1 : 1) * r.range(2, 4), G, 1, 4, 1, 0.45); } // flag leaves
  const ears = []; for (let i = 0; i < 11; i++) { const row = i % 3; ears.push([cx - 8 + (i / 10) * 16 + r.range(-0.8, 0.8), b - 21 + row * 3.4 + r.range(-1.2, 1.2), row]); }
  ears.sort((a, c) => a[1] - c[1]);
  for (const [x, y, row] of ears) {
    const e = EARS[(r.int(0, 3) + k) % 4], w = e[0].length, h = e.length, x0 = Math.round(x - w / 2), y0 = Math.round(y - h / 2);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const c = e[j].charCodeAt(i) - 48; if (c < 0) continue; px.set(x0 + i, y0 + j, shade(R, Math.max(1, c - [k === 4 ? 1 : 0, 1, k === 2 ? 1 : 2][row]))); if (px.get(x0 + i + 1, y0 + j) && (e[j][i + 1] === '.' || i === w - 1)) px.set(x0 + i + 1, y0 + j, shade(R, 1)); }
  }
  rim(px, 0.55, 0, STRAW); return rec(px, cx, b, { sway: 1.6 });
});
function stubble(r, s, n, h) {
  const px = new Px(28, 16), cx = 14, b = 12;
  for (let i = 0; i < n; i++) { const u = (i / (n - 1)) * 2 - 1, x = Math.round(cx + u * 8 + r.range(-0.5, 0.5)), hh = Math.round(h * r.range(0.6, 1)), y = b - (i % 3); for (let j = 0; j < hh; j++) px.set(x, y - j, shade(P.wheat, j < 2 ? 1 : 2)); px.set(x, y - hh, P.wheat[i % 4 ? 4 : 5]); if (i % 3 === 0) px.set(x + 1, y - hh + 1, P.wheat[3]).set(x + 1, y - hh + 2, P.wheat[2]); }
  for (let i = 0; i < 5; i++) { const x = cx + r.int(-9, 6), y = b - r.int(0, 2); px.line(x, y, x + r.int(2, 4), y + r.int(-1, 1), shade(P.wheat, r.int(2, 4))); }
  if (s === 'winter') { for (let i = 0; i < 7; i++) { const x = cx + r.int(-9, 6); px.rect(x, b - r.int(0, 1), r.int(2, 4), 1, P.snow[5]); } }
  rim(px, 0.6, 0, STRAW); return rec(px, cx, b, { sway: 0.2 });
}
def('wheat_cut', 3, (r, s, k) => stubble(r, s, 9 + k, 5));
def('wheat_young', 3, (r, s) => {
  const px = new Px(28, 20), cx = 14, b = 16, R = s === 'autumn' || s === 'winter' ? P.lime : P.birch;
  for (let i = 0; i < 15; i++) { const u = (i / 14) * 2 - 1; blade(px, cx + u * 8, b - (i % 3), r.range(6, 11), u * 1.5 + r.range(-2, 2.5), R, 0, 4 + (i % 2), 1, r.range(0, 0.3)); }
  if (s === 'winter') frost(px, r, 0.2);
  rim(px, 0.5); return rec(px, cx, b, { sway: 1.3 });
});
def('barley', 4, (r, s) => {
  if (s === 'winter') return stubble(r, s, 11, 5);
  const px = new Px(38, 32), R = s === 'spring' ? P.birch : P.thatch, cx = 17, b = 28;
  for (let i = 0; i < 14; i++) { const u = (i / 13) * 2 - 1; blade(px, cx + u * 8, b - r.int(0, 2), r.range(10, 14), r.range(0, 2), R, 0, i % 3 ? 3 : 4); }
  for (let i = 0; i < 9; i++) { // nodding ear with a brush of awns
    const x = cx - 8 + i * 2 + r.range(-0.7, 0.7), y = b - 17 + (i * 5) % 7, L = 7;
    for (let q = 0; q < 6; q++) { const a = 0.25 + q * 0.17; px.line(x + 3, y + 2, x + 3 + Math.cos(a) * L, y + 2 + Math.sin(a) * L * 0.9, shade(R, 3 + (q & 1) * 2)); }
    for (let q = 0; q < 6; q++) { const t = q / 5, xx = Math.round(x + t * 4), yy = Math.round(y + t * t * 5); px.set(xx, yy, shade(R, 6 - (q & 1))).set(xx + 1, yy + 1, shade(R, 4)).set(xx, yy + 1, shade(R, 5 - (q & 1))).set(xx - 1, yy + 1, shade(R, 2)); }
  }
  rim(px, 0.5, 0, R[0]); return rec(px, cx, b, { sway: 1.9 });
});
def('cabbage', 3, (r, s, k) => {
  const px = new Px(28, 24), cx = 14, b = 19, R = k === 3 ? P.plum : P.mossc, H = k === 3 ? P.plum : P.lime, cy = b - 7;
  const lobe = (a, L, v, w) => { const x1 = cx + Math.cos(a) * L, y1 = cy + 1 + Math.sin(a) * L * 0.74, mx = cx + Math.cos(a) * L * 0.62, my = cy + 1 + Math.sin(a) * L * 0.46; // frilled outer leaf with a pale vein
    px.ellipse(mx, my, w, w * 0.86, (x, y, u, q) => shade(R, v - (u * 0.6 + q > 0.55 ? 1 : 0) + (u * 0.6 + q < -0.5 ? 1 : 0))); px.line(cx, cy + 1, x1, y1, shade(H, 5)); for (const d of [-0.42, 0.42]) px.set(cx + Math.cos(a + d) * L * 0.92, cy + 1 + Math.sin(a + d) * L * 0.7, shade(R, v + 1)); };
  for (const [a, L, v] of [[-2.35, 7, 3], [-0.8, 7, 2], [-1.57, 6.5, 3], [3.0, 8, 3], [0.14, 8, 1], [2.3, 7.2, 2], [0.85, 7.2, 1], [1.57, 6.4, 2]]) lobe(a + r.range(-0.15, 0.15), L, v, 3.9);
  px.ellipse(cx, cy - 0.5, 5.2, 4.8, R[0]);
  px.ellipse(cx, cy - 0.5, 4.5, 4.1, (x, y, u, v) => shade(H, Math.round(3.4 - (u * 0.8 + v) * 1.6)));
  px.line(cx - 4, cy + 1, cx, cy - 3, H[2]).line(cx, cy - 3, cx + 3, cy - 1, H[2]).line(cx - 3, cy + 2, cx, cy - 1, H[6]).line(cx, cy + 3, cx + 2, cy, H[1]);
  if (s === 'winter') dust(px, r, 0.9);
  solid(px, 0.7); return rec(px, cx, b, { sway: 0.2 });
});
const FEATHER = (px, r, x, y, h, bend, R) => { const n = Math.ceil(h); for (let i = 0; i <= n; i++) { const t = i / n, xx = x + bend * t * t, yy = y - h * t; px.set(xx, yy, shade(R, 1 + t * 3)); if (i > 2 && i % 2) { const w = 1 + Math.round((1 - Math.abs(t - 0.6)) * 2.2); for (let q = 1; q <= w; q++) { px.set(xx - q, yy - q * 0.5, shade(R, 4 + (q === w ? 1 : 0))); px.set(xx + q, yy - q * 0.5 + 1, shade(R, 2 + (q === w ? 1 : 0))); } } } };
def('carrot_top', 3, (r, s, k) => {
  const px = new Px(24, 20), cx = 12, b = 15, R = s === 'winter' ? P.litter : P.oak;
  for (const u of [-1, 0.9, -0.5, 0.4, 0]) FEATHER(px, r, cx + u, b - 2, r.range(7, 11), u * r.range(3, 6), R);
  px.rect(cx - 2, b - 2, 4, 3, P.tile[4]); px.rect(cx - 2, b - 2, 2, 1, P.tile[6]); px.set(cx - 2, b - 1, P.tile[5]).set(cx + 1, b, P.tile[2]).set(cx + 1, b - 1, P.tile[3]).rect(cx - 1, b - 3, 2, 1, P.lime[2]);
  if (k === 2) px.rect(cx + 4, b - 1, 2, 2, P.tile[4]).set(cx + 4, b - 1, P.tile[5]);
  rim(px, 0.6, 0.3); return rec(px, cx, b, { sway: 0.9 });
});
def('turnip_top', 3, (r, s) => {
  const px = new Px(26, 20), cx = 13, b = 15, R = s === 'winter' ? P.meadow : P.lime;
  for (const a of [-2.75, -0.4, -2.25, -0.95, -1.6]) leafOf(px, cx, b - 3, a + r.range(-0.12, 0.12), r.range(7.5, 9.5), 4.4, R, 3, r.range(-0.2, 0.2));
  px.ellipse(cx, b - 1, 3.4, 2.4, (x, y, u, v) => v < 0.2 ? shade(P.plum, u < 0 ? 5 : 3) : shade(P.undyed, u < 0.2 ? 5 : 3));
  rim(px, 0.62, 0.35); return rec(px, cx, b, { sway: 0.8 });
});
def('onion_top', 3, (r, s) => {
  const px = new Px(22, 24), cx = 11, b = 20, R = s === 'winter' ? P.meadow : P.lime;
  for (const [u, h] of [[-3.4, 10], [3, 11], [-1.4, 14], [1.6, 13], [0.2, 15]]) for (let i = 0; i <= h; i++) { const t = i / h, x = cx + u * t * t * 1.5, y = b - 4 - i + (t > 0.8 ? (t - 0.8) * 9 : 0); px.set(x, y, shade(R, 2 + t * 3)); if (t < 0.75) px.set(x + 1, y, shade(R, 1 + t * 2)); }
  px.ellipse(cx, b - 2, 3.4, 3, (x, y, u, v) => shade(P.tile, v > 0.4 ? 3 : u < -0.1 ? 6 : 5)); px.set(cx - 1, b - 4, P.undyed[6]).set(cx, b + 1, P.undyed[3]).set(cx + 1, b + 1, P.undyed[3]);
  rim(px, 0.62, 0.35); return rec(px, cx, b, { sway: 0.8 });
});
def('leek_top', 3, (r, s) => {
  const px = new Px(26, 26), cx = 13, b = 22, R = s === 'winter' ? P.meadow : P.pine;
  for (const [u, h] of [[-8, 12], [8, 12], [-5.5, 15], [5.5, 14], [-2, 17], [2, 16]]) for (let i = 0; i <= h; i++) { const t = i / h, x = cx + u * t * t, y = b - 6 - i + t * t * t * 6, w = t < 0.7 ? 2 : 1; for (let q = 0; q < w; q++) px.set(x + q, y, shade(R, 3 + t * 2.4 - q)); }
  for (let j = 0; j < 7; j++) px.rect(cx - 1, b - 6 + j, 3, 1, j < 2 ? P.lime[5] : P.undyed[6]).set(cx + 1, b - 6 + j, j < 2 ? P.lime[3] : P.undyed[4]);
  rim(px, 0.62, 0.35); return rec(px, cx, b, { sway: 0.7 });
});
def('potato_top', 3, (r, s, k) => {
  const px = new Px(28, 24), cx = 14, b = 19, R = s === 'winter' ? P.litter : P.oak;
  px.ellipse(cx, b, 9, 2.6, (x, y, u, v) => shade(P.soil, v < 0 ? 4 : 2));
  for (const a of [-2.9, -0.25, -2.45, -0.7, -2, -1.15, -1.57]) leafOf(px, cx + r.range(-2, 2), b - 3, a + r.range(-0.15, 0.15), r.range(7, 10), 4.8, R, 3, r.range(-0.25, 0.25));
  if (s !== 'winter') for (let i = 0; i < 3; i++) { const x = cx + r.int(-5, 5), y = b - r.int(9, 12); px.rect(x, y, 2, 2, P.limewash[6]).set(x, y, P.weld[5]); }
  if (k !== 2) px.ellipse(cx + 6, b, 2.4, 1.6, (x, y, u, v) => shade(P.dirt, v < 0 ? 6 : 4)); rim(px, 0.62, 0.35); return rec(px, cx, b, { sway: 0.6 });
});
def('strawberry_plant', 4, (r, s) => {
  const px = new Px(28, 18), cx = 14, b = 14, R = s === 'winter' ? P.litter : P.lime;
  for (const a of [-3, -0.15, -2.6, -0.55, -2.1, -1.05, -1.57]) leafOf(px, cx + r.range(-1, 1), b - 2, a + r.range(-0.12, 0.12), r.range(5.5, 8.5), 4.6, R, 3, r.range(-0.2, 0.2));
  if (s !== 'winter') for (let i = 0; i < 5; i++) { const x = cx + [-7, -3, 1, 5, 8][i] + r.int(-1, 1), y = b - r.int(0, 4); px.rect(x, y, 3, 2, P.madder[5]).set(x + 1, y + 2, P.madder[4]).set(x, y, P.madder[7] || P.madder[6]).set(x + 1, y - 1, P.lime[5]); }
  rim(px, 0.62, 0.35); return rec(px, cx, b, { sway: 0.4 });
});
def('flax_stand', 4, (r, s) => {
  const px = new Px(24, 30), cx = 12, b = 26, R = s === 'winter' || s === 'autumn' ? P.wheat : P.lime;
  for (let i = 0; i < 9; i++) { const u = (i - 4) * 1.6 + r.range(-0.6, 0.6), h = r.range(15, 21), bend = u * 0.35; for (let j = 0; j <= h; j++) { const t = j / h; px.set(cx + u + bend * t * t, b - j, shade(R, 2 + t * 3)); if (j % 4 === 2 && t > 0.2) px.set(cx + u + bend * t * t + (j % 8 < 4 ? 1 : -1), b - j - 1, shade(R, 5)); } const x = cx + u + bend, y = b - h - 1; if (R === P.lime) px.rect(x - 1, y, 3, 2, P.woad[6]).set(x, y, P.woad[7] || P.limewash[6]).set(x + 1, y + 1, P.woad[4]); else px.rect(x, y, 2, 2, P.wheat[5]); }
  rim(px, 0.62, 0.35); return rec(px, cx, b, { sway: 1 });
});
def('pumpkin', 4, (r, s, k) => {
  const px = new Px(38, 26), w = [7.5, 9, 6.5, 8][k - 1], h = [5.5, 6.5, 5, 7][k - 1], cx = 18, b = 21, cy = b - h + 0.5, R = k === 4 ? P.weld : P.tile;
  if (k !== 3) { let x = cx + 3, y = cy - h + 1; for (let i = 0; i < 14; i++) { px.set(x, y, P.lime[3]).set(x, y + 1, P.lime[1]); x += 0.9; y += Math.sin(i * 0.5) * 0.6 + 0.5; if (y > b) y = b; } leafOf(px, cx + w + 1, b - 1, -0.7, 8, 6, s === 'autumn' ? P.meadow : P.lime, 3); leafOf(px, cx - w + 1, b, -2.7, 6, 4.5, P.oak, 3); }
  const ribs = [-0.82, -0.45, 0, 0.45, 0.82];
  px.ellipse(cx, cy, w, h, (x, y, u, v) => { let q = 0, best = 9; for (let i = 0; i < 5; i++) { const e = Math.abs(u - ribs[i] * Math.sqrt(Math.max(0, 1 - v * v * 0.55))); if (e < best) { best = e; q = i; } } const l = 3.6 - ribs[q] * 1.2 - v * 1.5 + (best < 0.09 ? 0.9 : 0) - (best > 0.19 ? 1.6 : 0); return shade(R, Math.max(1, Math.round(l))); });
  px.ellipse(cx, cy - h + 1.4, 2.6, 1, R[1]); px.rect(cx - 1, cy - h - 1, 2, 3, P.lime[3]).set(cx - 1, cy - h - 1, P.lime[5]).set(cx, cy - h - 2, P.lime[4]).set(cx + 1, cy - h - 2, P.lime[2]);
  if (s === 'winter') dust(px, r, 0.9);
  solid(px); return rec(px, cx, b, { sway: 0, foot: [Math.round(w * 2), 7] });
});
def('beans_pole', 3, (r, s, k) => {
  const px = new Px(34, 46), cx = 17, b = 42 + k - 3, T = P.timber, R = s === 'winter' ? P.litter : s === 'autumn' ? P.meadow : P.lime, top = b - 34 - k;
  const poles = [[-8, -2], [8, 2], [-2, 1], [4 - k, -1]];
  for (const [q, z] of poles) { px.line(cx + q, b - Math.abs(z), cx - q * 0.35, top + Math.abs(z), T[4]); px.line(cx + q + 1, b - Math.abs(z), cx - q * 0.35 + 1, top + Math.abs(z), T[2]); }
  px.rect(cx - 2, top + 9, 5, 2, P.undyed[3]).rect(cx - 2, top + 10, 5, 1, P.undyed[1]);
  if (s !== 'winter') for (const [q, z] of poles) for (let i = 0; i < 11; i++) { const t = i / 11 + r.range(0, 0.06), x = cx + q + (-q * 1.35) * t + Math.sin(i * 2.1 + q) * 2.4, y = b - Math.abs(z) - 33 * t; if (t > 0.94) continue; stamp(px, x, y, r.pick([['.54.', '5443', '4432', '.21.'], ['.44', '543', '431', '.2.'], ['55.', '443', '.32']]), R); if (i % 3 === 1) { if (s === 'autumn' || (s === 'summer' && (i + k) % 2)) { px.rect(x + 1, y + 2, 1, 5, R[5]).rect(x + 2, y + 2, 1, 4, R[2]); } else stamp(px, x + 1, y - 1, ['45', '34'], P.madder); } }
  solid(px, 0.74); return rec(px, cx, b, { sway: 0.4, foot: [16, 6] });
});
def('sunflower', 3, (r, s, k) => {
  const px = new Px(30, 46), cx = 14, b = 42, G = s === 'autumn' ? P.meadow : s === 'winter' ? P.litter : P.oak, h = 25 + k * 2, bend = [1, -2, 2][k - 1];
  for (let i = 0; i <= h; i++) { const t = i / h, x = Math.round(cx + bend * t * t); px.set(x, b - i, shade(G, 4)).set(x + 1, b - i, shade(G, 2)); }
  leafOf(px, cx + 1, b - 8, -0.35, 9, 6, G, 3, 0.7); leafOf(px, cx, b - 12, -2.75, 9, 6, G, 3, -0.6); leafOf(px, cx + 1, b - 17, -0.6, 7, 4.5, G, 3, 0.7); if (k > 1) leafOf(px, cx, b - 5, -2.9, 6, 4, G, 2, -0.5);
  const x = cx + bend, y = b - h - 1, Y = s === 'winter' ? P.litter : P.gold2, dead = s === 'winter';
  if (s === 'spring') { px.ellipse(x, y, 3, 3, (a, c, u, v) => shade(P.lime, Math.round(4 - u - v))); px.set(x, y - 1, P.gold2[4]).set(x - 1, y, P.gold2[3]); }
  else {
    if (!dead) for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; leafOf(px, x + Math.cos(a) * 3, y + Math.sin(a) * 2.8, a, 4.2, 2, Y, Math.sin(a) > 0.5 ? 2 : Math.cos(a) > 0.6 ? 3 : 4); }
    px.ellipse(x, y, 3.8, 3.6, (a, c, u, v) => u * u + v * v > 0.55 ? P.timber[3 + (u + v < 0 ? 1 : 0)] : shade(P.timber, 1 + ((a + c) & 1)));
  }
  if (dead) frost(px, r, 0.4);
  solid(px, 0.74); return rec(px, cx, b, { sway: 1.2 });
});

// ---- Ferns, weeds, wild flowers ---------------------------------------------------------------
const FERN = { spring: P.lime, summer: P.deep, autumn: P.russet, winter: P.litter };
// Draw a part on its own layer and set it down with a dark edge, so overlapping leaves stay legible.
export function layer(px, draw, ink, side = false) {
  const q = new Px(px.w, px.h); draw(q); const { w, h, d } = q, e = px.d;
  for (let y = 0, k = 0; y < h; y++) for (let x = 0; x < w; x++, k++) {
    if (d[k]) { e[k] = d[k]; continue; }
    if (e[k] && ((y && d[k - w]) || (x && d[k - 1]) || (!side && ((x < w - 1 && d[k + 1]) || (y < h - 1 && d[k + w]))))) e[k] = ink;
  }
}
def('fern', 4, (r, s, k) => {
  const px = new Px(46, 34), cx = 23, b = 27, R = s === 'summer' ? (k % 2 ? P.oak : P.deep) : FERN[s], big = [1, 1.12, 0.84, 1.04][k - 1];
  const f = [[-4, 15, 2], [6, 14, 2], [-11, 11, 3], [12, 11, 2], [1, 12, 3], [-14, 5.5, 4], [14, 5, 3], [-7, 4.5, 4], [7, 4, 4]];
  px.ellipse(cx, b - 1, 3.4, 1.6, R[0]);
  for (const [dx, h, v] of f) layer(px, (q) => frond(q, cx + Math.sign(dx) * 0.6, b - 1, dx * big * r.range(0.88, 1.12) + r.range(-1, 1), h * big * r.range(0.88, 1.08), R, { pin: 3, v: v + (R === P.deep ? 1 : 0), droop: 0.4 }), R[0], true);
  if (s === 'winter') frost(px, r, 0.2);
  rim(px, 0.62, 0.2); return rec(px, cx, b, { sway: 1.1 });
});
def('bracken', 3, (r, s, k) => {
  const px = new Px(48, 42), cx = 24, b = 36, R = FERN[s];
  for (const [dx, h, v] of [[-8, 25, 2], [8, 27, 2], [-16, 18, 3], [16, 17, 2], [1, 20, 3], [-13, 9, 4], [13, 8, 3]]) { const kx = r.range(0.85, 1.12), h2 = h * r.range(0.88, 1.08); layer(px, (q) => { blade(q, cx + dx * 0.1, b, h2 * 0.5, dx * 0.12, s === 'summer' ? P.lime : R, 1, 3); frond(q, cx + dx * 0.22, b - h2 * 0.36, dx * kx * 0.85, h2 * 0.52, R, { pin: 4.6, v: v + 1, droop: 0.55 }); }, R[0], true); }
  if (s === 'winter') frost(px, r, 0.2);
  rim(px, 0.62, 0.2); return rec(px, cx, b, { sway: 1.3 });
});
def('nettle', 3, (r, s, k) => {
  const px = new Px(30, 30), cx = 15, b = 26, R = s === 'winter' ? P.litter : k === 2 ? P.oak : P.deep;
  for (const [q, h] of [[-5, 14], [5, 17], [-1, 20], [2, 10], [-3, 7]]) layer(px, (L) => {
    const x0 = cx + q, hh = h * r.range(0.8, 1.05), bend = q * 0.4;
    for (let i = 0; i <= hh; i++) { const t = i / hh, x = Math.round(x0 + bend * t * t), y = b - i; L.set(x, y, R[2]); if (i > 2 && i % 4 === 0 || i === (hh | 0)) { const w = Math.round(1.4 + 2.8 * Math.sin(Math.PI * Math.min(1, 1.1 - t * 0.85))); for (let j = 1; j <= w; j++) { const d = j > 2 ? 1 : 0; L.set(x - j, y - 1 + d, R[5]).set(x + j, y - 1 + d, R[4]); if (j < w) L.set(x - j, y + d, R[4]).set(x + j, y + d, R[3]); } if (s === 'summer' && k !== 1) L.set(x - 1, y + 2, P.birch[4]).set(x + 1, y + 1, P.birch[3]); } }
  }, R[0], true);
  if (s === 'winter') frost(px, r, 0.3);
  rim(px, 0.66, 0.3); return rec(px, cx, b, { sway: 1 });
});
def('thistle', 3, (r, s, k) => {
  const px = new Px(34, 32), cx = 17, b = 28, R = s === 'winter' ? P.litter : P.mossc, dead = s === 'winter' || s === 'autumn';
  const spiky = (x, y, a, L) => { for (let i = 0; i < L; i++) { const xx = x + Math.cos(a) * i, yy = y + Math.sin(a) * i + i * i * 0.02; px.set(xx, yy, R[4]); if (i % 2) { px.set(xx, yy - 1, R[5]).set(xx, yy + 1, R[2]); if (i % 4 === 1) px.set(xx, yy - 2, R[5]).set(xx, yy + 2, R[2]); } } };
  for (const a of [-2.8, -0.35, 2.95, 0.2, -2.3, -0.8]) spiky(cx, b - 2, a + r.range(-0.15, 0.15), r.int(7, 9));
  for (const [q, h] of k === 3 ? [[-4, 13], [3, 19], [7, 11]] : [[-4, 16], [4, 20 - k * 2]]) {
    const [x, y] = blade(px, cx + q * 0.2, b - 2, h, q, R, 2, 4); for (let i = 5; i < h - 3; i += 3) { const t = i / h, xx = Math.round(cx + q * 0.2 + q * t * t); px.set(xx - 1, b - 2 - i, R[5]).set(xx - 2, b - 3 - i, R[4]).set(xx + 1, b - 3 - i, R[3]).set(xx + 2, b - 4 - i, R[3]); }
    if (dead) stamp(px, x, y - 2, ['6.6.6', '.656.', '34543', '.343.'], P.undyed.concat(P.snow[6])); else stamp(px, x, y - 3, ['e.f.e', '.eed.', 'ddcdc', '.543.', '24342', '.232.'], R, P.plum.map((c, i) => i > 3 ? P.blossom[i - 1] : c));
  }
  if (s === 'winter') frost(px, r, 0.2);
  rim(px, 0.68, 0.35); return rec(px, cx, b, { sway: 0.8 });
});
// A clump of stems with drawn flower heads. Everything that differs between species is data.
function flowers(px, r, s, cx, b, o) {
  const { n = 5, h = [8, 13], w = 6, R = P.grass, leaf = 'grass', heads, R1, R2, bloom = ['spring', 'summer'], seed = null, tuft = 6, tufth = 6, bend = 0.45 } = o;
  const G = s === 'winter' ? P.litter : s === 'autumn' ? P.meadow : R, open = bloom.includes(s), tips = [];
  if (leaf === 'grass') tuftBase(px, r, cx, b - 1, G, tuft, tufth, w * 1.05, 5);
  if (leaf === 'rosette') for (let i = 0; i < 7; i++) { const a = Math.PI * (1.02 + i / 6 * 0.96); leafOf(px, cx, b - 2, a, r.range(5, 7) * (o.leafL || 1), o.leafW || 3.4, G, 3, Math.cos(a) * 0.5); }
  for (let i = 0; i < n; i++) { const u = n > 1 ? (i / (n - 1)) * 2 - 1 : 0, hh = r.range(h[0], h[1]) * (1 - Math.abs(u) * 0.18); tips.push([...blade(px, cx + u * w * 0.4, b - 1, hh, u * w * bend + r.range(-1, 1), G, 1, 4), u]); }
  r.shuffle(tips); tips.sort((p, q) => p[1] - q[1]);
  tips.forEach(([x, y, u], i) => {
    if (open || (seed === null && s === 'autumn' && i < 1)) { const H = Array.isArray(R1[0]) ? R1[(i + (o.k || 0)) % R1.length] : R1; stamp(px, x, y, heads[(i + (o.k || 0)) % heads.length], H, R2, G, u > 0.3); }
    else if (s !== 'winter' && seed) stamp(px, x, y, seed, o.SR || P.litter, R2, G);
    else px.set(x, y, G[5]).set(x, y - 1, G[4]);
  });
  if (o.lowleaf) tuftBase(px, r, cx, b, G, 6, 3.5, w * 1.3, 4);
  if (s === 'winter') frost(px, r, 0.15);
}
const flower = (name, n, o) => def(name, n, (r, s, k) => { const px = new Px(40, 40), oo = typeof o === 'function' ? o(k, s, r) : o; flowers(px, r, s, 20, 34, { k, ...oo }); (oo.after || (() => {}))(px, 20, 34, r, s, k); rim(px, oo.rim || 0.6, oo.lit ?? 0.42, oo.ink || INK); return rec(px, 20, 34, { sway: oo.sway || 1.5 }); });
flower('poppy', 4, (k) => ({ n: 2 + k % 3, h: [8, 14], w: 6, heads: [['.344.', '35453', '4e4a3', '.232.'], ['.454.', '45543', '34e32', '.323.'], ['.45.', '4543', '3a32', '.32.']], R1: P.madder, R2: P.ink, seed: ['454', '343', '.2.'], bloom: ['summer'] }));
flower('daisy', 4, (k) => ({ n: 3 + k % 3, h: [5, 9], w: 7, leaf: 'grass', tufth: 4, heads: [['.565.', '6de65', '5dc54', '.454.'], ['.665.', '56d64', '.545.']], R1: P.limewash, R2: P.gold2 }));
flower('cornflower', 3, (k) => ({ n: 3 + k % 2, h: [9, 14], w: 6, heads: [['5.5.4', '.545.', '45253', '.434.', '.C.B.'], ['.5.5', '5454', '.523', '4.4.']], R1: P.woad, R2: P.ink, bloom: ['summer'], seed: ['.4.', '343', '.2.'] }));
flower('buttercup', 3, (k) => ({ n: 4 + k % 2, h: [6, 10], w: 7, heads: [['.55.', '5454', '3543', '.32.'], ['.5.', '545', '.3.']], R1: P.gold2, R2: P.gold2 }));
flower('primrose', 3, (k) => ({ n: 5, h: [3, 6], w: 6, R: P.lime, leaf: 'rosette', leafW: 3.6, heads: [['.56.', '6c65', '56d5', '.45.'], ['56.', '6c5', '.54']], R1: k === 3 ? P.blossom : P.weld.concat(P.snow[6]), R2: P.gold2, bloom: ['spring'] }));
flower('bluebell', 4, (k) => ({ n: 3 + k % 2, h: [9, 13], w: 6, R: P.oak, bend: 0.7, heads: [['.45..', '..43.', '45.45', '34.34', '.45.3', '.3...']], R1: P.woad.map((c, i) => mix(c, P.plum[Math.min(5, i + 1)], 0.45)), R2: P.plum, bloom: ['spring'], seed: ['.4', '3.', '.4'], tufth: 8 }));
flower('lavender', 3, (k) => ({ n: 6, h: [9, 14], w: 9, R: P.mossc, tuft: 8, tufth: 6, heads: [['.5', '54', '43', '.4', '53', '.2'], ['5.', '45', '34', '4.', '3.']], R1: k === 3 ? P.plum : P.plum.map((c, i) => mix(c, P.woad[Math.min(5, i)], 0.4)), R2: P.plum, bloom: ['summer'], seed: ['.4', '3.', '.4'], bend: 0.8 }));
flower('iris', 3, (k) => ({ n: 2, h: [14, 18], w: 5, R: P.teal.concat(P.mossc[5]), tuft: 7, tufth: 13, heads: [['..54..', '.5454.', '54d453', '3.dc.3', '.4.3..']], R1: k === 2 ? P.weld : k === 3 ? P.woad : P.plum, R2: P.gold2, sway: 1 }));
flower('foxglove', 3, (k, s) => ({ n: 0, leaf: 'rosette', leafL: 1.25, leafW: 4.2, R: P.mossc, sway: 1, after: (px, cx, b, r) => {
  const bloom = s === 'summer', H = k === 2 ? P.limewash : P.blossom, D = k === 2 ? P.plum[4] : P.plum[2], G = s === 'winter' ? P.litter : P.mossc;
  for (const [q, h] of k === 3 ? [[-4, 19], [4, 24]] : [[k - 2, 25]]) { blade(px, cx + q * 0.4, b - 2, h, q, G, 2, 4); const at = (i) => cx + q * 0.4 + q * (i / h) ** 2;
    for (let i = h; i > 8; i -= 2) { const t = (h - i) / (h - 8), x = Math.round(at(i)), y = b - 2 - i; if (t < 0.18 || !bloom) { px.set(x - 1, y, G[4]).set(x + 1, y + 1, G[3]).set(x, y, G[5]); continue; } const side = (i >> 1) % 2 ? -1 : 1, z = t > 0.5 ? 1 : 0; stamp(px, x + side * (1.5 + z), y + 1, z ? ['.54.', '5443', '4323', '4a32'] : ['.54', '543', '4a2'], H, [D], G, side > 0); }
    if (bloom) for (let i = 9; i < h - 3; i += 4) { const x = Math.round(at(i)), y = b - 1 - i; stamp(px, x, y, ['54.', '4a3', '3a2'], H, [D]); } }
} }));
flower('dandelion_clock', 3, (k, s) => ({ n: 3, h: [6, 11], w: 6, leaf: 'rosette', R: P.oak, leafW: 2.6, heads: k === 3 ? [['.545.', '54545', '45354', '.343.']] : [['.565.', '6.6.6', '56365', '6.5.5', '.565.'], ['.545.', '54545', '35453', '.343.']], R1: k === 3 ? P.gold2 : [P.limewash, P.gold2], R2: P.ink }));
def('clover_patch', 4, (r, s, k) => {
  const px = new Px(34, 20), cx = 17, b = 14, R = s === 'winter' ? P.litter : P.oak, pts = [];
  for (let i = 0; i < 26; i++) { const a = r.range(0, 6.28), q = Math.sqrt(r.f()); pts.push([cx + Math.cos(a) * q * 13, b - 4 + Math.sin(a) * q * 5]); }
  pts.sort((a, c) => a[1] - c[1]); pts.forEach(([x, y], i) => stamp(px, x, y, i % 3 ? ['45.', '365', '.43', '.1.'] : ['.55', '54.', '343', '1..'], R));
  if (s === 'spring' || s === 'summer') for (let i = 0; i < 3 + k; i++) { const [x, y] = pts[(i * 7 + k) % pts.length]; stamp(px, x, y - 3, ['.f.', 'fed', 'edc', '.4.'], R, k % 2 ? P.limewash : P.blossom); }
  if (s === 'winter') frost(px, r, 0.1);
  rim(px, 0.5); return rec(px, cx, b, { sway: 0.4 });
});

// ---- Hedge and heath, water margins ------------------------------------------------------------
const IVYLEAF = [['.44.', '4554', '3432', '.21.'], ['.5.', '454', '342', '.1.'], ['45.', '354', '.32'], ['.54', '443', '32.']];
const speckle = (px, r, n, R, hi = 5, lo = 3) => { for (let i = 0, g = 0; i < n && g < n * 12; g++) { const x = r.int(1, px.w - 3), y = r.int(1, px.h - 3); if (!px.get(x, y) || !px.get(x + 1, y + 1) || !px.get(x - 1, y)) continue; px.set(x, y, shade(R, hi)).set(x + 1, y, shade(R, hi - 1)).set(x, y + 1, shade(R, hi - 1)).set(x + 1, y + 1, shade(R, lo)); i++; } };
def('brambles', 3, (r, s, k) => {
  const px = new Px(52, 34), cx = 26, b = 28, R = s === 'winter' ? P.litter : s === 'autumn' ? P.russet : P.deep, blobs = [];
  for (let i = 0; i < 6; i++) blobs.push({ x: cx + (i - 2.5) * 5.4, y: b - 6 - r.range(0, 5), r: r.range(5, 7), ry: r.range(4, 5.5), z: r.range(0, 4) });
  const cane = (x, y, dx, h, c) => { const n = Math.ceil(Math.abs(dx) * 1.6 + h); for (let i = 0; i <= n; i++) { const t = i / n, xx = x + dx * t, yy = y - Math.sin(t * Math.PI * 0.92) * h; px.set(xx, yy, shade(c, 4 - (t > 0.6 ? 1 : 0))).set(xx, yy + 1, shade(c, 1)); if (i % 5 === 2) px.set(xx + (i & 1), yy - 1, shade(c, 5)); if (s !== 'winter' && i % 6 === 4) stamp(px, xx, yy + 1, IVYLEAF[i % 4], R); } };
  const CANE = P.moss.concat(P.moss[4]).map((c, i) => mix(c, P.madder[Math.min(5, i + 1)], s === 'winter' ? 0.7 : 0.4));
  for (const [x, dx, h] of k === 2 ? [[-2, -16, 15], [5, 14, 18]] : k === 3 ? [[3, 17, 14], [-6, -12, 18], [-1, 9, 20]] : [[-4, -15, 17], [4, 17, 16]]) cane(cx + x, b - 2, dx, h * r.range(0.85, 1.1), CANE);
  foliage(px, blobs, s === 'winter' ? P.litter : R, r, { gaps: s === 'winter' ? 0.55 : 0.12, ragged: 2.8 });
  for (const [x, dx, h] of k === 2 ? [[7, -15, 10]] : [[-9, 14, 10], [13, -9, 7]]) cane(cx + x, b - 1, dx, h, CANE);
  const berry = (R1) => { for (let i = 0; i < 5; i++) { const x = cx + r.int(-14, 13), y = b - r.int(4, 13); if (px.get(x, y)) stamp(px, x, y, ['.4.', '532', '321', '.1.'], R1); } };
  if (s === 'summer') { berry(P.madder); berry(P.plum); } else if (s === 'autumn') berry(P.plum); else if (s === 'spring') for (let i = 0; i < 9; i++) stamp(px, cx + r.int(-14, 13), b - r.int(4, 13), ['.6.', '6c5', '.5.'], P.blossom, P.gold2);
  if (s === 'winter') frost(px, r, 0.35);
  solid(px, 0.76); return rec(px, cx, b, { sway: 0.6, foot: [28, 8] });
});
def('gorse', 3, (r, s, k) => {
  const px = new Px(44, 36), cx = 22, b = 30, blobs = [], z = [1, 1.2, 0.8][k - 1];
  for (let i = 0; i < 6; i++) blobs.push({ x: cx + (i - 2.5) * 4.6 * z, y: b - 7 * z - r.range(0, 5) * z, r: r.range(5, 7) * z, z: r.range(0, 4) });
  foliage(px, blobs, P.pine.map((c, i) => mix(c, P.oak[i], 0.5)), r, { stamps: [['2.', '1.', '13'], ['.2', '11', '.3'], ['2.2', '.1.', '.3.']], ragged: 3.4, density: 1.2 });
  const N = s === 'spring' ? 34 : s === 'winter' ? 9 : 20; for (let i = 0, g = 0; i < N * z && g < 400; g++) { const x = cx + r.range(-15, 15) * z, y = b - r.range(3, 18) * z; if (!px.get(x | 0, y | 0)) continue; stamp(px, x, y, r.pick([['54', '43'], ['.5', '54', '3.'], ['55', '.3']]), P.gold2); i++; }
  if (s === 'winter') capSnow(px, r, 1);
  solid(px); return rec(px, cx, b, { sway: 0.5, foot: [Math.round(22 * z), 7] });
});
def('heather', 4, (r, s, k) => {
  const px = new Px(38, 26), cx = 19, b = 21, F = s === 'winter' ? P.litter : P.plum, w = 9 + (k % 3) * 2, n = 26 + k * 2, st = [];
  for (let i = 0; i < n; i++) { const u = r.range(-1, 1); st.push([cx + u * w, b - r.range(0, 5) * (1 - Math.abs(u) * 0.6), u]); }
  st.sort((p, q) => p[1] - q[1]);
  for (const [x, y, u] of st) { const h = r.range(6, 10) * (1 - u * u * 0.4), [tx, ty] = blade(px, x, y, h, u * 3 + r.range(-1, 1), P.mossc, 0, 3); const L = s === 'spring' ? 2 : 4; for (let i = 0; i < L; i++) { const v = (s === 'spring' ? 3 : 5) - i * 0.8 - (u > 0.4 ? 1 : 0); px.set(tx - (i & 1), ty + i, k === 4 && s !== 'winter' && s !== 'spring' ? shade(P.blossom, v) : shade(s === 'spring' ? P.mossc : F, v)); if (i) px.set(tx + 1 - (i & 1), ty + i, shade(s === 'spring' ? P.mossc : F, v - 1.5)); } }
  if (s === 'winter') frost(px, r, 0.3);
  rim(px, 0.62, 0.25); return rec(px, cx, b, { sway: 0.7 });
});
def('ivy_ground', 3, (r, s, k) => {
  const px = new Px(46, 26), cx = 23, b = 14, pts = [], R = P.deep;
  for (let v = 0; v < 5; v++) { let x = cx + r.range(-5, 5), y = b + r.range(-3, 3), a = v / 5 * 6.28 + r.range(-0.4, 0.4); for (let i = 0; i < 16; i++) { px.set(x, y, P.bark[4]).set(x, y + 1, P.bark[1]); if (i % 2) pts.push([x + r.range(-1.6, 1.6), y + r.range(-1.4, 1.4)]); a += r.range(-0.35, 0.35); x += Math.cos(a) * 1.15; y += Math.sin(a) * 0.55; } }
  pts.sort((a, c) => a[1] - c[1]).forEach(([x, y], i) => { stamp(px, x, y + 1, ['000', '000'], R); stamp(px, x, y, IVYLEAF[(i + k) % 4], i % 7 === 3 ? (s === 'autumn' ? P.russet : P.lime) : R); });
  if (s === 'winter') for (let i = 0; i < 12; i++) { const [x, y] = pts[(i * 5) % pts.length]; px.on(x, y - 1, P.snow[5]).on(x + 1, y - 1, P.snow[5]); }
  rim(px, 0.5); return rec(px, cx, b + 5, { flat: true });
});
def('reeds', 4, (r, s, k) => {
  const px = new Px(40, 44), cx = 20, b = 40, R = s === 'winter' ? P.litter : s === 'autumn' ? P.thatch : P.willow, h = 22 + (k % 2) * 5, n = 10 + k;
  for (let i = 0; i < n; i++) { const u = (i + r.range(0, 1)) / n * 2 - 1; blade(px, cx + u * 6.5, b - Math.round(u * u * 2), h * r.range(0.55, 0.95), u * 5 + r.range(-2, 3), R, 0, 3 + (i & 1), 2, r.range(0.05, 0.3)); }
  for (let i = 0; i < 3 + (k & 1); i++) { const u = r.range(-0.9, 0.9), [x, y] = blade(px, cx + u * 6, b - 1, h * r.range(0.92, 1.15), u * 4 + 1.5, R, 1, 4); stamp(px, x + 1, y - 1, ['5...', '45..', '345.', '.343', '..32'], P.umber.map((c, q) => q > 3 ? P.undyed[q - 1] : c)); }
  for (let i = 0; i < 6; i++) blade(px, cx + r.range(-7, 7), b + (i & 1), r.range(6, 12), r.range(-4, 4), R, 0, 5, 1);
  if (s === 'winter') frost(px, r, 0.2);
  rim(px, 0.6, 0.2); return rec(px, cx, b, { sway: 1.8 });
});
def('cattail', 3, (r, s, k) => {
  const px = new Px(36, 46), cx = 18, b = 42, R = s === 'winter' ? P.litter : s === 'autumn' ? P.meadow : P.oak, n = 3 + (k % 2);
  for (let i = 0; i < 8; i++) { const u = i / 7 * 2 - 1; blade(px, cx + u * 5, b - Math.round(u * u * 3), r.range(16, 28), u * 7 + r.range(-1.5, 1.5), R, 0, 3 + (i & 1), 2, r.range(0, 0.3)); }
  for (let i = 0; i < n; i++) { const u = n > 1 ? i / (n - 1) * 2 - 1 : 0, h = r.range(23, 33), [x, y] = blade(px, cx + u * 4, b - 1, h, u * 4 + r.range(-1, 1), P.lime, 1, 4); px.rect(x - 1, y + 2, 3, 8, P.umber[2]).rect(x - 1, y + 2, 1, 7, P.umber[4]).rect(x, y + 2, 1, 7, P.umber[3]).set(x, y + 1, P.umber[4]).set(x - 1, y + 3, P.umber[5]).set(x, y, P.wheat[4]).set(x, y - 1, P.wheat[4]); if (s === 'winter') px.rect(x - 1, y + 2, 2, 3, P.undyed[4]).set(x + 2, y + 3, P.undyed[4]); }
  for (let i = 0; i < 4; i++) blade(px, cx + r.range(-5, 5), b, r.range(8, 14), r.range(-5, 5), R, 0, 5, 2, 0.3);
  rim(px, 0.66, 0.3); return rec(px, cx, b, { sway: 1.6 });
});
def('lilypad', 4, (r, s, k) => {
  const px = new Px(44, 26), cx = 22, b = 13, pads = [[[0, 0, 8]], [[-7, -3, 6], [6, 2, 8]], [[-9, 1, 6], [3, -4, 5], [9, 4, 7]], [[-2, 0, 9], [11, -4, 5]]][k - 1], R = s === 'autumn' ? P.meadow : s === 'winter' ? P.mossc : P.lime;
  pads.forEach(([x, y, w], i) => { const h = w * 0.58, a0 = r.range(0.2, 1.4); px.ellipse(cx + x, b + y + 1, w, h, R[0]); px.ellipse(cx + x, b + y, w, h, (qx, qy, u, v) => { const a = Math.atan2(v, u), d = Math.hypot(u, v); if (Math.abs(a - a0) < 0.2 && d > 0.1) return 0; const rib = Math.abs(((a * 7 / Math.PI + 14) % 1) - 0.5) > 0.36 && d > 0.25 && d < 0.85; return shade(R, d > 0.86 ? (u + v < 0 ? 5 : 2) : rib ? 2 : u + v * 0.8 < -0.35 ? 4 : 3); }); });
  if (k > 1 && (s === 'summer' || s === 'spring')) { const [x, y] = pads[0]; stamp(px, cx + x + (k === 4 ? 3 : 1), b + y - 3, ['...6...', '.4.6.5.', '.56565.', '4565564', '.45d54.', '..343..'], k === 3 ? P.limewash : P.blossom, P.gold2); }
  return rec(px, cx, b, { flat: true });
});
def('watercress', 3, (r, s, k) => {
  const px = new Px(34, 20), cx = 17, b = 12, R = s === 'winter' ? P.mossc : P.lime, pts = [];
  for (let i = 0; i < 24; i++) { const a = r.range(0, 6.28), q = Math.sqrt(r.f()); pts.push([cx + Math.cos(a) * q * 13, b - 1 + Math.sin(a) * q * 5.5]); }
  pts.sort((a, c) => a[1] - c[1]).forEach(([x, y], i) => { stamp(px, x, y + 1, ['000', '.0.'], R); stamp(px, x, y, [['.4.', '454', '.32'], ['44.', '454', '.3.'], ['.5', '43']][i % 3], R); });
  if (s !== 'winter') for (let i = 0; i < 4 + k; i++) { const [x, y] = pts[(i * 5 + k) % pts.length]; stamp(px, x, y - 1, ['65', '54'], P.limewash); }
  return rec(px, cx, b + 5, { flat: true });
});
def('moss_patch', 4, (r, s, k) => {
  const w = [11, 15, 8, 18][k - 1], px = new Px(w * 2 + 8, 24), cx = w + 4, b = 12, sd = r.u32(), R = P.moss;
  px.ellipse(cx, b, w + 2, w * 0.5 + 1, (x, y, u, v) => { const d = Math.hypot(u, v) + (vnoise(x * 0.3, y * 0.4, sd) - 0.5) * 0.9; if (d > 0.82) return 0; const n = vnoise(x * 0.45, y * 0.6, sd + 1); return shade(R, d > 0.66 ? (u + v < 0 ? 3 : 0) : n > 0.62 ? 4 : n < 0.36 ? 1 : 2 + (u + v < 0 ? 1 : 0)); });
  for (let i = 0; i < w * 0.5; i++) { const x = cx + r.range(-w, w) * 0.7, y = b + r.range(-3, 3); if (px.get(x | 0, y | 0)) px.set(x, y, R[4]).set(x, y - 1, i % 3 ? R[4] : P.tile[4]); }
  if (s === 'winter') speckle(px, r, 4, P.snow, 6, 4);
  return rec(px, cx, b + 4, { flat: true });
});
// ---- Fungi ------------------------------------------------------------------------------------
// One mushroom, base at (x, y): stem h tall, cap w wide and ch high. The cap is a lit dome with a shaded skirt.
export function shroom(px, x, y, h, w, ch, cap, stem, o = {}) {
  const { spots = null, gills = true, bend = 0, sw = 2, ring = false } = o, tx = x + bend, top = y - h; ch = Math.floor(ch) + 0.45;
  for (let i = 0; i <= h; i++) { const t = i / h, xx = Math.round(x + bend * t * t - sw / 2), ww = sw + (t < 0.15 && sw > 2 ? 1 : 0); for (let q = 0; q < ww; q++) px.set(xx + q, y - i, shade(stem, (q === 0 ? 5 : q === ww - 1 ? 2 : 4) - (t > 0.75 ? 2 : 0))); }
  if (ring) { px.rect(Math.round(tx - sw / 2) - 1, Math.round(top + h * 0.35), sw + 2, 1, stem[5]); px.rect(Math.round(tx - sw / 2), Math.round(top + h * 0.35) + 1, sw, 1, stem[2]); }
  if (gills && w > 5) px.ellipse(tx, top + 0.5, w / 2 - 1, Math.max(1, ch * 0.3), (qx, qy, u) => shade(stem, ((qx & 1) ? 1 : 2) + (u < -0.3 ? 1 : 0)));
  px.ellipse(tx, top, w / 2, ch, (qx, qy, u, v) => { if (v > 0.16 - u * u * 0.3 + (gills ? 0 : 0.2)) return px.get(qx, qy); const l = -u * 0.55 - v * 0.9 + Math.sqrt(Math.max(0, 1 - u * u - v * v)) * 0.45; return shade(cap, Math.round(1.4 + l * 3.4 - (v > 0 ? 1 : 0))); });
  if (spots) for (const [u, v, q] of spots) { const xx = Math.round(tx + u * w / 2), yy = Math.round(top + v * ch); if (!px.get(xx, yy)) continue; px.set(xx, yy, spots.R[5]); if (q) px.set(xx + 1, yy, spots.R[4]); if (q > 1) px.set(xx, yy - 1, spots.R[6]).set(xx + 1, yy - 1, spots.R[5]); }
}
const SP = (R, ...a) => { a.R = R; return a; };
const FLYSPOT = SP(P.limewash, [-0.35, -0.55, 2], [0.35, -0.5, 1], [-0.7, -0.12, 1], [0.05, -0.12, 1], [0.65, -0.1, 0], [0, -0.9, 0]);
const TINYSPOT = SP(P.limewash, [-0.3, -0.5, 0], [0.4, -0.35, 0], [-0.6, -0.1, 0]);
const cluster = (name, n, list, fn, o = {}) => def(name, n, (r, s, k) => { const px = new Px(40, 32), cx = 20, b = 27; list[(k - 1) % list.length].forEach((m, i) => layer(px, (q) => fn(q, cx + m[0], b + m[1], m[2] * r.range(0.9, 1.1), m[3], m[4], r, i, k, m[0] * 0.12), INK)); if (s === 'winter' && !o.under) dust(px, r, 0.9); solid(px, 0.8); return rec(px, cx, b, { sway: 0.1 }); });
cluster('mushroom_red', 4, [[[-1, -1, 8, 13, 6.5], [6, 0, 4, 8, 4.5]], [[2, -1, 6, 11, 5.5], [-6, 0, 4, 7, 4], [8, 1, 2.5, 5, 3]], [[0, 0, 5, 10, 5]], [[-4, -1, 9, 11, 7], [4, 0, 5.5, 11, 5], [-9, 1, 2, 4, 3]]], (px, x, y, h, w, ch, r, i, k, bend) => shroom(px, x, y, h, w, ch, P.madder, P.undyed, { spots: w > 9 ? FLYSPOT : TINYSPOT, sw: w > 9 ? 3 : 2, ring: h > 6, bend }));
cluster('mushroom_brown', 4, [[[0, 0, 4, 11, 5], [7, 1, 2.5, 6, 3.5]], [[-3, 0, 5, 9, 5], [4, 1, 3, 9, 4.5]], [[0, 0, 5, 13, 6]], [[-6, 0, 3, 7, 4], [1, -1, 5, 9, 5], [7, 1, 2.5, 6, 3.5]]], (px, x, y, h, w, ch, r, i, k, bend) => shroom(px, x, y, h, w, ch, P.umber.concat(P.timber[7]), P.undyed, { sw: 4, bend }));
cluster('puffball', 3, [[[0, 0, 0, 12, 10], [9, 1, 0, 6, 5]], [[0, 0, 0, 15, 12]], [[-5, 0, 0, 9, 8], [4, 1, 0, 8, 7], [10, 0, 0, 5, 4]]], (px, x, y, h, w, ch) => { px.ellipse(x, y - ch / 2 + 0.5, w / 2, ch / 2, (qx, qy, u, v) => shade(P.undyed, Math.round(3.7 - (u * 0.7 + v) * 1.9))); if (w > 7) px.set(x - 1, y - ch + 2, P.umber[3]).set(x, y - ch + 2, P.umber[2]).set(x + w * 0.2, y - ch * 0.4, P.undyed[2]).set(x - w * 0.25, y - ch * 0.55, P.undyed[5]); });
cluster('toadstool_cluster', 4, [[[-6, 0, 7, 5, 5], [-2, 0, 11, 6, 6], [3, -1, 13, 6, 6], [7, 0, 8, 5, 5], [1, 1, 5, 5, 4.5]], [[-4, -1, 12, 6, 6], [1, 0, 8, 6, 5], [5, 1, 5, 5, 4], [-8, 1, 4, 4, 4]], [[0, -1, 14, 7, 7], [-5, 0, 9, 5, 5], [5, 0, 7, 6, 5], [-1, 1, 4, 4, 4], [9, 1, 3, 4, 3]], [[-7, 0, 5, 5, 4], [-3, -1, 9, 6, 5], [2, -1, 12, 6, 6], [6, 0, 6, 5, 5], [0, 1, 4, 5, 4], [10, 1, 3, 4, 3]]], (px, x, y, h, w, ch, r, i, k, bend) => shroom(px, x, y, h, w, ch, k % 2 ? P.weld : P.undyed.concat(P.snow[6]), P.undyed, { sw: 1, bend: bend * 1.6, spots: k % 2 ? null : SP(P.umber, [0, -0.8, 0]) }));
def('mushroom_ring', 3, (r, s, k) => {
  const w = [21, 25, 17][k - 1], px = new Px(w * 2 + 14, w * 1.3 + 18 | 0), cx = w + 7, cy = w * 0.62 + 10, n = w * 0.85 | 0, it = [], sd = r.u32();
  for (let i = 0; i < n; i++) { const a = i / n * 6.283 + r.range(-0.09, 0.09), q = r.range(0.93, 1.04); if (r.chance(0.08)) continue; it.push([cx + Math.cos(a) * w * q, cy + Math.sin(a) * w * 0.6 * q]); }
  it.sort((a, b) => a[1] - b[1]).forEach(([x, y], i) => layer(px, (q) => shroom(q, x, y, r.range(2, 5), r.pick([4, 5, 6, 7]), r.range(3, 4.4), k === 2 ? P.madder : P.undyed.concat(P.snow[6]), P.undyed, { sw: 1, spots: k === 2 ? TINYSPOT : null }), INK));
  rim(px, 0.6, 0.45); // the grass grows darker where the ring has been
  for (let y = 0; y < px.h; y++) for (let x = 0; x < px.w; x++) { const d = Math.hypot((x - cx) / (w + 2), (y - cy) / (w * 0.6 + 2)), q = vnoise(x * 0.4, y * 0.5, sd); if (d > 0.76 + q * 0.14 && d < 0.98 && q > 0.34) px.under(x, y, shade(P.grass, q > 0.72 ? 1 : 2)); }
  return rec(px, cx, cy + w * 0.6, { flat: true });
});
def('mushroom_shelf', 3, (r, s, k) => {
  const px = new Px(36, 46), cx = 18, b = 40, h = 22 + k * 3; trunk(px, cx, b - h, b, 12, 14, P.greywood, r, { roots: 3, moss: 0.5 });
  for (let x = -7; x < 8; x++) { const q = 3 + Math.round(vnoise(x * 0.6, k, 41) * 8); px.rect(cx + x, b - h - 1, 1, q, 0); px.on(cx + x, b - h - 1 + q, P.greywood[6]).on(cx + x, b - h + q, P.greywood[5]); }
  for (let i = 0; i < 3; i++) { const y = b - 6 - i * (h - 14) / 2.4, d = (i + k) % 2 ? 1 : -1, x = cx + d * 5.5, w = 6 - i * 0.9; layer(px, (q) => { q.ellipse(x, y, w, 2.8, (qx, qy, u, v) => v > 0.25 ? P.undyed[u < 0 ? 4 : 2] : shade(k === 2 ? P.madder : P.tile, Math.round(3 + (Math.hypot(u, v) * 4 % 2 > 1 ? 1 : 0) - u - v))); }, INK); }
  if (s === 'winter') capSnow(px, r, 1);
  solid(px); return rec(px, cx, b, { sway: 0, foot: [12, 6] });
});

// ---- Herbs ------------------------------------------------------------------------------------
flower('yarrow_plant', 3, (k) => ({ n: 3, h: [9, 14], w: 7, R: P.mossc, tufth: 7, bend: 0.5, heads: [['.5665.', '565556', '.4343.', '..C...'], ['.665.', '56565', '.434.']], R1: k === 3 ? P.blossom : P.limewash, R2: P.gold2, bloom: ['summer', 'autumn'], seed: ['.454.', '34343'], SR: P.umber }));
flower('feverfew', 3, (k) => ({ n: 5, h: [6, 11], w: 7, R: P.birch, tufth: 6, tuft: 8, heads: [['.6.', '6d6', '.5.'], ['66.', '5d6', '.5.']], R1: P.limewash, R2: P.gold2, bloom: ['summer', 'autumn'] }));
const herbBush = (name, R0, tip, o = {}) => def(name, 3, (r, s, k) => {
  const px = new Px(34, 26), cx = 17, b = 22, R = s === 'winter' ? P.litter : R0, st = [];
  for (let i = 0; i < 11 + k; i++) { const u = r.range(-1, 1); st.push([u, r.range(7, 12) * (1 - u * u * 0.4), b - r.int(0, 3)]); }
  st.sort((p, q) => (p[2] - p[1]) - (q[2] - q[1]));
  for (const [u, h, y] of st) { const x0 = cx + u * 6, bend = u * 4; blade(px, x0, y, h, bend, P.mossc, 1, 2); for (let i = h; i > 2; i -= 2.6) { const t = i / h, x = x0 + bend * t * t; stamp(px, x, y - i, o.leaf[(i | 0) % o.leaf.length], R, null, null, i % 2 > 1); } if (tip && (s === 'summer' || s === 'autumn')) stamp(px, x0 + bend, y - h - 1, o.tip, tip); }
  if (s === 'winter') frost(px, r, 0.2);
  rim(px, 0.62, 0.25); return rec(px, cx, b, { sway: 0.8 });
});
herbBush('sage', P.verdi, P.plum, { leaf: [['5..4', '45.4', '.343', '..2.'], ['4..5', '3454', '.32.']], tip: ['.4', '5.', '.3'] });
herbBush('mint', P.jungle, null, { leaf: [['45.54', '3435.', '.2.2.'], ['.454.', '43.32', '..1..']] });
def('moonwort', 3, (r, s, k) => { // a fern no taller than a hand, with coins for leaves. The coins hold light.
  const px = new Px(26, 28), cx = 13, b = 23, M = P.spore, S0 = P.ice;
  tuftBase(px, r, cx, b, P.deep, 6, 5, 7, 4);
  for (const [q, h] of [[[0, 15]], [[-3, 12], [3, 15]], [[-4, 11], [0, 16], [5, 10]]][k - 1]) { for (let i = 0; i <= h; i++) px.set(cx + q * (0.4 + 0.6 * (i / h)), b - 1 - i, shade(P.verdi, 1 + (i > h * 0.4 ? 1 : 0))); for (let i = 3, j = 0; i < h; i += 2.4, j++) { const t = i / h, x = cx + q * (0.4 + 0.6 * t), w = t > 0.8 ? 1 : 2, d = j % 2 ? 1 : -1; stamp(px, x + d * (w + 0.5), b - 1 - i, w > 1 ? ['.65', '654', '.43'] : ['65', '43'], S0, null, null, d > 0); px.set(x + d * (w + 1), b - 1 - i, lift(M[4])); } px.set(cx + q, b - 2 - h, lift(M[4])).set(cx + q, b - 3 - h, lift(S0[6])); }
  rim(px, 0.62, 0.35); return rec(px, cx, b, { sway: 0.9, lights: [[0, -9, 16, 'cold']] });
});
def('bellflower', 3, (r, s, k) => { // grows only above a buried bell
  const px = new Px(32, 40), cx = 16, b = 35, B = P.gold2, G = P.verdi;
  for (let i = 0; i < 6; i++) { const u = i / 5 * 2 - 1; leafOf(px, cx, b - 1, -Math.PI / 2 + u * 1.25, r.range(7, 10), 2.8, G, 2 + (u < 0 ? 1 : 0), u * 0.6); }
  const arch = (dx, h) => { let ox = 0; for (let i = 0; i <= h * 1.5; i++) { const t = i / (h * 1.5), x = cx + dx * t * t, y = b - 2 - h * (1.9 * t - 0.95 * t * t); px.set(x, y, shade(G, 3 + (t > 0.5 ? 1 : 0))).set(x + 1, y, shade(G, 1)); ox = x; } return [ox, b - 2 - h * 0.95]; };
  const bell = (x, y) => { stamp(px, x, y + 4, ['..C..', '.454.', '.543.', '.543.', '55432', '4a3a2', '..c..'], B, [P.lava[4], 0, P.glow[4]], G); px.set(Math.round(x) - 1, Math.round(y) + 4, lift(P.glow[4])).set(Math.round(x) - 1, Math.round(y) + 5, lift(P.glow[3])).set(Math.round(x) - 2, Math.round(y) + 6, lift(P.glow[4])).set(Math.round(x), Math.round(y) + 7, lift(P.glow[4])); };
  for (const [dx, h] of [[[7, 22]], [[-7, 19], [6, 24]], [[-8, 17], [8, 20], [1, 25]]][k - 1]) { const [x, y] = arch(dx, h); bell(x, y); if (h > 18) bell(cx + dx * 0.36 + (dx > 0 ? -3 : 3), y + 8); }
  rim(px, 0.7, 0.4); return rec(px, cx, b, { sway: 1.4, lights: [[0, -18, 22, 'lamp']] });
});
// ---- Litter on the ground ---------------------------------------------------------------------
const scatter = (r, w, n, fn) => { const px = new Px(w * 2 + 8, (w * 1.1 | 0) + 8), cx = w + 4, cy = w * 0.55 + 4, l = []; for (let i = 0; i < n; i++) { const a = r.range(0, 6.28), q = Math.sqrt(r.f()); l.push([cx + Math.cos(a) * q * w, cy + Math.sin(a) * q * w * 0.5]); } l.sort((a, b) => a[1] - b[1]).forEach(([x, y], i) => fn(px, x, y, i)); return rec(px, cx, cy + w * 0.4, { flat: true }); };
const FALLEN = { spring: [P.litter, P.thatch], summer: [P.litter, P.thatch, P.moss], autumn: [P.russet, P.gold, P.tile, P.russet], winter: [P.litter, P.umber] };
def('leaves_fallen', 6, (r, s, k) => scatter(r, 9 + k * 1.5, 12 + k * 4, (px, x, y, i) => { const R = FALLEN[s][(i + k) % FALLEN[s].length], v = R.length > 6 ? 1 : 0; stamp(px, x, y + 1, ['.0', '00'], R); stamp(px, x, y, r.pick([['.4', '43'], ['45', '.3'], ['4.', '34'], ['.54', '43.'], ['34']]).map((q) => q.replace(/\d/g, (c) => Math.min(5, +c + v * (i % 3 ? 0 : 1)))), R); }));
def('petals', 4, (r, s, k) => scatter(r, 10 + k * 2, 10 + k * 4, (px, x, y, i) => stamp(px, x, y, [['5'], ['54'], ['4', '5'], ['6']][i % 4], k === 4 ? P.madder : k === 3 ? P.limewash : P.blossom)));
const CONE = [['.43.', '4132', '3421', '.32.'], ['.432.', '41321', '.321.']];
def('pinecones', 3, (r, s, k) => scatter(r, 9, 2 + k, (px, x, y, i) => { stamp(px, x + 1, y + 1, ['.00.', '000', '.0.'], P.litter); stamp(px, x, y, CONE[i % 2], P.timber); }));
def('twigs', 4, (r, s, k) => scatter(r, 11, 4 + k, (px, x, y, i) => { const a = r.range(-0.5, 0.5) + (i % 3 === 0 ? 1 : 0), L = r.int(4, 9); px.line(x, y + 1, x + Math.cos(a) * L, y + 1 + Math.sin(a) * L * 0.6, P.bark[0]); px.line(x, y, x + Math.cos(a) * L, y + Math.sin(a) * L * 0.6, shade(P.bark, 3 + (i & 1))); px.set(x, y, P.bark[5]); if (i & 1) px.line(x + Math.cos(a) * L * 0.5, y + Math.sin(a) * L * 0.3, x + Math.cos(a) * L * 0.5 + 2, y + Math.sin(a) * L * 0.3 - 2, P.bark[4]); }));

// ---- Trees ------------------------------------------------------------------------------------
// A tapered limb along a bent line. Lit on its upper left, dark on its lower right.
export function limb(px, x0, y0, x1, y1, w0, w1, R, bow = 0) {
  const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, n = Math.ceil(L * 1.3), nx = -dy / L, ny = dx / L, steep = Math.abs(dy) > Math.abs(dx);
  for (let i = 0; i <= n; i++) {
    const t = i / n, q = Math.sin(t * Math.PI) * bow, x = x0 + dx * t + nx * q, y = y0 + dy * t + ny * q, w = Math.max(1, Math.round(w0 + (w1 - w0) * t)), a = Math.round((steep ? x : y) - w / 2);
    for (let k = 0; k < w; k++) { const v = w === 1 ? 3 : k === 0 ? 4 : k === w - 1 ? 1 : k < w * 0.45 ? 3 : 2; if (steep) px.set(a + k, y, shade(R, v)); else px.set(x, a + k, shade(R, v)); }
  }
}
// Bare branching. Limbs of 2px and up go into `px` and get a contour; twigs are returned for drawing afterwards, thin and dark.
export function grow(px, x, y, a, len, w, R, rng, tw, o = {}) {
  const { spread = 0.5, up = 0.02, weep = 0, prune = 0 } = o, n = Math.max(2, Math.round(len));
  for (let i = 0; i < n; i++) {
    const ww = w * (1 - 0.32 * i / n);
    if (ww >= 1.7) { const q = Math.round(ww), steep = Math.abs(Math.sin(a)) > 0.7, s0 = Math.round((steep ? x : y) - ww / 2); for (let k = 0; k < q; k++) { const c = shade(R, k === 0 ? 4 : k === q - 1 ? 1 : k < q * 0.5 ? 3 : 2); if (steep) px.set(s0 + k, y, c); else px.set(x, s0 + k, c); } }
    else tw.push(x, y, ww > 1 ? 2 : 1);
    a += rng.range(-0.14, 0.14) + (weep && w < 2 ? ((Math.cos(a) < 0 ? -1.5 : 0.5) * Math.PI - a) * weep : (-Math.PI / 2 - a) * up); x += Math.cos(a); y += Math.sin(a);
    if (i > n * 0.35 && w < 5 && rng.chance(0.07)) grow(px, x, y, a + (rng.chance(0.5) ? 1 : -1) * rng.range(0.5, 0.9), len * 0.45, Math.min(1.4, w * 0.5), R, rng, tw, o);
  }
  if (len < 4.6) return;
  const kids = w > 3 && rng.chance(0.45) ? 3 : 2;
  for (let k = 0; k < kids; k++) if (!prune || w > 2.4 || !rng.chance(prune)) grow(px, x, y, a + (kids === 3 ? k - 1 : k ? 0.8 : -0.8) * rng.range(spread * 0.8, spread * 1.3), len * rng.range(0.64, 0.84), w * 0.64, R, rng, tw, o);
}
// Snow lying along the tops of bare limbs, not plastered up the trunk.
export const dust = (px, r, n = 0.78) => { const s = r.u32(); for (let x = 0; x < px.w; x++) for (let y = 1; y < px.h; y++) if (px.get(x, y) && !px.get(x, y - 1) && vnoise(x * 0.4, y * 0.3, s) < n && (px.get(x - 1, y) || px.get(x + 1, y)) && !(px.get(x - 1, y - 2) || px.get(x + 1, y - 2))) { px.set(x, y, P.snow[5]); if (px.get(x, y + 2) && vnoise(x * 0.5, y, s) > 0.45) px.set(x, y + 1, P.snow[4]); } };
export const twigs = (px, tw, R, snow) => { for (let i = 0; i < tw.length; i += 3) px.under(tw[i], tw[i + 1], shade(R, tw[i + 2])); if (snow) for (let i = 0; i < tw.length; i += 6) px.under(tw[i], tw[i + 1] - 1, P.snow[4]); };
// Fruit sits a little apart and never in the deepest shade.
const hang = (px, r, n, R, rows, minY = 0) => { const at = []; for (let g = 0; g < n * 30 && at.length < n; g++) { const x = r.int(4, px.w - 5), y = r.int(5 + minY, px.h - 5); if (!px.get(x, y) || !px.get(x, y - 3) || !px.get(x + 2, y) || !px.get(x - 2, y) || at.some(([a, b]) => Math.abs(a - x) + Math.abs(b - y) < 7)) continue; at.push([x, y]); stamp(px, x, y, rows, R, P.oak); } };
const APPLE = ['.a.', '453', '542', '321', 'aaa'], BERRY = ['54.', '432', '.21'];

// A hollow in a bole: a healed-over split, narrow at the top, with a lit lip on its far side and a rotten sill.
export function hole(px, x, y, hw, hh, bark, r) {
  const sd = r.u32() % 97;
  for (let j = Math.floor(-hh - 1); j <= hh + 1; j++) {
    const t = j / hh, q = hw * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), t < 0 ? 1.5 : 4)), 0.62) * (0.88 + vnoise(j * 0.35, sd, 3) * 0.3), c = x + Math.sin(j * 0.32 + sd) * 0.8;
    const l = Math.round(c - q), e = Math.round(c + q);
    if (q < 0.4) { px.on(Math.round(c), y + j, shade(bark, 1)); continue; }
    px.on(l - 2, y + j, shade(bark, 5)).on(l - 1, y + j, shade(bark, 3)).on(e + 1, y + j, shade(bark, 5)).on(e + 2, y + j, shade(bark, 1));
    for (let i = l; i <= e; i++) px.on(i, y + j, i > e - 2 && t > -0.5 ? shade(bark, 1) : t > 0.72 ? shade(P.litter, 1 + ((i + j) & 1)) : P.ink[i < l + 1 ? 1 : 0]);
  }
}
// Sweep away scraps of leaf that came loose from the crown.
export function crumbs(px, min = 14) {
  const { w, h, d } = px, seen = new Uint8Array(w * h), st = [];
  for (let k0 = 0; k0 < d.length; k0++) { if (!d[k0] || seen[k0]) continue; let n = 0; st.length = 0; st.push(k0); seen[k0] = 1; while (n < st.length) { const k = st[n++], x = k % w; for (const q of [k - w, k + w, x ? k - 1 : -1, x < w - 1 ? k + 1 : -1]) if (q >= 0 && q < d.length && d[q] && !seen[q]) { seen[q] = 1; st.push(q); } } if (n < min) for (const k of st) d[k] = 0; }
}
/* The general broadleaved tree. The crown is a set of separate boughs, each with its own light and its own
   shadow, hung on real limbs: low, wide and lopsided rather than a ball on a stick.
   w,h crown width and total height; skirt = clearance under the lowest leaves; lean shifts the crown off the trunk. */
export function tree(seed, o = {}) {
  const { w = 70, h = 66, skirt = 13, leaf = P.oak, bark = P.bark, tw = 7, lean = 0, stems = 1, pads = 6, thin = 0, moss = 0, roots = 3, fruit = null, fruits = 8, flower: fl = null, flowers: fn = 30, bare = false, snow = false, heavy = 0, stamps, dome = 0.5, spread = 0.5, up = 0.02, hollow = false, mix: mixR = null, foot = null, sway = 1 } = o;
  const r = new Rng(hashSeed(seed)), W = Math.round(w * (bare ? 1.2 : 1) + 34 + Math.abs(lean)), H = Math.round(h * (bare ? 1.14 : 1) + 16), px = new Px(W, H), cx = Math.round(W / 2 - lean / 2), base = H - 6, fork = Math.min(skirt + 7, h * 0.5), ccx = cx + lean, top = base - h, bot = base - skirt, ch = bot - top, tw0 = Math.max(2, tw * 0.72);
  const st = stems === 1 ? [[0, lean * 0.4]] : Array.from({ length: stems }, (_, i) => [((i / (stems - 1)) - 0.5) * tw * 0.9, ((i / (stems - 1)) - 0.5) * w * 0.3 + lean * 0.4]);
  const forks = [];
  for (const [bx, dx] of st) {
    const fy = Math.round(base - fork - (stems > 1 ? r.range(0, 5) : 0)), ww = stems > 1 ? tw * 0.62 : tw;
    trunk(px, cx + bx, fy, base, ww * 0.72, ww, bark, r, { lean: dx / ((base - fy) * 0.2 || 1), roots: stems > 1 ? 1 : roots, moss, texture: 1 });
    forks.push([cx + bx + dx, fy, ww * 0.8]);
  }
  if (hollow) hole(px, cx + 0.5, base - fork * 0.42, tw * 0.26, tw * 0.5, bark, r);
  if (bare) {
    const list = [];
    for (const [fx, fy, fw] of forks) { const k = stems > 1 ? 2 : 3 + (w > 80 ? 1 : 0); for (let i = 0; i < k; i++) { const u = k > 1 ? i / (k - 1) * 2 - 1 : 0; grow(px, fx + u * fw * 0.2, fy + 2, -Math.PI / 2 + u * Math.min(1.15, (w / h) * 0.8) + lean * 0.008, (h - fork) * (0.33 - Math.abs(u) * 0.03), fw * 0.56, bark, r, list, { spread, up, weep: o.weep }); } }
    if (snow) dust(px, r);
    solid(px, 0.8); twigs(px, list, bark, snow);
    if (fruit) for (let i = 0; i < fruits * 3; i++) { const j = r.int(0, list.length / 3 - 1) * 3; stamp(px, list[j], list[j + 1] + 1, ['4', '3'], fruit); }
    return rec(px, cx, base, { sway: sway * 0.4, foot: foot || [Math.round(Math.max(7, tw * 1.4)), 6], canopy: true });
  }
  // Lay out the boughs: a crown, two or three shoulders, and low skirts that come down over the trunk.
  const bs = [], side = lean ? Math.sign(lean) : r.chance(0.5) ? 1 : -1, hw = w / 2;
  bs.push([ccx + side * -hw * 0.12, top + ch * 0.3, hw * dome, ch * 0.3]);
  for (let i = 1; i < pads; i++) {
    const t = (i - 1) / Math.max(1, pads - 2), d = i % 2 ? side : -side, y = top + ch * (0.36 + t * 0.44 + r.range(-0.05, 0.05)), reach = hw * (0.6 - (t > 0.8 ? 0.28 : 0)) * r.range(0.86, 1.08) * (d === side ? 1.06 : 0.9), q = r.range(0.36, 0.48) * (d === side ? 1.05 : 0.88);
    bs.push([ccx + d * reach, y, hw * q, ch * r.range(0.19, 0.25)]);
  }
  bs.push([ccx - side * hw * 0.1, top + ch * 0.8, hw * 0.46, ch * 0.2], [ccx + side * hw * r.range(-0.05, 0.22), top + ch * 0.54, hw * 0.44, ch * 0.24]);
  for (const [x, y, rx] of bs) { let f = forks[0]; for (const g of forks) if (Math.abs(g[0] - x) < Math.abs(f[0] - x)) f = g; if (y < f[1] + 6) limb(px, f[0], f[1] + 3, x, y + 2, Math.max(2, f[2] * 0.5), 1.4, bark, r.range(-3, 3)); }
  const L = new Px(W, H), back = bs.map(([x, y, rx, ry]) => ({ x: x * 0.86 + ccx * 0.14, y: y * 0.9 + (top + ch * 0.5) * 0.1 + 1, r: rx * 0.98, ry: ry * 1.02 }));
  foliage(L, w > 110 ? back.filter((_, i) => i % 2 === 0 || i > back.length - 3) : back, leaf, r, { bias: -0.2, contrast: 0.6, density: w > 110 ? 0.16 : 0.35, gaps: thin * 1.3, ragged: 2.6, stamps });
  bs.sort((a, b) => a[1] - b[1]);
  bs.forEach(([x, y, rx, ry], i) => {
    const n = Math.max(3, Math.min(w > 110 ? 5 : 6, Math.round(rx / 3.4))), wide = Math.min(0.42, 1.5 / n + 0.06), bl = [{ x, y: y - ry * 0.1, r: rx * 0.72, ry: ry * 0.86, z: 3 }];
    for (let k = 0; k < n; k++) { const u = n > 1 ? k / (n - 1) * 2 - 1 : 0; bl.push({ x: x + u * rx * 0.66, y: y + (u * u * 0.3 + r.range(-0.24, 0.3)) * ry, r: rx * r.range(wide - 0.06, wide + 0.06), ry: ry * r.range(0.55, 0.78), z: r.range(0, 4) }); }
    foliage(L, bl, mixR && r.chance(0.36) ? mixR : leaf, r, { bias: -0.03 - ((x - ccx) / hw) * 0.09 - ((y - top) / ch - 0.4) * 0.1, contrast: 0.88, gaps: thin, ragged: 2.4, density: w > 110 ? 0.7 : 1, stamps });
  });
  crumbs(L);
  if (fl) for (let i = 0, g = 0; i < fn && g < fn * 20; g++) { const x = r.int(2, W - 3), y = r.int(2, H - 3); if (!L.get(x, y) || !L.get(x + 1, y + 1)) continue; const lit = y < top + ch * 0.55 || x < ccx; stamp(L, x, y, r.pick([['565', '454', '.3.'], ['.5.', '565', '34.'], ['55', '54'], ['.65', '554', '43.']]).map((q) => lit ? q : q.replace(/\d/g, (c) => c - 1)), fl); i++; }
  if (fruit) hang(L, r, fruits, fruit, o.small ? BERRY : APPLE, top);
  if (snow) capSnow(L, r, 2);
  // Composite, letting the crown throw shade on whatever wood is under it.
  for (let x = 0; x < W; x++) { let last = -99; for (let y = 0; y < H; y++) { const k = y * W + x, c = L.d[k]; if (c) { px.d[k] = c; last = y; } else if (px.d[k] && y - last < 9) px.d[k] = mix(px.d[k], INK, 0.55 - (y - last) * 0.05); } }
  solid(px, 0.74);
  return rec(px, cx, base, { sway, foot: foot || [Math.round(Math.max(7, tw * 1.4)), 6], canopy: true });
}
const hashSeed = (s) => typeof s === 'string' ? Rng.of(s).u32() : s;
const LEAF = {
  oak: { spring: P.lime, summer: P.oak, autumn: P.gold }, dark: { spring: P.oak, summer: P.deep, autumn: P.russet }, lime: { spring: P.birch, summer: P.lime, autumn: P.gold },
};
const TURNING = [{ leaf: P.russet, mix: P.gold }, { leaf: P.gold, mix: P.meadow }, { leaf: P.gold, mix: P.russet }]; // no two boughs turn on the same day
const bareIn = (s) => (s === 'winter' ? { bare: true, snow: true } : {});
const treeDef = (name, n, pal, list, extra = {}) => def(name, n, (r, s, k) => { const e = typeof extra === 'function' ? extra(s, k) : extra; return tree(name + k, { leaf: pal[s] || pal.summer, ...bareIn(s), ...e, ...list[(k - 1) % list.length], ...(s === 'autumn' ? TURNING[k % 3] : {}), ...(s === 'autumn' && pal.keep ? { leaf: pal.autumn, mix: P.gold } : {}) }); });
treeDef('oak', 6, LEAF.oak, [
  { w: 82, h: 68, skirt: 13, tw: 9, lean: 6, pads: 7, roots: 4 }, { w: 74, h: 74, skirt: 16, tw: 8, lean: -8, pads: 7 }, { w: 92, h: 66, skirt: 11, tw: 11, lean: 3, pads: 8, moss: 0.5, roots: 5 },
  { w: 66, h: 60, skirt: 12, tw: 7, lean: 9, pads: 6 }, { w: 84, h: 78, skirt: 15, tw: 10, lean: -4, pads: 8, roots: 4 }, { w: 78, h: 60, skirt: 10, tw: 7, stems: 2, lean: 4, pads: 7 }]);
treeDef('oak_young', 3, LEAF.oak, [{ w: 42, h: 46, skirt: 11, tw: 4, lean: 3, pads: 5, roots: 1 }, { w: 48, h: 42, skirt: 9, tw: 4.5, lean: -5, pads: 5, roots: 2 }, { w: 38, h: 50, skirt: 13, tw: 4, lean: 2, pads: 5, roots: 1 }], { foot: [7, 5] });
treeDef('oak_ancient', 2, { spring: P.oak, summer: P.deep, autumn: P.russet }, [{ w: 138, h: 110, skirt: 25, tw: 24, lean: 8, pads: 11, moss: 0.6, roots: 8, hollow: true, foot: [40, 11] }, { w: 150, h: 102, skirt: 22, tw: 27, lean: -10, pads: 12, moss: 0.75, roots: 9, foot: [44, 11] }], { sway: 0.6 });
treeDef('ash_tree', 4, { spring: P.birch, summer: P.lime.map((c, i) => mix(c, P.oak[i], 0.55)), autumn: P.gold }, [{ w: 60, h: 84, skirt: 17, tw: 7, lean: 3, pads: 8, dome: 0.42 }, { w: 68, h: 90, skirt: 18, tw: 8, lean: -5, pads: 9, dome: 0.4 }, { w: 54, h: 76, skirt: 15, tw: 6, lean: 4, pads: 7, dome: 0.44 }, { w: 72, h: 78, skirt: 14, tw: 7, stems: 2, lean: -3, pads: 8 }], { thin: 0.2, bark: P.greywood, stamps: [['2.2', '111', '.3.'], ['.2.2', '1111', '3.3.'], ['22..', '.112', '..3.'], ['.21', '11.', '3..']] });
treeDef('lime', 4, LEAF.lime, [{ w: 64, h: 76, skirt: 9, tw: 7, lean: 2, pads: 9, dome: 0.46 }, { w: 56, h: 82, skirt: 10, tw: 7, lean: -3, pads: 9, dome: 0.42 }, { w: 70, h: 72, skirt: 8, tw: 8, lean: 5, pads: 9 }, { w: 60, h: 68, skirt: 9, tw: 6, lean: -4, pads: 8 }]);
treeDef('pear', 3, LEAF.oak, [{ w: 42, h: 66, skirt: 12, tw: 5, lean: 3, pads: 7, dome: 0.5 }, { w: 46, h: 62, skirt: 11, tw: 5, lean: -4, pads: 7 }, { w: 40, h: 70, skirt: 13, tw: 5, lean: 2, pads: 8 }], (s) => ({ roots: 2, fruit: s === 'autumn' || s === 'summer' ? P.weld : null, fruits: s === 'summer' ? 5 : 10, flower: s === 'spring' ? P.limewash : null, flowers: 70 }));
treeDef('apple', 4, { spring: P.lime, summer: P.oak, autumn: P.meadow, keep: 1 }, [{ w: 58, h: 48, skirt: 10, tw: 6, lean: 7, pads: 7 }, { w: 64, h: 46, skirt: 9, tw: 7, lean: -6, pads: 7, moss: 0.4 }, { w: 54, h: 52, skirt: 11, tw: 6, lean: -9, pads: 6 }, { w: 60, h: 44, skirt: 9, tw: 6, stems: 2, lean: 3, pads: 6 }], (s, k) => ({ bark: P.greywood, fruit: s === 'summer' ? (k === 3 ? P.lime : P.madder) : s === 'autumn' ? (k === 3 ? P.weld : P.madder) : null, fruits: s === 'autumn' ? 12 : 9, flower: s === 'spring' ? P.blossom : null, flowers: 95 }));
treeDef('hawthorn', 3, { spring: P.lime, summer: P.deep, autumn: P.russet }, [{ w: 46, h: 40, skirt: 7, tw: 5, lean: 8, pads: 6 }, { w: 52, h: 36, skirt: 6, tw: 5, stems: 2, lean: -5, pads: 6 }, { w: 42, h: 44, skirt: 8, tw: 5, lean: -6, pads: 6 }], (s) => ({ bark: P.greywood, small: true, fruit: s === 'autumn' || s === 'winter' ? P.madder : null, fruits: s === 'winter' ? 6 : 15, flower: s === 'spring' ? P.limewash : null, flowers: 90 }));
treeDef('elder', 3, { spring: P.lime, summer: P.oak, autumn: P.meadow, keep: 1 }, [{ w: 44, h: 38, skirt: 6, tw: 6, stems: 3, lean: 3, pads: 6 }, { w: 50, h: 42, skirt: 7, tw: 7, stems: 3, lean: -5, pads: 7 }, { w: 40, h: 34, skirt: 5, tw: 5, stems: 2, lean: 4, pads: 5 }], (s) => ({ bark: P.greywood, small: true, fruit: s === 'autumn' ? P.plum : null, fruits: 13, flower: s === 'spring' || s === 'summer' ? P.limewash : null, flowers: s === 'summer' ? 26 : 40, foot: [12, 6] }));
def('holly', 3, (r, s, k) => tree('holly' + k, { leaf: P.pine.map((c, i) => mix(c, P.jungle[i], 0.55)), ...[{ w: 38, h: 54, skirt: 6, tw: 5, lean: 2, pads: 8, dome: 0.46 }, { w: 46, h: 48, skirt: 5, tw: 6, lean: -4, pads: 7 }, { w: 32, h: 42, skirt: 5, tw: 4, lean: 1, pads: 6 }][k - 1], roots: 1, small: true, stamps: [['2.', '11', '.3'], ['.2', '12', '3.'], ['2.2', '.1.']], fruit: s === 'autumn' || s === 'winter' ? P.madder : null, fruits: 16, snow: s === 'winter', sway: 0.6 }));
def('hazel', 3, (r, s, k) => tree('hazel' + k, { leaf: LEAF.lime[s], ...bareIn(s), ...[{ w: 46, h: 40 }, { w: 54, h: 44 }, { w: 40, h: 36 }][k - 1], skirt: 4, tw: 9, stems: 4, lean: k - 2, pads: 7, roots: 0, foot: [16, 7], spread: 0.35 }));

function birchTree(key, o) {
  const { h = 80, w = 40, stems = [[0, 0]], leaf, snow = false } = o, r = Rng.of(key), W = w + 40, H = Math.round(h * (leaf ? 1 : 1.08)) + 16, px = new Px(W, H), cx = W >> 1, b = H - 5, B = P.birchbark, L = new Px(W, H), tw = [];
  stems.forEach(([x0, dx, sc = 1], j) => {
    const hh = h * sc, bow = r.range(-3, 3), at = (t) => [cx + x0 + dx * t * t + Math.sin(t * 3.1) * bow, b - hh * t];
    for (let i = 0; i <= hh * 0.94; i++) { const t = i / hh, [x, y] = at(t), wd = Math.max(1, Math.round((o.tw || 5) * (1 - t * 0.85) + (i < 3 ? 1.5 - i * 0.5 : 0))), l = Math.round(x - wd / 2); for (let q = 0; q < wd; q++) px.set(l + q, y, B[wd === 1 ? 3 : q === 0 ? 5 : q === wd - 1 ? 1 : q > wd * 0.55 ? 2 : 4]); const n = vnoise(i * 0.55, j * 7, 5 + h); if (wd > 1 && n < 0.26) px.rect(l + (i & 1), y, Math.max(1, wd * 0.6), 1, B[0]); if (i < 5 && (i + l) % 2) px.set(l + 1, y, B[0]); }
    const n = 9; for (let i = 0; i < n; i++) { const t = 0.3 + i / n * 0.62, [x, y] = at(t), d = i % 2 ? 1 : -1, a = -Math.PI / 2 + d * r.range(0.4, 0.8), len = (1.2 - t) * w * 0.62; grow(px, x, y, a, leaf ? len * 0.5 : len * 0.5, 1.2, P.bark, r, tw, leaf ? {} : { weep: 0.03, spread: 0.4 }); }
    if (!leaf) return;
    const bs = []; for (let i = 0; i < 11; i++) { const t = 0.36 + (i / 10) * 0.68, [x, y] = at(Math.min(1, t)), q = Math.sin(Math.PI * Math.min(1, (1.12 - t) * 1.15)), d = i % 2 ? 1 : -1; bs.push([x + d * w * 0.3 * q * r.range(0.6, 1.1), b - hh * t, (5 + 5.5 * q) * r.range(0.85, 1.1)]); }
    bs.sort((p, q) => p[1] - q[1]).forEach(([x, y, q]) => { foliage(L, [{ x, y, r: q, ry: q * 0.72, z: 2 }, { x: x - q * 0.5, y: y + q * 0.35, r: q * 0.6, ry: q * 0.5 }, { x: x + q * 0.55, y: y + q * 0.42, r: q * 0.6, ry: q * 0.5 }], leaf, r, { gaps: 0.27, ragged: 2.8, contrast: 0.95, bias: 0.02 - (x - cx) / w * 0.12 });
      for (let i = 0; i < 3; i++) { const xx = x + r.range(-q, q) * 0.9, yy = y + q * 0.5, n2 = r.int(3, 7); for (let z = 0; z < n2; z++) L.set(xx + (z >> 2), yy + z, shade(leaf, z % 2 ? 3 : 4 - (xx > x ? 1 : 0))); } }); // the fine hanging sprays
  });
  crumbs(L); if (snow) dust(px, r); for (let k = 0; k < px.d.length; k++) if (L.d[k]) px.d[k] = L.d[k];
  solid(px, 0.76); twigs(px, tw, P.bark, snow);
  return rec(px, cx, b, { sway: leaf ? 1.4 : 0.6, foot: [stems.length > 1 ? 9 : 6, 5], canopy: true });
}
def('birch', 4, (r, s, k) => birchTree('birch' + k, { ...[{ h: 84, w: 42, stems: [[0, 6]] }, { h: 78, w: 38, stems: [[-2, -9, 0.92], [2, 7, 1]] }, { h: 92, w: 46, stems: [[0, -5]], tw: 6 }, { h: 70, w: 36, stems: [[-3, -12, 0.8], [0, 1, 1], [3, 12, 0.74]], tw: 4 }][k - 1], leaf: { spring: P.birch, summer: P.lime.map((c, i) => mix(c, P.birch[i], 0.5)), autumn: P.gold }[s] || null, snow: s === 'winter' }));
// Scots pine: a bare orange mast with flat plates of needles held out at the top.
export function matsuPine(key, o = {}) {
  const { h = 96, lean = 6, plates = 6, w = 56, leaf = P.pine, bark = P.bark, snow = false, upper = P.tile.map((c, i) => mix(c, P.bark[i], 0.45)), size = 1 } = o, r = Rng.of(key), W = w + 40, H = h + 14, px = new Px(W, H), L = new Px(W, H), cx = Math.round(W / 2 - lean / 2), b = H - 5;
  const kink = r.range(-4, 4), at = (t) => [cx + lean * t + Math.sin(t * 4.4) * kink * t, b - h * 0.9 * t];
  for (let i = 0; i <= h * 0.9; i++) { const t = i / (h * 0.9), [x, y] = at(t), wd = Math.max(2, Math.round((8 - 5.6 * t) * size + (i < 5 ? (5 - i) * 0.7 : 0))), l = Math.round(x - wd / 2), up = t + (vnoise(i * 0.4, 3, 9) - 0.5) * 0.24 > 0.44; for (let q = 0; q < wd; q++) { const u = q / wd, n = vnoise((l + q) * 0.8, y * 0.3, 21); px.set(l + q, y, shade(up ? upper : bark, (u < 0.12 ? 4 : u < 0.4 ? 5 : u < 0.72 ? 3 : 1) + (n > 0.68 ? -2 : n < 0.25 ? 1 : 0))); } }
  const ps = []; for (let i = 0; i < plates; i++) { const t = 0.52 + (i / (plates - 1)) * 0.5, [x, y] = at(Math.min(1, t)), d = i === plates - 1 ? 0 : i % 2 ? 1 : -1, q = w * (0.36 - i * 0.022) * r.range(0.85, 1.12); ps.push([x + d * w * 0.27 * r.range(0.75, 1.15), y - 2 - (d ? 0 : 3), q, x, y + 5]); }
  for (const [x, y, q, tx, ty] of ps) { limb(px, tx, ty, x, y + 2, 3, 1.5, upper, r.range(-2, 2)); limb(px, tx, ty, x + q * 0.5, y + 2, 2, 1, upper, 1); }
  for (const [x, y, q] of ps) { const bl = []; for (let i = 0; i < 5; i++) { const u = i / 2 - 1; bl.push({ x: x + u * q * 0.72, y: y + u * u * 2 + r.range(-1.4, 1), r: q * 0.42, ry: r.range(4.4, 6.4) * size, z: 3 - Math.abs(u) * 2 }); } foliage(L, bl, leaf, r, { stamps: [['2.2', '.1.', '3.3'], ['.2.', '212', '.3.'], ['2..', '.12', '.3.']], ragged: 2.8, contrast: 1.05, bias: 0.02 }); }
  if (snow) capSnow(L, r, 1);
  for (let x = 0; x < W; x++) { let last = -99; for (let y = 0; y < H; y++) { const k = y * W + x, c = L.d[k]; if (c) { px.d[k] = c; last = y; } else if (px.d[k] && y - last < 5) px.d[k] = mix(px.d[k], INK, 0.4); } }
  solid(px, 0.76); return rec(px, cx, b, { sway: 0.8, foot: [Math.round(9 * size), 6], canopy: true });
}
const retake = (t, o = {}) => rec(t.px, t.ax, t.ay, { sway: t.sway, foot: t.foot, canopy: t.canopy, ...o });
def('pine', 5, (r, s, k) => { const snow = s === 'winter'; return k === 2 ? matsuPine('pine2', { h: 100, lean: 8, snow }) : k === 4 ? matsuPine('pine4', { h: 86, lean: -11, plates: 5, w: 60, snow }) : retake(conifer(k * 31 + 4, { size: [1.05, 0, 1.25, 0, 0.92][k - 1], narrow: [1.05, 0, 0.92, 0, 1.2][k - 1], tiers: [7, 0, 8, 0, 6][k - 1], leaf: k === 5 ? P.deep : P.pine, snow })); });
def('spruce_small', 3, (r, s, k) => retake(conifer(k * 17 + 2, { size: [0.42, 0.55, 0.33][k - 1], narrow: [1.2, 1.1, 1.35][k - 1], tiers: [4, 5, 3][k - 1], leaf: P.pine, snow: s === 'winter' }), { foot: [6, 5], sway: 1.2 }));
def('willow', 3, (r, s, k) => { const t = willow(k * 13 + 5, { size: [1.1, 0.95, 1.22][k - 1], leaf: { spring: P.birch, summer: P.willow, autumn: P.gold }[s] || P.oldthatch }); if (s === 'winter') capSnow(t.px, r, 0); return retake(t); });
export function bareTree(key, o = {}) { // dead wood of every sort: snapped tops, hollow boles, fungus
  const { h = 66, w = 60, tw = 8, bark = P.greywood, lean = 0, moss = 0, snapped = false, snow = false, limbs = 4, hollow = false } = o, r = Rng.of(key), W = w + 44, H = h + 22, px = new Px(W, H), cx = Math.round(W / 2 - lean / 2), b = H - 6, tv = [], fork = h * (snapped ? 0.62 : 0.42), fy = Math.round(b - fork);
  trunk(px, cx, fy, b, tw * 0.74, tw, bark, r, { lean: lean / (fork * 0.2) * 0.5, roots: Math.round(2 + tw / 4), moss });
  const tx = cx + lean * 0.5;
  if (snapped) { for (let x = -tw; x <= tw; x++) { const q = Math.round(Math.abs(Math.sin(x * 1.3 + r.s % 7)) * 6 + (x > 0 ? 5 : 0)); for (let i = 0; i < q; i++) px.set(tx + x, fy + i, 0); } for (let x = -tw; x <= tw; x++) for (let y = fy; y < fy + 16; y++) if (px.get(tx + x, y)) { px.set(tx + x, y, P.timber[6]).on(tx + x, y + 1, P.timber[4]); break; } for (let i = 0; i < limbs; i++) grow(px, tx + (i % 2 ? 1 : -1) * tw * 0.3, fy + 14 + i * 5, -Math.PI / 2 + (i % 2 ? 1 : -1) * r.range(0.7, 1.2), r.range(6, 12), 2.6, bark, r, tv, { up: 0.01 }); }
  else for (let i = 0; i < limbs; i++) { const u = i / (limbs - 1) * 2 - 1; grow(px, tx + u * tw * 0.2, fy + 3, -Math.PI / 2 + u * 0.85 + r.range(-0.15, 0.15), (h - fork) * r.range(0.3, 0.42), tw * 0.5, bark, r, tv, { spread: 0.62, up: 0.004, prune: 0.42 }); } // most of the twigs fell years ago
  if (hollow) hole(px, cx, b - fork * 0.5, tw * 0.3, tw * 0.55, bark, r);
  if (snow) dust(px, r); solid(px, 0.82); twigs(px, tv, bark, snow);
  return rec(px, cx, b, { sway: 0.3, foot: o.foot || [Math.round(tw * 1.5), 6] });
}
def('tree_dead', 3, (r, s, k) => bareTree('dead' + k, { ...[{ h: 66, w: 58, tw: 8, lean: 6 }, { h: 54, w: 40, tw: 9, snapped: true, moss: 0.3 }, { h: 76, w: 50, tw: 7, lean: -10, limbs: 3 }][k - 1], snow: s === 'winter' }));
def('tree_lightning', 2, (r, s, k) => {
  const px = new Px(84, 92), cx = 42, b = 86, tv = [], f = k === 2 ? -1 : 1, top = 40;
  trunk(px, cx, top, b, 13, 16, P.char, r, { roots: 5 });
  for (let y = top - 22; y < top + 4; y++) { const t = (y - top + 22) / 26; for (let i = 0; i < 1 + t * 6; i++) px.set(cx - f * 6 + (f > 0 ? i : -i) - f * (1 - t) * 6, y, shade(P.char, i === 0 ? 4 : 2 + ((i + y) & 1))); if (y > top - 9) for (let i = 0; i < (t - 0.45) * 11; i++) px.set(cx + f * 6 - (f > 0 ? i : -i) + f * (1 - t) * 5, y, shade(P.char, i === 0 ? 1 : 3)); }
  px.poly([[cx - 3, top + 1], [cx + 3, top + 1], [cx + 0.5, top + 17]], 0);
  for (let y = top + 13; y < b - 3; y++) { const x = Math.round(cx + Math.sin(y * 0.23) * 1.6), w = y < top + 18 || y > b - 9 ? 1 : y < b - 22 ? 3 : 2; px.rect(x - 1, y, w, 1, P.timber[6]).set(x - 1, y, P.timber[7]).set(x + w - 1, y, P.timber[3]).set(x + w, y, P.char[0]).set(x - 2, y, P.char[0]); if (y % 5 === 0) px.set(x, y, P.timber[3]); } // the long pale scar where the bark was blown off
  grow(px, cx + f * 8, top + 9, -Math.PI / 2 + f * 0.95, 14, 4, P.char, r, tv, { up: 0.03 }); grow(px, cx - f * 9, top + 4, -Math.PI / 2 - f * 1.1, 10, 3, P.char, r, tv);
  const leaf = { spring: P.lime, summer: P.oak, autumn: P.gold }[s], lx = cx + f * 25; if (leaf) foliage(px, [{ x: lx, y: 26, r: 8, z: 2 }, { x: lx + f * 6, y: 32, r: 6 }, { x: lx - f * 6, y: 32, r: 5.5 }], leaf, r, { gaps: 0.2 }); // one limb never noticed
  if (s === 'winter') dust(px, r); solid(px, 0.84); twigs(px, tv, P.char); return rec(px, cx, b, { sway: 0.2, foot: [18, 7] });
});
def('tree_hollow', 3, (r, s, k) => tree('hollow' + k, { leaf: { spring: P.lime, summer: P.deep, autumn: P.russet }[s], ...bareIn(s), ...[{ w: 74, h: 74, skirt: 26, tw: 21, lean: 5, pads: 7 }, { w: 66, h: 66, skirt: 24, tw: 19, lean: -9, pads: 6 }, { w: 80, h: 78, skirt: 28, tw: 24, lean: 2, pads: 7 }][k - 1], hollow: true, moss: 0.55, roots: 6, foot: [28, 8], sway: 0.6 }));
def('tree_mossy', 3, (r, s, k) => { const o = [{ w: 76, h: 76, skirt: 20, tw: 12, lean: -7, pads: 7 }, { w: 64, h: 84, skirt: 24, tw: 11, lean: 6, pads: 7 }, { w: 84, h: 68, skirt: 17, tw: 14, lean: 8, pads: 7 }][k - 1], t = tree('mossy' + k, { leaf: { spring: P.oak, summer: P.deep, autumn: P.meadow }[s], ...bareIn(s), ...o, moss: 1, roots: 6, mix: P.moss.concat(P.lime[5], P.lime[6]), sway: 0.7 });
  for (let i = 0; i < 9; i++) { const x = r.int(8, t.px.w - 9); for (let y = t.ay - 4; y > 10; y--) if (t.px.get(x, y) && !t.px.get(x, y + 1)) { const n = r.int(3, 9); for (let q = 1; q <= n; q++) t.px.under(x, y + q, shade(P.moss, q % 3 === 0 ? 3 : 1)); break; } } // beards of lichen under the boughs
  return t; });
def('stump', 4, (r, s, k) => { const t = stump(k * 5, { moss: k % 2 === 0, bark: k === 4 ? P.greywood : P.bark }); if (k === 3) { stamp(t.px, 6, 14, ['.44.', '4554', '2332'], P.tile); stamp(t.px, 8, 17, ['.4.', '454'], P.tile); } if (s === 'winter') dust(t.px, r, 1); return retake(t); });
def('stump_axe', 2, (r, s, k) => { const t = stump(k * 7 + 1, { axe: true, moss: k === 2 }); return retake(t); });
def('log', 4, (r, s, k) => { const t = fallenLog(k * 9 + 2, { len: [40, 52, 32, 46][k - 1], moss: [0.55, 0.3, 0.7, 0.05][k - 1], shroom: k !== 4, bark: k === 4 ? P.greywood : P.bark }); if (s === 'winter') dust(t.px, r, 1); return retake(t); });
def('sapling', 3, (r, s, k) => { if (s !== 'winter') return retake(sapling(k * 3 + 1, { leaf: { spring: P.birch, summer: [P.lime, P.oak, P.birch][k - 1], autumn: P.gold }[s] })); const px = new Px(24, 34), tv = []; grow(px, 12, 29, -Math.PI / 2, 9, 2, P.bark, r, tv); solid(px); twigs(px, tv, P.bark, true); return rec(px, 12, 29, { sway: 1.2, foot: [4, 4] }); });
const BUSHLEAF = { spring: P.lime, summer: P.oak, autumn: P.russet };
const winterBush = (r, z) => { const px = new Px(44, 34), cx = 22, b = 29, tv = []; for (let i = 0; i < 6; i++) { const u = i / 5 * 2 - 1; grow(px, cx + u * 4, b, -Math.PI / 2 + u * 0.9, 6.5 * z, 1.9, P.bark, r, tv, { spread: 0.45 }); } dust(px, r); solid(px); twigs(px, tv, P.bark, true); return rec(px, cx, b, { sway: 0.6, foot: [Math.round(16 * z), 6] }); };
const bushDef = (name, n, fn) => def(name, n, (r, s, k) => { const o = fn(k, s); return s === 'winter' && !o.ever ? winterBush(r, o.size || 1) : retake(bush(k * 11 + name.length, { leaf: BUSHLEAF[s], snow: s === 'winter', ...o })); });
bushDef('bush', 6, (k, s) => ({ size: [1, 1.25, 0.75, 1.1, 0.9, 1.35][k - 1], ...(k % 3 === 2 ? { leaf: s === 'autumn' ? P.meadow : P.deep, ever: true } : k === 4 && s !== 'autumn' ? { leaf: P.lime } : {}) }));
bushDef('bush_berry', 3, (k, s) => ({ size: [1, 1.15, 0.85][k - 1], ever: k === 2, leaf: k === 2 ? P.deep : s === 'autumn' ? P.meadow : P.oak, berry: s === 'spring' ? null : [P.madder, P.woad, P.plum][k - 1] }));
bushDef('bush_flower', 3, (k, s) => ({ size: [1, 1.1, 0.85][k - 1], leaf: s === 'autumn' ? P.meadow : k === 2 ? P.deep : P.oak, flower: s === 'autumn' ? null : [P.blossom, P.limewash, P.plum][k - 1] }));
def('branch_fallen', 3, (r, s, k) => { const px = new Px(60, 34), tv = [], R = k === 2 ? P.greywood : P.bark; grow(px, 8, 24, -0.12 + k * 0.06, 15, 4.4, R, r, tv, { up: 0, spread: 0.42 }); px.ellipse(8, 24, 1.6, 2.4, P.timber[5]).set(8, 24, P.timber[3]); if (s === 'summer' || s === 'spring') for (let i = 0; i < tv.length; i += 21) stamp(px, tv[i], tv[i + 1], ['.4', '43'], k === 1 ? P.oak : P.litter); if (s === 'winter') dust(px, r); solid(px); twigs(px, tv, R); return rec(px, 28, 28, { sway: 0, foot: [30, 5] }); });
def('roots_exposed', 3, (r, s, k) => {
  const px = new Px(60, 28), cx = 30, b = 22;
  for (let i = 0; i < 7; i++) { const u = i / 6 * 2 - 1; let x = cx + u * 4, y = b - 8 - (1 - Math.abs(u)) * 3, a = u < 0 ? Math.PI - 0.35 - (1 + u) * 0.8 : 0.35 + (1 - u) * 0.8; const n = r.int(16, 26); for (let q = 0; q < n; q++) { const w = Math.max(1, Math.round(5 * (1 - q / n))); for (let z = 0; z < w; z++) px.set(x, y + z, shade(P.bark, z === 0 ? (vnoise(x * 0.3, i, 4) > 0.6 ? 6 : 5) : z === w - 1 ? 1 : 3)); if (vnoise(x * 0.25, y * 0.3, 8) > 0.6) px.set(x, y, P.moss[3]); a += r.range(-0.3, 0.3) + (y > b - 2 ? (u < 0 ? 0.2 : -0.2) : 0); x += Math.cos(a); y += Math.sin(a) * 0.55; } }
  if (s === 'winter') dust(px, r); solid(px); return rec(px, cx, b, { sway: 0, foot: [22, 6] });
});

// ---- Geology ----------------------------------------------------------------------------------
/* A rock is a small convex solid cut by planes: for each pixel the nearest plane wins, so facets meet along true
   edges. Each facet takes one tone from its slope to the light; edges are worn bright, cracks and pits are few. */
export function rock(px, cx, base, w, h, r, R, o = {}) {
  const { moss = 0, cracks = 2, bevels = 4, top = 0.7, tone = 0, pit = 0.17, MR = P.moss, round = 0, snow = false } = o;
  const hw = w / 2, lo = h * 0.37, hi = h * 0.63, hh = h / 2, cy = base - lo + 0.5, pl = [], sd = r.u32();
  const add = (x, y, z, d) => { const l = Math.hypot(x, y, z); x /= l; y /= l; z /= l; const dot = -0.5 * x - 0.72 * y + 0.5 * z; pl.push([x, y, z, d, dot]); };
  const n = 9 + round, off = r.f(); for (let i = 0; i < n; i++) { const a = (i + off + r.range(-0.28, 0.28)) / n * 6.283; add(Math.cos(a), Math.sin(a), r.range(0.14, 0.34), r.range(0.84, 0.99)); }
  add(r.range(-0.25, 0.12), -1, r.range(0.7, 1), top * r.range(0.8, 0.95)); add(-1, r.range(-0.1, 0.3), r.range(0.6, 0.95), r.range(0.62, 0.8)); add(r.range(-0.2, 0.2), r.range(0.25, 0.5), 1, r.range(0.6, 0.74)); add(1, r.range(-0.05, 0.4), r.range(0.55, 0.85), r.range(0.62, 0.78));
  for (let i = 0; i < bevels; i++) { const a = r.range(0, 6.283); add(Math.cos(a), Math.sin(a), r.range(0.5, 1.3), r.range(0.74, 0.88)); }
  const x0 = Math.floor(cx - hw) - 1, y0 = Math.floor(cy - hi) - 1, W = Math.ceil(w) + 3, H = Math.ceil(h) + 3, id = new Int8Array(W * H).fill(-1), N = R.length;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const X = (i + x0 - cx) / hw, dy = j + y0 - cy, Y = dy / (dy > 0 ? lo : hi); let z = 1e9, b = -1; for (let q = 0; q < pl.length; q++) { const p = pl[q], v = (p[3] - p[0] * X - p[1] * Y) / p[2]; if (v < z) { z = v; b = q; } } if (z >= 0) id[j * W + i] = b; }
  const val = pl.map((p) => 0.16 + Math.max(0, p[4]) * 0.6 + Math.max(-0.12, Math.min(0, p[4]) * 0.2) + tone);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const b = id[j * W + i]; if (b < 0) continue;
    const x = i + x0, y = j + y0, up = j ? id[(j - 1) * W + i] : -1, lf = i ? id[j * W + i - 1] : -1, dn = j < H - 1 ? id[(j + 1) * W + i] : -1, rt = i < W - 1 ? id[j * W + i + 1] : -1;
    let v = val[b] * N; const g = vnoise(x * 0.3, y * 0.42, sd), f = vnoise(x * 0.75, y * 0.75, sd + 7);
    if (g > 0.68) v -= 0.8; else if (g < 0.26) v += 0.6; if (f < pit) v -= 1.2;
    if ((dn >= 0 && dn !== b && val[dn] < val[b] - 0.03) || (rt >= 0 && rt !== b && val[rt] < val[b] - 0.03)) v += 1.1; // worn edge
    if (up < 0 || lf < 0) v += 0.7; if (dn < 0) v -= 1.1;
    let c = shade(R, Math.max(0, Math.min(N - 1, Math.round(v - 0.3))));
    if (moss) { const m = vnoise(x * 0.22, y * 0.3, sd + 3) * 0.75 + (pl[b][1] < -0.2 ? -0.28 : pl[b][1] > 0.3 ? 0.18 : 0) + (j / H) * 0.32; if (m < moss * 0.62) c = shade(MR, Math.max(0, Math.min(4, Math.round(val[b] * 5.2 + (f > 0.62 ? 0.8 : f < 0.3 ? -0.9 : 0))))); }
    if (snow && pl[b][1] < -0.3) { const m = vnoise(x * 0.3, y * 0.4, sd + 11); if (m < 0.78 - Math.max(0, pl[b][1] + 0.7) * 0.9) c = shade(P.snow, dn >= 0 && val[dn] < val[b] - 0.03 ? 3 : up < 0 ? 6 : m > 0.6 ? 4 : 5); }
    px.set(x, y, c);
  }
  for (let q = 0; q < cracks; q++) { let x = cx + r.range(-0.55, 0.55) * hw, y = cy + r.range(-0.7, 0) * hh, a = r.range(0.7, 2.3); const L = r.int(3, Math.max(4, h * 0.55 | 0)); for (let i = 0; i < L; i++) { const c = px.get(x | 0, y | 0); if (!c) break; px.set(x, y, shade(R, 1)); px.on(x + 1, y, mix(px.get((x + 1) | 0, y | 0) || c, R[N - 1], 0.3)); a += r.range(-0.6, 0.6); if (a < 0.3) a = 0.5; if (a > 2.8) a = 2.6; x += Math.cos(a); y += Math.abs(Math.sin(a)); } }
  return px;
}
const grassAt = (px, r, x0, x1, y, n, R = P.grass) => { for (let i = 0; i < n; i++) blade(px, r.range(x0, x1), y + r.int(0, 1), r.range(3, 6), r.range(-2, 2), R, 1, r.int(3, 5)); };
const rockDef = (name, n, list, o = {}) => def(name, n, (r, s, k) => {
  const [w, h, q = {}] = list[(k - 1) % list.length], px = new Px(w + 16, h + 16), cx = (w + 16) >> 1, b = h + 10, R = q.R || o.R || P.rock, snow = s === 'winter';
  for (const [dx, dy, w2, h2] of q.back || []) layer(px, (L) => rock(L, cx + dx, b + dy, w2, h2, r, R, { snow, ...o, ...q }), INK);
  rock(px, cx, b, w, h, r, R, { snow, ...o, ...q });
  for (const [dx, dy, w2, h2] of q.front || []) layer(px, (L) => rock(L, cx + dx, b + dy, w2, h2, r, R, { snow, cracks: 0, bevels: 2, ...o, ...q }), INK);
  if (o.after) o.after(px, r, s, k, cx, b, w, h);
  if (s === 'winter' && !o.under) dust(px, r, 0.9);
  solid(px, 0.8); if (q.moss && s !== 'winter') grassAt(px, r, cx - w * 0.5, cx + w * 0.5, b + 1, Math.round(w / 6));
  return rec(px, cx, b, { sway: 0, foot: o.foot === null ? undefined : [Math.round(w * 0.86), Math.max(5, Math.round(h * 0.42))] });
});
def('pebbles', 5, (r, s, k) => { const px = new Px(40, 24), cx = 20, cy = 12, l = []; for (let i = 0; i < 5 + k * 2; i++) { const a = r.range(0, 6.28), q = Math.sqrt(r.f()); l.push([cx + Math.cos(a) * q * 13, cy + Math.sin(a) * q * 6, r.range(1.1, 3)]); } l.sort((p, q) => p[1] - q[1]).forEach(([x, y, q], i) => { const R = i % 4 === 1 ? P.cliff : i % 5 === 2 ? P.slate : P.rock; if (q < 1.7) { px.rect(x, y, 2, 1, shade(R, 5)).rect(x, y + 1, 2, 1, shade(R, 2)); return; } px.ellipse(x, y + 1, q, q * 0.75, P.rock[0]); px.ellipse(x, y, q, q * 0.75, (_, __, u, v) => shade(R, Math.round(3.6 - (u * 0.7 + v) * 1.9))); }); return rec(px, cx, cy + 6, { flat: true }); });
rockDef('rock_small', 5, [[11, 8], [14, 9, { front: [[-7, 1, 6, 5]] }], [9, 9], [13, 7, { moss: 0.8 }], [12, 10, { front: [[7, 1, 7, 5]] }]], { cracks: 1, bevels: 3 });
rockDef('rock_mid', 5, [[22, 16], [26, 17, { front: [[-12, 2, 10, 7]] }], [20, 20, { moss: 0.75 }], [25, 15, { R: P.cliff }], [21, 18, { back: [[9, -3, 14, 12]], front: [[-9, 2, 8, 6]] }]]);
rockDef('boulder', 5, [[38, 30], [44, 32, { moss: 0.9, front: [[-19, 2, 13, 9]] }], [34, 34, { back: [[13, -4, 22, 20]] }], [46, 28, { front: [[17, 2, 14, 10], [-20, 1, 9, 6]] }], [40, 34, { moss: 1.05, back: [[-15, -4, 20, 18]] }]], { bevels: 6, cracks: 3 });
rockDef('rock_flat', 4, [[28, 11], [34, 12, { moss: 0.7 }], [24, 10, { front: [[11, 1, 10, 6]] }], [32, 13, { R: P.slate }]], { top: 0.34, bevels: 2 });
def('boulder_split', 2, (r, s, k) => { // frost got in, or a root did. Something is growing in the gap.
  const px = new Px(74, 54), cx = 37, b = 46, half = (dx, w, h, cut) => { const q = new Px(74, 54); rock(q, cx + dx, b, w, h, r, P.rock, { bevels: 5, moss: 0.45, snow: s === 'winter' }); q.each((x, y, c) => { const e = cx + (y - b) * 0.12 * (k === 2 ? -1 : 1) + Math.sin(y * 0.6) * 0.9; return cut * (x - e) < 2 ? 0 : cut * (x - e) < 4 ? mix(c, cut > 0 ? P.rock[6] : P.rock[1], 0.55) : undefined; }); return q; };
  const A = half(-5, 44, 34, -1), B = half(6, 42, 31, 1); px.blit(A, 0, 0); px.blit(B, 0, 0);
  for (let y = b - 24; y < b; y++) for (let x = cx - 7; x < cx + 8; x++) px.under(x, y, P.rock[0]);
  if (s !== 'winter') for (const [dx, h] of [[-9, 11], [9, 12], [0, 15]]) layer(px, (q) => frond(q, cx - (k === 2 ? -1 : 1), b - 12, dx, h, s === 'autumn' ? P.russet : P.oak, { pin: 2.6, v: 3 }), INK, true);
  if (s === 'winter') dust(px, r, 0.9); solid(px, 0.8); if (s !== 'winter') grassAt(px, r, cx - 18, cx + 18, b + 1, 6); return rec(px, cx, b, { sway: 0, foot: [36, 13] });
});
// Ore: a dark seam crosses the stone and the metal stands proud of it in lumps.
const LUMPS = [['.65.', '6543', '5432', '.21.'], ['.65', '654', '543', '.2.'], ['65.', '543', '.32'], ['.665.', '65443', '54332', '.221.'], ['65', '43']];
const oreDef = (name, M, o = {}) => def(name, 2, (r, s, k) => {
  const w = k === 1 ? 26 : 31, h = k === 1 ? 21 : 19, px = new Px(w + 18, h + 18), cx = (w + 18) >> 1, b = h + 12, R = o.R || P.rock;
  if (k === 2) layer(px, (q) => rock(q, cx - 11, b - 3, 15, 14, r, R, { cracks: 0 }), INK);
  rock(px, cx, b, w, h, r, R, { bevels: 5, cracks: 1 });
  const seams = k === 1 ? [[-0.55, -0.62, 0.5, 0.5], [0.05, -0.75, 0.62, -0.1]] : [[-0.75, 0.25, 0.7, -0.35], [-0.2, -0.6, 0.3, 0.55]], put = [];
  for (const [ax, ay, bx, by] of seams) { const n = 26; for (let i = 0; i <= n; i++) { const t = i / n, x = cx + (ax + (bx - ax) * t) * w / 2 + Math.sin(i * 0.8) * 1, y = b - h / 2 + (ay + (by - ay) * t) * h / 2 + Math.cos(i * 0.6) * 0.8; px.on(x, y, shade(R, 1)).on(x, y + 1, shade(R, 0)).on(x + 1, y + 1, shade(R, 1)); if (i % 5 === 2) put.push([x + r.range(-1, 1), y + r.range(-1, 1)]); } }
  put.sort((p, q) => p[1] - q[1]).forEach(([x, y], i) => { const st = LUMPS[(i + k + (r.u32() % 2)) % 5], q = new Px(px.w, px.h); if (!px.get(x | 0, (y - 3) | 0) || !px.get((x + 3) | 0, y | 0) || !px.get((x - 2) | 0, y | 0)) return; stamp(q, x, y, st, M); for (let yy = Math.max(0, y - 5 | 0); yy < y + 6; yy++) for (let xx = Math.max(0, x - 5 | 0); xx < x + 6; xx++) { const c = q.get(xx, yy); if (c) px.on(xx, yy, c); else if (q.get(xx, yy - 1) || q.get(xx - 1, yy) || q.get(xx + 1, yy) || q.get(xx, yy + 1)) px.on(xx, yy, shade(R, 0)); } if (o.extra) o.extra(px, x, y, i, r); });
  solid(px, 0.8); return rec(px, cx, b, { sway: 0, foot: [Math.round(w * 0.85), 9], ...(o.rec || {}) });
});
const seven = (R) => (R.length >= 7 ? R : [R[0], ...R].slice(0, 7).concat(R.length < 6 ? [R[R.length - 1]] : []));
oreDef('ore_copper', [P.rust[0], P.brick[1], P.brick[2], P.brick[3], P.tile[4], P.tile[5], P.brick[6]], { extra: (px, x, y, i) => { if (i % 2 === 0) px.on(x + 2, y + 1, P.verdi[4]).on(x + 2, y + 2, P.verdi[3]).on(x + 1, y + 2, P.verdi[4]).on(x + 3, y + 3, P.verdi[2]); } });
oreDef('ore_tin', [P.iron[0], P.iron[1], P.greywood[2], P.greywood[4], P.greywood[5], P.greywood[6], P.limewash[5]], { R: P.slate });
oreDef('ore_iron', [P.rust[0], P.rust[1], P.rust[1], P.rust[2], P.rust[3], P.rust[4], P.rust[5]], { R: P.stone, extra: (px, x, y, i) => { for (let q = 3; q < 6; q++) if (i % 2) px.on(x, y + q, mix(px.get(x | 0, (y + q) | 0) || P.rust[2], P.rust[3], 0.55)); } });
oreDef('ore_coal', [P.ink[0], P.ink[0], P.char[0], P.char[1], P.char[1], P.char[2], P.iron[5]], { R: P.stone });
oreDef('ore_silver', [P.iron[0], P.iron[1], P.iron[3], P.iron[4], P.iron[5], P.iron[6], P.snow[6]], { extra: (px, x, y, i) => { if (i % 3 === 0) px.on(x - 1, y - 1, P.snow[6]); } });
oreDef('ore_gold', [P.gold2[0], P.gold2[0], P.gold2[1], P.gold2[2], P.gold2[3], P.gold2[4], P.gold2[5]], { R: P.stone });
oreDef('ore_bellmetal', [P.bronze[0], P.bronze[1], P.bronze[3], P.bronze[4], P.bronze[5], P.bronze[6], P.bronze[7]], { R: P.slate, rec: { lights: [[0, -9, 14, 'lamp']] }, extra: (px, x, y, i) => { px.on(x + 2, y + 2, P.verdi[4]).on(x + 1, y + 2, P.verdi[3]).on(x - 2, y + 1, P.verdi[3]); px.on(x, y, lift(P.glow[3])).on(x - 1, y, lift(P.bronze[6])); if (i % 2) px.on(x, y - 1, lift(P.glow[4])); } });

// Crystals: six-sided prisms leaning out of a broken bed. Lit face, dark face, a bright arris between them.
export function prism(px, x, y, h, w, lean, R, glow = 0, seed = 1) {
  const n = Math.round(h), tip = Math.round(w * 0.9), L = Math.max(1, Math.round(w * 0.42));
  for (let i = 0; i <= n; i++) {
    const k = n - i, ww = k < tip ? Math.max(1, Math.round(w * (k + 0.6) / tip)) : i < 3 ? w - (3 - i) * 0.5 : w, cx = x + lean * i, l = Math.round(cx - ww / 2 + (k < tip ? (w - ww) * 0.12 : 0)), a = Math.min(ww - 1, k < tip ? Math.round(L * ww / w) : L);
    for (let q = 0; q < ww; q++) {
      const t = i / n; let v = q < a ? 4 : q === a ? 6 : q === ww - 1 ? 1 : 2; if (k < tip) v += q < a ? 1 : q > a ? 1 : 0; if (t < 0.3) v -= 1; if (vnoise((l + q) * 0.5 + i * 0.5, i * 0.18, seed) > 0.72) v += q < a ? 1 : 1;
      let c = shade(R, v); if (glow && (q === a || (q < a && t > 0.35 && vnoise(q, i * 0.4, seed + 2) > 0.6))) c = lift(c); px.set(l + q, y - i, c);
    }
  }
}
const crystalDef = (name, R, G, kind) => def(name, 4, (r, s, k) => {
  const px = new Px(60, 60), cx = 30, b = 52, list = [[[-9, 14, 5, -0.28], [9, 17, 6, 0.24], [-3, 27, 8, -0.08], [5, 11, 5, 0.12], [-7, 7, 4, -0.2]], [[-6, 20, 7, -0.16], [4, 31, 9, 0.07], [12, 12, 5, 0.34], [0, 9, 5, -0.05]], [[0, 18, 7, 0.1], [-7, 11, 5, -0.24], [7, 8, 4, 0.22]], [[-12, 12, 5, -0.4], [-5, 23, 7, -0.18], [6, 26, 8, 0.18], [13, 14, 5, 0.4], [1, 14, 6, 0]]][k - 1];
  rock(px, cx, b, k === 3 ? 22 : 32, 9, r, P.rock, { cracks: 0, top: 0.4 });
  list.forEach(([dx, h, w, lean], i) => layer(px, (q) => prism(q, cx + dx * 0.72, b - 3 + (i > 2 ? 2 : 0), h * r.range(0.92, 1.08), w, lean, R, G, k * 9 + i), R[0]));
  for (let i = 0; i < 5; i++) { const x = cx + r.int(-15, 13), y = b - r.int(0, 2); px.set(x, y, R[4]).set(x + 1, y, R[2]).set(x, y - 1, R[5]); }
  solid(px, 0.76); return rec(px, cx, b, { sway: 0, foot: [k === 3 ? 18 : 26, 8], lights: [[0, -14, k === 3 ? 24 : 34, kind]] });
});
crystalDef('crystal_blue', P.ice, 1, 'cold');
crystalDef('crystal_amber', [P.gold2[0], P.glow[0], P.glow[1], P.glow[2], P.gold2[3], P.glow[3], P.glow[4]], 1, 'lamp');
crystalDef('crystal_green', [P.spore[0], P.verdi[1], P.spore[1], P.spore[2], P.spore[3], P.spore[4], P.water[7]], 1, 'spore');
// Drip-built stone: stacked collars, each a little narrower, wet down one side.
export function dripstone(px, x, y, h, w, R, r, dir = 1) {
  const sd = r.u32() % 999; for (let i = 0; i <= h; i++) { const t = i / h, ring = vnoise(i * 0.42, 1, sd), ww = Math.max(1, Math.round(w * Math.pow(1 - t, 0.72) * (0.84 + ring * 0.32) + (t < 0.08 && dir > 0 ? 2 : 0))), l = Math.round(x + Math.sin(i * 0.17 + sd) * 0.9 - ww / 2), lip = vnoise(i * 0.42 - 0.42 * dir, 1, sd) < ring - 0.05; for (let q = 0; q < ww; q++) { const u = (q + 0.5) / ww; let v = u < 0.16 ? 4 : u < 0.4 ? 5 : u < 0.68 ? 3 : u < 0.88 ? 2 : 1; if (lip) v += 1; else if (ring < 0.34) v -= 1; if (ww > 3 && q === Math.round(ww * 0.28) && vnoise(i * 0.3, 2, sd) > 0.42) v = 7; px.set(l + q, y - i * dir, shade(R, v)); } }
}
const DRIP = P.cliff.concat(P.sand[6]);
def('stalagmite', 4, (r, s, k) => { const px = new Px(50, 56), cx = 25, b = 48, R = k === 4 ? P.rock : DRIP; for (const [dx, dy, h, w] of [[[0, 0, 30, 11]], [[-7, -1, 20, 8], [5, 0, 34, 11]], [[-9, 0, 15, 7], [0, -1, 26, 9], [9, 0, 12, 6]], [[-4, 0, 24, 9], [6, 1, 14, 7]]][k - 1]) layer(px, (q) => dripstone(q, cx + dx, b + dy, h * r.range(0.94, 1.06), w, R, r), INK); solid(px, 0.8); return rec(px, cx, b, { sway: 0, foot: [[12, 22, 26, 20][k - 1], 7] }); });
def('stalactite_drip', 2, (r, s, k) => { // hangs from a roof you cannot see; the anchor is the little pool it has been filling
  const base = new Px(44, 74), cx = 22, b = 66, tip = k === 1 ? 26 : 30; for (const [dx, h, w] of k === 1 ? [[-9, 15, 7], [8, 19, 8], [0, 25, 10]] : [[10, 13, 6], [-6, 20, 8], [0, 29, 9]]) layer(base, (q) => dripstone(q, cx + dx, 1, h, w, DRIP, r, -1), INK); solid(base, 0.8); for (let x = 0; x < 44; x++) base.set(x, 0, 0);
  const frames = [0, 1, 2, 3, 4, 5, 6, 7].map((f) => { const p = base.clone(); p.ellipse(cx, b - 2, 9, 3.6, P.rock[1]); p.ellipse(cx, b - 2, 8, 2.8, (x, y, u, v) => { const d = Math.hypot(u, v), q = f < 5 ? 9 : (f - 4) * 0.27; return Math.abs(d - q) < 0.13 ? P.water[6] : shade(P.water, u + v < -0.6 ? 4 : v > 0.3 ? 2 : 3); }); if (f === 0) p.set(cx, tip + 1, P.water[6]); else if (f === 1) p.set(cx, tip + 1, P.water[6]).set(cx, tip + 2, P.water[5]); else if (f < 5) { const y = tip + 2 + (f - 1) * (f - 1) * 3.6; p.set(cx, y, P.water[7]).set(cx, y - 1, P.water[6]).set(cx, y - 2, P.water[4]); } else if (f === 5) p.set(cx, b - 5, P.water[7]).set(cx - 2, b - 4, P.water[6]).set(cx + 2, b - 4, P.water[6]); return p; });
  return rec(frames[0], cx, b, { sway: 0, frames, fps: 7 });
});
def('geode', 3, (r, s, k) => {
  const px = new Px(44, 38), cx = 22, b = 31, w = [26, 20, 30][k - 1], R = [P.plum.concat(P.blossom[5], P.snow[6]), P.ice, P.weld.concat(P.snow[6])][k - 1], cy = b - w * 0.36; rock(px, cx, b, w, w * 0.76, r, P.rock, { bevels: 6, cracks: 1 });
  px.ellipse(cx + 1, cy, w * 0.35, w * 0.27, P.limewash[2]); px.ellipse(cx + 1, cy, w * 0.31, w * 0.23, R[2]);
  px.ellipse(cx + 1, cy, w * 0.29, w * 0.21, (x, y, u, v) => { const d = Math.hypot(u, v), a = Math.atan2(v, u), q = ((a * 9 / 6.283 + 18) % 1); return d < 0.34 ? shade(R, v + u > 0.1 ? 1 : 0) : shade(R, (q < 0.45 ? 5 : 3) + (u + v > 0.2 ? 1 : -1) - (d < 0.55 ? 1 : 0)); }); for (let i = 0; i < 6; i++) { const a = r.range(0, 6.28); px.on(cx + 1 + Math.cos(a) * w * 0.2, cy + Math.sin(a) * w * 0.15, R[6]); }
  solid(px, 0.8); return rec(px, cx, b, { sway: 0, foot: [Math.round(w * 0.8), 7] });
});
def('fossil', 3, (r, s, k) => {
  const px = new Px(48, 40), cx = 24, b = 34, S0 = P.cliff; rock(px, cx, b, 34, 25, r, S0, { bevels: 2, cracks: 1, top: 0.95 });
  if (k < 3) { const x0 = cx, y0 = b - 13; for (let a = 0; a < 16; a += 0.09) { const q = 1 + a * 0.56, x = x0 + Math.cos(a) * q, y = y0 + Math.sin(a) * q * 0.86, w = 0.6 + a * 0.12; for (let z = 0; z <= w; z++) px.on(x - Math.cos(a) * z, y - Math.sin(a) * z, (a * 2.6 | 0) % 2 && a > 4 ? P.sand[2] : P.sand[Math.cos(a + 0.9) < -0.1 ? 5 : 4]); px.on(x + Math.cos(a) * 1, y + Math.sin(a), S0[1]); } px.on(x0, y0, S0[1]); } // ammonite
  else { let x = cx - 11, y = b - 9; for (let i = 0; i < 22; i++) { px.on(x, y, P.sand[5]).on(x, y + 1, P.sand[2]); if (i % 2 === 0 && i > 5) { const L = 5 - Math.abs(i - 12) * 0.35; for (let q = 1; q < L; q++) px.on(x + q * 0.4, y - q, P.sand[4]).on(x + q * 0.4, y + 1 + q, P.sand[3]); } x += 1; y -= 0.24 + Math.sin(i * 0.3) * 0.15; } px.ellipse(cx - 11, b - 9, 3.6, 2.6, (_, __, u, v) => u * u + v * v > 0.6 ? P.sand[4] : S0[1]); px.on(cx - 12, b - 9, P.sand[5]); }
  solid(px, 0.8); return rec(px, cx, b, { sway: 0, foot: [28, 9] });
});
def('salt_crystal', 3, (r, s, k) => { // halite: cubes that grew into one another, each face stepped like a tiny quarry
  const px = new Px(46, 42), cx = 23, b = 36, I = P.ice, W = P.snow;
  const cube = (x, y, w, h, d) => layer(px, (q) => { // front face, side face, top face
    const l = Math.round(x - w / 2), sd = Math.max(2, Math.round(w * 0.38)); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) q.set(l + i, y - j, i === 0 || j === h - 1 ? W[6] : i < w * 0.35 && j > h * 0.4 ? W[5] : W[4]);
    for (let i = 0; i < sd; i++) { const up = Math.round((i + 1) * 0.6); for (let j = 0; j < h; j++) q.set(l + w + i, y - j - up, j < 2 ? I[1] : i === 0 ? I[4] : I[2]); }
    for (let i = 0; i < sd * 0.6; i++) for (let z = 0; z < w; z++) { const xx = l + z + Math.round(i / 0.6) + 1; q.set(xx, y - h - i, z < w * 0.5 ? W[6] : W[5]); }
    if (w > 7) { q.frame(l + 2, y - h + 3, w - 4, h - 4, I[4]); q.rect(l + 3, y - h + 4, w - 6, h - 6, I[3]); q.rect(l + 3, y - h + 4, w - 6, 1, I[1]); q.set(l + w - 4, y - 2, W[6]); }
  }, I[0]);
  for (const a of [[[-6, -5, 10, 11], [6, -6, 11, 15], [-1, -1, 11, 8], [9, 0, 6, 5], [-11, 0, 5, 4]], [[1, -5, 12, 18], [-9, -2, 8, 8], [8, -1, 8, 6], [-2, 0, 7, 5]], [[-5, -3, 11, 8], [6, -2, 8, 12], [1, 0, 6, 4], [-12, 0, 5, 5]]][k - 1]) cube(cx + a[0], b + a[1], a[2], a[3]);
  solid(px, 0.66); return rec(px, cx, b, { sway: 0, foot: [26, 9] });
});
def('clay_bank', 3, (r, s, k) => { // turf on top, a dug face of red clay below, cut in spits by somebody's spade
  const w = [42, 52, 34][k - 1], px = new Px(w + 16, 40), cx = (w + 16) >> 1, b = 33, R = P.brick, sd = r.u32(), G = TURF[s];
  for (let x = Math.round(cx - w / 2); x <= cx + w / 2; x++) {
    const u = (x - cx) / (w / 2), e = Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(u), 3.2))), top = Math.round(b - 3 - e * (13 + vnoise(x * 0.16, 1, sd) * 8)), lip = top + Math.round((3.5 + vnoise(x * 0.4, 2, sd) * 4) * e), bot = b - Math.round((1 - e) * 4) + (vnoise(x * 0.35, 3, sd) > 0.6 ? 1 : 0), cut = Math.floor((x + vnoise(x * 0.1, 4, sd) * 6) / 7), edge = Math.floor((x + 1 + vnoise((x + 1) * 0.1, 4, sd) * 6) / 7) !== cut;
    for (let y = top; y <= bot; y++) { if (y <= lip) { px.set(x, y, shade(G, y === top ? 5 : y === lip ? 1 : 3 + (vnoise(x * 0.7, y * 0.7, sd) > 0.6 ? 1 : 0))); continue; } const bed = Math.floor((y - lip + (cut % 2) * 2) / 5), t = (y - lip) % 5; let v = 3.6 - u * 1.1 + ((cut * 7 + bed * 3) % 3) * 0.5 - (t === (cut % 2 ? 2 : 4) ? 1.4 : 0) - (edge ? 1.5 : 0) - (y - lip < 2 ? 1.6 : 0); if (y > bot - 2) v -= 1; if (vnoise(x * 0.5, y * 0.6, sd + 5) > 0.74) v += 1; px.set(x, y, shade(R, Math.max(0, Math.round(v)))); }
  }
  for (const [dx, q] of [[w * 0.28, 9], [-w * 0.32, 7], [w * 0.02, 5]]) layer(px, (L) => rock(L, cx + dx, b + 2, q, q * 0.7, r, R, { cracks: 0, bevels: 2 }), INK);
  solid(px, 0.78); if (s !== 'winter') { const q = new Px(px.w, px.h); for (let i = 0; i < w / 5; i++) { const x = Math.round(cx + r.range(-0.42, 0.42) * w); let y = 0; while (y < b && !px.get(x, y)) y++; blade(q, x, y + 2, r.range(3, 6), r.range(-2, 2), G, 2, 5); } for (let i = 0; i < q.d.length; i++) if (q.d[i]) px.d[i] = q.d[i]; }
  return rec(px, cx, b, { sway: 0, foot: [Math.round(w * 0.9), 10] });
});
def('quarry_block', 3, (r, s, k) => {
  const [w, h, d] = [[26, 13, 9], [20, 16, 8], [32, 12, 10]][k - 1], px = new Px(w + 16, h + d + 14), x0 = 8, y1 = h + d + 8, y0 = y1 - h, S0 = P.stone, sd = r.u32();
  for (let y = y0 - d; y < y0; y++) for (let x = x0; x < x0 + w; x++) px.set(x, y, shade(S0, 6 - (vnoise(x * 0.4, y * 0.6, sd) > 0.66 ? 1 : 0) - (x > x0 + w - 4 ? 1 : 0)));
  for (let y = y0; y < y1; y++) for (let x = x0; x < x0 + w; x++) { const u = (x - x0) / w; px.set(x, y, shade(S0, (u < 0.7 ? 4 : 3) - (y > y1 - 3 ? 1 : 0) + (((x + y * 2) % 7) === 0 && vnoise(x * 0.3, y * 0.3, sd) > 0.5 ? -1 : 0))); }
  px.rect(x0, y0, w, 1, S0[7]).rect(x0, y0 - d, 1, d + h, S0[6]).rect(x0 + w - 1, y0 - d + 1, 1, d + h - 1, S0[2]);
  for (let x = x0 + 3; x < x0 + w - 3; x += 5) { px.rect(x, y0 - 2, 2, 2, S0[2]); px.rect(x, y0, 2, 3 + (x % 2), S0[2]).set(x + 2, y0, S0[5]).set(x + 2, y0 + 1, S0[5]); } // half-holes left by the wedges
  px.set(x0, y0 - d, 0).rect(x0 + w - 3, y1 - 2, 3, 2, 0).set(x0 + w - 4, y1 - 1, S0[1]); if (k > 1) for (let i = 0; i < 9; i++) px.on(x0 + r.int(0, 8), y0 - r.int(0, d), shade(P.moss, r.int(2, 4)));
  if (s === 'winter') dust(px, r, 0.9); solid(px, 0.8); return rec(px, x0 + (w >> 1), y1 - 1, { sway: 0, foot: [w, d] });
});
// ---- Underground ------------------------------------------------------------------------------
const SPORECAP = [P.spore[0], P.spore[1], P.spore[1], P.spore[2], P.spore[2], P.spore[3], P.spore[4]], PALE = P.undyed.map((c, i) => mix(c, P.spore[Math.min(4, i)], 0.3));
const glowCap = (px, x, y, h, w, ch, bend, sw, cap = SPORECAP, g = P.spore) => { shroom(px, x, y, h, w, ch, cap, PALE, { bend, sw }); const tx = x + bend, top = y - h; for (let u = -0.8; u <= 0.8; u += w > 14 ? 0.27 : 0.4) { const xx = Math.round(tx + u * w / 2), yy = Math.round(top - (1 - u * u) * ch * 0.45); if (px.get(xx, yy)) px.set(xx, yy, lift(g[4])); } for (let i = Math.round(-w / 2 + 1.5); i < w / 2 - 1; i++) { const yy = Math.round(top + ch * 0.16 - (i / (w / 2)) ** 2 * ch * 0.3 + 1); if (i & 1 && px.get(Math.round(tx) + i, yy)) px.set(Math.round(tx) + i, yy, lift(g[3])); } };
def('glowcap', 3, (r, s, k) => { const px = new Px(36, 32), cx = 18, b = 27; for (const [dx, dy, h, w, ch] of [[[-5, 0, 7, 8, 5], [4, -1, 11, 10, 6], [9, 1, 4, 6, 4]], [[0, 0, 12, 12, 7], [-8, 1, 5, 7, 4.5]], [[-7, 0, 5, 6, 4], [-2, -1, 9, 8, 5], [4, 0, 6, 7, 5], [9, 0, 3, 5, 3.5]]][k - 1]) layer(px, (q) => glowCap(q, cx + dx, b + dy, h, w, ch, dx * 0.1, 2), INK); solid(px, 0.78); return rec(px, cx, b, { sway: 0.5, lights: [[0, -9, 30, 'spore']] }); });
def('glowcap_tall', 2, (r, s, k) => { const px = new Px(48, 56), cx = 24, b = 50; for (const a of k === 1 ? [[9, 0, 18, 11, 7, 3, 2], [-1, 0, 34, 20, 10, -3, 4], [-9, 1, 9, 8, 5, -1, 2]] : [[-7, -1, 27, 14, 8, -3, 3], [5, 0, 36, 17, 9, 3, 4], [0, 1, 12, 8, 6, 0, 2]]) layer(px, (q) => glowCap(q, cx + a[0], b + a[1], a[2], a[3], a[4], a[5], a[6]), INK); solid(px, 0.78); return rec(px, cx, b, { sway: 0.7, foot: [12, 6], lights: [[0, -32, 46, 'spore']] }); });
export function mushroomTree(key, o = {}) {
  const { h = 66, w = 60, ch = 24, sw = 11, bend = 5, cap = P.plum.concat(P.blossom[5]), stem = P.undyed, spot = P.undyed, glow = null, second = null } = o, r = Rng.of(key), px = new Px(w + 44, h + 34), cx = (w + 44) >> 1, b = h + 26;
  const one = (px, x, y, h, w, ch, sw, bend) => {
    const tx = x + bend, top = y - h, sd = r.u32(); ch = Math.floor(ch) + 0.45;
    for (let i = 0; i <= h; i++) { const t = i / h, xx = x + bend * t * t, ww = sw * (1 - t * 0.32) + (t < 0.18 ? (0.18 - t) * sw * 3.2 : 0) + (t > 0.86 ? (t - 0.86) * sw * 4 : 0), l = Math.round(xx - ww / 2), e = Math.round(xx + ww / 2); for (let q = l; q < e; q++) { const u = (q - l) / Math.max(1, e - l - 1), n = vnoise(q * 0.8, i * 0.12, sd); px.set(q, y - i, shade(stem, Math.round((u < 0.12 ? 3 : u < 0.42 ? 5 : u < 0.72 ? 3.4 : u < 0.9 ? 2 : 1) + (n > 0.68 ? -1 : 0) - (t > 0.8 ? 2 : t > 0.7 ? 1 : 0)))); } }
    const ry = Math.round(y - h * 0.62), rx = x + bend * 0.38; for (let i = 0; i < 5; i++) { const q = sw * (0.62 + i * 0.09); for (let xx = -q; xx <= q; xx++) if (i < 4 || (Math.round(xx) & 1)) px.set(rx + xx, ry + i + Math.round((xx / q) ** 2 * -2), shade(stem, i === 0 ? 5 : xx > q * 0.4 ? 2 : xx & 1 ? 3 : 4)); } // the ragged skirt
    px.ellipse(tx, top + ch * 0.1, w * 0.47, ch * 0.3, (X, Y, u, v) => { if (v < -0.4) return px.get(X, Y); const rib = Math.abs((((u / (0.4 + 0.6 * Math.max(0.1, v + 0.6))) * 9 + 40) % 1) - 0.5) > 0.24; return glow && rib && v > 0.1 ? lift(glow[2 + (u < 0 ? 1 : 0)]) : shade(stem, rib ? 1 : u < -0.2 ? 3 : 2); }); // gills
    px.ellipse(tx, top, w / 2, ch, (X, Y, u, v) => { const lip = 0.2 - u * u * 0.34 + (vnoise(X * 0.2, 1, sd) - 0.5) * 0.12; if (v > lip) return px.get(X, Y); const l = -u * 0.5 - v * 0.82 + Math.sqrt(Math.max(0, 1 - u * u - v * v)) * 0.5, n = vnoise(X * 0.16, Y * 0.3, sd + 1); return shade(cap, Math.round(0.9 + l * 4.4 + (n > 0.66 ? -0.8 : n < 0.3 ? 0.5 : 0) - (v > lip - 0.12 ? 1.3 : 0))); });
    for (let i = 0; i < w * 0.2; i++) { const a = r.range(0, 6.28), q = Math.sqrt(r.range(0.02, 0.86)), u = Math.cos(a) * q, v = -Math.abs(Math.sin(a)) * q * 0.94 + 0.08, X = tx + u * w / 2, Y = top + v * ch, rx2 = r.range(1.2, 3) * (1 - Math.abs(u) * 0.45); px.ellipse(X, Y + 0.6, rx2, rx2 * 0.62, (a, c) => px.get(a, c) ? shade(cap, 1) : 0); px.ellipse(X, Y, rx2, rx2 * 0.62, (a, c, uu, vv) => { const d = px.get(a, c); return !d ? 0 : glow ? lift(shade(glow, uu + vv < 0 ? 4 : 3)) : shade(spot, uu + vv < 0 ? 5 : 3); }); }
  };
  if (second) layer(px, (q) => one(q, cx + second[0], b - 2, second[1], second[2], ch * 0.62, sw * 0.6, second[3]), INK);
  layer(px, (q) => one(q, cx, b, h, w, ch, sw, bend), INK);
  for (let i = 0; i < 3; i++) { const x = cx + r.int(-sw - 3, sw + 3); layer(px, (q) => shroom(q, x, b + 1, r.int(2, 5), r.int(4, 7), 4, cap, stem, { sw: 1 }), INK); }
  solid(px, 0.8); return rec(px, cx, b, { sway: 0.4, canopy: true, foot: [Math.round(sw * 1.5), 7], ...(o.rec || {}) });
}
def('fungus_tree', 3, (r, s, k) => mushroomTree('fungus' + k, [{ h: 50, w: 58, ch: 22, sw: 11, bend: 5 }, { h: 60, w: 48, ch: 26, sw: 10, bend: -7, cap: [P.spore[0], ...P.teal], glow: P.spore, stem: PALE, second: [17, 27, 26, 4], rec: { lights: [[-6, -56, 58, 'spore']] } }, { h: 38, w: 70, ch: 20, sw: 14, bend: 2, cap: P.umber.concat(P.sand[5]), spot: P.undyed, second: [-22, 24, 24, -5] }][k - 1]));
def('cave_moss', 4, (r, s, k) => { const w = [13, 17, 10, 20][k - 1], px = new Px(w * 2 + 8, 26), cx = w + 4, b = 13, sd = r.u32(), R = P.teal; px.ellipse(cx, b, w + 2, w * 0.52 + 1, (x, y, u, v) => { const d = Math.hypot(u, v) + (vnoise(x * 0.26, y * 0.4, sd) - 0.5); if (d > 0.8) return 0; const n = vnoise(x * 0.45, y * 0.6, sd + 1); return shade(R, d > 0.66 ? 1 : n > 0.6 ? 3 : n < 0.36 ? 1 : 2); }); for (let i = 0; i < w; i++) { const x = Math.round(cx + r.range(-w, w) * 0.75), y = Math.round(b + r.range(-5, 5)); if (px.get(x, y)) px.set(x, y, i % 3 ? R[4] : lift(P.spore[3])); } return rec(px, cx, b + 5, { flat: true, lights: [[0, -5, 18, 'spore']] }); });
def('cave_grass', 4, (r, s, k) => { const px = new Px(26, 26), cx = 13, b = 22, R = P.verdi; for (let i = 0; i < 10 + k; i++) { const u = r.range(-1, 1); blade(px, cx + u * 4.5, b - (i & 1), r.range(6, 12 + k), u * 6 + r.range(-1.5, 1.5), i % 4 === 0 ? P.undyed : R, 1, 4 + (i & 1), 1, r.range(0, 0.35)); } rim(px, 0.62, 0.2); return rec(px, cx, b, { sway: 0.8 }); });
cluster('puffstool', 3, [[[-4, 0, 6, 10, 7], [6, 1, 3, 7, 5]], [[0, 0, 8, 13, 9]], [[-7, 0, 3, 7, 5], [1, -1, 7, 10, 7], [9, 1, 3, 6, 4.5]]], (px, x, y, h, w, ch, r, i, k, bend) => { shroom(px, x, y, h, w, ch, P.plum, P.undyed, { sw: 3, bend }); for (const [u, v] of [[-0.4, -0.5], [0.3, -0.6], [0.05, -0.2], [-0.65, -0.12], [0.65, -0.15]]) { const xx = Math.round(x + bend + u * w / 2), yy = Math.round(y - h + v * ch); px.on(xx, yy, P.ink[1]).on(xx, yy + 1, P.plum[5]); } }, { under: true });
def('hanging_roots', 3, (r, s, k) => { const px = new Px(48, 56), cx = 24, tv = []; for (let i = 0; i < 9 + k; i++) { let x = cx + (i / (8 + k) * 2 - 1) * 16, y = 2, a = Math.PI / 2; const n = i === 4 ? 43 : r.int(16, 44) - Math.abs(x - cx) * 0.6; for (let q = 0; q < n; q++) { const w = i % 3 === 0 && q < n * 0.5 ? 2 : 1; px.set(x, y, shade(P.bark, w > 1 ? 5 : 4 - (i & 1))); if (w > 1) px.set(x + 1, y, P.bark[2]); a += r.range(-0.22, 0.22) + (Math.PI / 2 - a) * 0.2; x += Math.cos(a) * 0.8; y += Math.sin(a); if (r.chance(0.08)) tv.push(x + 1, y + 1, 3, x + 2, y + 2, 3, x + 2, y + 3, 3); } } solid(px, 0.8); twigs(px, tv, P.bark); for (let x = 0; x < px.w; x++) px.rect(x, 0, 1, 2, 0); return rec(px, cx, 48, { sway: 1 }); });
def('bone_pile', 3, (r, s, k) => {
  const px = new Px(44, 30), cx = 22, b = 24, B = P.undyed, bone = (x, y, a, L) => layer(px, (q) => { const x1 = x + Math.cos(a) * L, y1 = y + Math.sin(a) * L * 0.6; q.line(x, y, x1, y1, B[4]); q.line(x, y + 1, x1, y1 + 1, B[2]); for (const [X, Y] of [[x, y], [x1, y1]]) q.rect(X - 1, Y - 1, 2, 2, B[5]).rect(X - 1, Y + 1, 2, 1, B[3]); }, INK);
  px.ellipse(cx, b - 3, 13, 4.5, (x, y, u, v) => shade(B, 1 + (vnoise(x * 0.5, y * 0.7, 3 + k) > 0.55 ? 1 : 0))); for (let i = 0; i < 7 + k; i++) bone(cx + r.range(-12, 6), b - r.range(1, 9 - i * 0.4), r.range(-0.7, 0.7), r.range(6, 11));
  const skull = (x, y) => layer(px, (q) => { q.ellipse(x, y, 4, 3.6, (_, __, u, v) => shade(B, Math.round(4.2 - (u * 0.7 + v) * 1.4))); q.rect(x - 2, y + 2, 5, 3, B[4]).rect(x - 2, y + 4, 5, 1, B[2]).rect(x - 2, y, 2, 2, INK).rect(x + 1, y, 2, 2, INK).set(x, y + 2, INK).set(x - 1, y + 4, INK).set(x + 1, y + 4, INK); }, INK);
  skull(cx + (k === 2 ? -6 : 4), b - 8); if (k === 3) skull(cx - 6, b - 4); solid(px, 0.8); return rec(px, cx, b, { sway: 0, foot: [24, 7] });
});
