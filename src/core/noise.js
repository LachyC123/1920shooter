import { hash2 } from './rng.js';
const INV = 1 / 4294967296;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// Value noise, 0..1, quintic interpolation.
export function vnoise(x, y, s) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const fx = x - xi, fy = y - yi;
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const a = hash2(xi, yi, s) * INV, b = hash2(xi + 1, yi, s) * INV;
  const c = hash2(xi, yi + 1, s) * INV, d = hash2(xi + 1, yi + 1, s) * INV;
  return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
}
// Gradient noise, about -1..1. Less blobby than value noise; used for terrain.
const G = [1, 0, 0.7071, 0.7071, 0, 1, -0.7071, 0.7071, -1, 0, -0.7071, -0.7071, 0, -1, 0.7071, -0.7071];
export function gnoise(x, y, s) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const fx = x - xi, fy = y - yi;
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  let h = (hash2(xi, yi, s) & 7) << 1; const a = G[h] * fx + G[h + 1] * fy;
  h = (hash2(xi + 1, yi, s) & 7) << 1; const b = G[h] * (fx - 1) + G[h + 1] * fy;
  h = (hash2(xi, yi + 1, s) & 7) << 1; const c = G[h] * fx + G[h + 1] * (fy - 1);
  h = (hash2(xi + 1, yi + 1, s) & 7) << 1; const d = G[h] * (fx - 1) + G[h + 1] * (fy - 1);
  return ((a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v) * 1.5;
}
export function fbm(x, y, s, oct = 4, gain = 0.5, lac = 2.03) {
  let a = 1, t = 0, n = 0;
  for (let i = 0; i < oct; i++) { t += a * gnoise(x, y, s + i * 101); n += a; a *= gain; x *= lac; y *= lac; }
  return t / n;
}
export function ridged(x, y, s, oct = 4) {
  let a = 1, t = 0, n = 0;
  for (let i = 0; i < oct; i++) { t += a * (1 - Math.abs(gnoise(x, y, s + i * 77)) * 1.6); n += a; a *= 0.5; x *= 2.07; y *= 2.07; }
  return t / n;
}

// Squared distance from point to segment, with parametric position returned through `out.t`.
export const segOut = { t: 0 };
export function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy;
  let t = l ? ((px - ax) * dx + (py - ay) * dy) / l : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t; segOut.t = t;
  const ex = px - ax - dx * t, ey = py - ay - dy * t;
  return Math.sqrt(ex * ex + ey * ey);
}
export function pointInPoly(x, y, P) {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const a = P[i], b = P[j];
    if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}
// Signed distance to polygon (negative inside).
export function polySdf(x, y, P) {
  let d = 1e9;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) d = Math.min(d, segDist(x, y, P[j][0], P[j][1], P[i][0], P[i][1]));
  return pointInPoly(x, y, P) ? -d : d;
}
// Catmull-Rom smoothing of an authored polyline, so hand-placed control points read as natural curves.
export function smoothLine(pts, step = 3) {
  if (pts.length < 3) return pts.map((p) => p.slice());
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    const n = Math.max(1, Math.round(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t, q = [];
      for (let c = 0; c < p1.length; c++) {
        const a = p0[c] ?? p1[c], b = p1[c], d = p2[c] ?? b, e = p3[c] ?? d;
        q.push(0.5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t2 + (3 * b - a - 3 * d + e) * t3));
      }
      out.push(q);
    }
  }
  out.push(pts[pts.length - 1].slice());
  return out;
}
