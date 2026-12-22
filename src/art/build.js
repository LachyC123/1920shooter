import { Px, C, mix, shade, shadeF, withA, A_WINDOW, A_GLOW } from './px.js';
import { P, INK } from './palettes.js';
import { Rng, hash2f, hash2 } from '../core/rng.js';
import { vnoise } from '../core/noise.js';

// ------------------------------------------------------------------ surface materials
// Each returns a colour for a surface-local pixel (u across, v down). `lit` shifts the ramp.
const h = hash2f;
export const WALLS = {
  plaster: (R = P.plaster) => (u, v, s) => { const n = vnoise(u * 0.11, v * 0.13, s), m = vnoise(u * 0.5, v * 0.5, s + 3); return shade(R, n > 0.72 ? 3 : m > 0.86 ? 3 : n < 0.2 && m < 0.35 ? 5 : 4); },
  stone: (R = P.stone) => (u, v, s) => { // coursed rubble: rows of uneven blocks with mortar
    const rh = 6, row = Math.floor(v / rh), off = h(row, 0, s) * 9; let x = u + off, i = Math.floor(x / 9), w0 = i * 9 + h(i, row, s) * 3, w1 = (i + 1) * 9 + h(i + 1, row, s) * 3;
    if (x < w0) { i--; w1 = w0; w0 = i * 9 + h(i, row, s) * 3; }
    const lx = x - w0, rx = w1 - x, ly = v - row * rh, t = 3.6 + (h(i, row, s + 1) - 0.5) * 2.2;
    if (rx < 1 || ly >= rh - 1) return shade(R, 1); if (ly < 1 || lx < 1) return shade(R, t + 1.2); if (ly >= rh - 2) return shade(R, t - 1); return shade(R, t); },
  brick: (R = P.brick) => (u, v, s) => { const row = Math.floor(v / 3), x = u + (row & 1) * 3 + 600, i = Math.floor(x / 6); if (v % 3 >= 2 || x % 6 >= 5) return shade(R, 1); return shade(R, 2.6 + h(i, row, s) * 1.9 + (v % 3 === 0 ? 0.5 : 0)); },
  plank: (R = P.timber) => (u, v, s) => { const i = Math.floor(u / 5), lx = ((u % 5) + 5) % 5; if (lx >= 4) return shade(R, 1); const k = vnoise(u * 1.3, v * 0.14, s); return shade(R, 2.7 + h(i, 0, s) * 1.3 + (lx < 1 ? 0.7 : 0) - (k > 0.7 ? 1 : 0)); },
  weather: (R = P.timber) => (u, v, s) => { const r = Math.floor(v / 5), ly = v - r * 5; if (ly >= 4) return shade(R, 1); const k = vnoise(u * 0.16, v * 1.2, s); return shade(R, 2.7 + h(Math.floor((u + h(r, 1, s) * 40) / 26), r, s) * 1.2 + (ly < 1 ? 0.8 : 0) - (k > 0.68 ? 1 : 0)); },
  log: (R = P.bark) => (u, v, s) => { const r = Math.floor(v / 7), ly = v - r * 7; const k = vnoise(u * 0.13, r * 3.1 + ly * 0.4, s); if (ly >= 6) return shade(P.ink, 2); return shade(R, [4.6, 5.3, 4.6, 3.8, 2.9, 2][ly | 0] - (k > 0.66 ? 0.9 : 0)); },
  ashlar: (R = P.limewash) => (u, v, s) => { const r = Math.floor(v / 9), x = u + (r & 1) * 8 + 640, i = Math.floor(x / 16), ly = v - r * 9; if (ly >= 8 || x % 16 >= 15) return shade(R, 2); return shade(R, 3.7 + h(i, r, s) * 0.8 + (ly < 1 ? 0.8 : 0) - (vnoise(u * 0.3, v * 0.3, s) > 0.8 ? 0.8 : 0)); },
  adobe: (R = P.sand) => (u, v, s) => { const n = vnoise(u * 0.09, v * 0.12, s), m = vnoise(u * 0.6, v * 0.4, s + 1); return shade(R, 3.6 + (n - 0.5) * 1.6 - (m > 0.85 ? 1 : 0)); },
};
export const ROOFS = {
  tile: (R = P.tile) => (u, v, s) => { // scalloped clay tiles
    const rh = 5, row = Math.floor(v / rh), x = u + (row & 1) * 3 + 600, i = Math.floor(x / 6), lx = x % 6, ly = v - row * rh, k = h(i, row, s);
    if (ly >= rh - 1 && lx > 0.5 && lx < 4.5) return shade(R, 0.8); if (lx >= 5 || (ly >= rh - 2 && (lx < 1 || lx >= 4))) return shade(R, 1.2);
    return shade(k > 0.95 ? P.brick : R, 3 + (k - 0.5) * 1.9 + (lx < 2 && ly < 3 ? 0.9 : 0) - (ly < 1 ? 0.8 : 0)); },
  slate: (R = P.slate) => (u, v, s) => { const rh = 4, row = Math.floor(v / rh), x = u + h(row, 9, s) * 7 + 700, i = Math.floor(x / 7), lx = x % 7, ly = v - row * rh, k = h(i, row, s);
    if (ly >= rh - 1) return shade(R, 1); if (lx >= 6) return shade(R, 1.5); return shade(R, 2.9 + (k - 0.5) * 2 + (ly < 1 ? 0.8 : 0) + (lx < 1 ? 0.3 : 0)); },
  shingle: (R = P.shingle) => (u, v, s) => { const rh = 5, row = Math.floor(v / rh), x = u + h(row, 5, s) * 5 + 500, i = Math.floor(x / 5), lx = x % 5, k = h(i, row, s), ly = v - row * rh + (k > 0.6 ? 1 : 0);
    if (ly >= rh - 1) return shade(R, 0.9); if (lx >= 4) return shade(R, 1.4); return shade(R, 2.9 + (k - 0.5) * 2.2 + (ly < 1.5 ? 0.6 : 0) - (vnoise(u, v * 0.2, s) > 0.75 ? 0.8 : 0)); },
  thatch: (R = P.thatch) => (u, v, s) => { // combed straw in deep courses
    const rh = 13, wob = vnoise(u * 0.16, 1, s) * 3 + (h(Math.floor(u / 2), Math.floor(v / rh), s) > 0.5 ? 1 : 0), vv = v + wob, row = Math.floor(vv / rh), ly = vv - row * rh, k = vnoise(u * 0.85, v * 0.07 + row * 5, s);
    if (ly >= rh - 1.6) return shade(R, 0.9 + k); return shade(R, 4.6 - ly * 0.17 + (k > 0.62 ? 1 : k < 0.3 ? -1.1 : 0)); },
  turf: (R = P.meadow) => (u, v, s) => { const k = vnoise(u * 0.7, v * 0.35, s), n = vnoise(u * 0.12, v * 0.12, s + 2); return shade(R, 2.4 + n * 2 + (k > 0.65 ? 1.2 : k < 0.3 ? -1 : 0)); },
  copper: (R = P.verdi) => (u, v, s) => { const lx = ((u % 8) + 8) % 8, k = vnoise(u * 0.2, v * 0.1, s); if (lx >= 7) return shade(R, 1); if (v % 11 >= 10) return shade(R, 2); return shade(R, 3.2 + (lx < 1 ? 1 : 0) + (k > 0.6 ? 1 : k < 0.3 ? -0.8 : 0)); },
};

// ------------------------------------------------------------------ parts
export function wallRect(px, x, y, w, hgt, mat, seed, o = {}) {
  const { eave = 5, side = true } = o;
  for (let j = 0; j < hgt; j++) for (let i = 0; i < w; i++) {
    let c = mat(i, j, seed), t = 0;
    if (j < eave) t = 0.5 - j * 0.05; else if (j < eave + 2 && (i + j) & 1) t = 0.25; // eave shadow, dithered edge
    if (side && i > w - 5) t = Math.max(t, 0.18); if (j > hgt - 4) t = Math.max(t, 0.12);
    px.set(x + i, y + j, t ? mix(c, C('#241a38'), t) : c);
  }
}
export function foundation(px, x, y, w, hgt, seed, moss = 0.3) {
  const m = WALLS.stone(P.stone);
  for (let j = 0; j < hgt; j++) for (let i = 0; i < w; i++) { let c = m(i, j + 1, seed + 7); if (vnoise((x + i) * 0.2, j * 0.3, seed) < moss) c = shade(P.moss, 1 + (j < 2 ? 2 : 1)); px.set(x + i, y + j, c); }
}
export function beam(px, x0, y0, x1, y1, R = P.timber, t = 3) { // lit top/left edge, dark lower edge
  const horiz = Math.abs(x1 - x0) >= Math.abs(y1 - y0), n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let i = 0; i <= n; i++) { const x = Math.round(x0 + ((x1 - x0) * i) / (n || 1)), y = Math.round(y0 + ((y1 - y0) * i) / (n || 1));
    for (let k = 0; k < t; k++) px.set(horiz ? x : x + k, horiz ? y + k : y, shade(R, k === 0 ? 4 : k === t - 1 ? 1 : ((i * 7 + k) % 11 === 0 ? 1 : 2.6))); }
}
export function timberFrame(px, x, y, w, hgt, R, rng, style = 0) {
  beam(px, x, y + hgt - 3, x + w - 1, y + hgt - 3, R); beam(px, x, y + 4, x + w - 1, y + 4, R);
  const n = Math.max(2, Math.round(w / 26));
  for (let i = 0; i <= n; i++) beam(px, Math.min(x + w - 3, Math.round(x + (i * (w - 3)) / n)), y + 4, Math.min(x + w - 3, Math.round(x + (i * (w - 3)) / n)), y + hgt - 1, R);
  for (let i = 0; i < n; i++) { const a = Math.round(x + (i * (w - 3)) / n) + 3, b = Math.round(x + ((i + 1) * (w - 3)) / n) - 1;
    if (style === 1 || (i === 0 || i === n - 1)) { if (i < n / 2) beam(px, a, y + hgt - 5, a + 7, y + 7, R, 2); else beam(px, b - 7, y + 7, b, y + hgt - 5, R, 2); }
    if (style === 2) { px.line(a, y + 7, b, y + hgt - 4, shade(R, 2)); px.line(b, y + 7, a, y + hgt - 4, shade(R, 3)); } }
}
const GLASS = [C('#24344c', A_WINDOW), C('#365068', A_WINDOW), C('#5c8292', A_WINDOW), C('#a6c4bd', A_WINDOW)];
export function window_(px, x, y, w, hgt, o = {}) {
  const { trim = P.timber, shutters = null, box = null, arch = false, lattice = false, broken = false, boarded = false, seed = 1 } = o;
  px.rect(x - 1, y - 1, w + 2, hgt + 2, shade(trim, 2)); px.rect(x - 1, y - 1, w + 2, 1, shade(trim, 4)); px.rect(x - 1, y - 1, 1, hgt + 2, shade(trim, 3));
  for (let j = 0; j < hgt; j++) for (let i = 0; i < w; i++) {
    let g = GLASS[(i - j + 40) % 9 < 2 ? 3 : j < 2 ? 0 : j > hgt * 0.6 ? 2 : 1]; if (broken && h(i >> 1, j >> 1, seed) > 0.45) g = P.ink[0];
    px.set(x + i, y + j, g); if (lattice && ((i + j) % 4 === 0 || (i - j + 40) % 4 === 0)) px.set(x + i, y + j, shade(trim, 1)); }
  if (!lattice) { px.rect(x + (w >> 1), y, 1, hgt, shade(trim, 3)); if (hgt > 6) px.rect(x, y + (hgt >> 1), w, 1, shade(trim, 3)); }
  if (arch) { px.set(x, y, shade(trim, 2)); px.set(x + w - 1, y, shade(trim, 2)); px.set(x, y + 1, shade(trim, 1)); px.set(x + w - 1, y + 1, shade(trim, 1)); }
  px.rect(x - 2, y + hgt + 1, w + 4, 2, shade(trim, 4)); px.rect(x - 2, y + hgt + 2, w + 4, 1, shade(trim, 1));
  if (boarded) { beam(px, x - 2, y + 2, x + w + 1, y + 1, P.greywood, 2); beam(px, x - 2, y + hgt - 4, x + w + 1, y + hgt - 3, P.greywood, 2); }
  if (shutters) for (const sx of [x - 6, x + w + 2]) { px.rect(sx, y - 1, 4, hgt + 2, shade(shutters, 3)); px.rect(sx, y - 1, 1, hgt + 2, shade(shutters, 4)); px.rect(sx + 3, y - 1, 1, hgt + 2, shade(shutters, 1)); for (let j = 1; j < hgt; j += 2) px.rect(sx + 1, y + j, 2, 1, shade(shutters, 2)); }
  if (box) { px.rect(x - 2, y + hgt + 2, w + 4, 3, shade(P.timber, 2)); px.rect(x - 2, y + hgt + 2, w + 4, 1, shade(P.timber, 4)); for (let i = -2; i < w + 2; i++) { const k = h(i, y, seed); px.set(x + i, y + hgt + 1, k > 0.4 ? box[4] : P.oak[3]); if (k > 0.55) px.set(x + i, y + hgt, k > 0.8 ? box[5] : P.oak[4]); if (k < 0.3) px.set(x + i, y + hgt + 4, P.oak[4]); } }
}
export function door_(px, x, y, w, hgt, o = {}) {
  const { col = P.timber, frame = P.timber, arch = false, stoneArch = false, open = false, iron = true, knob = true, half = false, sun = false } = o;
  const F = stoneArch ? P.stone : frame;
  px.rect(x - 2, y - 2, w + 4, hgt + 2, shade(F, 3)); px.rect(x - 2, y - 2, w + 4, 1, shade(F, 5)); px.rect(x + w + 1, y - 2, 1, hgt + 2, shade(F, 1)); px.rect(x - 2, y - 2, 1, hgt + 2, shade(F, 4));
  for (let j = 0; j < hgt; j++) for (let i = 0; i < w; i++) { const p = i % 4; let v = 2.9 + h(i >> 2, 3, x) * 0.9 + (p === 0 ? 0.8 : p === 3 ? -1.6 : 0); if (j < 2) v -= 1.2; if (i === 0) v -= 1; px.set(x + i, y + j, open ? shade(P.ink, j > hgt - 4 ? 2 : 0) : shade(col, v)); }
  if (!open) { if (iron) { px.rect(x, y + 4, w - 4, 1, shade(P.iron, 2)); px.rect(x, y + hgt - 5, w - 4, 1, shade(P.iron, 2)); } if (knob) { px.set(x + w - 3, y + (hgt >> 1) + 1, P.gold2[4]); px.set(x + w - 3, y + (hgt >> 1) + 2, P.gold2[1]); } if (half) px.rect(x, y + (hgt >> 1), w, 1, shade(P.ink, 1)); if (sun) { px.rect(x + 3, y + 3, w - 6, 4, GLASS[1]); px.set(x + (w >> 1), y + 3, shade(col, 1)); } }
  if (arch || stoneArch) { px.set(x, y, shade(F, 2)); px.set(x + 1, y, shade(F, 2)); px.set(x, y + 1, shade(F, 2)); px.set(x + w - 1, y, shade(F, 2)); px.set(x + w - 2, y, shade(F, 2)); px.set(x + w - 1, y + 1, shade(F, 2)); if (stoneArch) for (let i = 0; i < w + 4; i += 4) px.rect(x - 2 + i, y - 3, 3, 3, shade(P.stone, 4 + (i & 1))); }
  px.rect(x - 2, y + hgt, w + 4, 2, shade(P.stone, 5)); px.rect(x - 2, y + hgt + 1, w + 4, 1, shade(P.stone, 2)); // worn step
}
export function chimney(px, x, yBase, hgt, mat = 'stone', seed = 1, o = {}) {
  const { w = 10, pots = 1 } = o, m = WALLS[mat](), y = yBase - hgt;
  for (let j = 0; j < hgt; j++) for (let i = 0; i < w; i++) { let c = m(i, j, seed); if (i > w - 4) c = mix(c, C('#1f1836'), 0.38); if (i < 1) c = mix(c, C('#fff2c8'), 0.2); px.set(x + i, y + j, c); }
  px.rect(x - 1, y, w + 2, 3, shade(P.stone, 4)); px.rect(x - 1, y, w + 2, 1, shade(P.stone, 6)); px.rect(x - 1, y + 3, w + 2, 1, shade(P.stone, 1));
  for (let k = 0; k < pots; k++) { const qx = x + 2 + k * 5; px.rect(qx, y - 4, 4, 4, shade(P.tile, 3)); px.rect(qx, y - 4, 1, 4, shade(P.tile, 5)); px.rect(qx + 3, y - 4, 1, 4, shade(P.tile, 1)); px.rect(qx + 1, y - 4, 2, 1, P.ink[0]); }
  return { x: x + (w >> 1), y: y - 5 };
}
// Front-facing slope (ridge runs left-right). Rectangle with eaves, ridge cap, verges.
export function roofSlope(px, x, y, w, hgt, matName, R, seed, o = {}) {
  const { moss = 0, sag = 0, snow = 0, hip = 0, holes = 0 } = o, mat = ROOFS[matName](R), th = matName === 'thatch' || matName === 'turf';
  for (let i = 0; i < w; i++) {
    const u = i / (w - 1), dy = Math.round(sag * Math.sin(u * Math.PI)), hipIn = 0;
    const fringe = th ? Math.floor(h(i >> 1, 1, seed) * 3) : 0;
    for (let j = 0; j < hgt + fringe; j++) {
      const hx = hip ? Math.max(0, hip * (1 - j / hgt)) : hipIn; if (i < hx || i >= w - hx) continue;
      let c = mat(i, j, seed), t = 0; const vv = j / hgt;
      if (vv < 0.3) t = -0.10; if (vv > 0.8) t = 0.12; if (u > 0.93) t += 0.14; if (u < 0.05) t -= 0.12;
      if (hip && (i - hx < 2 || w - hx - i < 3)) t += i - hx < 2 ? -0.25 : 0.3;
      if (moss && vnoise((x + i) * 0.13, j * 0.17, seed + 11) < moss * (0.35 + vv * 0.9)) c = shade(P.moss, 1.3 + vnoise(i * 0.6, j * 0.6, seed) * 3.4);
      if (holes && vnoise(i * 0.12, j * 0.14, seed + 21) < holes) { const e = vnoise(i * 0.12, (j - 2) * 0.14, seed + 21) >= holes; px.set(x + i, y + j + dy, e ? P.ink[2] : (i % 9 < 2 ? P.timber[1] : P.ink[0])); continue; }
      if (snow && vnoise(i * 0.09, j * 0.12, seed + 5) < snow * (1.25 - vv * 0.6)) { c = shade(P.snow, 5 - (vnoise(i * 0.09, (j + 2) * 0.12, seed + 5) >= snow * (1.25 - vv * 0.6) ? 2 : 0)); t = 0; }
      px.set(x + i, y + j + dy, t > 0 ? mix(c, C('#1f1836'), t) : t < 0 ? mix(c, C('#fff0c0'), -t) : c);
    }
    const L = hgt + fringe; const hx0 = hip ? hip * (1 - 0.98) : 0; if (i >= hx0 && i < w - hx0) { px.set(x + i, y + L - 1 + dy, shade(R, th ? 1 : 0.8)); }
  }
  const rx = x + hip, rw = w - hip * 2; // ridge
  for (let i = 0; i < rw; i++) { const dy = Math.round(sag * Math.sin(((i + hip) / (w - 1)) * Math.PI));
    if (th) { const z = i % 8; for (let j = -2; j < 4; j++) px.set(rx + i, y + j + dy, shade(R, j === -2 ? 5 : (Math.abs(z - 4) === j + 1 ? 1 : 4 - (j === 3 ? 3 : 0)))); if (snow > 0.4) px.rect(rx + i, y - 2 + dy, 1, 3, P.snow[5]); }
    else { const k = i % 7; px.set(rx + i, y - 2 + dy, shade(snow > 0.4 ? P.snow : R, k === 6 ? 2 : 5)); px.set(rx + i, y - 1 + dy, shade(snow > 0.4 ? P.snow : R, k === 6 ? 1 : 4)); px.set(rx + i, y + dy, shade(R, 1)); } }
}
// Gable toward the viewer (ridge runs away). Two planes plus the triangular gable wall.
export function roofGable(px, xl, xr, yE, yA, depth, matName, R, seed, o = {}) {
  const { moss = 0, snow = 0, wall = null, over = 4, barge = P.timber } = o, mat = ROOFS[matName](R), xm = (xl + xr) / 2, hw = (xr - xl) / 2, rise = yE - yA;
  if (wall) for (let i = Math.ceil(xl + over); i < xr - over; i++) { const top = yA + (Math.abs(i - xm) / hw) * rise; for (let j = Math.floor(top); j < yE; j++) { let c = wall(i - xl, j - yE + 200, seed); const d = j - top; if (d < 6) c = mix(c, C('#241a38'), 0.45 - d * 0.04); px.set(i, j, c); } }
  for (let i = Math.floor(xl); i <= xr; i++) {
    const a = Math.abs(i - xm) / hw, yF = yA + a * rise, left = i < xm;
    for (let d = 0; d < depth; d++) {
      const y = Math.round(yF) - d; let c = mat(depth - d + (left ? 0 : 90), a * hw * 1.18, seed + (left ? 0 : 5));
      let t = left ? -0.1 : 0.3; if (d < 2) t += 0.05; if (a < 0.06) t -= 0.18;
      if (moss && vnoise(i * 0.15, y * 0.15, seed + 11) < moss * (0.35 + a * 0.8)) c = shade(P.moss, 1.4 + vnoise(i * 0.6, y * 0.6, seed) * 3.2);
      if (snow && vnoise(i * 0.09, y * 0.1, seed + 5) < snow * 1.1) c = shade(P.snow, left ? 5 : 3);
      px.set(i, y, t > 0 ? mix(c, C('#1f1836'), t) : mix(c, C('#fff0c0'), -t));
    }
    for (let k = 0; k < 3; k++) px.set(i, Math.round(yF) + k, shade(matName === 'thatch' ? R : barge, k === 0 ? (left ? 5 : 3) : k === 1 ? (left ? 3 : 2) : 1)); // barge board
  }
  px.rect(Math.round(xm) - 1, yA - depth, 3, depth + 1, shade(snow > 0.4 ? P.snow : R, 4)); px.rect(Math.round(xm) + 1, yA - depth, 1, depth, shade(R, 2)); // ridge
}
// Flat roof seen from above and in front: a sun-baked terrace inside a parapet, with beam ends poking through the wall
export function roofFlat(px, x, yW, w, depth, R, seed, o = {}) {
  const d = Math.round(depth * 0.72), y0 = yW - d, rng = new Rng(seed * 31 + 7);
  for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) { const n = vnoise((x + i) * 0.14, j * 0.2, seed), edge = i < 3 || i >= w - 3 || j < 4; let v = 4 + (n > 0.62 ? 1 : n < 0.3 ? -1 : 0); if (!edge && j < 9) v -= 2; if (!edge && i < 7) v -= 1; if (edge) v = j < 2 || i < 1 ? 6 : i >= w - 3 ? 3 : 5; px.set(x + i, y0 + j, shade(R, v)); }
  for (let i = 0; i < w; i++) { const dip = vnoise((x + i) * 0.09, 3, seed) > 0.72 ? 1 : 0; px.set(x + i, yW + dip, shade(R, 6)); px.set(x + i, yW + 1 + dip, shade(R, 5)); px.set(x + i, yW + 2 + dip, shade(R, 4)); px.set(x + i, yW - 1, shade(R, 2)); px.set(x + i, yW - 2, shade(R, 3)); }
  for (let i = 7; i < w - 6; i += 9 + (seed % 3)) { px.rect(x + i, yW + 6, 3, 3, shade(P.timber, 4)); px.set(x + i, yW + 6, shade(P.timber, 6)); px.rect(x + i, yW + 9, 3, 1, shade(P.timber, 1)); px.rect(x + i + 1, yW + 10, 2, 3, shade(R, 2)); }
  const k = rng.int(0, 3), rx = x + 12 + rng.int(0, Math.max(1, w - 34)), ry = y0 + 14; // somebody uses the roof
  if (k === 0) { px.rect(rx, ry, 14, 9, shade(P.madder, 3)); px.frame(rx, ry, 14, 9, shade(P.weld, 4)); px.rect(rx + 3, ry + 3, 8, 3, shade(P.weld, 3)); } else if (k === 1) for (let q = 0; q < 3; q++) { const qx = rx + q * 7, qy = ry + (q & 1) * 3; px.ellipse(qx + 2, qy, 2.6, 3, (a, b, c) => shade(P.brick, c < -0.2 ? 5 : c > 0.5 ? 2 : 3)); px.set(qx + 2, qy - 3, shade(P.brick, 1)); } else if (k === 2) { px.rect(rx, ry - 6, 1, 14, shade(P.timber, 4)); px.rect(rx + 5, ry - 6, 1, 14, shade(P.timber, 3)); for (let q = 0; q < 4; q++) px.rect(rx, ry - 4 + q * 3, 6, 1, shade(P.timber, 5)); } else for (let q = 0; q < 16; q++) px.set(rx + rng.int(0, 13), ry + rng.int(0, 8), shade(q & 1 ? P.madder : P.weld, 4));
}
export function ivy(px, x, y, w, hgt, rng, R = P.deep) {
  for (let s = 0; s < w / 4; s++) { let cx = x + rng.f() * w, cy = y + hgt; const L = hgt * rng.range(0.4, 1.05);
    for (let k = 0; k < L; k++) { cy -= 1; cx += rng.range(-0.8, 0.8); if (cx < x - 1 || cx > x + w) break; const v = rng.int(1, 5); px.on(cx, cy, shade(R, v)); px.on(cx + 1, cy, shade(R, v - 1)); if (rng.chance(0.55)) { px.on(cx - 1, cy + 1, shade(R, v)); px.on(cx + 2, cy, shade(R, v - 2)); } } }
}
export function lantern(px, x, y, lit = true) { px.rect(x, y - 3, 4, 1, P.iron[2]); px.set(x + 1, y - 2, P.iron[2]); px.rect(x, y - 1, 4, 1, P.iron[3]); px.rect(x, y, 4, 4, lit ? C('#ffd070', A_WINDOW) : P.iron[4]); px.rect(x, y, 1, 4, P.iron[2]); px.rect(x + 3, y, 1, 4, P.iron[1]); px.rect(x, y + 4, 4, 1, P.iron[2]); }
export function hangingSign(px, x, y, icon, col = P.timber) { // bracket + board, icon is an ascii glyph map
  px.rect(x, y, 14, 1, P.iron[2]); px.line(x, y + 4, x + 4, y, P.iron[1]); px.set(x + 3, y + 1, P.iron[3]); px.set(x + 12, y + 1, P.iron[3]);
  px.rect(x + 1, y + 2, 14, 11, shade(col, 4)); px.frame(x + 1, y + 2, 14, 11, shade(col, 1)); px.rect(x + 2, y + 3, 12, 1, shade(col, 5));
  const g = SIGNS[icon]; if (g) g.rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] !== '.') px.set(x + 3 + i, y + 4 + j, g.key[r[i]]); });
}
export const SIGNS = {
  tavern: { rows: ['..aaaaa...', '.awwwwwa..', '.abbbbbaaa', '.abhbbba.a', '.abhbbbaaa', '.abhbbba..', '.abbbbba..', '..aaaaa...'], key: { a: P.ink[1], w: P.snow[6], b: P.weld[3], h: P.weld[5] } },
  smith: { rows: ['..........', 'aaaaaaaaa.', '.abbbbbba.', '...abba...', '...abba...', '..abbbba..', '.aaaaaaaa.'], key: { a: P.ink[1], b: P.iron[4] } },
  baker: { rows: ['..........', '..aaaaaa..', '.abcbcbba.', 'abcbcbcbba', 'abbbbbbbba', '.aaaaaaaa.'], key: { a: P.umber[0], b: P.weld[3], c: P.weld[5] } },
  shop: { rows: ['...aa.....', '..a..a....', '.aaaaaa...', '.abbbbaa..', 'abbccbbba.', 'abbbccbba.', 'abbccbbba.', '.aaaaaaa..'], key: { a: P.ink[1], b: P.umber[4], c: P.gold2[4] } },
  post: { rows: ['..........', 'aaaaaaaaaa', 'abbbbbbbba', 'ababbbbaba', 'abbabbabba', 'abbbccbbba', 'abbbccbbba', 'aaaaaaaaaa'], key: { a: P.ink[1], b: P.plaster[6], c: P.madder[3] } },
  herb: { rows: ['....a.....', '...aba.a..', '.a.abaaba.', 'abaababa..', '.abbabba..', '..abbba...', '...aba....', '...aca....'], key: { a: P.oak[0], b: P.oak[4], c: P.bark[4] } },
  bell: { rows: ['....aa....', '...abca...', '..abbca...', '..abbca...', '.abbbbca..', '.aaaaaaa..', '....ab....'], key: { a: P.bronze[0], b: P.bronze[5], c: P.bronze[7] } },
};
export function grassFoot(px, y, x0, x1, rng, R = P.grass) { // blades that overlap the wall base so buildings sit in the ground
  for (let x = x0; x < x1; x++) if (rng.chance(0.42)) { const n = rng.int(1, 4), v = rng.int(2, 5); for (let k = 0; k < n; k++) px.set(x, y - k, shade(R, v + (k === n - 1 ? 1 : 0))); }
}

// ------------------------------------------------------------------ a whole house from a spec
// Returns { px, ax, ay, foot:[w,h], door:{x,y}, smoke:[], lights:[] }; offsets are relative to the anchor.
export function house(spec) {
  const s = { w: 80, storeys: 1, storeyH: 27, depth: 44, wall: 'plaster', wallR: null, upper: null, frame: 1, frameR: P.timber, roof: 'side', roofMat: 'thatch', roofR: null, doorX: 0.5, doorCol: P.woad, doorStyle: {}, shutters: null, box: null, chim: [0.8], chimMat: 'stone', moss: 0.2, snow: 0, sag: 1, wing: null, porch: false, dormers: 0, sign: null, ivy: 0, seed: 1, lantern: true, sunk: 0, ruin: 0, boarded: false, lattice: false, arch: false, windows: true, gutter: false, hip: 0, grassR: P.grass, ...spec };
  const rng = new Rng(s.seed * 7919 + 13), M = 26, wallH = s.storeys * s.storeyH + 5, roofR = s.roofR || { thatch: P.thatch, tile: P.tile, slate: P.slate, shingle: P.shingle, turf: P.meadow, copper: P.verdi }[s.roofMat];
  const gableRise = s.roof === 'front' ? Math.round(s.w * 0.42) : 0, W = s.w + M * 2, H = wallH + s.depth + gableRise + 50, px = new Px(W, H), x0 = M, base = H - 6, yW = base - wallH;
  const wm = WALLS[s.wall](s.wallR || undefined), um = s.upper ? WALLS[s.upper](s.upperR || undefined) : wm, out = { smoke: [], lights: [], wins: [] };
  const overhang = s.storeys > 1 && s.frame ? 2 : 0;
  const face = (x, w, yTop, storeys, sd) => {
    for (let k = 0; k < storeys; k++) {
      const top = yTop + (storeys - 1 - k) * s.storeyH, o = k > 0 ? overhang : 0, hh = s.storeyH + (k === 0 ? 5 : 0), up = k > 0;
      wallRect(px, x - o, top, w + o * 2, hh, up ? um : wm, sd + k * 31, { eave: k === storeys - 1 ? 6 : 3 });
      if (s.frame && (up || s.wall === 'plaster')) timberFrame(px, x - o, top, w + o * 2, hh - (k === 0 ? 5 : 0), s.frameR, rng, s.frame - 1);
      if (up && o) for (let i = 0; i < w; i += 6) { px.rect(x + i, top + hh, 3, 2, shade(s.frameR, 1)); }
    }
    foundation(px, x - 1, yTop + storeys * s.storeyH, w + 2, 5, sd, s.moss);
  };
  // chimneys behind the ridge
  const putChim = (front) => s.chim.forEach((c, i) => { const o = typeof c === 'object' ? c : { at: c }; if (!!o.front !== front) return; const cx = Math.round(x0 + s.w * o.at) - 5, yb = s.roof === 'front' ? yW - gableRise * (1 - Math.abs(o.at - 0.5) * 2) - s.depth * 0.5 : yW - s.depth + (front ? 18 : 7); const q = chimney(px, cx, Math.round(yb), o.h || 20, s.chimMat, s.seed + i, { w: o.w || 10, pots: o.pots || 1 }); out.smoke.push(q); });
  if (s.roof !== 'front') putChim(false);
  face(x0, s.w, yW, s.storeys, s.seed);
  const wx = s.wing ? (s.wing.side === 'left' ? x0 - 5 : x0 + s.w - s.wing.w + 5) : 0;
  if (s.roof === 'flat') { roofFlat(px, x0 - 1, yW, s.w + 2, s.depth, wm.R || s.wallR || P.sand, s.seed); putChim(true); }
  else if (s.roof === 'side') { roofSlope(px, x0 - 6, yW - s.depth + 4, s.w + 12, s.depth, s.roofMat, roofR, s.seed, { moss: s.moss * 0.8, sag: s.sag, snow: s.snow, hip: s.hip, holes: s.ruin }); putChim(true); }
  else { roofGable(px, x0 - 6, x0 + s.w + 5, yW + 4, yW - gableRise, s.depth, s.roofMat, roofR, s.seed, { moss: s.moss * 0.8, snow: s.snow, wall: um }); putChim(false); putChim(true);
    if (s.w > 50) { window_(px, x0 + (s.w >> 1) - 4, yW - Math.round(gableRise * 0.42), 8, 8, { trim: s.frameR, shutters: null, lattice: s.lattice, arch: true }); out.wins.push([x0 + (s.w >> 1), yW - Math.round(gableRise * 0.42) + 4]); } }
  for (let d = 0; d < s.dormers; d++) { const dw = 20, dx = Math.round(x0 + ((d + 0.5 + (s.wing ? (s.wing.side === 'left' ? 0.5 : -0.5) : 0)) * s.w) / (s.dormers + (s.wing ? 1 : 0)) - dw / 2), dy = yW - Math.round(s.depth * 0.36); wallRect(px, dx + 2, dy, dw - 4, 15, um, s.seed + d, { eave: 3 }); window_(px, dx + 6, dy + 4, 8, 8, { trim: s.frameR, lattice: s.lattice, seed: d }); out.wins.push([dx + 10, dy + 8]); roofGable(px, dx - 1, dx + dw, dy + 3, dy - 8, 13, s.roofMat, roofR, s.seed + d, { snow: s.snow, wall: um, over: 2, moss: s.moss * 0.6 }); }
  if (s.wing) { const w = s.wing, wy = base - wallH + 3, bh = w.rise || Math.round(w.w * 0.45); face(wx, w.w, wy, s.storeys, s.seed + 50); grassFoot(px, base + 3, wx - 2, wx + w.w + 2, rng, s.grassR); roofGable(px, wx - 5, wx + w.w + 4, wy + 4, wy - bh, Math.round(s.depth * 0.8), s.roofMat, roofR, s.seed + 3, { moss: s.moss * 0.7, snow: s.snow, wall: um }); window_(px, wx + (w.w >> 1) - 4, wy - Math.round(bh * 0.36), 8, 7, { trim: s.frameR, arch: true, lattice: s.lattice }); out.wins.push([wx + (w.w >> 1), wy - 6]); }
  // openings
  const dw = s.doorStyle.w || 12, dh = s.doorStyle.h || 20, dx = Math.round(x0 + s.w * s.doorX - dw / 2), dy = base - dh - 2 + s.sunk;
  const wy0 = base - 5 - s.storeyH + 9, spans = [];
  const sm = s.shutters ? 7 : 3, okX = (x, w, k) => (k > 0 || x + w + sm < dx - 1 || x - sm > dx + dw + (s.lantern ? 8 : 1)) && (!s.wing || (x + w + sm < wx - 1 || x - sm > wx + s.wing.w + 1 || s._inWing));
  const winRow = (xa, w, k, n) => { for (let i = 0; i < n; i++) { const ww = 9, x = Math.round(xa + ((i + 0.5) * w) / n - ww / 2); if (!okX(x, ww, k)) continue; const y = wy0 - k * s.storeyH; window_(px, x, y, ww, 11, { trim: s.frameR, shutters: s.shutters, box: s.box && (i + k) % 2 === 0 ? s.box : null, lattice: s.lattice, arch: s.arch, broken: s.ruin > 0, boarded: s.boarded && (i + k) % 2 === 1, seed: s.seed + i * 3 + k }); out.wins.push([x + 4, y + 6]); spans.push([x - 6, x + ww + 6, k]); } };
  if (s.windows) for (let k = 0; k < s.storeys; k++) { winRow(x0, s.w, k, s.winN || Math.max(2, Math.round(s.w / 30))); if (s.wing) { s._inWing = true; const sv = dx; winRow(wx, s.wing.w, k, Math.max(1, Math.round(s.wing.w / 34))); s._inWing = false; } }
  if (s.porch) { const pw = dw + 20, pxx = dx - 10; roofGable(px, pxx - 2, pxx + pw + 1, dy - 2, dy - 13, 12, s.roofMat, roofR, s.seed + 9, { wall: um, over: 2, snow: s.snow, moss: s.moss }); beam(px, pxx, dy, pxx, base - 1, s.frameR); beam(px, pxx + pw - 3, dy, pxx + pw - 3, base - 1, s.frameR); }
  door_(px, dx, dy, dw, dh - s.sunk, { col: s.doorCol, frame: s.frameR, ...s.doorStyle });
  if (s.ivy) ivy(px, s.ivy < 0 ? x0 + s.w * 0.62 : x0, yW - 4, s.w * 0.36, wallH + 2, rng);
  if (s.gutter) { px.rect(x0 - 5, yW + 4, s.w + 10, 2, P.iron[3]); px.rect(x0 - 5, yW + 5, s.w + 10, 1, P.iron[1]); px.rect(x0 + s.w - 3, yW + 5, 2, wallH - 6, P.iron[2]); }
  if (s.lantern) { const lx = dx + dw + (s.porch ? 2 : 3); lantern(px, lx, dy + 4); out.lights.push([lx + 2, dy + 6, 46]); }
  if (s.sign) { const sx = dx - 22; hangingSign(px, sx, dy - 5, s.sign); }
  grassFoot(px, base, x0 - 2, x0 + s.w + 2, rng, s.grassR); for (let i = -3; i < dw + 3; i++) for (let k = 0; k < 4; k++) if (px.get(dx + i, base - k) && k < 1) px.set(dx + i, base - k, shade(P.stone, 3));
  px.outline(INK, 0.8);
  const ax = Math.round(x0 + s.w / 2), ay = base, rel = (q) => [q[0] - ax, q[1] - ay, q[2]];
  return { px, ax, ay, sway: 0, foot: [s.w + 2, Math.round(s.depth * 0.72 + 10)], door: { x: dx + dw / 2 - ax, y: 0, w: dw }, smoke: out.smoke.map((q) => [q.x - ax, q.y - ay]), lights: out.lights.map(rel), wins: out.wins.map(rel), height: wallH + s.depth };
}
