import { Px, C, mix, shade, withA, rgb } from './px.js';
import { P } from './palettes.js';
import { hash2, hash2f } from '../core/rng.js';
import { vnoise, clamp } from '../core/noise.js';
import { WALLS } from './build.js';

export const TS = 16, CH = 32, CPX = TS * CH, AP = 6; // tile px, chunk tiles, chunk px, apron tiles
export const FW = CH + 1 + AP * 2;                    // corner-field width
// Collision cells are 8px. Flags:
export const F = { SOLID: 1, FACE: 2, WATER: 4, DEEP: 8, RAMP: 16, FALL: 32, BRIDGE: 64, CROP: 128 };
export const CC = CPX / 8;
export const A_WATER = 200, A_FALL = 201;
export const WP = { river: 0, murk: 1, tropic: 2, ice: 3, deep: 4, lava: 5, under: 6 }; // water palettes

// ---- small tiling detail textures, built once
const N = 128, tex = {};
{
  const mk = (f) => { const a = new Uint8Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) a[y * N + x] = f(x, y); return a; };
  const tn = (x, y, p, s) => { const wrap = N / p, xi = Math.floor(x / p), yi = Math.floor(y / p), fx = x / p - xi, fy = y / p - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), H = (a, b) => hash2f(((a % wrap) + wrap) % wrap, ((b % wrap) + wrap) % wrap, s); return (H(xi, yi) * (1 - u) + H(xi + 1, yi) * u) * (1 - v) + (H(xi, yi + 1) * (1 - u) + H(xi + 1, yi + 1) * u) * v; };
  const GR = [[1, 0], [0.7, 0.7], [0, 1], [-0.7, 0.7], [-1, 0], [-0.7, -0.7], [0, -1], [0.7, -0.7]];
  const gn = (x, y, p, s) => { const wr = N / p, xi = Math.floor(x / p), yi = Math.floor(y / p), fx = x / p - xi, fy = y / p - yi, u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10), g = (a, b, dx, dy) => { const q = GR[hash2(((a % wr) + wr) % wr, ((b % wr) + wr) % wr, s) & 7]; return q[0] * dx + q[1] * dy; }; return ((g(xi, yi, fx, fy) * (1 - u) + g(xi + 1, yi, fx - 1, fy) * u) * (1 - v) + (g(xi, yi + 1, fx, fy - 1) * (1 - u) + g(xi + 1, yi + 1, fx - 1, fy - 1) * u) * v); };
  const cl = (v) => Math.max(0, Math.min(255, v));
  tex.soft = mk((x, y) => cl(128 + 210 * (gn(x, y * 1.0, 32, 1) * 0.55 + gn(x, y, 16, 2) * 0.4 + gn(x, y, 8, 21) * 0.2)));
  tex.mid = mk((x, y) => cl(128 + 210 * (gn(x, y, 8, 3) * 0.6 + gn(x, y, 4, 4) * 0.45)));
  tex.fine = mk((x, y) => 255 * tn(x, y, 2, 5));
  tex.dot = mk((x, y) => 255 * hash2f(x, y, 6));
  // cell pattern for cobbles / cracked earth: distance to nearest vs second-nearest jittered point
  const cell = (sz, jit, sd) => { const id = new Uint8Array(N * N), e = new Uint8Array(N * N), wr = N / sz; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let d1 = 1e9, d2 = 1e9, bi = 0, bx = 0, by = 0; const cx = Math.floor(x / sz), cy = Math.floor(y / sz); for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const a = ((cx + i) % wr + wr) % wr, b = ((cy + j) % wr + wr) % wr, px = (cx + i + 0.5 + (hash2f(a, b, sd) - 0.5) * jit) * sz, py = (cy + j + 0.5 + (hash2f(a, b, sd + 1) - 0.5) * jit) * sz, d = Math.hypot((x - px), (y - py) * 1.15); if (d < d1) { d2 = d1; d1 = d; bi = hash2(a, b, sd + 2) & 255; bx = x - px; by = y - py; } else if (d < d2) d2 = d; } id[y * N + x] = bi; const m = d2 - d1; e[y * N + x] = m < 1.1 ? 0 : m < 2.2 ? (bx + by > 0 ? 1 : 3) : (bx + by < -sz * 0.18 ? 3 : 2); } return { id, e }; };
  tex.cob = cell(8, 0.75, 20); tex.slab = cell(16, 0.8, 30); tex.crack = cell(16, 1, 40);
}
const T = (t, x, y) => t[((y & 127) << 7) | (x & 127)];

// ---- ground materials: fn(x, y, tone) -> colour. tone is a slow -1..1 field.
const grassy = (R, o = {}) => { const { lo = 2, amp = 1.25, dry = null } = o; return (x, y, t) => { const n = T(tex.soft, x, y) / 255 + t * 0.5, k = T(tex.mid, x + 37, y + 11); let v = lo + (n > 0.62 ? amp : n < 0.34 ? -0 : 0.62); if (k > 176) v += 0.5; else if (k < 74) v -= 0.55; return shade(dry && t > 0.42 && k > 105 ? dry : R, Math.round(v)); }; };
const earthy = (R, lo = 3, peb = P.stone) => (x, y, t) => { const n = T(tex.mid, x, y) / 255, d = T(tex.dot, x, y); let v = lo + (n > 0.64 ? 1 : n < 0.36 ? -1 : 0); if (d > 251) return shade(peb, 4); if (d > 248) return shade(R, lo - 2); if (T(tex.dot, x, y - 1) > 251) return shade(R, lo - 2); return shade(R, v); };
const cobble = (R, moss = 0, G = P.moss) => (x, y, t) => { const i = ((y & 127) << 7) | (x & 127), e = tex.cob.e[i], id = tex.cob.id[i]; if (e === 0) return moss && T(tex.soft, x + 9, y) / 255 < moss + t * 0.2 ? shade(G, 1 + (id & 1)) : shade(R, 1); return shade(R, 2 + e * 0.8 + ((id % 3) - 1) * 0.7); };
const slab = (R, moss = 0, sz = 'slab') => (x, y, t) => { const i = ((y & 127) << 7) | (x & 127), e = tex[sz].e[i], id = tex[sz].id[i]; if (e === 0) return moss && T(tex.soft, x, y) / 255 < moss + t * 0.25 ? shade(P.moss, 2) : shade(R, 1); const k = T(tex.mid, x, y); return shade(R, 2.2 + e * 0.75 + ((id % 4) - 1.5) * 0.45 - (k > 205 ? 1 : 0)); };
const MAT = [];
export const G = {};
function mat(name, pri, fn, o = {}) { const id = MAT.length; MAT.push({ name, pri, fn, id, ...o }); G[name] = id; return id; }
mat('VOID', 0, () => P.ink[0]);
// living ground (lip: overhangs its neighbours; marks: which stamps are scattered on it)
mat('GRASS', 50, grassy(P.grass, { dry: P.meadow }), { lip: P.grass, marks: 'grass' });
mat('MEADOW', 52, grassy(P.meadow, { dry: P.grass }), { lip: P.meadow, marks: 'meadow' });
mat('FOREST', 48, grassy(P.forest, { dry: P.litter }), { lip: P.forest, marks: 'forest' });
mat('LITTER', 46, grassy(P.litter, { lo: 2, dry: P.forest }), { lip: P.litter, marks: 'litter' });
mat('DIRT', 20, earthy(P.dirt, 3), { marks: 'dirt' });
mat('MUD', 18, earthy(P.mud, 3, P.mud), { marks: 'dirt' });
mat('SAND', 16, (x, y, t) => { const w = Math.sin(y * 0.32 + T(tex.soft, x, y) * 0.022 + x * 0.05); return shade(P.sand, 4 + (w > 0.86 ? 1 : w < -0.9 ? -1 : 0) + (T(tex.dot, x, y) > 252 ? -1 : 0) + (t > 0.3 ? 0.6 : 0)); }, { marks: 'sand' });
mat('SHORE', 15, earthy(P.sand, 3, P.stone), { marks: 'shore' });
mat('GRAVEL', 22, earthy(P.rock, 3, P.stone), { marks: 'rock' });
mat('ROCK', 24, (x, y, t) => { const i = ((y & 127) << 7) | (x & 127), e = tex.crack.e[i], k = T(tex.mid, x, y); if (e === 0 && T(tex.soft, x, y) > 120) return shade(P.rock, 2); return shade(P.rock, 3.6 + (k > 170 ? 0.8 : k < 80 ? -0.8 : 0) + (e - 2) * 0.3); }, { marks: 'rock' });
mat('SNOW', 60, (x, y, t) => { const n = T(tex.soft, x, y) / 255 + t * 0.35; return shade(P.snow, n > 0.66 ? 6 : n > 0.4 ? 5 : 4); }, { lip: P.snow, marks: 'snow' });
mat('ICE', 14, (x, y, t) => { const e = tex.crack.e[((y & 127) << 7) | (x & 127)], n = T(tex.soft, x, y) / 255, g = (x + y * 2) % 61; if (e === 0 && n > 0.5) return shade(P.ice, 6); return shade(P.ice, 3 + (n > 0.6 ? 1 : n < 0.3 ? -1 : 0) + (g < 3 ? 1 : 0)); });
mat('ASH', 19, earthy(P.ash, 3, P.ash), { marks: 'ash' });
mat('SALT', 17, (x, y) => { const e = tex.crack.e[((y & 127) << 7) | (x & 127)]; return shade(P.limewash, e === 0 ? 3 : 5 + (e > 2 ? 1 : 0)); });
mat('JUNGLE', 51, grassy(P.jungle), { lip: P.jungle, marks: 'jungle' });
mat('MARSH', 47, grassy(P.willow, { lo: 1, dry: P.mud }), { lip: P.willow, marks: 'marsh' });
mat('HEATH', 49, grassy(P.meadow, { lo: 1, dry: P.plum }), { lip: P.meadow, marks: 'heath' });
mat('COAST', 50, grassy(P.meadow, { lo: 2, dry: P.sand }), { lip: P.meadow, marks: 'meadow' });
mat('TUNDRA', 49, grassy(P.litter, { lo: 3, dry: P.snow }), { lip: P.litter, marks: 'litter' });
mat('CANYON', 21, earthy(P.dirt, 4, P.brick), { marks: 'rock' });
mat('PALE', 50, grassy(P.birch, { lo: 3, dry: P.limewash }), { lip: P.birch, marks: 'meadow' });
// worked ground
mat('SOIL', 23, (x, y, t, fa) => { const d = fa ? x : y, r = ((d % 8) + 8) % 8, k = T(tex.mid, x, y); return shade(P.soil, (r < 2 ? 1 : r < 4 ? 2.6 : r < 6 ? 4 : 3) + (k > 180 ? 0.7 : k < 70 ? -0.7 : 0)); });
mat('STUBBLE', 25, (x, y, t, fa) => { const d = fa ? x : y, r = ((d % 6) + 6) % 6, k = T(tex.fine, x, y); return r < 3 ? shade(k > 140 ? P.wheat : P.soil, k > 200 ? 4 : 3) : shade(P.soil, 3); });
mat('COBBLE', 30, cobble(P.stone, 0.24), { marks: 'pave' });
mat('PAVE', 31, slab(P.stone, 0.3), { marks: 'pave' });
mat('OLDROAD', 29, slab(P.stone, 0.52), { marks: 'pave' });
mat('MOSAIC', 33, (x, y, t) => { const i = x >> 2, j = y >> 2, lx = x & 3, ly = y & 3; if (lx === 3 || ly === 3) return shade(P.verdi, 1); const a = Math.abs(((i % 16) + 16) % 16 - 8), b = Math.abs(((j % 16) + 16) % 16 - 8), d = a + b, k = hash2f(i, j, 3); if (k > 0.93 - t * 0.1) return shade(P.rock, 2); return d === 7 || d === 8 ? shade(P.bronze, 5 + k) : d < 3 ? shade(P.limewash, 4 + k) : shade(P.verdi, 2.4 + k * 1.4); });
// floors
mat('PLANK', 40, (x, y) => { const r = Math.floor(y / 6), ly = y - r * 6, off = hash2(r, 1, 9) % 40, lx = (((x + off) % 40) + 40) % 40, k = vnoise(x * 0.11, y * 1.1, 5); if (ly >= 5) return shade(P.timber, 1); if (lx < 1) return shade(P.timber, 1); return shade(P.timber, 3 + (hash2f(Math.floor((x + off) / 40), r, 2) - 0.5) * 1.3 + (ly < 1 ? 0.5 : 0) - (k > 0.7 ? 0.8 : 0)); });
mat('DARKPLANK', 40, (x, y) => { const r = Math.floor(y / 6), ly = y - r * 6, off = hash2(r, 1, 9) % 40, lx = (((x + off) % 40) + 40) % 40; if (ly >= 5 || lx < 1) return shade(P.umber, 0); return shade(P.umber, 2 + (hash2f(Math.floor((x + off) / 40), r, 2) - 0.5) * 1.3 + (ly < 1 ? 0.5 : 0)); });
mat('FLAG', 40, (x, y) => { const r = Math.floor(y / 12), o = (r & 1) * 8, i = Math.floor((x + o) / 16), lx = (((x + o) % 16) + 16) % 16, ly = ((y % 12) + 12) % 12, k = hash2f(i, r, 4); if (lx > 14 || ly > 10) return shade(P.stone, 1); return shade(P.stone, 3 + (k - 0.5) * 1.5 + (lx < 1 || ly < 1 ? 0.9 : 0) - (T(tex.mid, x, y) > 200 ? 0.8 : 0)); });
mat('CHECK', 40, (x, y) => { const i = Math.floor(x / 8), j = Math.floor(y / 8), lx = x & 7, ly = y & 7; if (lx === 7 || ly === 7) return shade(P.stone, 2); return (i + j) & 1 ? shade(P.limewash, 4 + (lx === 0 || ly === 0 ? 1 : 0)) : shade(P.slate, 2.5 + (lx === 0 || ly === 0 ? 1 : 0)); });
mat('BRICKF', 40, (x, y) => { const c = WALLS_BRICK(x, y, 3); return c; });
mat('STRAW', 39, (x, y) => { const k = T(tex.fine, x, y), m = T(tex.soft, x, y); return m < 90 ? shade(P.dirt, 2 + (k > 128 ? 1 : 0)) : shade(P.thatch, 3 + (k > 180 ? 2 : k > 100 ? 1 : 0)); });
mat('CARPET', 41, (x, y) => { const a = ((x % 16) + 16) % 16, b = ((y % 16) + 16) % 16, d = Math.abs(a - 7.5) + Math.abs(b - 7.5); return d < 2 ? shade(P.gold2, 3) : Math.abs(d - 6) < 1 ? shade(P.madder, 3) : shade(P.madder, 1.6 + (T(tex.dot, x, y) > 128 ? 0.5 : 0)); });
const WALLS_BRICK = WALLS.brick(P.brick);
// underground
mat('CAVE', 20, earthy(P.rock, 2, P.rock), { marks: 'cave' });
mat('DAMP', 21, earthy(P.cliff, 2, P.stone), { marks: 'cave' });
mat('FUNGAL', 45, grassy(P.teal, { lo: 1, dry: P.plum }), { lip: P.teal, marks: 'fungal' });
mat('LOWSTREET', 30, cobble(P.slate, 0.3, P.teal), { marks: 'pave' });
mat('BASALT', 24, (x, y, t) => { const e = tex.cob.e[((y & 127) << 7) | (x & 127)]; return shade(P.ash, e === 0 ? 0 : 1 + e * 0.6); });
export const MATS = MAT;

// ---- stamps: tiny hand-drawn marks. Digits index the material's own ramp; letters are special colours.
const ST = {
  grass: [['4.', '.4', '.3'], ['5..4', '.5.4', '.33.'], ['.4', '4.', '3.'], ['4.5', '3.4', '.3.'], ['1.1', '.1.'], ['2..', '.12'], ['5'], ['.1.', '1..'], ['4..4.', '.44..', '..3..'], ['11.', '.11']],
  meadow: [['5..5', '.4.4', '.34.'], ['.5', '5.', '4.'], ['5.6', '4.5', '.4.'], ['2.2', '.2.'], ['w', '4'], ['.y.', 'yoy', '.y.'], ['.w.', 'wyw', '.w.'], ['p.', '4.'], ['6', '5'], ['.2', '2.']],
  forest: [['4..', '.4.', '.3.'], ['1.1.', '.1.1'], ['l.', '.L'], ['Ll'], ['1', '1'], ['5.4', '.4.'], ['.L.', 'Ll.'], ['3.3', '.1.'], ['t..', '.tt']],
  litter: [['5.', '.4'], ['l4'], ['1.', '.1'], ['.6', '5.'], ['Ll.', '..l'], ['t...', '.ttt'], ['g.', '.g']],
  jungle: [['5..5', '.45.', '..4.'], ['4.4', '.3.'], ['1.1', '.1.'], ['.p.', 'pyp', '.p.'], ['6.', '.5', '.4']],
  marsh: [['5', '5', '4'], ['4.5', '4.4', '3.4'], ['1..', '.11'], ['n.', 'n.', 'n.'], ['.0.', '000']],
  heath: [['.p.', 'pPp', '.2.'], ['P', 'p', '2'], ['5.', '.4'], ['1.1', '.1.'], ['p.P', '.p.']],
  dirt: [['sS', 'dd'], ['S.', 'd.'], ['1..1', '.11.'], ['5.'], ['5..', '..5'], ['1']],
  rock: [['.6.', '645', '122'], ['65', '11'], ['1.', '.1', '..1'], ['5'], ['1..', '.1.']],
  sand: [['5..', '.55'], ['2.', '.2'], ['sS', '22'], ['.w', 'w3']],
  shore: [['sS', '11'], ['.6.', '6S5', '.1.'], ['w.', '.w'], ['s.S', '1.1'], ['tt.', '..t']],
  snow: [['3..', '.33'], ['6'], ['.3', '3.'], ['3.3', '.2.']],
  ash: [['1.1', '.1.'], ['e'], ['5.', '.5'], ['1']],
  cave: [['5.', '11'], ['.5.', '543', '111'], ['0.', '.0', '..0'], ['4'], ['0..', '.00']],
  fungal: [['q'], ['.q.', 'qQq', '.1.'], ['4.4', '.3.'], ['Q', '2'], ['5.', '.4']],
  pave: [['m', 'm'], ['m.', '.m'], ['1'], ['.m.', 'mnm']],
};
const SP = { w: P.limewash[6], y: P.weld[5], o: P.gold2[2], p: P.plum[4], P: P.plum[5], s: P.stone[4], S: P.stone[6], d: P.dirt[1], l: P.russet[4], L: P.russet[3], t: P.bark[2], g: P.oak[4], n: P.oak[3], m: P.moss[2], e: C('#f2913a', 252), q: C('#4fd6b4', 252), Q: C('#c0f7d6', 252) };
const RAMP_OF = { GRASS: P.grass, MEADOW: P.meadow, FOREST: P.forest, LITTER: P.litter, DIRT: P.dirt, MUD: P.mud, SAND: P.sand, SHORE: P.sand, GRAVEL: P.rock, ROCK: P.rock, SNOW: P.snow, ASH: P.ash, JUNGLE: P.jungle, MARSH: P.willow, HEATH: P.meadow, COAST: P.meadow, TUNDRA: P.litter, CANYON: P.dirt, PALE: P.birch, COBBLE: P.stone, PAVE: P.stone, OLDROAD: P.stone, CAVE: P.rock, DAMP: P.cliff, FUNGAL: P.teal, LOWSTREET: P.slate };
const DENS = { grass: 0.62, meadow: 0.8, forest: 0.7, litter: 0.75, jungle: 0.85, marsh: 0.7, heath: 0.85, dirt: 0.3, rock: 0.35, sand: 0.22, shore: 0.4, snow: 0.18, ash: 0.35, cave: 0.42, fungal: 0.6, pave: 0.14 };

// ---- vertical faces
const strata = (R, moss = P.grass) => (x, d, H, y, s) => { // natural cliff: beds, vertical fractures, ledges
  const bed = Math.sin(d * 0.52 + vnoise(x * 0.05, y * 0.01, 5) * 5), crack = vnoise(x * 0.27, d * 0.06 + 3, 8), n = T(tex.mid, x, y) / 255;
  let v = 3.4 - (d / H) * 1.1 + (bed > 0.55 ? 1 : bed < -0.75 ? -1.1 : 0) + (n > 0.68 ? 0.8 : n < 0.3 ? -0.8 : 0);
  if (crack > 0.70) v -= 1.8; else if (crack > 0.64) v += 0.7; if (d > H - 3) v -= 1.1; if (d < 3) v -= 1.2; return shade(R, v); };
const FACES = {
  cliff: { fn: strata(P.cliff), top: null, lip: 1 }, rock: { fn: strata(P.rock), lip: 1 }, canyon: { fn: strata(P.brick), lip: 0 }, ice: { fn: strata(P.ice), lip: 1 }, basalt: { fn: strata(P.ash), lip: 0 },
  bank: { fn: (x, d, H) => shade(P.soil, 3 - d * 0.55 + (T(tex.mid, x, d * 3) > 160 ? 1 : 0)), lip: 1 },
  cave: { fn: (x, d, H, y) => { const n = T(tex.mid, x, y) / 255, c = vnoise(x * 0.16, d * 0.07, 12), b = vnoise(x * 0.06, 3, 17) * 6; let v = 3.6 - (Math.abs(d - 7 - b) / H) * 1.9 + (n > 0.66 ? 0.9 : n < 0.3 ? -0.9 : 0); if (c > 0.68) v -= 1.4; else if (c > 0.62) v += 0.8; if (d > H - 3) v -= 1.2; return shade(P.rock, v); }, lip: 0 },
  castle: { fn: (x, d, H, y) => { const c = WALLS_CASTLE(x, d, 4); return T(tex.soft, x, y) < 78 + d * 0.8 ? shade(P.moss, 1.4 + T(tex.fine, x, y) / 120) : d > H - 4 ? mix(c, P.ink[1], 0.35) : c; }, topR: P.stone },
  brick: { fn: (x, d, H) => { const c = WALLS_BRICK(x, d, 5); return d > H - 3 ? mix(c, P.ink[1], 0.35) : c; }, topR: P.brick },
  carillon: { fn: (x, d, H, y) => { if (d > 5 && d < 9) return shade(P.bronze, d === 6 ? 6 : 4 + ((x >> 1) & 1)); if (d > H - 5) return shade(P.verdi, 1); const i = x >> 4, lx = x & 15; if (lx > 12 && d > 9) return shade(P.verdi, lx === 13 ? 5 : 2); return shade(P.verdi, 3 + (T(tex.mid, x, y) > 170 ? 1 : T(tex.mid, x, y) < 70 ? -1 : 0) - (d - 8 < 2 ? 1 : 0) + (hash2f(i, d >> 3, 2) - 0.5)); }, topR: P.verdi },
  // interior walls: skirting, dado, plaster, picture rail
  plasterI: { fn: (x, d, H) => { if (d < 3) return shade(P.timber, 2 - (d === 2 ? 1 : 0)); if (d > H - 4) return shade(P.timber, d === H - 3 ? 4 : 2); const p = x % 48; if (p < 3 && p >= 0) return shade(P.timber, p === 0 ? 4 : p === 2 ? 1 : 3); return shade(P.plaster, 4 - (d < 7 ? 1 : 0) + (T(tex.soft, x, d) > 190 ? -1 : 0)); }, topR: P.umber, inner: 1 },
  woodI: { fn: (x, d, H) => { if (d < 3) return shade(P.timber, 1); if (d > H - 4) return shade(P.timber, d === H - 3 ? 4 : 1); const c = WALLS_PLANK(x, d, 6); return d < 7 ? mix(c, P.ink[1], 0.3) : c; }, topR: P.umber, inner: 1 },
  stoneI: { fn: (x, d, H) => { const c = WALLS_CASTLE(x, d, 9); return d < 5 ? mix(c, P.ink[1], 0.35) : d > H - 3 ? mix(c, P.ink[1], 0.4) : c; }, topR: P.stone, inner: 1 },
  paperI: { fn: (x, d, H) => { if (d < 3) return shade(P.gold2, d === 1 ? 3 : 1); if (d > H - 11) { const l = x % 12; return d === H - 10 ? shade(P.umber, 5) : d > H - 3 ? shade(P.umber, 1) : shade(P.umber, l === 0 ? 1 : l === 1 ? 4 : 3); } const a = ((x % 8) + 8) % 8, b = d % 8; return shade(P.madder, (a === 3 && b < 5) || (b === 2 && a > 1 && a < 5) ? 3 : 1.6); }, topR: P.umber, inner: 1 },
  limeI: { fn: (x, d, H) => (d < 2 ? shade(P.timber, 1) : d > H - 3 ? shade(P.stone, 2) : shade(P.limewash, 4 - (d < 6 ? 1 : 0) + (T(tex.soft, x, d) > 185 ? -1 : T(tex.mid, x, d) > 215 ? 1 : 0))), topR: P.stone, inner: 1 },
};
const WALLS_CASTLE = WALLS.stone(P.stone), WALLS_PLANK = WALLS.plank(P.timber);
export const FACE_ID = Object.keys(FACES), FACE = Object.fromEntries(FACE_ID.map((k, i) => [k, i]));
export const WALLH = { castle: 34, brick: 30, carillon: 38, plasterI: 34, woodI: 32, stoneI: 34, paperI: 38, limeI: 32, cave: 30 };

export function newFields() {
  const n = FW * FW, t = (CH + AP * 2) * (CH + AP * 2);
  return { H: new Float32Array(n), W: new Float32Array(n).fill(9), WPAL: new Uint8Array(n), FX: new Float32Array(n), FY: new Float32Array(n), R: new Float32Array(n).fill(9), RT: new Uint8Array(n), S: new Float32Array(n).fill(-9), M: new Uint8Array(n).fill(G.GRASS), D: new Float32Array(n).fill(9), DT: new Uint8Array(n), CK: new Uint8Array(n), wall: new Uint8Array(t), floor: new Uint8Array(t), wet: 0 };
}
// Corner index for tile offset (relative to the chunk origin); valid for -AP .. CH+AP
export const ci = (tx, ty) => (ty + AP) * FW + tx + AP;
export const ti = (tx, ty) => (ty + AP) * (CH + AP * 2) + tx + AP;

// Road kinds: [material, bridge style]
export const ROAD = { TRAIL: 0, DIRT: 1, COBBLE: 2, OLD: 3, BOARD: 4, PAVE: 5, LOW: 6 };
const ROADMAT = [G.DIRT, G.DIRT, G.COBBLE, G.OLDROAD, G.PLANK, G.PAVE, G.LOWSTREET];

const LV = 32; // px of rise per terrain level
const PN = 72; // extra rows painted above the chunk so faces continue across chunk seams

// Paint one chunk. Returns { rgba:Uint32Array(CPX*CPX), flags:Uint8Array(CC*CC), lvl:Uint8Array(CC*CC) }
export function paintChunk(f, cx, cy, seed, o = {}) {
  const { snow = 0, cliff = 'cliff', topDark = false } = o;
  const X0 = cx * CPX, Y0 = cy * CPX, W = CPX, HH = CPX + PN + 4, PX = 2; // PX: side padding columns
  const WW = W + PX * 2 + 8; const xo = 6; // extra columns to the left for side shadows
  const hg = new Int16Array(WW * HH), kd = new Uint8Array(WW * HH), wt = new Float32Array(WW * HH), rd = new Float32Array(WW * HH), mt = new Uint8Array(WW * HH);
  const { H, W: FWt, R, S, D } = f, sWarp = seed + 501;
  const defFace = FACE[cliff] + 1;
  // Every field is evaluated (domain-warped) on a 4px lattice and upsampled, so per-pixel work is table reads.
  let anyWall = false, anyFloor = false, anyS = false, anyW = false, anyR = false, anyD = false;
  for (let k = 0; k < f.wall.length; k++) { if (f.wall[k]) anyWall = true; if (f.floor[k]) anyFloor = true; }
  for (let k = 0; k < S.length; k++) { if (S[k] > -3) anyS = true; if (FWt[k] < 3) anyW = true; if (R[k] < 3) anyR = true; if (D[k] < 2) anyD = true; }
  const LG = 4, lw = Math.ceil(WW / LG) + 2, lh = Math.ceil(HH / LG) + 2, wlw = (lw >> 1) + 2, wlh = (lh >> 1) + 2;
  const warp = new Float32Array(wlw * wlh * 4), up = (n) => new Float32Array(lw * lh * n);
  for (let j = 0; j < wlh; j++) for (let i = 0; i < wlw; i++) { const x = X0 - xo + i * 8, y = Y0 - PN + j * 8, k = (j * wlw + i) * 4;
    warp[k] = (vnoise(x * 0.045, y * 0.045, sWarp) - 0.5) * 13 + (vnoise(x * 0.12, y * 0.12, sWarp + 2) - 0.5) * 6; warp[k + 1] = (vnoise(x * 0.045, y * 0.045, sWarp + 1) - 0.5) * 13 + (vnoise(x * 0.12, y * 0.12, sWarp + 3) - 0.5) * 6;
    warp[k + 2] = (vnoise(x * 0.009, y * 0.009, seed + 77) * 0.65 + vnoise(x * 0.028, y * 0.028, seed + 78) * 0.35) * 2 - 1; warp[k + 3] = vnoise(x * 0.07, y * 0.07, seed + 80) - 0.5; }
  const wat = (i, j, c) => { const a = i >> 1, b = j >> 1, k = (b * wlw + a) * 4 + c, u = (i & 1) / 2, v = (j & 1) / 2; return (warp[k] * (1 - u) + warp[k + 4] * u) * (1 - v) + (warp[k + wlw * 4] * (1 - u) + warp[k + wlw * 4 + 4] * u) * v; };
  const bil = (a, px, py) => { let x = px / TS + AP, y = py / TS + AP; x = x < 0 ? 0 : x > FW - 1.001 ? FW - 1.001 : x; y = y < 0 ? 0 : y > FW - 1.001 ? FW - 1.001 : y; const i = x | 0, j = y | 0, u = x - i, v = y - j, k = j * FW + i; return (a[k] * (1 - u) + a[k + 1] * u) * (1 - v) + (a[k + FW] * (1 - u) + a[k + FW + 1] * u) * v; };
  const near = (a, px, py) => { let x = (px / TS + AP + 0.5) | 0, y = (py / TS + AP + 0.5) | 0; x = x < 0 ? 0 : x > FW - 1 ? FW - 1 : x; y = y < 0 ? 0 : y > FW - 1 ? FW - 1 : y; return a[y * FW + x]; };
  const TW = CH + AP * 2, tileAt = (a, px, py) => { let x = Math.floor(px / TS) + AP, y = Math.floor(py / TS) + AP; x = x < 0 ? 0 : x > TW - 1 ? TW - 1 : x; y = y < 0 ? 0 : y > TW - 1 ? TW - 1 : y; return a[y * TW + x]; };
  const NF = 8, L = up(NF); // H W R S D  warpX warpY tone
  for (let j = 0; j < lh; j++) for (let i = 0; i < lw; i++) { const lx = i * LG - xo, ly = j * LG - PN, a = wat(i, j, 0), b = wat(i, j, 1), k = (j * lw + i) * NF;
    L[k] = bil(H, lx + a * 0.62, ly + b * 0.62); L[k + 1] = anyW ? bil(FWt, lx + a * 0.62, ly + b * 0.62) : 9; L[k + 2] = anyR ? bil(R, lx + a * 0.36, ly + b * 0.36) : 9; L[k + 3] = anyS ? bil(S, lx + a * 0.55, ly + b * 0.55) : -9; L[k + 4] = anyD ? bil(D, lx + a * 0.15, ly + b * 0.15) : 9; L[k + 5] = a; L[k + 6] = b; L[k + 7] = wat(i, j, 2); }
  const tn = new Float32Array(WW * HH), q = new Float64Array(NF), dq = new Float64Array(NF);

  // Pass 1: height, water, road and material per pixel
  for (let y = 0, k = 0; y < HH; y++) { const j = (y / LG) | 0, v = (y - j * LG) / LG, ly = y - PN, gy = y - PN + Y0;
    for (let x = 0; x < WW; x++, k++) {
      if ((x & 3) === 0) { const p0 = (j * lw + (x >> 2)) * NF, p1 = p0 + lw * NF; for (let c = 0; c < NF; c++) { const a = L[p0 + c] * (1 - v) + L[p1 + c] * v, b = L[p0 + NF + c] * (1 - v) + L[p1 + NF + c] * v; q[c] = a; dq[c] = (b - a) * 0.25; } }
      const lx = x - xo, gx = lx + X0; let lvl = Math.floor(q[0]); if (lvl < 0) lvl = 0;
      let h = lvl * LV, kind = defFace, m; const w = q[1], mid = T(tex.mid, gx, gy), r = anyR ? q[2] + (mid - 128) / 1000 : 9, a = q[5], b = q[6]; wt[k] = w; rd[k] = r; tn[k] = q[7];
      const fl = anyFloor ? tileAt(f.floor, lx, ly) : 0;
      if (fl) m = fl; else {
        const ragX = (T(tex.dot, gx, gy) - 128) / 40 + (T(tex.soft, gx + 20, gy) - 128) / 9, ragY = (T(tex.dot, gx + 31, gy + 17) - 128) / 40 + (T(tex.soft, gx, gy + 60) - 128) / 9;
        m = near(f.M, lx + a * 1.1 + ragX, ly + b * 1.1 + ragY);
        if (anyD && q[4] < 0) m = near(f.DT, lx, ly) || m;
        if (r < 0) { const rt = near(f.RT, lx, ly); if (rt !== ROAD.TRAIL || mid < 205 + r * -260) m = ROADMAT[rt]; }
        if (w < 0.42 && w >= 0 && r > 0 && m !== G.ICE) m = f.WPAL[0] === WP.lava ? G.BASALT : (w < 0.2 + (T(tex.soft, gx + 77, gy) - 128) / 700 ? G.SHORE : m);
      }
      if (w < 0 && !fl) { h -= 5; kind = 0; } // water sits below its banks
      if (anyS && !fl && q[3] > 0) { h += WALLH.cave; kind = FACE.cave + 1; m = G.VOID; }
      if (anyWall) { const wl = tileAt(f.wall, lx, ly); if (wl) { h += WALLH[FACE_ID[wl - 1]] || 32; kind = wl; m = G.VOID; } }
      hg[k] = h; kd[k] = kind; mt[k] = m;
      for (let c = 0; c < NF; c++) q[c] += dq[c];
    } }
  // Land beside water hangs a small earth bank over it, rather than a full cliff face
  for (let y = 0, k = 0; y < HH - 1; y++) for (let x = 0; x < WW; x++, k++) if (kd[k] === defFace && wt[k + WW] < 0 && hg[k] - hg[k + WW] === 5) kd[k] = FACE.bank + 1;
  // kd now means: which face hangs off this pixel's southern edge (0 = none, water)
  const out = new Uint32Array(W * W), fc = new Int16Array(WW * HH).fill(-1), fk = new Uint8Array(WW * HH), fh = new Uint8Array(WW * HH);
  // Pass 2: project faces down each column (monotonic stack)
  const sy = new Int16Array(64), sh = new Int16Array(64), sk = new Uint8Array(64);
  for (let x = 0; x < WW; x++) { let n = 0;
    for (let y = 0; y < HH; y++) { const k = y * WW + x, h = hg[k];
      for (let q = n - 1; q >= 0; q--) if (sy[q] + sh[q] - h >= y) { fc[k] = y - sy[q] - 1; fh[k] = Math.min(255, sh[q] - h); fk[k] = sk[q] === FACE.bank + 1 && fh[k] > 8 ? defFace : sk[q]; }
      if (fc[k] < 0 || h > sh[n - 1]) { while (n && sh[n - 1] <= h) n--; if (n > 60) n = 60; sy[n] = y; sh[n] = h; sk[n] = kd[k] || defFace; n++; }
    } }
  // Pass 3: colour
  const idx = (x, y) => (y + PN) * WW + x + xo;
  const snowAt = (x, y) => snow > 0 && (T(tex.soft, x + X0, y + Y0) / 255 * 0.7 + (tn[idx(x, y)] + 1) * 0.15) < snow * 1.05;
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const k = idx(x, y), gx = x + X0, gy = y + Y0; let c, h = hg[k], w = wt[k], r = rd[k], m = mt[k];
    const tone = tn[k], fl = anyFloor ? tileAt(f.floor, x, y) : 0;
    const road = r < 0, bridge = !fl && road && w < 0.25;
    if (fc[k] >= 0 && !(bridge && fk[k] === FACE.bank + 1) && !(fl && fk[k] === FACE.bank + 1)) { // ---------- vertical face
      const F_ = FACES[FACE_ID[fk[k] - 1]], d = fc[k], FH = fh[k], isBank = fk[k] === FACE.bank + 1;
      if (road && !isBank && F_.topR === undefined && fk[k] !== FACE.cave + 1) { // steps cut where a road climbs
        const st = (d % 6), rt = near(f.RT, x, y), RR = rt >= 2 ? P.stone : P.timber; c = r > -0.22 ? shade(rt >= 2 ? P.stone : P.dirt, 2) : st === 0 ? shade(RR, 6) : st === 1 ? shade(RR, 4) : st >= 5 ? shade(RR, 1) : shade(rt >= 2 ? P.stone : P.dirt, 3 + (T(tex.mid, gx, gy) > 150 ? 1 : 0));
      } else if (w < 0 && !isBank && !fl && fk[k] !== FACE.cave + 1) { out[y * W + x] = ((A_FALL << 24) | (near(f.WPAL, x, y) << 16) | ((T(tex.dot, gx, 7) & 255) << 8) | Math.min(255, d * 3)) >>> 0; continue; }
      else {
        c = F_.fn(gx, d, FH, gy, seed);
        if (F_.lip) { // turf hanging over the edge
          const mm = MAT[mt[(y + PN - d - 1) * WW + x + xo]] || MAT[1], RR = mm.lip; const hang = isBank ? 1 + (T(tex.dot, gx, gy - d) & 1) : 2 + ((T(tex.mid, gx * 3, 5 + ((gy - d) >> 4)) * 6) >> 8) + (T(tex.dot, gx, 3) & 1);
          if (RR && d < hang) c = shade(RR, d === hang - 1 ? 1 : d < 1 ? 4 : 2 + (T(tex.dot, gx, gy) > 150 ? 1 : 0)); else if (RR && d < hang + 2 && !isBank) c = mix(c, P.ink[1], 0.45);
          if (!isBank && RR && vnoise(gx * 0.11, gy * 0.05, seed + 6) > 0.74 && d < FH - 4) c = shade(RR, 1 + (T(tex.fine, gx, gy) >> 7) + (T(tex.dot, gx, gy) > 220 ? 1 : 0)); // clinging plants
        }
        if (snow && F_.lip && d < 3 + (T(tex.mid, gx, 9) >> 6) * snow) c = shade(P.snow, d < 2 ? 6 : 4);
        // edge darkening where the face turns away
        const l = fc[k - 1] < 0 && hg[k - 1] <= h, rr = fc[k + 1] < 0 && hg[k + 1] <= h; if (l) c = mix(c, C('#ffe9bd'), 0.22); if (rr) c = mix(c, P.ink[1], 0.45);
      }
    } else if (bridge) { // ---------------------------------------------------------------- bridge deck
      const rt = near(f.RT, x, y), wood = rt === ROAD.BOARD || rt === ROAD.TRAIL, eps = 4, gxr = bil(R, x + eps, y) - bil(R, x - eps, y), ew = Math.abs(gxr) < Math.abs(bil(R, x, y + eps) - bil(R, x, y - eps)) || Math.abs(gxr) < 0.02;
      if (wood) { const p = ((ew ? gx : gy) % 6 + 6) % 6; c = p === 5 ? shade(P.greywood, 0) : shade(P.greywood, 3 + hash2f(Math.floor((ew ? gx : gy) / 6), 3, seed) * 1.6 + (p === 0 ? 0.8 : 0)); if (r > -0.2) c = shade(P.timber, r > -0.1 ? 1 : 4); }
      else c = r > -0.34 ? (r > -0.08 ? shade(P.stone, 1) : r < -0.28 ? shade(P.stone, 1) : shade(P.stone, ((ew ? gx : gy) % 9 + 9) % 9 === 8 ? 3 : 6)) : MAT[G.COBBLE].fn(gx, gy, tone);
    } else if (w < 0 && !fl) { // ------------------------------------------------------------- water (shaded on the GPU)
      // side of a bridge above?
      let up = -1; for (let d = 1; d < 13; d++) { const q = k - d * WW; if (q >= 0 && rd[q] < 0 && wt[q] < 0.25 && fc[q] < 0) { up = d; break; } }
      if (up > 0) { const rt = near(f.RT, x, y - up), wood = rt === ROAD.BOARD || rt === ROAD.TRAIL; const arch = wood ? (gx % 20 > 3) && up > 3 : Math.sin(gx * 0.16) * 6 + up > 8; if (!arch) { c = wood ? shade(P.timber, up < 3 ? 2 : 1) : WALLS_CASTLE(gx, up, 3); c = mix(c, P.ink[1], 0.25 + up * 0.02); out[y * W + x] = c; continue; } }
      const pal = near(f.WPAL, x, y), depth = clamp(-w * 58, 0, 255) | 0, fx = bil(f.FX, x, y), fy = bil(f.FY, x, y), ang = fx || fy ? Math.round(((Math.atan2(fy, fx) + Math.PI) / (Math.PI * 2)) * 30) + 1 : 0;
      if (snow > 0.75 && pal === 0) { c = MAT[G.ICE].fn(gx, gy, tone); if (depth < 5) c = shade(P.ice, 6); out[y * W + x] = c; continue; }
      out[y * W + x] = ((A_WATER << 24) | (((pal << 5) | ang) << 16) | ((up > 0 ? 160 : fc[k - 14 * WW] >= 0 && k > 14 * WW ? 255 : 0) << 8) | depth) >>> 0; continue;
    } else if (m === G.VOID) { // --------------------------------------------------------------- tops of walls and rock
      const wl = anyWall ? tileAt(f.wall, x, y) : 0, FR = wl ? FACES[FACE_ID[wl - 1]] : null;
      if (FR) { const R_ = FR.topR, nl = hg[k - 1] < h, nr = hg[k + 1] < h, nu = hg[k - WW] < h, nd = hg[k + WW] < h; if (FR.inner) c = nd || nl || nr || nu ? shade(R_, 3) : shade(P.ink, 0); else { c = WALLS_CASTLE(gx, gy, 11); c = mix(c, C('#fff2c8'), 0.1); if (nl || nu) c = shade(R_, 6); if (nr) c = shade(R_, 2); if (nd) c = shade(R_, 7); if (T(tex.soft, gx, gy) < 92) c = shade(P.moss, 2 + (T(tex.fine, gx, gy) >> 6)); } }
      else { let e = 9; for (const [dx, dy] of [[-3, 0], [3, 0], [0, -3], [0, 3], [-2, -2], [2, 2]]) if (hg[k + dx + dy * WW] < h) { e = 3; break; } if (e > 3) for (const [dx, dy] of [[-6, 0], [6, 0], [0, -6], [0, 4]]) if (hg[k + dx + dy * WW] < h) { e = 6; break; } c = e === 3 ? shade(P.rock, 2 + (T(tex.mid, gx, gy) > 140 ? 1 : 0)) : e === 6 ? (T(tex.fine, gx, gy) > 130 ? shade(P.rock, 1) : P.ink[1]) : P.ink[0]; }
    } else { // --------------------------------------------------------------------------- ordinary ground
      const M = MAT[m], pr = M.pri; c = M.fn(gx, gy, tone, anyD ? near(f.CK, x, y) & 1 : 0);
      if (road && m !== G.VOID && !fl) { const rt = near(f.RT, x, y); if (rt === ROAD.DIRT && r < -0.45 && r > -0.72) c = mix(c, P.dirt[1], T(tex.mid, gx, gy) > 96 ? 0.36 : 0); }
      if (snow && M.lip && snowAt(x, y)) { c = shade(P.snow, T(tex.soft, gx + 40, gy) > 150 ? 6 : 5); if (!snowAt(x, y + 1)) c = shade(P.snow, 3); }
      else if (!fl) { // lips between materials
        const up1 = mt[k - WW], up2 = mt[k - WW * 2], dn = mt[k + WW], lf = mt[k - 1], ri = mt[k + 1], hi = (q) => q !== m && MAT[q].lip && MAT[q].pri > pr && !(rd[k] < 0 && false);
        const grassUp = hi(up1) && fc[k - WW] < 0, grassUp2 = hi(up2) && fc[k - 2 * WW] < 0;
        if (grassUp) c = mix(c, C('#2a1f38'), 0.5); else if (grassUp2) c = mix(c, C('#2a1f38'), 0.26); else if (hi(lf) && fc[k - 1] < 0) c = mix(c, C('#2a1f38'), 0.3);
        if (M.lip) { const lo = (q) => q !== m && MAT[q].pri < pr - 4 && q !== G.VOID; if (lo(dn)) c = shade(M.lip, 1); else if (lo(ri)) c = shade(M.lip, 2); else if (lo(up1) || lo(lf)) c = shade(M.lip, 5); }
      }
      if (w < 0.55 && w >= 0 && !M.lip && !fl) c = mix(c, C('#2a2440'), w < 0.2 ? 0.3 : 0.14); // damp margin
    }
    // terrain rims: edges where the ground drops away to the side or behind
    if (fc[k] < 0 && m !== G.VOID && !bridge) {
      const lvl = Math.floor(h / LV), low = (q) => hg[q] < h - 8 && fc[q] < 0;
      if (lvl > 0 && !road) { const u = low(k - WW), l = low(k - 1), r1 = low(k + 1), l2 = low(k - 3), r2 = low(k + 3), u2 = low(k - 3 * WW), d1 = hg[k + WW] < h - 8;
        if (u || l) c = mix(shade(P.cliff, 1), c, 0.15); else if (r1) c = shade(P.cliff, 0); else if (d1) c = MAT[m].lip ? shade(MAT[m].lip, 5) : mix(c, C('#ffffff'), 0.25); else if (r2) c = mix(c, P.ink[1], 0.3); else if (l2 || u2) c = mix(c, C('#fff2c8'), 0.22); }
      // shadow of higher ground and walls to the west, plus occlusion at the foot of faces
      let s = 0; for (let d = 1; d <= 6; d++) if (hg[k - d] > h + 8) { s = d < 4 ? 0.42 : ((x + y) & 1 ? 0.36 : 0.12); break; }
      if (!s && hg[k + 1] > h + 8) s = 0.3; const uf = fc[k - WW] >= 0 ? 1 : fc[k - 2 * WW] >= 0 ? 2 : fc[k - 4 * WW] >= 0 ? 3 : 0; if (uf && fh[k - (uf === 1 ? 1 : uf === 2 ? 2 : 4) * WW] > 8) s = Math.max(s, uf === 1 ? 0.5 : uf === 2 ? 0.38 : 0.2);
      if (s && !(road && lvl > 0 && s < 0.5)) c = mix(c, C('#1c1636'), s);
    }
    if (c >>> 24 === A_WATER || c >>> 24 === A_FALL) c = withA(c, 255);
    out[y * W + x] = c;
  }
  // Pass 4: stamps, on a jittered world lattice so they cross chunk seams
  const cell = 9;
  for (let j = Math.floor((Y0 - 6) / cell); j <= (Y0 + W) / cell; j++) for (let i = Math.floor((X0 - 6) / cell); i <= (X0 + W) / cell; i++) {
    const q = hash2(i, j, seed + 900), px = i * cell + (q & 7) - X0, py = j * cell + ((q >> 3) & 7) - Y0; if (px < -5 || py < -5 || px >= W || py >= W) continue;
    const qx = clamp(px + 1, 0, W - 1), qy = clamp(py + 1, 0, W - 1), k = idx(qx, qy); if (fc[k] >= 0 || wt[k] < 0.05) continue; const m = mt[k], M = MAT[m]; if (!M.marks) continue;
    const roll = ((q >> 6) & 1023) / 1023, tone = tn[k]; let dens = DENS[M.marks]; if (roll > dens * (0.75 + tone * 0.5)) continue;
    if (snow && M.lip && snowAt(qx, qy)) continue;
    const set = ST[M.marks], st = set[(q >>> 16) % set.length], RR = RAMP_OF[M.name] || P.stone, flip = (q >> 25) & 1;
    for (let b = 0; b < st.length; b++) for (let a = 0; a < st[b].length; a++) { const ch = st[b][flip ? st[b].length - 1 - a : a]; if (ch === '.') continue; const X = px + a, Y = py + b; if (X < 0 || Y < 0 || X >= W || Y >= W) continue; const kk = idx(X, Y); if (mt[kk] !== m || fc[kk] >= 0 || wt[kk] < 0) continue; out[Y * W + X] = ch >= '0' && ch <= '9' ? shade(RR, +ch) : SP[ch] || shade(RR, 4); }
  }
  // Pass 5: collision cells
  const flags = new Uint8Array(CC * CC), lvl = new Uint8Array(CC * CC);
  for (let y = 0; y < CC; y++) for (let x = 0; x < CC; x++) {
    const px = x * 8 + 4, py = y * 8 + 4, k = idx(px, py), fl = anyFloor ? tileAt(f.floor, px, py) : 0; let v = 0; { const X = px + xo, Y = py + PN, p0 = ((Y >> 2) * lw + (X >> 2)) * NF; lvl[y * CC + x] = clamp(Math.floor(L[p0]), 0, 15); }
    const road = rd[k] < 0, w = wt[k];
    if (mt[k] === G.VOID) v |= F.SOLID;
    if (fc[k] >= 0 && fh[k] > 8) { v |= F.FACE; if (road && fk[k] !== FACE.cave + 1 && FACES[FACE_ID[fk[k] - 1]].topR === undefined) v |= F.RAMP; if (w < 0 && !road) v |= F.FALL; }
    if (w < 0 && !fl) { if (road) v |= F.BRIDGE; else v |= F.WATER | (w < -0.9 ? F.DEEP : 0); }
    if (road) v |= F.RAMP; flags[y * CC + x] = v;
  }
  return { rgba: out, flags, lvl };
}
