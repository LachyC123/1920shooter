import { hash2, hash2f, Rng } from '../core/rng.js';
import { fbm, gnoise, ridged, vnoise, clamp, smooth, lerp } from '../core/noise.js';
import { REGIONS, LAND, ISLES, RI } from './regions.js';

// The macro world: a 512x512 lattice, one cell per 32x32-tile chunk, i.e. 16384 x 16384 tiles.
// Generated in geographical order: land, elevation, climate, water, regions, then people and roads.
export const MW = 512, SEA = 0.3;
export const AMBER = { x: 170, y: 238, w: 14, h: 12 }; // authored rectangle, in chunks

export class Macro {
  constructor(seed = 1920) {
    this.seed = seed; const n = MW * MW, t0 = now();
    this.elev = new Float32Array(n); this.moist = new Float32Array(n); this.temp = new Float32Array(n); this.fill = new Float32Array(n);
    this.region = new Uint8Array(n); this.down = new Int32Array(n).fill(-1); this.flow = new Float32Array(n); this.river = new Float32Array(n); this.lake = new Uint8Array(n); this.road = new Uint8Array(n);
    this.landform(); this.hydrology(); this.climate(); this.settle(); this.roads(); this.ms = now() - t0;
  }
  i(x, y) { return clamp(y, 0, MW - 1) * MW + clamp(x, 0, MW - 1); }
  landform() {
    const s = this.seed;
    for (let y = 0, k = 0; y < MW; y++) for (let x = 0; x < MW; x++, k++) {
      // regions: weighted Voronoi with warped borders, so frontiers wander like real ones
      const wx = x + fbm(x * 0.022, y * 0.022, s + 1, 3) * 24 + gnoise(x * 0.13, y * 0.13, s + 11) * 4, wy = y + fbm(x * 0.022, y * 0.022, s + 2, 3) * 24 + gnoise(x * 0.13, y * 0.13, s + 12) * 3;
      let b1 = 1e9, b2 = 1e9, r1 = 0, r2 = 0;
      for (let i = 0; i < REGIONS.length; i++) { const R = REGIONS[i], d = Math.hypot(wx - R.cx, wy - R.cy) / R.w; if (d < b1) { b2 = b1; r2 = r1; b1 = d; r1 = i; } else if (d < b2) { b2 = d; r2 = i; } }
      this.region[k] = r1; const t = clamp(0.5 - (b2 - b1) / 26, 0, 0.5), A = REGIONS[r1], B = REGIONS[r2];
      let land = 0; for (const [cx, cy, rx, ry, q] of LAND) { const dx = (wx - cx) / rx, dy = (wy - cy) / ry, d = dx * dx + dy * dy; if (d < 1.9) land += q * Math.exp(-d * 1.55); }
      let isle = 0; for (const [cx, cy, rx, ry, q] of ISLES) { const dx = (x - cx) / rx, dy = (y - cy) / ry, d = dx * dx + dy * dy; if (d < 2) isle += q * Math.exp(-d * 1.2) * smooth(0.1, 0.52, gnoise(x * 0.085, y * 0.085, s + 5) + 0.12 * gnoise(x * 0.3, y * 0.3, s + 6)) * 1.7; }
      const edge = Math.min(x, y, MW - 1 - x, MW - 1 - y) / 22, coast = fbm(x * 0.03, y * 0.03, s + 3, 5) * 0.34;
      let l = Math.max(land * 0.74, isle) + coast * (0.35 + land) - (edge < 1 ? (1 - edge) * 0.9 : 0); // 0.42 is the shoreline
      const inland = clamp((l - 0.42) * 2.2, -1, 1), base = lerp(A.elev, B.elev, t), relief = lerp(A.relief, B.relief, t);
      let e = inland > 0 ? SEA + 0.012 + (base - SEA) * Math.pow(inland, 0.6) + relief * 0.22 * (ridged(x * 0.045, y * 0.045, s + 7, 4) - 0.35) * smooth(0, 0.35, inland) + fbm(x * 0.11, y * 0.11, s + 8, 3) * 0.035 * smooth(0, 0.2, inland) : SEA + inland * 0.3;
      if (inland > 0) e = Math.max(e, SEA + 0.006);
      if (A.id === 'drowned' && inland > 0) e = SEA + 0.01 + (e - SEA) * 0.3 + (gnoise(x * 0.31, y * 0.31, s + 9) - 0.12) * 0.03;
      this.elev[k] = e; this.temp[k] = lerp(A.temp, B.temp, t); this.moist[k] = lerp(A.moist, B.moist, t) + fbm(x * 0.05, y * 0.05, s + 10, 3) * 0.16;
    }
    // Amberlow is authored; give it gentle ground rising north toward the Ironspine
    for (let y = AMBER.y - 3; y < AMBER.y + AMBER.h + 3; y++) for (let x = AMBER.x - 3; x < AMBER.x + AMBER.w + 3; x++) {
      const k = this.i(x, y), dx = Math.max(AMBER.x - x, 0, x - AMBER.x - AMBER.w + 1), dy = Math.max(AMBER.y - y, 0, y - AMBER.y - AMBER.h + 1), q = smooth(4, 0, Math.hypot(dx, dy)), v = (y - AMBER.y) / AMBER.h;
      this.elev[k] = lerp(this.elev[k], 0.47 - v * 0.09, q); this.region[k] = q > 0.4 ? RI.amberlow : this.region[k]; }
  }
  // Priority-flood depression filling, then steepest-descent flow accumulation.
  hydrology() {
    const n = MW * MW, e = this.elev, f = this.fill, done = new Uint8Array(n), heap = new Heap(n); f.set(e);
    for (let k = 0; k < n; k++) { const x = k % MW, y = (k / MW) | 0; if (x === 0 || y === 0 || x === MW - 1 || y === MW - 1 || e[k] < SEA) { let shore = x === 0 || y === 0 || x === MW - 1 || y === MW - 1; if (!shore) for (const d of N8) if (e[k + d] >= SEA) { shore = true; break; } done[k] = 1; if (shore) heap.push(k, e[k]); } }
    const order = [];
    while (heap.n) { const k = heap.pop(), x = k % MW, y = (k / MW) | 0; if (e[k] >= SEA) order.push(k);
      for (let q = 0; q < 8; q++) { const nx = x + DX[q], ny = y + DY[q]; if (nx < 0 || ny < 0 || nx >= MW || ny >= MW) continue; const j = ny * MW + nx; if (done[j]) continue; done[j] = 1; this.down[j] = k; f[j] = Math.max(e[j], f[k] + 1e-5 + hash2f(nx, ny, this.seed) * 4e-5); heap.push(j, f[j]); } }
    for (let k = 0; k < n; k++) this.flow[k] = e[k] >= SEA ? 0.25 + clamp(this.moist[k], 0, 1.1) * 1.1 : 0;
    // The authored River Lull leaves Amberlow on its eastern edge; give it a source so it runs on to the sea
    const ex = this.i(AMBER.x + AMBER.w, AMBER.y + 10); this.flow[ex] += 90;
    for (let i = order.length - 1; i >= 0; i--) { const k = order[i], d = this.down[k]; if (d >= 0) this.flow[d] += this.flow[k]; if (f[k] - e[k] > 0.013) this.lake[k] = 1; }
    for (let k = 0; k < n; k++) { const x = k % MW, y = (k / MW) | 0, inA = x >= AMBER.x && x < AMBER.x + AMBER.w && y >= AMBER.y && y < AMBER.y + AMBER.h; if (inA) { this.lake[k] = 0; continue; } if (e[k] >= SEA && this.flow[k] > 46) this.river[k] = clamp(0.7 + Math.sqrt(this.flow[k] - 46) * 0.075, 0.7, 5.5); }
  }
  climate() { for (let k = 0; k < MW * MW; k++) { if (this.river[k]) for (const d of N8) if (this.moist[k + d] !== undefined) this.moist[k + d] = Math.max(this.moist[k + d], 0.6); this.temp[k] -= Math.max(0, this.elev[k] - 0.6) * 0.9; } }
  land(x, y) { return this.elev[this.i(x, y)] >= SEA + 0.004; }
  // Deterministic wandering point inside a cell; rivers and roads thread these
  node(x, y, s = 0) { return [(x + 0.5 + (hash2f(x, y, this.seed + 40 + s) - 0.5) * 0.62) * 32, (y + 0.5 + (hash2f(x, y, this.seed + 41 + s) - 0.5) * 0.62) * 32]; }
  settle() {
    const c = [], s = this.seed;
    for (let y = 6; y < MW - 6; y++) for (let x = 6; x < MW - 6; x++) {
      const k = y * MW + x, e = this.elev[k]; if (e < SEA + 0.006 || this.lake[k]) continue; if (x > AMBER.x - 3 && x < AMBER.x + AMBER.w + 3 && y > AMBER.y - 3 && y < AMBER.y + AMBER.h + 3) continue;
      const R = REGIONS[this.region[k]]; let v = R.settle * 0.5, coast = 0, riv = 0;
      for (let q = 0; q < 8; q++) { const j = k + DY[q] * MW + DX[q]; if (this.elev[j] < SEA) coast = 1; if (this.river[j]) riv = Math.max(riv, this.river[j]); }
      v += riv ? 0.35 + Math.min(0.3, riv * 0.07) : 0; v += coast * 0.3; v += (this.moist[k] > 0.35 && this.moist[k] < 0.8 ? 0.2 : 0); v -= Math.max(0, e - 0.62) * 1.2; v += hash2f(x, y, s + 60) * 0.5;
      if (riv > 2.4 || this.river[k] > 2) v -= 0.35; c.push([v, x, y, coast, riv]);
    }
    c.sort((a, b) => b[0] - a[0]); this.towns = []; const grid = new Map();
    const near = (x, y, r) => { for (const t of this.towns) if (Math.abs(t.x - x) < r && Math.abs(t.y - y) < r && Math.hypot(t.x - x, t.y - y) < r) return true; return false; };
    const per = {}; for (const [v, x, y, coast, riv] of c) {
      const ri = this.region[y * MW + x], R = REGIONS[ri], sp = 8.5 / Math.sqrt(R.settle); if (this.towns.length >= 190) break; if (v < 0.62) break; if ((per[ri] || 0) > 5 + R.settle * 9 || near(x, y, sp)) continue; per[ri] = (per[ri] || 0) + 1;
      const e = this.elev[y * MW + x], h = hash2f(x, y, s + 61), first = per[ri] === 1;
      let kind = coast ? 'fishing' : e > 0.62 ? 'mining' : R.id === 'golden' || R.id === 'salt_road' || R.id === 'glass_steppe' ? 'trading' : 'farming', size = first ? (R.id === 'imperial' ? 5 : 3) : h > 0.86 ? 3 : h > 0.5 ? 2 : h > 0.16 ? 1 : 0; if (size === 0) kind = 'homestead'; if (h > 0.4 && h < 0.46) kind = 'outpost';
      this.towns.push({ id: this.towns.length, x, y, size, kind, region: ri, coast, river: riv, capital: first });
    }
    this.townAt = new Map(this.towns.map((t) => [t.y * MW + t.x, t]));
    // two anchors so the wide world joins Amberlow's authored roads
    this.gates = [{ x: AMBER.x + AMBER.w, y: AMBER.y + 6, gate: 'east' }, { x: AMBER.x - 1, y: AMBER.y + 7, gate: 'west' }, { x: AMBER.x + 7, y: AMBER.y + AMBER.h, gate: 'south' }];
  }
  roads() {
    const pts = [...this.towns, ...this.gates], n = pts.length, edges = [];
    this.landId = this.label();
    for (let i = 0; i < n; i++) { const ds = []; for (let j = 0; j < n; j++) if (i !== j) { const d = Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y); if (d < 44 && this.landId[pts[i].y * MW + pts[i].x] === this.landId[pts[j].y * MW + pts[j].x]) ds.push([d, j]); } ds.sort((a, b) => a[0] - b[0]); for (const [d, j] of ds.slice(0, 4)) edges.push([d, Math.min(i, j), Math.max(i, j)]); }
    edges.sort((a, b) => a[0] - b[0]); const par = pts.map((_, i) => i), find = (a) => (par[a] === a ? a : (par[a] = find(par[a]))); this.roadEdges = new Map(); const seen = new Set();
    for (const [d, i, j] of edges) { const key = i * 1000 + j; if (seen.has(key)) continue; seen.add(key); const a = find(i), b = find(j); if (a === b && !(d < 15 && hash2f(i, j, this.seed + 70) < 0.28)) continue; par[a] = b; this.path(pts[i], pts[j]); }
  }
  label() { const L = new Int32Array(MW * MW), st = []; let id = 0; for (let k0 = 0; k0 < MW * MW; k0++) { if (L[k0] || this.elev[k0] < SEA) continue; id++; st.push(k0); L[k0] = id; while (st.length) { const k = st.pop(); for (const d of N8) { const j = k + d; if (j >= 0 && j < MW * MW && !L[j] && this.elev[j] >= SEA) { L[j] = id; st.push(j); } } } } return L; }
  path(a, b) { // A* preferring valleys, fords and roads that already exist
    const g = new Map(), from = new Map(), h = new Heap(4096), s = a.y * MW + a.x, t = b.y * MW + b.x; g.set(s, 0); h.push(s, 0); let it = 0;
    while (h.n && it++ < 30000) { const k = h.pop(); if (k === t) break; const x = k % MW, y = (k / MW) | 0, gk = g.get(k);
      for (let q = 0; q < 8; q++) { const nx = x + DX[q], ny = y + DY[q], j = ny * MW + nx; if (nx < 2 || ny < 2 || nx > MW - 3 || ny > MW - 3 || this.elev[j] < SEA) continue; if (nx >= AMBER.x && nx < AMBER.x + AMBER.w && ny >= AMBER.y && ny < AMBER.y + AMBER.h) continue;
        let c = q < 4 ? 1 : 1.42; c += Math.abs(this.elev[j] - this.elev[k]) * 30 + Math.max(0, this.elev[j] - 0.62) * 5; if (this.lake[j]) c += 14; if (this.river[j]) c += 1.6 + this.river[j]; if (this.road[j]) c *= 0.42;
        const v = gk + c; if (v < (g.get(j) ?? 1e9)) { g.set(j, v); from.set(j, k); h.push(j, v + Math.hypot(nx - b.x, ny - b.y) * 0.8); } } }
    if (!from.has(t)) return; let k = t; const big = Math.max(a.size || 1, b.size || 1) >= 3 ? 2 : 1;
    while (k !== s) { const p = from.get(k), key = Math.min(k, p) * 8 + dirIdx(Math.min(k, p), Math.max(k, p)); this.roadEdges.set(key, Math.max(big, this.roadEdges.get(key) || 0)); this.road[k] = Math.max(this.road[k], big); this.road[p] = Math.max(this.road[p], big); k = p; }
  }
  // Road segments touching a cell neighbourhood: [ax, ay, bx, by, class] in tiles
  roadSegs(x0, y0, x1, y1) { const out = []; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const k = this.i(x, y); if (!this.road[k]) continue; for (let d = 0; d < 4; d++) { const c = this.roadEdges.get(k * 8 + d); if (!c) continue; const nx = x + [1, 0, 1, -1][d], ny = y + [0, 1, 1, 1][d]; out.push([...this.node(x, y, 7), ...this.node(nx, ny, 7), c]); } } return out; }
  riverSegs(x0, y0, x1, y1) { const out = []; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const k = this.i(x, y); if (!this.river[k]) continue; const d = this.down[k]; if (d < 0) continue; const w1 = this.river[d] || this.river[k] * 1.3; out.push([...this.node(x, y), ...this.node(d % MW, (d / MW) | 0), this.river[k], w1]); } return out; }
}
const DX = [1, 0, -1, 0, 1, -1, -1, 1], DY = [0, 1, 0, -1, 1, 1, -1, -1], N8 = DX.map((d, i) => DY[i] * MW + d);
const dirIdx = (a, b) => { const d = b - a; return d === 1 ? 0 : d === MW ? 1 : d === MW + 1 ? 2 : 3; };
const now = () => (typeof performance !== 'undefined' ? performance.now() : 0);
export class Heap { constructor(cap) { this.k = new Int32Array(cap + 1); this.v = new Float32Array(cap + 1); this.n = 0; }
  push(k, v) { if (this.n + 1 >= this.k.length) { const a = new Int32Array(this.k.length * 2), b = new Float32Array(this.k.length * 2); a.set(this.k); b.set(this.v); this.k = a; this.v = b; } let i = this.n++; while (i > 0) { const p = (i - 1) >> 1; if (this.v[p] <= v) break; this.k[i] = this.k[p]; this.v[i] = this.v[p]; i = p; } this.k[i] = k; this.v[i] = v; }
  pop() { const r = this.k[0], k = this.k[--this.n], v = this.v[this.n]; let i = 0; for (;;) { let c = i * 2 + 1; if (c >= this.n) break; if (c + 1 < this.n && this.v[c + 1] < this.v[c]) c++; if (this.v[c] >= v) break; this.k[i] = this.k[c]; this.v[i] = this.v[c]; i = c; } this.k[i] = k; this.v[i] = v; return r; } }
