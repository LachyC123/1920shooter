import { Px, C, mix, shade, shadeF } from './px.js';
import { P, INK } from './palettes.js';
import { Rng } from '../core/rng.js';
import { vnoise } from '../core/noise.js';

const LX = -0.52, LY = -0.68, LZ = 0.52; // key light: upper left, toward viewer

// Leaf stamps: 1 = body, 2 = lit pixel, 3 = shaded pixel under the leaf
const LEAVES = [
  ['.22.', '1112', '.31'], ['.12', '1111', '.33.'], ['22.', '.111', '..3'], ['.2.', '112', '.13'], ['.221', '1113', '.3..'], ['12.', '.113'],
];
const NEEDLES = [['1.', '.12', '..3'], ['.2', '11', '3.'], ['2..', '.11'], ['.12', '1.3']];

// Paint a crown of foliage from ellipsoid clusters. Leaves are stamped from shadow to light so
// highlights overlap shadows, the way a painter builds a canopy, rather than per-pixel noise.
export function foliage(px, blobs, rmp, rng, o = {}) {
  const { density = 1, stamps = LEAVES, ragged = 2.2, bias = 0, gaps = 0.0, contrast = 1 } = o;
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const b of blobs) { b.ry ??= b.r * 0.86; x0 = Math.min(x0, b.x - b.r); x1 = Math.max(x1, b.x + b.r); y0 = Math.min(y0, b.y - b.ry); y1 = Math.max(y1, b.y + b.ry); }
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rw = (x1 - x0) / 2 || 1, rh = (y1 - y0) / 2 || 1, s = rng.u32();
  const evalAt = (x, y) => {
    let bz = -1, v = 0;
    for (const b of blobs) {
      const nx = (x - b.x) / b.r, ny = (y - b.y) / b.ry, d = nx * nx + ny * ny;
      if (d > 1) continue;
      const z = Math.sqrt(1 - d), zz = z * b.r + (b.z || 0);
      if (zz > bz) { bz = zz; v = nx * LX + ny * LY + z * LZ; }
    }
    if (bz < 0) return null;
    const g = ((x - cx) / rw) * -0.3 + ((y - cy) / rh) * -0.52; // whole-crown light
    return (v * 0.62 + g * 0.55) * contrast + 0.34 + bias;
  };
  // Solid underlayer so there are no accidental holes, with ragged silhouettes
  for (let y = Math.floor(y0 - 2); y <= y1 + 2; y++) for (let x = Math.floor(x0 - 2); x <= x1 + 2; x++) {
    const j = (vnoise(x * 0.42, y * 0.42, s) - 0.5) * ragged * 2;
    const v = evalAt(x + j, y + j * 0.7);
    if (v === null) continue;
    if (gaps && vnoise(x * 0.23, y * 0.23, s + 9) < gaps && v < 0.5) continue;
    px.set(x, y, shadeF(rmp, Math.max(0, Math.min(0.52, v * 0.62))));
  }
  const pts = [], step = 2.6 / Math.sqrt(density);
  for (let y = y0; y <= y1; y += step) for (let x = x0; x <= x1; x += step) {
    const px_ = x + rng.range(-1.4, 1.4), py_ = y + rng.range(-1.4, 1.4), v = evalAt(px_, py_);
    if (v !== null) pts.push([px_, py_, v + rng.range(-0.09, 0.09)]);
  }
  pts.sort((a, b) => a[2] - b[2]);
  const n = rmp.length;
  for (const [x, y, v] of pts) {
    if (gaps && !px.get(x | 0, y | 0)) continue;
    const i = Math.max(0, Math.min(n - 1, Math.floor(v * n))), st = rng.pick(stamps);
    for (let j = 0; j < st.length; j++) for (let k = 0; k < st[j].length; k++) {
      const ch = st[j][k]; if (ch === '.') continue;
      px.set(x + k - 1, y + j - 1, shade(rmp, ch === '2' ? i + 1 : ch === '3' ? i - 2 : i));
    }
  }
}

// Tapered trunk with bark striations, lit from the left, flaring into roots.
export function trunk(px, x, yTop, yBase, wTop, wBase, rmp, rng, o = {}) {
  const { lean = 0, roots = 3, moss = 0, texture = 1 } = o, h = yBase - yTop;
  for (let y = yTop; y <= yBase; y++) {
    const t = (y - yTop) / h, flare = Math.pow(Math.max(0, t - 0.72) / 0.28, 2) * roots;
    const w = wTop + (wBase - wTop) * t + flare * 2, cx = x + lean * (1 - t) * h * 0.2 + Math.sin(y * 0.21 + x) * 0.4;
    const l = Math.round(cx - w / 2), r = Math.round(cx + w / 2);
    for (let i = l; i < r; i++) {
      const u = (i - l) / Math.max(1, r - l - 1);
      let v = 0.72 - u * 0.62 + (u < 0.12 ? -0.16 : 0);
      if (texture) { const k = vnoise(i * 0.9, y * 0.16, 77); v += k > 0.66 ? -0.2 : k < 0.3 ? 0.12 : 0; }
      if (yTop + 8 > y) v -= (yTop + 8 - y) * 0.045; // crown shade
      let c = shadeF(rmp, Math.max(0, Math.min(0.95, v)));
      if (moss && u < 0.6 && vnoise(i * 0.3, y * 0.2, 31) < moss * (0.4 + t * 0.6)) c = shadeF(P.moss, Math.max(0.1, v));
      px.set(i, y, c);
    }
  }
  // root toes
  for (let k = 0; k < roots; k++) {
    const dir = k % 2 ? 1 : -1, len = rng.int(2, 3 + roots), sx = x + dir * (wBase / 2 + roots * 0.8);
    for (let i = 0; i < len; i++) { px.set(sx + dir * i, yBase + (i > len / 2 ? 1 : 0), shade(rmp, dir < 0 ? 3 : 1)); px.set(sx + dir * i, yBase + 1 + (i > len / 2 ? 1 : 0), shade(rmp, 0)); }
  }
}
export function branch(px, x, y, ang, len, w, rmp, rng, depth = 0, out = []) {
  let a = ang, cx = x, cy = y;
  for (let i = 0; i < len; i++) {
    const t = i / len, ww = Math.max(1, Math.round(w * (1 - t * 0.65)));
    for (let k = 0; k < ww; k++) px.set(cx + k - ww / 2, cy, shade(rmp, k === 0 ? 4 : k === ww - 1 ? 1 : 3));
    if (ww > 1) px.set(cx, cy + 1, shade(rmp, 1));
    a += rng.range(-0.16, 0.16); cx += Math.cos(a); cy += Math.sin(a);
    if (depth < 2 && i > len * 0.3 && rng.chance(0.13)) branch(px, cx, cy, a + (rng.chance(0.5) ? 1 : -1) * rng.range(0.5, 1), len * rng.range(0.35, 0.55), w * 0.6, rmp, rng, depth + 1, out);
  }
  out.push([cx, cy]); return out;
}

const finish = (px, ink = 0.74) => px.outline(INK, ink);
const S = (px, ax, ay, o = {}) => ({ px, ax, ay, sway: 1, ...o });

// ---- Species. Every generator returns {px, ax, ay, sway, foot:[w,h]} with (ax, ay) the ground anchor.
export function broadleaf(seed, o = {}) {
  const { size = 1, leaf = P.oak, bark = P.bark, moss = 0, fruit = null, tall = 1, spread = 1, snow = false, thin = 0 } = o;
  const rng = new Rng(seed), W = Math.round(64 * size * spread + 14), H = Math.round(78 * size * tall + 12), px = new Px(W, H);
  const cx = W / 2, base = H - 5, th = 26 * size * tall, cw = 27 * size * spread, ch = 22 * size, cy = base - th - ch * 0.72, blobs = [];
  trunk(px, cx, Math.round(base - th - ch * 0.5), base, 5 * size, 7 * size, bark, rng, { lean: rng.range(-0.3, 0.3), roots: Math.round(2 + size * 2), moss });
  if (size > 0.7) for (const d of [-1, 1]) branch(px, cx, base - th * 0.8, -Math.PI / 2 + d * rng.range(0.6, 0.9), 14 * size, 3 * size, bark, rng, 1);
  const n = Math.round(7 + size * 5);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rng.range(-0.3, 0.3), rr = rng.range(0.52, 0.74), r = rng.range(8, 12) * size;
    blobs.push({ x: cx + Math.cos(a) * cw * rr, y: cy + Math.sin(a) * ch * rr, r, z: Math.sin(a) * 7 * size });
  }
  blobs.push({ x: cx - 4 * size, y: cy - 7 * size, r: 15 * size, z: 3 }, { x: cx + 6 * size, y: cy + 1, r: 14 * size, z: 1 }, { x: cx - 8 * size, y: cy + 4 * size, r: 11 * size, z: 5 });
  foliage(px, blobs, leaf, rng, { gaps: thin });
  if (fruit) for (let i = 0; i < 11 * size + 4; i++) {
    const x = Math.round(cx + rng.gauss() * cw * 1.1), y = Math.round(cy + rng.gauss() * ch * 1.1 + 3);
    if (px.get(x, y) && px.get(x + 2, y + 2) && px.get(x, y - 1)) { px.rect(x, y, 2, 2, fruit[2]); px.set(x, y, fruit[4]); px.set(x + 1, y + 1, fruit[1]); px.set(x, y + 2, leaf[0]); px.set(x + 1, y + 2, leaf[0]); }
  }
  if (snow) capSnow(px, rng, 3);
  finish(px);
  return S(px, Math.round(cx), base, { foot: [Math.max(8, 9 * size), 6], canopy: true });
}
export function capSnow(px, rng, depth = 3) {
  const s = rng.u32();
  for (let x = 0; x < px.w; x++) {
    let run = 0, empty = 4;
    for (let y = 0; y < px.h; y++) {
      const c = px.get(x, y);
      if (!c) { empty++; run = 0; continue; }
      if (empty >= 3) run = depth + Math.floor(vnoise(x * 0.35, y * 0.2, s) * 3);
      empty = 0;
      if (run > 0) { px.set(x, y, shade(P.snow, run > 2 ? 6 : run > 1 ? 5 : 3)); run--; }
      else if (vnoise(x * 0.4, y * 0.5, s + 3) > 0.7) px.set(x, y, shade(P.snow, 3 + (y & 1)));
    }
  }
}
export function conifer(seed, o = {}) {
  const { size = 1, leaf = P.pine, snow = false, bark = P.bark, narrow = 1, tiers = 6 } = o, rng = new Rng(seed);
  const W = Math.round(46 * size * narrow + 10), H = Math.round(92 * size + 8), px = new Px(W, H), cx = Math.floor(W / 2), base = H - 5;
  trunk(px, cx, base - 20 * size, base, 4 * size, 6 * size, bark, rng, { roots: 2 });
  const top = 4, bot = base - 9 * size, n = Math.round(tiers + size * 2);
  for (let t = n - 1; t >= 0; t--) { // bottom tier first, so upper tiers overlap
    const f = t / (n - 1), yT = top + (bot - top) * f * 0.82, tierH = (bot - top) / n * 1.9, hw = (3 + (W / 2 - 7) * Math.pow(f, 0.82)) * rng.range(0.9, 1.06);
    const teeth = Math.max(3, Math.round(hw / 2.6)), off = rng.f();
    for (let y = 0; y < tierH; y++) {
      const g = y / tierH, w = hw * Math.pow(g, 0.75) + 1;
      for (let x = -Math.ceil(w); x <= w; x++) {
        const u = x / (hw + 0.01), tooth = Math.abs((((u * teeth + off) % 1) + 1) % 1 - 0.5) * 2; // sawtooth skirt
        if (g > 0.72 + tooth * 0.3 - Math.abs(u) * 0.12) continue;
        const curl = Math.round(Math.abs(u) * Math.abs(u) * 3 * size); // boughs droop at the tip
        let v = 0.56 - u * 0.34 - g * 0.3 + (1 - tooth) * 0.16;
        if (g > 0.62) v -= 0.14; if (g < 0.2) v -= 0.12 * (1 - f * 0.4);
        v += (vnoise((cx + x) * 0.6, (yT + y) * 0.5, seed) - 0.5) * 0.28;
        px.set(cx + x, yT + y + curl, shadeF(leaf, Math.max(0, Math.min(0.99, v))));
        if (snow && g < 0.45 + 0.16 * tooth && u < 0.62) px.set(cx + x, yT + y + curl, shade(P.snow, g < 0.12 ? 3 : u < -0.1 ? 6 : u < 0.3 ? 5 : 4));
      }
    }
  }
  px.set(cx, top - 1, shade(leaf, 4)); px.set(cx, top, shade(leaf, 4));
  finish(px);
  return S(px, cx, base, { foot: [8, 6], canopy: true });
}
export function birch(seed, o = {}) {
  const { leaf = P.birch, size = 1 } = o, rng = new Rng(seed), W = Math.round(48 * size + 8), H = Math.round(84 * size + 8), px = new Px(W, H), cx = W / 2, base = H - 4;
  const lean = rng.range(-0.5, 0.5);
  for (let y = Math.round(18 * size); y <= base; y++) {
    const t = y / base, w = 2 + t * 2.6 * size + (y > base - 4 ? (y - base + 4) * 0.6 : 0), xx = cx + lean * (1 - t) * 9;
    for (let i = Math.round(xx - w / 2), l = i; i < xx + w / 2; i++) px.set(i, y, shade(P.birchbark, i === l ? 5 : i >= xx + w / 2 - 1 ? 1 : 4 - ((y * 7 + i) % 5 === 0 ? 1 : 0)));
    if (hashBit(y, seed) < 0.2) px.rect(xx - w / 2 + 1, y, Math.max(1, w * 0.5), 1, P.birchbark[0]);
  }
  for (let i = 0; i < 4; i++) branch(px, cx + lean * 5, H * (0.28 + i * 0.09), -Math.PI / 2 + (i % 2 ? 1 : -1) * rng.range(0.5, 1), 13 * size, 1, P.birchbark, rng, 2);
  const blobs = []; for (let i = 0; i < 13; i++) { const f = i / 12; blobs.push({ x: cx + lean * 7 + rng.gauss() * 21 * size * Math.sin(0.35 + f * 2.3), y: 8 + f * 40 * size, r: rng.range(6, 9.5) * size, ry: rng.range(5, 7) * size, z: rng.range(0, 6) }); }
  foliage(px, blobs, leaf, rng, { gaps: 0.36, density: 1.1, ragged: 3 });
  finish(px); return S(px, Math.round(cx), base, { foot: [6, 5], canopy: true });
}
const hashBit = (a, b) => vnoise(a * 1.37 + 0.5, b % 97, 5);
export function willow(seed, o = {}) {
  const { leaf = P.willow, size = 1.1, bark = P.bark } = o, rng = new Rng(seed), W = Math.round(84 * size), H = Math.round(82 * size), px = new Px(W, H), cx = W / 2, base = H - 5;
  trunk(px, cx, base - 42 * size, base, 7 * size, 10 * size, bark, rng, { roots: 4, moss: 0.4, lean: 0.3 });
  const blobs = []; for (let i = 0; i < 9; i++) { const a = Math.PI + (i / 8) * Math.PI; blobs.push({ x: cx + Math.cos(a) * 27 * size, y: 26 * size + Math.sin(a) * 14 * size, r: rng.range(9, 13) * size, z: rng.range(0, 4) }); }
  blobs.push({ x: cx, y: 22 * size, r: 17 * size, z: 3 }); foliage(px, blobs, leaf, rng);
  const st = []; for (let i = 0; i < 70 * size; i++) { const u = rng.range(-1, 1); st.push([cx + u * 36 * size, 24 * size + (1 - u * u) * -4 * size + rng.range(-3, 9), (18 + (Math.abs(u) * 14 + rng.range(-6, 12))) * size, u]); }
  st.sort((a, b) => a[1] - b[1]);
  for (const [x, y, len, u] of st) { if (Math.abs(u) < 0.2 && rng.chance(0.5)) continue; const v = rng.int(1, 4) - (u > 0.4 ? 1 : 0); for (let i = 0; i < len; i++) { const yy = y + i; if (yy > base - 3) break; px.set(x + Math.sin(i * 0.12 + x) * 1.2, yy, shade(leaf, i > len - 3 ? v + 2 : i % 4 === 0 ? v + 1 : v)); if (i % 5 === 2) px.set(x + 1 + Math.sin(i * 0.12 + x) * 1.2, yy, shade(leaf, v + 1)); } }
  finish(px); return S(px, Math.round(cx), base, { foot: [12, 7], canopy: true, sway: 1.6 });
}
export function deadTree(seed, o = {}) {
  const { size = 1, bark = P.greywood, char = false, snow = false } = o, rng = new Rng(seed), W = Math.round(64 * size), H = Math.round(76 * size), px = new Px(W, H), cx = W / 2, base = H - 4, rm = char ? P.char : bark;
  trunk(px, cx, base - 34 * size, base, 5 * size, 8 * size, rm, rng, { roots: 4 });
  for (let i = 0; i < 5; i++) branch(px, cx, base - (20 + i * 4) * size, -Math.PI / 2 + (i % 2 ? 1 : -1) * rng.range(0.15, 1.1), rng.range(20, 32) * size, 4 * size, rm, rng);
  if (char) for (let i = 0; i < 14; i++) px.on(cx + rng.int(-4, 4), base - rng.int(2, 34), shade(P.lava, rng.int(2, 4)));
  if (snow) capSnow(px, rng, 2);
  finish(px, 0.85); return S(px, Math.round(cx), base, { foot: [8, 6], sway: 0.3 });
}
export function lightningTree(seed) {
  const rng = new Rng(seed), px = new Px(60, 78), cx = 30, base = 73;
  trunk(px, cx, 34, base, 12, 14, P.char, rng, { roots: 5 });
  px.poly([[cx - 6, 36], [cx - 9, 14], [cx - 4, 22], [cx - 1, 40]], (x, y) => shade(P.char, 2 + ((x + y) & 1))); // split halves
  px.poly([[cx + 2, 42], [cx + 6, 20], [cx + 8, 25], [cx + 7, 40]], (x) => shade(P.char, 1 + (x & 1)));
  for (let y = 24; y < base - 4; y++) { const x = cx - 2 + Math.sin(y * 0.5) * 1.6; px.set(x, y, P.wheat[5]); px.set(x + 1, y, P.lava[3]); px.set(x + 2, y, P.char[0]); }
  branch(px, cx + 6, 40, -0.7, 20, 3, P.char, rng); branch(px, cx - 8, 34, -2.4, 14, 2, P.char, rng);
  const blobs = [{ x: 47, y: 24, r: 7 }, { x: 53, y: 30, r: 5 }]; foliage(px, blobs, P.oak, rng, { gaps: 0.25 }); // one limb still alive
  finish(px, 0.85); return S(px, cx, base, { foot: [14, 7], sway: 0.2 });
}
export function ancient(seed, o = {}) { // a tree with a presence: enormous, mossy, hollow
  const { leaf = P.deep, bark = P.bark, hollow = true, lantern = false } = o, rng = new Rng(seed), W = 150, H = 158, px = new Px(W, H), cx = 75, base = 150;
  for (const d of [-1, 1]) { branch(px, cx + d * 8, 96, -Math.PI / 2 + d * 0.95, 48, 11, bark, rng, 1); branch(px, cx + d * 4, 84, -Math.PI / 2 + d * 0.4, 44, 10, bark, rng, 1); }
  trunk(px, cx, 78, base - 2, 24, 32, bark, rng, { roots: 9, moss: 0.55 });
  for (let i = 0; i < 9; i++) { const d = i % 2 ? 1 : -1, L = rng.int(12, 26); let x = cx + d * 14, y = base - 6 - i * 0.6; for (let k = 0; k < L; k++) { const w = Math.max(1, 5 - k * 0.2) | 0; for (let q = 0; q < w; q++) px.set(x, y + q, shade(q === 0 && d < 0 ? P.moss : bark, q === 0 ? 4 : q === w - 1 ? 0 : 2)); x += d * 1.1; y += 0.14 + 0.3 * Math.sin(k * 0.4 + i); if (y > H - 6) break; } }
  if (hollow) { px.ellipse(cx - 1, 130, 7, 13, (x, y, a, b) => (a < -0.5 ? P.bark[0] : P.ink[0])); for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2; px.set(cx - 1 + Math.cos(a) * 8, 130 + Math.sin(a) * 14, shade(bark, Math.cos(a) < 0 ? 5 : 2)); } }
  const blobs = []; for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2, q = rng.range(0.6, 0.82); blobs.push({ x: cx + Math.cos(a) * 66 * q, y: 46 + Math.sin(a) * 40 * q, r: rng.range(13, 19), z: Math.sin(a) * 9 }); }
  for (let i = 0; i < 8; i++) blobs.push({ x: cx + rng.range(-28, 28), y: 42 + rng.range(-18, 18), r: rng.range(16, 22), z: rng.range(0, 6) });
  foliage(px, blobs, leaf, rng, { gaps: 0.12 });
  for (let i = 0; i < 16; i++) { const x = cx + rng.range(-52, 52), y0 = 70 + rng.range(-6, 10), L = rng.int(6, 22); for (let k = 0; k < L; k++) px.set(x + Math.sin(k * 0.3 + i) * 0.8, y0 + k, shade(P.moss, k % 3 === 0 ? 3 : 1)); }
  finish(px); return S(px, cx, base, { foot: [44, 12], canopy: true, sway: 0.7 });
}
export function stump(seed, o = {}) {
  const { bark = P.bark, moss = false, axe = false } = o, rng = new Rng(seed), px = new Px(26, 22), cx = 13;
  trunk(px, cx, 8, 18, 12, 13, bark, rng, { roots: 3, moss: moss ? 0.6 : 0, texture: 1 });
  px.ellipse(cx - 0.5, 8, 6.4, 3.4, (x, y, a, b) => { const r = Math.sqrt(a * a + b * b); return shade(P.timber, r > 0.86 ? 2 : (r * 5 | 0) % 2 ? 6 : 5); }); px.set(cx - 1, 8, P.timber[3]);
  if (moss) for (let i = 0; i < 10; i++) px.on(cx + rng.int(-6, 5), 6 + rng.int(0, 4), shade(P.moss, rng.int(2, 4)));
  if (axe) { px.line(cx + 1, 6, cx + 8, 0, P.timber[4]); px.line(cx + 1, 7, cx + 8, 1, P.timber[2]); px.rect(cx - 1, 4, 3, 4, P.iron[4]); px.rect(cx - 1, 4, 1, 4, P.iron[6]); }
  finish(px, 0.8); return S(px, cx, 18, { sway: 0, foot: [12, 7] });
}
export function fallenLog(seed, o = {}) {
  const { bark = P.bark, moss = 0.5, len = 44, shroom = true } = o, rng = new Rng(seed), px = new Px(len + 14, 26), y0 = 9;
  for (let x = 4; x < len + 4; x++) for (let j = 0; j < 11; j++) {
    const v = 0.78 - j * 0.075, k = vnoise(x * 0.14, j * 0.9, seed); let c = shadeF(bark, Math.max(0, v + (k > 0.62 ? -0.18 : 0)));
    if (j < 5 && vnoise(x * 0.12, j * 0.3, seed + 5) < moss) c = shade(P.moss, 4 - (j >> 1) - (k > 0.6 ? 1 : 0));
    px.set(x, y0 + j + Math.round(Math.sin(x * 0.05) * 1.2), c);
  }
  px.ellipse(len + 4, y0 + 5 + Math.round(Math.sin(len * 0.05)), 3.6, 5.6, (x, y, a, b) => { const r = Math.sqrt(a * a + b * b); return r > 0.82 ? bark[2] : r < 0.45 ? P.ink[1] : shade(P.timber, (r * 7 | 0) % 2 ? 5 : 4); });
  for (let i = 0; i < 3; i++) branch(px, 10 + i * 12, y0 + 1, -Math.PI / 2 + rng.range(-0.5, 0.5), rng.int(4, 8), 2, bark, rng, 2);
  if (shroom) for (let i = 0; i < 4; i++) { const x = rng.int(8, len - 4), y = y0 + rng.int(4, 8); px.rect(x, y, 4, 1, P.weld[5]); px.rect(x, y + 1, 4, 1, P.weld[2]); px.set(x + 1, y + 2, P.weld[1]); }
  finish(px, 0.8); return S(px, (len >> 1) + 5, 21, { sway: 0, foot: [len, 8] });
}
export function sapling(seed, o = {}) {
  const { leaf = P.lime } = o, rng = new Rng(seed), px = new Px(22, 30); const out = [];
  branch(px, 11, 26, -Math.PI / 2, 18, 2, P.bark, rng, 1, out);
  foliage(px, [{ x: 11, y: 10, r: 6 }, { x: 7, y: 14, r: 4.5 }, { x: 15, y: 13, r: 4.5 }], leaf, rng, { gaps: 0.3 });
  finish(px); return S(px, 11, 26, { foot: [4, 4], sway: 1.8 });
}
export function bush(seed, o = {}) {
  const { leaf = P.oak, size = 1, berry = null, flower = null, snow = false } = o, rng = new Rng(seed), W = Math.round(30 * size + 6), H = Math.round(24 * size + 5), px = new Px(W, H), cx = W / 2, cy = H - 11 * size;
  const blobs = [{ x: cx, y: cy - 2, r: 9 * size, z: 2 }]; for (let i = 0; i < 5; i++) blobs.push({ x: cx + (i - 2) * 4.8 * size, y: cy + rng.range(-1, 4) * size, r: rng.range(5, 7.5) * size, z: rng.range(0, 5) });
  foliage(px, blobs, leaf, rng);
  for (const [cols, n] of [[berry, 9], [flower, 11]]) if (cols) for (let i = 0; i < n * size; i++) { const x = cx + rng.gauss() * 13 * size, y = cy + rng.gauss() * 9 * size; if (px.get(x | 0, y | 0) && px.get(x + 1 | 0, y + 1 | 0)) { px.set(x, y, cols[4]); px.set(x + 1, y, cols[3]); px.set(x, y + 1, cols[3]); px.set(x + 1, y + 1, cols[2]); } }
  if (snow) capSnow(px, rng, 2);
  finish(px); return S(px, Math.round(cx), H - 3, { foot: [18 * size, 7], sway: 0.9 });
}
