// The name of the place, cut in the manner of an engraved bill-head and then left out until it started to go under.
import * as S from './skin.js';
import { hash2f } from '../core/rng.js';
import { gnoise, fbm } from '../core/noise.js';
const { P, Px, INK, mix } = S;

// letters as solid shapes in a box one unit tall: x runs 0..width, y runs 0 (cap line)..1 (baseline)
const T = 0.27, t = 0.105, SF = 0.115; // thick stroke, thin stroke, serif depth
const box = (x0, y0, x1, y1) => (x, y) => x >= x0 && x < x1 && y >= y0 && y < y1, any = (...f) => (x, y) => f.some((q) => q(x, y));
const ell = (cx, cy, rx, ry, k = 2) => (x, y) => Math.abs((x - cx) / rx) ** k + Math.abs((y - cy) / ry) ** k <= 1, not = (a, b) => (x, y) => a(x, y) && !b(x, y);
const slant = (xa, xb, w, y0 = 0, y1 = 1) => (x, y) => { if (y < y0 || y >= y1) return false; const q = xa + (xb - xa) * ((y - y0) / (y1 - y0)); return x >= q && x < q + w; };
const foot = (cx, w, y, up) => (x, yy) => { const d = up ? yy - y : y - yy; if (d < 0) return false; const h = Math.abs(x - cx); return d < SF * 0.72 ? h <= w / 2 : d < SF * 1.7 ? h <= w / 2 - (w / 2 - T / 2) * Math.min(1, ((d - SF * 0.72) / (SF * 0.98)) ** 0.5 + 0.45) : false; }; // bracketed slab serif
const stem = (x) => any(box(x, 0, x + T, 1), foot(x + T / 2, T + 0.2, 0, true), foot(x + T / 2, T + 0.2, 1, false));
const arm = (x0, x1, y, dir, drop) => any(box(x0, dir > 0 ? y : y - t, x1, dir > 0 ? y + t : y), (x, yy) => { const d = (yy - y) * dir; return x > x1 - 0.1 - Math.max(0, 0.13 * (1 - d / drop)) && x < x1 && d >= 0 && d < drop; }); // an arm with a beak on it
const GL = {
  L: { w: 0.74, f: any(stem(0.1), arm(0.2, 0.74, 1, -1, 0.36)) },
  O: { w: 0.88, f: not(ell(0.44, 0.5, 0.44, 0.525), ell(0.44, 0.5, 0.17, 0.41)) },
  W: { w: 1.24, f: any(slant(0.1, 0.33, T * 0.98), slant(0.62, 0.38, t * 1.15), slant(0.5, 0.75, T * 0.98), slant(1.06, 0.83, t * 1.15), foot(0.235, 0.42, 0, true), foot(0.66, 0.4, 0, true), foot(1.09, 0.3, 0, true)) },
  B: { w: 0.84, f: any(stem(0.1), not(any(ell(0.42, 0.255, 0.35, 0.262, 2.4), box(0.2, 0, 0.42, 0.52)), any(ell(0.4, 0.262, 0.125, 0.155), box(0.36, 0.108, 0.41, 0.416))), not(any(ell(0.44, 0.735, 0.4, 0.27, 2.4), box(0.2, 0.46, 0.44, 1)), any(ell(0.42, 0.732, 0.135, 0.162), box(0.36, 0.57, 0.43, 0.894)))) },
  E: { w: 0.8, f: any(stem(0.1), arm(0.2, 0.77, 0, 1, 0.31), arm(0.2, 0.8, 1, -1, 0.36), box(0.3, 0.44, 0.56, 0.44 + t), box(0.49, 0.33, 0.58, 0.44 + 0.21)) },
};
function letter(ch, H, k) {
  const g = GL[ch], W = Math.ceil(g.w * H * 0.94) + 1, M = 3, p = new Px(W + M * 2 + 3, H + M * 2 + 3), on = (x, y) => { if (x < -1 || y < 0 || y >= H) return false; const wob = gnoise(x * 0.09, y * 0.09, k * 7 + 3) * 0.012; return g.f((x + 0.5) / (H * 0.94) + wob, (y + 0.5) / H); }, D = new Map(), key = (x, y) => y * 512 + x;
  for (let y = -1; y <= H; y++) for (let x = -1; x <= W; x++) if (on(x, y)) { let d = 9; for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) if (!on(x + i, y + j)) d = Math.min(d, Math.max(Math.abs(i), Math.abs(j), (Math.abs(i) + Math.abs(j)) * 0.72)); D.set(key(x, y), d); }
  const at = (x, y) => D.get(key(x, y)) || 0, put = (x, y, c) => p.set(x + M, y + M, c), F = [P.weld[1], P.weld[3], P.wheat[4], P.wheat[5], P.plaster[5], P.plaster[6]];
  for (let e = 3; e > 0; e--) for (const q of D.keys()) put((q % 512) + e, Math.floor(q / 512) + e, e === 3 ? INK : P.madder[e === 1 ? 2 : 1]); // cut from board, painted red at the edge
  for (const [q, d] of D) { const x = q % 512, y = Math.floor(q / 512); let c; const lit = !at(x - 1, y) || !at(x, y - 1), dk = !at(x + 1, y) || !at(x, y + 1);
    if (d <= 1.01) c = INK; else if (d <= 2.05) { const L = at(x - 2, y) === 0 || at(x, y - 2) === 0; c = L ? F[5] : F[1]; } else { c = y < H * 0.34 ? F[4] : y < H * 0.68 ? F[4] : F[3]; let r = 0; while (r < 7 && at(x + r, y)) r++; if (r < 6 && r > 1 && (y & 1) && d > 2) c = F[2]; if (r < 4 && y & 1) c = F[1]; if (y > H * 0.7 && (y & 1) && r < 9) c = F[2]; }
    put(x, y, lit && dk && d <= 1 ? INK : c); }
  return p;
}
// a bell a little over a third as tall as the letters, whole
function bell(H) {
  const h = Math.round(H * 0.96), w = Math.round(h * 0.86), p = new Px(w + 4, h + 5), cx = (w + 3) / 2, R = P.verdi, B = P.bronze;
  const half = (v) => (v < 0.1 ? 0.1 + v * 1.6 : v < 0.2 ? 0.27 + (v - 0.1) * 1.3 : v < 0.72 ? 0.4 + (v - 0.2) * 0.16 : v < 0.93 ? 0.483 + ((v - 0.72) / 0.21) ** 1.7 * 0.36 : 0.86) * 0.58;
  for (let y = 0; y < h; y++) { const v = y / h; if (v < 0.13) continue; const r = half((v - 0.13) / 0.87) * w; for (let x = Math.ceil(cx - r); x <= cx + r; x++) { const u = (x - cx) / r, n = fbm(x * 0.16, y * 0.13, 4, 2); let i = u < -0.72 ? 3 : u < -0.3 ? 5 : u < 0.1 ? 4 : u < 0.55 ? 3 : u < 0.82 ? 2 : 1; if (u > -0.62 && u < -0.42) i = 6; p.set(x, y, n > 0.02 ? R[Math.max(1, i - 1)] : B[Math.min(6, i)]); } }
  for (const [v, c] of [[0.27, 2], [0.31, 5], [0.72, 2], [0.75, 5], [0.79, 2], [0.93, 1]]) { const y = Math.round(h * v), r = half((v - 0.13) / 0.87) * w; for (let x = Math.ceil(cx - r); x <= cx + r; x++) p.set(x, y, mix(p.get(x, y) || B[c], B[(x - cx) / r > 0.4 ? Math.max(0, c - 2) : c], 0.7)); }
  p.ellipse(cx, h * 0.09, w * 0.13, h * 0.085, B[4]); p.ellipse(cx, h * 0.1, w * 0.055, h * 0.04, 0); p.rect(Math.round(cx - w * 0.09), Math.round(h * 0.13), Math.round(w * 0.18), 2, B[5]); p.ellipse(cx, h + 1, 3, 2.5, B[2]); p.outline(INK, 0.95); return p;
}
export function logo(W) { // -> { cv, w, h, ground, bx, dots, lamps, pipe } painted once per size
  const big = W >= 420, H = W >= 420 ? 50 : W >= 300 ? 36 : Math.max(24, Math.round(W / 8.4)), gap = big ? 3 : 1, gl = [...'LOW'].map((c, i) => letter(c, H, i)), gr = [...'BELL'].map((c, i) => letter(c, H, i + 3)), B = bell(big ? H + 2 : H), sum = (L) => L.reduce((a, g) => a + g.w - 7 + gap, 0), bw = B.w + (big ? 6 : 2), wide = sum(gl) + sum(gr) + bw, M = big ? 34 : 6, w = wide + M * 2, D = big ? 52 : 34, top = 6, gy = top + H + (big ? 3 : 2), h = gy + D + 4, p = new Px(w, h);
  const ground = (x) => gy + Math.round(gnoise(x * 0.035, 2, 11) * 3 + gnoise(x * 0.16, 5, 11) * 1.4), depth = (x) => { const u = Math.abs(x - w / 2) / (w / 2); return Math.max(0, (1 - u ** 4.2) * D * (0.86 + gnoise(x * 0.05, 9, 3) * 0.2)); }, sink = [1, 4, 0, 3, 1, 5, 2];
  let x = M; const put = (g, i) => { p.blit(g, x - 3, top - 3 + Math.round(sink[i] * (big ? 1 : 0.6))); x += g.w - 7 + gap; }; gl.forEach((g, i) => put(g, i)); const bx = x + (big ? 2 : 0), by = gy - Math.round(B.h * 0.5); x += bw - gap; gr.forEach((g, i) => put(g, i + 3));
  // the section through the ground
  const E = [P.soil[1], P.umber[1], P.soil[0], mix(P.umber[0], P.woad[0], 0.35), P.ink[1]];
  for (let a = 0; a < w; a++) { const g = ground(a), d = depth(a); for (let y = g; y < h; y++) { const k = y - g, q = k / Math.max(1, d); if (q > 1) { p.set(a, y, 0); continue; } if (q > 0.8 && ((a * 3 + y * 5) % 7) / 7 < (q - 0.8) / 0.2) { p.set(a, y, 0); continue; } const band = k + gnoise(a * 0.05, k * 0.1, 21) * 4; let c = band < 5 ? E[0] : band < 15 ? E[1] : band < 27 ? E[2] : band < 40 ? E[3] : E[4]; if (hash2f(a >> 1, y, 5) > 0.965) c = P.soil[3]; if (Math.abs((band % 10) - 9.5) < 0.55 && (a + k) % 9 < 6) c = mix(c, P.soil[3], 0.45); p.set(a, y, c); } }
  // roofs that were here first
  const lamps = [], plots = [], homes = big ? [[0.13, 15, 15, 0], [0.235, 25, 12, 1], [0.335, 14, 17, 2], [0.655, 24, 14, 1], [0.755, 13, 13, 0], [0.855, 19, 16, 2]] : [[0.13, 8, 9, 0], [0.27, 14, 10, 1], [0.7, 13, 10, 2], [0.84, 7, 9, 0]];
  for (const [f, dy, hw, k] of homes) { const cx = Math.round(w * f), y = ground(cx) + Math.min(dy, Math.round(depth(cx) * 0.8) - (big ? 15 : 11)), hh = big ? 8 : 6, rh = big ? 6 : 4, wall = P.plaster[1], wd = P.plaster[0]; plots.push([cx - 3, y - 4, cx + hw + 3, y + rh + hh + 2]); for (let j = 0; j < hh; j++) for (let i = 0; i < hw; i++) p.on(cx + i, y + rh + j, i > hw - 4 ? wd : j % 4 === 3 ? wd : wall); for (let j = 0; j < rh; j++) for (let i = -1 + (rh - 1 - j) * 0.7; i < hw + 1 - (rh - 1 - j) * 0.7; i++) p.on(Math.round(cx + i), y + j, j === 0 ? P.slate[4] : (Math.round(i) + j) % 3 ? P.slate[2] : P.slate[1]); if (k !== 1) { p.rect(cx + 2, y - 3, 2, 4, P.brick[2]); } const wx = cx + (k === 2 ? hw - 6 : 3), wy = y + rh + 2; p.rect(wx, wy, 2, 3, P.glow[3]); lamps.push([wx, wy, k]); if (hw > 14) { p.rect(cx + hw - 6, wy, 2, 3, P.glow[2]); lamps.push([cx + hw - 6, wy, k + 1]); } }
  for (let y = by; y < by + B.h; y++) for (let a = 0; a < B.w; a++) { const c = B.get(a, y - by); if (!c) continue; const g = ground(bx + a), u = y > g + 1; p.set(bx + a, y, u ? mix(c, P.umber[0], 0.34) : c); } // the bell goes down through it
  for (let a = 0; a < w; a++) { const g = ground(a); if (depth(a) < 2) continue; p.set(a, g, P.grass[3]); p.set(a, g + 1, P.grass[1]); p.set(a, g + 2, (a * 7) % 3 ? P.grass[0] : P.soil[2]); const q = hash2f(a, 3, 8), n = q > 0.93 ? 5 : q > 0.76 ? 3 : q > 0.4 ? 2 : 1; for (let j = 1; j <= n; j++) p.set(a + (j > 2 ? (q * 50 & 1 ? 1 : -1) : 0), g - j, P.grass[Math.min(6, 2 + j)]); if (q > 0.985) { p.set(a, g - 6, P.madder[4]); p.set(a - 1, g - 6, P.madder[3]); } else if (q > 0.965) { p.set(a, g - 5, P.plaster[6]); } }
  // one chimney, still in use
  const cx = Math.round(w * (big ? 0.93 : 0.955)), cg = ground(cx); p.rect(cx - 3, cg - 9, 7, 11, INK); p.rect(cx - 2, cg - 8, 5, 10, P.brick[3]); for (let j = 0; j < 9; j += 2) for (let i = 0; i < 5; i++) if ((i + j) % 4) p.on(cx - 2 + i, cg - 7 + j, P.brick[2]); p.rect(cx - 1, cg - 8, 1, 9, P.brick[4]); p.rect(cx - 4, cg - 11, 9, 3, INK); p.rect(cx - 3, cg - 10, 7, 1, P.brick[5]); p.set(cx + 5, cg - 2, P.grass[4]); p.set(cx - 5, cg - 1, P.grass[4]); p.set(cx - 5, cg - 2, P.grass[5]);
  const c0 = bx + B.w / 2, r0 = B.w * 0.62, dots = []; for (let r = 0; r < 5; r++) { const L = [], R = r0 + 5 + r * (big ? 9 : 6); for (let a = 0.12; a < Math.PI - 0.1; a += 4.2 / R) { const X = Math.round(c0 + Math.cos(a) * R), Y = Math.round(gy + 6 + Math.sin(a) * R * 0.8); if (Y > ground(X) + 3 && Y - ground(X) < depth(X) * 0.93 && !plots.some((q) => X > q[0] && Y > q[1] && X < q[2] && Y < q[3])) L.push([X, Y]); } dots.push(L); }
  return { cv: S.toCanvas(p), w, h, ground: gy, dots, lamps, pipe: [cx, cg - 12] };
}
export function drawLogo(ctx, L, x, y, time) {
  S.img(ctx, L.cv, x, y); const beat = time % 5.2; L.dots.forEach((D, r) => { const a = beat - r * 0.32, v = a > 0 && a < 1.5 ? 1 - a / 1.5 : 0, c = v > 0.66 ? P.gold2[5] : v > 0.33 ? P.gold2[3] : v > 0 ? P.weld[1] : P.umber[2]; for (const [X, Y] of D) S.rect(ctx, x + X, y + Y, 1, 1, c); });
  for (const [X, Y, k] of L.lamps) { if (Math.sin(time * 0.31 + k * 2.1 + X) > 0.93) { S.rect(ctx, x + X, y + Y, 2, 3, P.umber[1]); continue; } if (Math.sin(time * 9 + X * 3) > 0.8) S.rect(ctx, x + X, y + Y, 2, 1, P.glow[4]); }
  for (let i = 0; i < 6; i++) { const u = (time * 0.24 + i / 6) % 1, X = L.pipe[0] + Math.round(Math.sin(u * 5 + time * 0.5) * 2.4 * u + u * 9), Y = L.pipe[1] - Math.round(u * 24), s = u < 0.25 ? 1 : u < 0.8 ? 2 : 1; ctx.globalAlpha = Math.ceil((1 - u) * 4) / 6; S.rect(ctx, x + X, y + Y, s + 1, s, P.slate[6]); } ctx.globalAlpha = 1;
}
