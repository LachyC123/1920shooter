// The satchel and everything in it: leather, paper, brass, wax. Every surface is painted pixel by pixel at the size it is
// needed and kept, so borders never stretch and no two sheets are worn in the same places.
import { Px, C, mix, shade, ascii } from '../art/px.js';
import { P, INK } from '../art/palettes.js';
import { Rng, hash2, hash2f, hashStr } from '../core/rng.js';
import { fbm, vnoise, gnoise } from '../core/noise.js';

export const K = { // the colours text and rules are set in
  ink: P.ink[2], soft: P.umber[2], faint: P.umber[4], ghost: mix(P.plaster[3], P.umber[4], 0.35), red: P.madder[2], wax: P.madder[3], blue: P.woad[2], green: P.mossc[2], gold: P.weld[1], paper: P.plaster[5], cream: P.plaster[6], tan: P.plaster[3], night: P.ink[1],
  thread: P.wheat[4], onLeather: P.plaster[4], onLeatherDim: mix(P.umber[4], P.plaster[3], 0.3), bad: P.madder[3],
};
export const TIER_INK = [P.umber[2], P.mossc[2], P.woad[2], P.plum[2], P.weld[1], P.lava[2]], TIER_NAME = ['Common', 'Good', 'Fine', 'Rare', 'Storied', 'Singular'];
export const hexOf = (c) => `rgb(${c & 255},${(c >>> 8) & 255},${(c >>> 16) & 255})`;

// ---------------------------------------------------------------- Px -> canvas
export function toCanvas(px, scale = 1) {
  const c = document.createElement('canvas'); c.width = px.w * scale; c.height = px.h * scale; const q = c.getContext('2d'), im = q.createImageData(c.width, c.height), d = new Uint32Array(im.data.buffer);
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) { const v = px.d[((y / scale) | 0) * px.w + ((x / scale) | 0)]; if (v >>> 24) d[y * c.width + x] = (v | 0xff000000) >>> 0; } // material alpha becomes plain opaque
  q.putImageData(im, 0, 0); return c;
}
const spr = new WeakMap(), spr2 = new WeakMap();
export function canvasOf(px, scale = 1) { const m = scale === 2 ? spr2 : spr; let c = m.get(px); if (!c) m.set(px, (c = toCanvas(px, scale))); return c; }
export const img = (ctx, px, x, y, scale = 1) => { if (px) ctx.drawImage(px instanceof Px ? canvasOf(px, scale) : px, x | 0, y | 0); };
export const rect = (ctx, x, y, w, h, c) => { ctx.fillStyle = typeof c === 'string' ? c : hexOf(c); ctx.fillRect(x | 0, y | 0, w | 0, h | 0); };
const cache = new Map(); // least recently used surfaces are dropped once the drawer is full
export function cached(key, make) { let c = cache.get(key); if (c) { cache.delete(key); cache.set(key, c); return c; } c = toCanvas(make()); cache.set(key, c); if (cache.size > 260) cache.delete(cache.keys().next().value); return c; }
const once = {}; export const sprite = (key, make) => (once[key] ||= make());

// ---------------------------------------------------------------- surfaces
const LE = [P.umber[0], P.umber[1], mix(P.umber[1], P.umber[2], 0.5), mix(P.umber[1], P.umber[2], 0.8), P.umber[2], P.umber[3], P.umber[4]];
const DK = [P.ink[1], mix(P.umber[0], P.ink[2], 0.4), mix(P.umber[0], P.umber[1], 0.5), mix(P.umber[0], P.umber[1], 0.75), P.umber[1], P.umber[2], P.umber[3]];
const chip = (w, h, x, y, r, seed) => { // worn corners: how far inside the sheet a pixel is, negative when it has been rubbed away
  const dx = Math.min(x, w - 1 - x), dy = Math.min(y, h - 1 - y), k = (x < w / 2 ? 0 : 1) + (y < h / 2 ? 0 : 2), c = r + (hash2f(k, 7, seed) * 2.4 - 0.8); return dx + dy < c ? -1 : Math.min(dx, dy);
};
export function leather(w, h, o = {}) {
  const seed = o.seed || 3, L = o.dark ? DK : LE, p = new Px(w, h), st = o.inset ?? 5;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const e = chip(w, h, x, y, o.round ?? 3, seed); if (e < 0) continue; let v = 3; const n = fbm(x * 0.022, y * 0.03, seed + 9, 3); if (n > 0.2) v = 4; else if (n < -0.24) v = 2;
    if (e === 0) { p.set(x, y, INK); continue; }
    const top = y < h - 1 - y, left = x < w - 1 - x, dx = Math.min(x, w - 1 - x), dy = Math.min(y, h - 1 - y);
    if (e === 1) v = (dy === 1 && top) || (dx === 1 && left) ? 5 : 1; else if (e === 2) v = (dy === 2 && !top) || (dx === 2 && !left) ? 1 : 4;
    if (e === 1 && v === 5 && vnoise(x * 0.09, y * 0.09, seed + 5) > 0.62) v = 6; // rubbed pale where hands go
    p.set(x, y, L[v]);
  }
  const r = new Rng(seed * 77 + w * 3 + h); // grain: short creases and pores, in families
  for (let i = (w * h) / 150; i > 0; i--) { const x = r.int(4, w - 5), y = r.int(4, h - 5), c = p.get(x, y); if (!c) continue; const k = r.int(0, 5); if (k < 3) { p.on(x, y, L[2]); p.on(x + 1, y, L[2]); p.on(x, y - 1, L[4]); } else if (k < 5) p.on(x, y, L[1]); else { p.line(x, y, x + r.int(3, 6), y + r.int(-1, 1), L[2]); p.on(x + 1, y + 1, L[4]); } }
  if (o.stitch !== false && w > 26 && h > 20) stitches(p, st, st, w - st * 2, h - st * 2, o.thread || P.wheat, L);
  if (o.brass && w > 40 && h > 40) { const b = brassCorner(); p.blit(b, 0, 0); p.blit(b.flip(), w - b.w, 0); const v = vflip(b); p.blit(v, 0, h - b.h); p.blit(v.flip(), w - b.w, h - b.h); }
  return p;
}
function stitches(p, x, y, w, h, T, L) {
  const run = (len, f) => { const n = Math.max(1, Math.round((len - 3) / 6)), s = (len - 3) / n; for (let i = 0; i <= n; i++) { const a = Math.round(i * s); for (let k = 0; k < 3; k++) f(a + k, k); f(a - 1, -1); f(a + 3, -1); } };
  const lay = (gx, gy, dx, dy) => (a, k) => { const X = gx + a * dx, Y = gy + a * dy; if (k < 0) { p.on(X, Y, L[1]); return; } p.on(X, Y, k === 0 ? T[4] : k === 1 ? T[3] : T[2]); p.on(X + dy, Y + dx, L[1]); p.on(X - dy, Y - dx, L[4]); };
  run(w, lay(x, y, 1, 0)); run(w, lay(x, y + h - 1, 1, 0)); run(h, lay(x, y, 0, 1)); run(h, lay(x + w - 1, y, 0, 1));
}
const vflip = (s) => { const o = new Px(s.w, s.h); for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) o.d[(s.h - 1 - y) * s.w + x] = s.d[y * s.w + x]; return o; };
const Bz = { o: INK, 0: P.bronze[2], 1: P.weld[1], 2: P.weld[2], 3: P.gold2[3], 4: P.gold2[4], 5: P.gold2[5] };
const brassCorner = () => sprite('corner', () => ascii(`
..ooooooooooooo.
.o44545344333221o
o4543333333322110
o45322222222211oo
o4432ooooooooo...
o533o1...........
o432o............
o432o............
o332o............
o322o............
o322o............
o221o............
o211o............
o110.............
.1oo.............
..o..............`, Bz));

// Paper. Tone comes in a few flat washes with ragged edges, never speckle; edges are handled, corners are lost.
const soft = (T) => { T[3] = mix(T[4], T[3], 0.62); T[5] = mix(T[4], T[5], 0.62); return T; }, PAPER = { fresh: [P.plaster[2], P.plaster[3], P.plaster[4], mix(P.plaster[5], P.plaster[4], 0.4), P.plaster[5], mix(P.plaster[5], P.plaster[6], 0.55)], kraft: [P.umber[3], P.cliff[4], P.cliff[5], mix(P.plaster[3], P.cliff[5], 0.4), P.plaster[3], mix(P.plaster[3], P.plaster[4], 0.5)] };
PAPER.old = [P.cliff[3], P.cliff[4], P.plaster[3], mix(P.plaster[4], P.plaster[3], 0.45), P.plaster[4], mix(P.plaster[4], P.plaster[5], 0.45)];
for (const k in PAPER) soft(PAPER[k]);
PAPER.red = [P.madder[0], P.madder[1], P.madder[2], mix(P.madder[2], P.madder[3], 0.35), mix(P.madder[2], P.madder[3], 0.7), P.madder[3]];
PAPER.blue = [P.woad[0], P.woad[1], P.woad[1], mix(P.woad[1], P.woad[2], 0.5), P.woad[2], P.woad[3]];
export function paper(w, h, o = {}) {
  const seed = o.seed || 1, T = PAPER[o.tone || 'fresh'], p = new Px(w, h), rag = o.rag ?? 1, edge = o.edge ?? 1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let e = chip(w, h, x, y, o.round ?? 2, seed); if (e < 0) continue; const j = rag ? Math.max(0, Math.round(gnoise(x * 0.16, y * 0.16, seed + 3) * 1.6 * rag - 0.35)) : 0; e -= j; if (e < 0) continue;
    if (edge && e === 0) { p.set(x, y, P.umber[1]); continue; }
    const n = fbm(x * 0.035, y * 0.045, seed + 21, 3), bot = h - 1 - y < y && h - 1 - y <= e + j, rt = w - 1 - x < x && w - 1 - x <= e + j; let v = n > 0.17 ? 5 : n < -0.27 ? 3 : 4;
    const band = gnoise(x * 0.1, y * 0.1, seed + 8); if (e <= edge) v = bot || rt ? 1 : 2; else if (e <= edge + 1) v = bot || rt ? 2 : 3; else if (e < edge + 4 + band * 3 && v === 4) v = 3;
    p.set(x, y, T[v]);
  }
  const r = new Rng(seed * 131 + w + h * 7);
  for (let i = Math.round((w * h) / 900); i > 0; i--) { const x = r.int(5, w - 8), y = r.int(4, h - 5), l = r.int(2, 4), c = T[r.chance(0.5) ? 3 : 5]; if (p.get(x, y)) p.line(x, y, x + l, y + r.int(-1, 1), c); } // fibres
  if (o.fox !== 0) for (let i = o.fox ?? Math.round((w * h) / 26000); i > 0; i--) { const x = r.int(8, w - 9), y = r.int(8, h - 9), q = r.int(1, 2); p.ellipse(x, y, q, q, (a, b) => (p.get(a, b) ? T[3] : 0)); p.on(x, y, T[2]); }
  if (o.fold) for (const f of [].concat(o.fold)) { if (f > 0) { const y = Math.round(h * f); for (let x = 3; x < w - 3; x++) { p.on(x, y, T[3]); if (vnoise(x * 0.2, 1, seed) > 0.4) p.on(x, y + 1, T[5]); } } else { const x = Math.round(w * -f); for (let y = 3; y < h - 3; y++) { p.on(x, y, T[3]); if (vnoise(1, y * 0.2, seed) > 0.4) p.on(x + 1, y, T[5]); } } }
  if (o.ear && w > 30 && h > 24) { const s = 7; for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) { const x = w - 1 - i, y = h - 1 - j; if (i + j < s - 1) p.set(x, y, 0); else if (i + j === s - 1) p.set(x, y, P.umber[1]); else if (i + j < s + 5 && i < s && j < s) p.on(x, y, i + j === s ? T[5] : T[2]); } }
  return p;
}
// A gummed label with a printed double rule: buttons, plates, name tags
export function label(w, h, o = {}) {
  const T = PAPER[o.tone || 'fresh'], p = paper(w, h, { seed: o.seed || 5, tone: o.tone, rag: 0, round: o.round ?? 2, fox: 0, ...o.p }), c = o.rule === undefined ? (o.tone === 'red' ? P.madder[4] : K.faint) : o.rule;
  if (c && w > 12 && h > 9) { p.rect(3, 2, w - 6, 1, c); p.rect(3, h - 3, w - 6, 1, c); p.rect(2, 3, 1, h - 6, c); p.rect(w - 3, 3, 1, h - 6, c); }
  if (o.lift) p.rect(2, h - 1, w - 4, 1, INK); return p;
}
export function wood(w, h, o = {}) { // three or so planks for a sign
  const p = new Px(w, h), R = o.R || P.timber, n = o.n || Math.max(2, Math.round(h / 34)), ph = h / n, s = o.seed || 4;
  for (let y = 0; y < h; y++) { const k = Math.min(n - 1, Math.floor(y / ph)), yy = y - Math.round(k * ph), l = Math.round(hash2f(k, 1, s) * 3), rr = Math.round(hash2f(k, 2, s) * 3), H = Math.round((k + 1) * ph) - Math.round(k * ph);
    for (let x = l; x < w - rr; x++) { if ((x - l < 2 || w - rr - 1 - x < 2) && (yy < 1 || yy > H - 2)) continue; const g = gnoise(x * 0.03, y * 0.5 + k * 9, s + 2) + gnoise(x * 0.008, y * 0.9 + k * 5, s + 3) * 0.6; let v = g > 0.34 ? 4 : g < -0.36 ? 2 : 3; if (yy === 0) v = 5; if (yy === H - 1) v = 1; if (x - l < 2) v = Math.max(1, v - 1) + (x === l ? 1 : 0); if (x > w - rr - 3) v = 1; p.set(x, y, R[v]); } }
  const r = new Rng(s); for (let k = 0; k < n; k++) { for (const x of o.nail === false ? [] : [6, w - 9]) { const y = Math.round((k + 0.5) * ph); p.rect(x, y - 1, 3, 3, P.iron[1]); p.set(x, y - 1, P.iron[4]); p.set(x + 1, y + 2, R[1]); } if (!o.n && r.chance(0.8)) { const x = r.int(24, Math.max(25, w - 30)), y = Math.round((k + r.range(0.3, 0.7)) * ph); p.ellipse(x, y, 4, 2, R[2]); p.ellipse(x, y, 2, 1, R[1]); } }
  p.outline(INK, 0.85); return p;
}
export function slab(w, h, o = {}) { // a headstone, round-shouldered, leaning on its moss
  const p = new Px(w, h), R = P.stone, s = o.seed || 6, r = Math.min(26, w * 0.16);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const dx = Math.min(x, w - 1 - x); if (y < r && dx < r) { const a = (r - dx) / r, b = (r - y) / r; if (a * a + b * b > 1) continue; } if (gnoise(x * 0.12, y * 0.12, s) > 0.62 && (dx < 3 || y < 3)) continue; const n = fbm(x * 0.04, y * 0.05, s + 1, 3); let v = n > 0.2 ? 5 : n < -0.24 ? 3 : 4, c = 0; if (dx < 2 && x < w / 2) v = 6; else if (dx < 3 && x > w / 2) v = 2; else if (y < 2) v = 6; else if (h - y < 4) v = 2; else if (v !== 4) c = mix(R[4], R[v], 0.34); p.set(x, y, c || R[v]); }
  const q = new Rng(s); for (let i = 0; i < 5; i++) { let x = q.int(8, w - 9), y = q.int(10, h - 14); for (let k = q.int(5, 12); k > 0; k--) { p.on(x, y, R[2]); p.on(x, y + 1, R[5]); x += q.int(0, 1) * (i & 1 ? 1 : -1); y += 1; } }
  for (let x = 0; x < w; x++) { const n = vnoise(x * 0.08, 3, s) * 16 + vnoise(x * 0.4, 5, s) * 4 - 6; for (let k = 0; k < n; k++) p.on(x, h - 1 - k, P.moss[k > n - 2 ? 4 : k > n - 4 ? 3 : 2]); }
  p.outline(INK, 0.85); return p;
}

// ---------------------------------------------------------------- cached drawing
export const panel = (ctx, kind, x, y, w, h, o = {}) => { w |= 0; h |= 0; if (w < 4 || h < 4) return; const key = kind + w + 'x' + h + JSON.stringify(o); img(ctx, cached(key, () => ({ leather, paper, label, wood, slab })[kind](w, h, o)), x, y); };
export function shadow(ctx, x, y, w, h, a = 0.4) { ctx.globalAlpha = a; ctx.fillStyle = hexOf(INK); ctx.fillRect(x + 2, y + h, w - 3, 2); ctx.fillRect(x + w, y + 3, 1, h - 2); ctx.globalAlpha = 1; }

// ---------------------------------------------------------------- small brassware, wax and ink
const wax = { o: P.madder[0], 1: P.madder[1], 2: P.madder[2], 3: P.madder[3], 4: P.madder[4], 5: P.madder[5] };
export const SEAL_X = () => sprite('sealx', () => ascii(`
......ooooo......
....oo33333oo....
...o344433332o...
..o34433333332o..
.o3443333333321o.
.o3433553335531o.
o344331155355113o
o343333115551133o
o343333311511333o
o333333355115533o
o233335511511553o
.o2335511333115o.
.o23331133333112o
..o233333333321o.
...o2223333221oo.
....oo1222211oo..
......oooooo.....`.replace(/ /g, '3'), wax));
const sealArt = (rows, R) => ascii(rows, { o: R[0], 1: R[1], 2: R[2], 3: R[3], 4: R[4] || R[3], 5: R[5] || R[4] || R[3] });
export const SEAL = (name = 'madder') => sprite('seal' + name, () => { const R = P[name] || P.madder, p = new Px(19, 19); // a wax seal with a bell pressed into it
  for (let y = 0; y < 19; y++) for (let x = 0; x < 19; x++) { const a = Math.atan2(y - 9, x - 9), d = Math.hypot(x - 9, y - 9), rr = 8.1 + Math.sin(a * 4 + 0.9) * 0.45; if (d > rr) continue; const u = (x - 9 + (y - 9)) / 12; let v = d > rr - 1.6 ? (u < -0.1 ? 4 : 1) : d > rr - 2.8 ? (u < 0 ? 2 : 3) : 2; p.set(x, y, shade(R, v)); }
  p.blit(sealArt(`
...oo...
..o44o..
.o3334o.
.o3334o.
.o3334o.
o333334o
oooooooo
...44...`.replace(/o/g, '1'), R), 6, 5); p.outline(INK, 0.6); return p; });
// the bell on the penny stamps
export const BELLET = () => sprite('bellet', () => ascii(`
......oo......
.....o55o.....
.....o44o.....
....oooooo....
...o444332o...
..o54433322o..
..o54433321o..
..o54433321o..
..o54433321o..
.o5444333221o.
o544443332211o
oooooooooooooo
.....o42o.....
......oo......`, { o: INK, 1: P.verdi[1], 2: P.verdi[2], 3: P.verdi[3], 4: P.verdi[4], 5: P.verdi[5] }));
// the printer's hand that points at whatever you are about to do
export const HAND = () => sprite('hand', () => ascii(`
.......oo.......
..ooooo55oooooo.
rro5555555555554o
rRo555554ooooooo.
rRo55544554o.....
rRo554oooooo.....
rRo5554454o......
rro5544oooo......
rroo544454o......
...oooooooo......`, { o: INK, 5: P.plaster[6], 4: P.plaster[4], r: P.woad[2], R: P.woad[3] }));
export const ARROW = (dir, c = K.ink) => sprite('arw' + dir + c, () => { const p = new Px(7, 7); for (let i = 0; i < 4; i++) for (let j = -i; j <= i; j++) p.set(dir === 'left' ? 1 + i : dir === 'right' ? 5 - i : 3 + j, dir === 'up' ? 1 + i : dir === 'down' ? 5 - i : 3 + j, c); return p; });
export const BEAD = () => sprite('bead', () => ascii(`
.ooooo.
o45332o
o53221o
o32211o
o32111o
o53221o
o32110o
.ooooo.`, Bz)); // brass bead on a string: the scroll bar
export const BOB = () => sprite('bob', () => ascii(`
...o...
..o4o..
...o...
.ooooo.
o45332o
o53321o
o43321o
.o321o.
.o321o.
..o2o..
..o1o..
...o...`, Bz)); // a plumb bob: the slider handle
export const PIN = () => sprite('pin', () => ascii(`
.ooo.
o453o
o5320
o3210
.oooo`, { ...Bz, 0: INK }));
export const PENNY = () => sprite('pny', () => ascii(`
..oooo..
.o4433o.
o454332o
o43o322o
o4ooo21o
o3ooo21o
.o3221o.
..oooo..`, { o: P.rust[0], 5: P.brick[6], 4: P.brick[5], 3: P.brick[4], 2: P.brick[3], 1: P.brick[2] }));
export function keycap(ctx, label, x, y, text, measure) { const w = Math.max(11, measure(label) + 6); img(ctx, cached('key' + w, () => { const p = new Px(w, 12); p.rect(1, 0, w - 2, 12, INK); p.rect(0, 1, w, 10, INK); p.rect(1, 1, w - 2, 8, P.plaster[5]); p.rect(2, 1, w - 4, 1, P.plaster[6]); p.rect(1, 9, w - 2, 2, P.plaster[2]); p.rect(1, 8, w - 2, 1, P.plaster[3]); return p; }), x, y); text(ctx, label, x + ((w - measure(label)) >> 1) + 0, y + 1, K.ink); return w; }

// Postmarks: a double ring, a word round nothing, and the wavy bars that cancel the stamp
export function postmark(ink, o = {}) {
  const R = o.r || 15, bars = o.bars ?? 26, p = new Px(R * 2 + 3 + bars, R * 2 + 3), c = R + 1, sd = o.seed || 1, gap = (x, y) => vnoise(x * 0.22, y * 0.22, sd) > 0.76 || (hash2(x >> 1, y >> 1, sd) & 31) === 0; // where the rubber did not quite take
  const ring = (r) => { for (let a = 0; a < 6.283; a += 0.5 / r) { const x = Math.round(c + Math.cos(a) * r), y = Math.round(c + Math.sin(a) * r); if (!gap(x, y)) p.set(x, y, ink); } }; ring(R); if (R > 9) ring(R - 4);
  for (let b = 0; b < 4 && bars; b++) for (let x = 0; x < bars; x++) { const y = Math.round(c - R * 0.55 + b * R * 0.36 + Math.sin(x * 0.42) * 1.4); if (!gap(x + 99, y)) { p.set(R * 2 + 2 + x, y, ink); } }
  return p;
}
export const PMARK = (ink, o = {}) => sprite('pm' + ink + JSON.stringify(o), () => postmark(ink, o));
// little postage stamp with a picture hole of size w x h
export function stampFrame(w, h, R = P.madder) { const W = w + 8, H = h + 8, p = new Px(W, H); p.rect(0, 0, W, H, P.plaster[6]); p.rect(3, 3, w + 2, h + 2, R[2]); p.rect(4, 4, w, h, mix(R[4] || R[3], P.plaster[5], 0.62)); for (let x = 0; x < W; x++) if (x % 3 === 1) { p.set(x, 0, 0); p.set(x, H - 1, 0); } for (let y = 0; y < H; y++) if (y % 3 === 1) { p.set(0, y, 0); p.set(W - 1, y, 0); } p.rect(W - 2, 2, 1, H - 4, P.plaster[4]); p.rect(2, H - 2, W - 4, 1, P.plaster[4]); return p; }

// Hand-inked line icons for tabs and touch buttons (12x12, one ink, optional fills)
const IC = {
  letters: `
............
oooooooooooo
oo........oo
o.oo....oo.o
o...o..o...o
o....oo....o
o..........o
o........rro
o........rro
oooooooooooo
............
............`,
  matters: `
.oooooooo...
.o......oo..
.o.oooo.ooo.
.o........o.
.o.oooooo.o.
.o........o.
.o.oooo...o.
.o........o.
.o.ooooo..o.
.o........o.
.oooooooooo.
............`,
  places: `
.....oo.....
.oooooooooo.
.o........oo
.oooooooooo.
.....oo.....
..oooooooooo
.oo........o
..oooooooooo
.....oo.....
.....oo.....
.....oo.....
...oooooo...`,
  beasts: `
...oo.oo....
..ooo.ooo...
..ooo.ooo...
oo.oo.oo.oo.
ooo.....ooo.
ooo.ooo.ooo.
...ooooo....
..ooooooo...
.ooooooooo..
.ooooooooo..
..ooo.ooo...
............`,
  fish: `
............
....oooo....
..oo....oo.o
.o.o.....ooo
o......o..oo
o.......o.oo
.o.....o.ooo
..oo....oo.o
....oooo....
............
............
............`,
  rumours: `
.ooooooooo..
o.........o.
o.oo.oo.o.o.
o.........o.
o.oooo.oo.o.
o.........o.
.ooo.ooooo..
...o.o......
...oo.......
...o........
............
............`,
  skills: `
....oooo....
..oo....oo..
..o.oooo.o..
.o.oo..oo.o.
.o.o....o.o.
.o.oo..oo.o.
..o.oooo.o..
..oo....oo..
...oooooo...
..oo.oo.oo..
..o.o..o.o..
..oo....oo..`,
  log: `
.........oo.
........o.o.
.......o.oo.
......o.oo..
.....o.oo...
....o.oo....
....ooo.....
....o.......
...oo.......
oooooooooo..
............
oooooo......`,
  gear: `
....oo.oo...
..o.o...o.o.
.ooo.....oo.
..o..ooo..o.
oo..o...o..o
.o..o...o..o
oo..o...o..o
..o..ooo..o.
.ooo.....oo.
..o.o...o.o.
....oo.oo...
............`,
  map: `
............
oo...oo...oo
o.ooo..ooo.o
o..o....o..o
o..o.r..o..o
o..or.r.o..o
o..o.r..o..o
o..o....o..o
o.ooo..ooo.o
oo...oo...oo
............
............`,
  satchel: `
....oooo....
...o....o...
..o......o..
.oooooooooo.
o..........o
oo........oo
o.oo....oo.o
o...oooo...o
o....oo....o
o..........o
.oooooooooo.
............`,
  menu: `
............
.oooooooooo.
.oooooooooo.
............
............
.oooooooooo.
.oooooooooo.
............
............
.oooooooooo.
.oooooooooo.
............`,
  use: `
....oo......
...o..o.....
...o..o.....
...o..ooo...
...o..o..oo.
.ooo..o..o.o
o..o.......o
o..o.......o
.o.........o
..o........o
...o......o.
...oooooooo.`,
  attack: `
..........oo
.........o.o
........o.o.
.......o.o..
......o.o...
.o...o.o....
.oo.o.o.....
..oo.o......
...ooo......
..oo.oo.....
.oo...o.....
oo..........`,
  dodge: `
.......ooo..
..oo..ooooo.
.....oooooo.
oooo.oooo...
....ooooo...
.oo.oooooo..
...oooo.ooo.
ooooooo.....
..ooo.ooo...
.ooo...oo...
.oo.....oo..
.........oo.`,
  lantern: `
....oooo....
...o....o...
....oooo....
...oooooo...
...o.rr.o...
..o..rr..o..
..o.rrrr.o..
..o.rrrr.o..
..o..rr..o..
...oooooo...
..oooooooo..
............`,
  wait: `
.oooooooooo.
..o......o..
..o......o..
...o.rr.o...
....orro....
.....oo.....
....o.ro....
...o.rr.o...
..o.rrrr.o..
..orrrrrro..
.oooooooooo.
............`,
  tick: `
..........oo
.........ooo
........ooo.
.oo....ooo..
.ooo..ooo...
..oooooo....
...oooo.....
....oo......
............`,
  lock: `
...oooo.....
..o....o....
..o....o....
.oooooooo...
.orrrrrro...
.orroorro...
.orroorro...
.orrrrrro...
.oooooooo...`,
};
export const icon = (name, ink = K.ink, fill = K.wax) => sprite('ic' + name + ink + '_' + fill, () => ascii(IC[name] || IC.matters, { o: ink, r: fill }));

// Scroll bar: a waxed thread and a brass bead
export function thread(ctx, x, y, h, t) { for (let j = 0; j < h; j++) rect(ctx, x + 3 + ((j >> 2) & 1 ? 0 : 0), y + j, 1, 1, j % 3 === 0 ? P.umber[3] : P.umber[2]); img(ctx, BEAD(), x, y + Math.round((h - 8) * Math.max(0, Math.min(1, t)))); }
export function ruleLine(ctx, x, y, w, c = K.ghost) { rect(ctx, x, y, w, 1, c); } // plain rule
export function fleuron(ctx, x, y, w, c = K.faint) { const m = x + (w >> 1); rect(ctx, x, y + 2, (w >> 1) - 6, 1, c); rect(ctx, m + 6, y + 2, (w >> 1) - 6, 1, c); for (const [dx, dy, ww] of [[0, 0, 1], [-1, 1, 3], [-2, 2, 5], [-1, 3, 3], [0, 4, 1]]) rect(ctx, m + dx, y + dy, ww, 1, c); } // rule with a diamond in it
export const seedOf = (s) => (hashStr(String(s)) % 97) + 1;
export { P, INK, Px, C, mix, shade, ascii, Rng };
