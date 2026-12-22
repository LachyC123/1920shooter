import { hash2, hash2f, Rng } from '../core/rng.js';
import { vnoise, gnoise, fbm, clamp, smooth, lerp, segDist, segOut, polySdf } from '../core/noise.js';
import { CH, AP, FW, CC, G, F, WP, ROAD, MATS, newFields, ci, ti, paintChunk, FACE } from '../art/ground.js';
import { Macro, MW, SEA, AMBER } from './macro.js';
import { REGIONS, RI } from './regions.js';
import { buildAmberlow } from './amberlow.js';
import { townOverlay } from './settlement.js';
import { wildPoi } from './poi.js';
import { greatNear, greatOverlay } from './greats.js';
import { underChunk } from './underground.js';
import { house } from '../art/build.js';

// Deterministic chunk generation. generate(z, cx, cy) -> everything needed to show and simulate one chunk.
export const GEN_VERSION = 6;
const RANK = [0, 1, 3, 2, 4, 5, 5]; // where two road surfaces meet, the better one wins
export class WorldGen {
  constructor(seed = 1920, season = 'summer') {
    this.seed = seed; this.season = season; this.m = new Macro(seed); this.townCache = new Map(); this.F = newFields();
    this.amber = buildAmberlow(this); // { 0: Overlay, 1: Overlay, 2: Overlay }
  }
  overlays(z, cx, cy) {
    const out = [], a = this.amber[z]; if (a) { const o = a.at(cx, cy); if (o) out.push(o); }
    if (z === 0) for (const t of this.townsNear(cx, cy)) { const o = this.town(t).at(cx, cy); if (o) out.push(o); }
    if (z === 0) { const q = greatNear(this, cx, cy), o = q && greatOverlay(this, q).at(cx, cy); if (o) out.push(o); }
    return out;
  }
  townsNear(cx, cy) { const out = []; for (let y = cy - 2; y <= cy + 2; y++) for (let x = cx - 2; x <= cx + 2; x++) { const t = this.m.townAt.get(y * MW + x); if (t) out.push(t); } return out; }
  town(t) { let o = this.townCache.get(t.id); if (!o) { if (this.townCache.size > 24) this.townCache.delete(this.townCache.keys().next().value); this.townCache.set(t.id, (o = townOverlay(this, t))); } return o; }
  inAmber(cx, cy) { return cx >= AMBER.x && cx < AMBER.x + AMBER.w && cy >= AMBER.y && cy < AMBER.y + AMBER.h; }
  // ---- continuous macro samples at tile coordinates
  mac(a, tx, ty) { const x = tx / 32 - 0.5, y = ty / 32 - 0.5, i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, m = this.m, su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v); return lerp(lerp(a[m.i(i, j)], a[m.i(i + 1, j)], su), lerp(a[m.i(i, j + 1)], a[m.i(i + 1, j + 1)], su), sv); }
  regionAt(tx, ty) { const s = this.seed, wx = tx + gnoise(tx * 0.02, ty * 0.02, s + 201) * 26 + gnoise(tx * 0.11, ty * 0.11, s + 203) * 5, wy = ty + gnoise(tx * 0.02, ty * 0.02, s + 202) * 26 + gnoise(tx * 0.11, ty * 0.11, s + 204) * 5; return this.m.region[this.m.i(Math.floor(wx / 32), Math.floor(wy / 32))]; }
  forest(tx, ty, R) { const s = this.seed, n = fbm(tx * 0.017, ty * 0.017, s + 210, 3) * 0.5 + 0.5, d = vnoise(tx * 0.09, ty * 0.09, s + 211); return clamp((n - R.open * 0.72) * 3.2 + (d - 0.5) * 0.7, 0, 1); }
  level(tx, ty, R, e) { const s = this.seed, base = 0.5 + Math.max(0, (e - 0.4) * 10.5), hill = fbm(tx * 0.016, ty * 0.016, s + 220, 3), det = gnoise(tx * 0.06, ty * 0.06, s + 224); return base + Math.max(0, hill * 2.6 - 0.12) * (0.35 + R.relief * 2.1) * smooth(SEA + 0.005, SEA + 0.04, e) + det * 0.22 * R.relief; }

  generate(z, cx, cy, opts = {}) {
    const season = opts.season || this.season; if (z > 0) return underChunk(this, z, cx, cy, season);
    const f = this.F, X = cx * CH, Y = cy * CH, s = this.seed, m = this.m, ov = this.overlays(0, cx, cy), inA = this.inAmber(cx, cy);
    f.R.fill(9); f.RT.fill(0); f.W.fill(9); f.D.fill(9); f.DT.fill(0); f.CK.fill(0); f.wall.fill(0); f.floor.fill(0); f.WPAL.fill(0); f.FX.fill(0); f.FY.fill(0); f.S.fill(-9);
    const rs = m.riverSegs(cx - 2, cy - 2, cx + 2, cy + 2), rds = m.roadSegs(cx - 2, cy - 2, cx + 2, cy + 2), fo = new Float32Array(FW * FW), rg = new Uint8Array(FW * FW);
    const wildW = !inA, C0 = REGIONS[m.region[m.i(cx, cy)]];
    for (let j = 0; j < FW; j++) for (let i = 0; i < FW; i++) {
      const k = j * FW + i, x = X + i - AP, y = Y + j - AP, ri = this.regionAt(x, y), Rg = REGIONS[ri]; rg[k] = ri;
      let e = this.mac(m.elev, x, y), w = 9, fl = 0, fx = 0, fy = 0, h, r = 9, rt = 0;
      const ed = e + gnoise(x * 0.05, y * 0.05, s + 230) * 0.008; w = clamp((ed - SEA) * 130, -9, 9); f.WPAL[k] = e < SEA + 0.02 ? (Rg.water === WP.lava ? WP.lava : Rg.water === WP.ice ? WP.ice : e < SEA - 0.03 ? (Rg.water === WP.tropic ? WP.tropic : WP.deep) : Rg.water) : Rg.water;
      h = this.level(x, y, Rg, e); const coastal = smooth(1, 7, w); h = lerp(Math.min(h, 0.5), h, coastal);
      if (wildW) {
        const lx = x + gnoise(x * 0.034375, y * 0.034375, 77) * 10.9, ly = y + gnoise(x * 0.034375, y * 0.034375, 78) * 10.9, lk = this.mac(m.lake, lx, ly); /* the same bend the chart draws */ if (lk > 0.2) { const q = (0.56 - lk + gnoise(x * 0.07, y * 0.07, s + 231) * 0.14) * 16; if (q < w) { w = q; } const lv = Math.floor(0.5 + Math.max(0, (this.mac(m.fill, lx, ly) - 0.4) * 10.5)) + 0.5; h = lerp(h, lv, smooth(0.2, 0.42, lk)); }
        const mx = x + gnoise(x * 0.055, y * 0.055, s + 232) * 5.5, my = y + gnoise(x * 0.055, y * 0.055, s + 233) * 5.5;
        for (const q of rs) { const d = segDist(mx, my, q[0], q[1], q[2], q[3]), hw = lerp(q[4], q[5], segOut.t), v = d - hw; if (v < w) { w = v; const l = Math.hypot(q[2] - q[0], q[3] - q[1]) || 1; if (v < 1) { fx = (q[2] - q[0]) / l; fy = (q[3] - q[1]) / l; fl = 1; } } }
      }
      const wx = x + gnoise(x * 0.07, y * 0.07, s + 234) * 2.6, wy = y + gnoise(x * 0.07, y * 0.07, s + 235) * 2.6;
      for (const q of rds) { const big = q[4] > 1, d = segDist(wx, wy, q[0], q[1], q[2], q[3]) - (big ? 1.7 : 1.05); if (d < r) { r = d; rt = Rg.road === 2 && big ? ROAD.OLD : ROAD.DIRT; } }
      let fr = this.forest(x, y, Rg) * smooth(0.6, 3, w) * smooth(0.5, 3.5, r);
      let M = this.groundMat(Rg, x, y, fr, h, w, season);
      // overlays
      for (const o of ov) {
        for (const q of o.raises) { const d = Math.hypot((x - q.x) / q.rx, (y - q.y) / q.ry) + gnoise(x * 0.09, y * 0.09, s + 236) * 0.13; h += q.by * smooth(1 + q.soft, 1 - q.soft, d); }
        for (const q of o.flats) { const d = Math.hypot(x - q.x, y - q.y), t = smooth(q.r + 14, q.r, d); if (t > 0) { const lv = q.level ?? (q.level = Math.floor(this.level(q.x, q.y, REGIONS[this.regionAt(q.x, q.y)], this.mac(m.elev, q.x, q.y))) + 0.5); h = lerp(h, lv, t); } }
        for (const q of o.rivers) { const d = segDist(x + gnoise(x * 0.08, y * 0.08, s + 237) * 1.6, y + gnoise(x * 0.08, y * 0.08, s + 238) * 1.6, q[0], q[1], q[2], q[3]) - lerp(q[4], q[5], segOut.t); if (d < w) { w = d; f.WPAL[k] = q[6]; if (d < 1) { const l = Math.hypot(q[2] - q[0], q[3] - q[1]) || 1; fx = (q[2] - q[0]) / l; fy = (q[3] - q[1]) / l; } } }
        for (const q of o.lakes) { const d = (Math.hypot((x - q.x) / q.rx, (y - q.y) / q.ry) - 1 + gnoise(x * 0.07, y * 0.07, s + 239) * 0.16) * Math.min(q.rx, q.ry); if (d < w) { w = d; f.WPAL[k] = q.pal; fx = fy = 0; } if (d < 6) { const lv = q.level ?? (q.level = Math.floor(this.level(q.x, q.y, REGIONS[this.regionAt(q.x, q.y)], this.mac(m.elev, q.x, q.y))) + 0.5); h = lerp(h, lv, smooth(6, 1, d)); } }
        for (const q of o.roads) { const d = segDist(x, y, q[0], q[1], q[2], q[3]) - q[4]; const up = RANK[q[5]] > RANK[rt]; if (r > 8.5 || (up ? d < Math.max(r, 0.1) : d < r && (r > 0.1 || RANK[q[5]] === RANK[rt]))) { r = d; rt = q[5]; } }
        for (const q of o.plazas) { const d = (Math.hypot((x - q.x) / q.rx, (y - q.y) / q.ry) - 1 + gnoise(x * 0.16, y * 0.16, s + 240) * 0.12) * Math.min(q.rx, q.ry); if (d < r) { r = d; rt = q.kind; } }
        for (const q of o.groves) { const d = Math.hypot((x - q.x) / q.r, (y - q.y) / q.ry) + gnoise(x * 0.08, y * 0.08, s + 241) * 0.22; const t = smooth(1.12, 0.82, d); if (t > 0) fr = lerp(fr, clamp(q.f + (q.f > 0.05 ? (vnoise(x * 0.09, y * 0.09, s + 211) - 0.5) * 0.7 : 0), 0, 1), t); }
        M = o.groves.length ? this.groundMat(Rg, x, y, fr, h, w, season) : M;
        for (const q of o.mats) if (Math.hypot(x - q.x, y - q.y) + gnoise(x * 0.13, y * 0.13, s + 242) * 2.4 < q.r) M = q.mat;
        for (const q of o.fields) if (x > q.x0 - 3 && x < q.x1 + 3 && y > q.y0 - 3 && y < q.y1 + 3) { const d = polySdf(x, y, q.poly); if (d < f.D[k]) { f.D[k] = d; f.DT[k] = season === 'winter' ? G.SOIL : season === 'autumn' && q.mat === G.SOIL ? G.STUBBLE : q.mat; f.CK[k] = q.ck; } fr *= smooth(0, 2.5, d); }
      }
      fr *= smooth(0.3, 2.4, r); f.H[k] = h; f.W[k] = w; f.R[k] = r; f.RT[k] = rt; f.M[k] = M; f.FX[k] = fx; f.FY[k] = fy; fo[k] = fr;
    }
    for (const o of ov) { for (const q of o.walls) this.tiles(f.wall, q, X, Y); for (const q of o.floors) this.tiles(f.floor, q, X, Y); }
    const snow = this.snowAt(C0, cx, cy, season), p = paintChunk(f, cx, cy, s, { snow, cliff: C0.cliff });
    const ch = { z, cx, cy, rgba: p.rgba, flags: p.flags, lvl: p.lvl, objs: [], buildings: [], npcs: [], pois: [], links: [], spawns: [], region: m.region[m.i(cx, cy)], snow, canopy: 0, water: 0 };
    const put = (n, x, y, o) => { ch.objs.push({ s: n, x: Math.round(x), y: Math.round(y), v: 0, ...o }); };
    // A cell test on the painted result: nothing can be rooted in a wall, a cliff face or a river
    const bad = F.SOLID | F.FACE | F.WATER | F.BRIDGE | F.RAMP, free = (px, py, mask = bad) => { const a = Math.floor(px / 8) - cx * CC, b = Math.floor(py / 8) - cy * CC; return a >= 0 && b >= 0 && a < CC && b < CC && !(p.flags[b * CC + a] & mask); };
    ch.free = free; const claim = []; // px rects that vegetation must avoid
    for (const o of ov) { for (const b of o.buildings) this.building(ch, b, claim, season, snow); for (const q of o.objs) ch.objs.push({ ...q }); ch.npcs.push(...o.npcs); ch.pois.push(...o.pois); ch.links.push(...o.links); ch.spawns.push(...o.spawns); }
    for (const o of ov) for (const q of o.objs) claim.push([q.x - (q.cl || 9), q.y - (q.cl || 9), q.x + (q.cl || 9), q.y + (q.cl ? q.cl : 7)]);
    for (const t of ov) for (const b of t.buildings) { /* neighbours outside this chunk still cast a claim */ }
    for (const o of this.neighbourBuildings(cx, cy)) claim.push(o);
    const clear = (x, y, m2 = 0) => { for (const c of claim) if (x > c[0] - m2 && x < c[2] + m2 && y > c[1] - m2 && y < c[3] + m2) return false; return true; };
    const at = (a, tx, ty) => a[clamp(Math.round(ty) + AP, 0, FW - 1) * FW + clamp(Math.round(tx) + AP, 0, FW - 1)];
    this.crops(ch, ov, X, Y, free, season, put);
    if (!inA && !greatNear(this, cx, cy)) wildPoi(this, ch, { X, Y, put, free, clear, claim, at, f, fo, C0, season });
    this.flora(ch, X, Y, { f, fo, rg, free, clear, at, put, claim, season, snow });
    delete ch.free; return ch;
  }
  tiles(a, q, X, Y) { for (let y = Math.max(q.y, Y - AP); y < Math.min(q.y + q.h, Y + CH + AP); y++) for (let x = Math.max(q.x, X - AP); x < Math.min(q.x + q.w, X + CH + AP); x++) a[ti(x - X, y - Y)] = q.t; }
  groundMat(R, x, y, fr, h, w, season) { const n = vnoise(x * 0.075, y * 0.075, this.seed + 250), n2 = vnoise(x * 0.021, y * 0.021, this.seed + 251); if (R.snow > 0.5 && h > 2.2 + n * 1.5 && R.id !== 'frozen') return G.SNOW; if (n > 0.9 - R.elev * 0.1 && fr < 0.5) return R.bare; if (h > 3.4 && n > 0.55 && R.id !== 'frozen') return G.ROCK; if (fr > 0.46) return R.wild === G.FOREST && n2 > 0.62 ? G.LITTER : R.wild; if (R.id === 'amberlow' && n2 > 0.58) return G.MEADOW; if (w < 2.2 && R.moist > 0.5 && R.water === WP.river && n > 0.4 && R.temp > 0.2) return R.id === 'silent' ? R.ground : G.MARSH; return R.ground; }
  snowAt(R, cx, cy, season) { const t = this.m.temp[this.m.i(cx, cy)]; let s = R.snow * (0.6 + Math.max(0, this.m.elev[this.m.i(cx, cy)] - 0.6) * 2); if (season === 'winter') s = Math.max(s, smooth(0.72, 0.4, t) * 0.82); if (season === 'spring' || season === 'autumn') s *= 0.8; if (season === 'summer') s *= 0.55; return R.id === 'frozen' ? 1 : clamp(s, 0, 1); }
  building(ch, b, claim, season, snow) {
    const o = { id: b.id, x: b.x, y: b.y, kind: b.kind, title: b.title, owner: b.owner, land: b.land, locked: b.locked, lit: b.lit, door: null, v: b.v || 0, use: b.use, data: b.data, abandoned: b.abandoned, seed: b.seed, from: b.from };
    if (b.spec) { const h = house({ ...b.spec, snow: Math.max(b.spec.snow || 0, snow > 0.3 ? snow * 0.8 : 0) }); Object.assign(o, { px: h.px, ax: h.ax, ay: h.ay, foot: h.foot, door: h.door, smoke: h.smoke, lights: h.lights }); claim.push([b.x - h.foot[0] / 2 - 10, b.y - h.foot[1] - 12, b.x + h.foot[0] / 2 + 10, b.y + 20]); }
    ch.buildings.push(o);
  }
  neighbourBuildings(cx, cy) { const out = []; for (let y = cy - 1; y <= cy + 1; y++) for (let x = cx - 1; x <= cx + 1; x++) for (const o of this.overlays(0, x, y)) for (const b of o.buildings) { const w = b.spec ? b.spec.w + 26 : (b.cw || 90), d = b.spec ? (b.spec.depth || 44) * 0.72 + 26 : (b.cd || 60); out.push([b.x - w / 2 - 4, b.y - d, b.x + w / 2 + 4, b.y + 22]); } return out; }
  crops(ch, ov, X, Y, free, season, put) {
    for (const o of ov) for (const q of o.fields) { if (!q.crop || season === 'winter') continue; const wheat = q.crop === 'wheat' || q.crop === 'barley', sx = wheat ? 9 : 14, sy = wheat ? 8 : 13, name = wheat ? (season === 'spring' ? 'wheat_young' : season === 'autumn' && hash2f(q.x0 | 0, q.y0 | 0, 5) > 0.45 ? null : q.crop) : q.crop; if (!name) continue;
      for (let py = Math.ceil((Math.max(q.y0, Y) * 16) / sy) * sy; py < Math.min(q.y1, Y + CH) * 16; py += sy) for (let px = Math.ceil((Math.max(q.x0, X) * 16) / sx) * sx; px < Math.min(q.x1, X + CH) * 16; px += sx) {
        const h = hash2(px, py, 77), ox = px + ((h & 3) - 1) + ((py / sy) & 1 ? sx / 2 : 0), oy = py + ((h >> 2) & 1); if (polySdf(ox / 16, oy / 16, q.poly) > -0.45) continue; let ok = true; for (const c of q.holes || []) if (Math.hypot(ox / 16 - c[0], (oy / 16 - c[1]) * 1.2) < c[2]) ok = false; if (!ok || !free(ox, oy, F.SOLID | F.FACE | F.WATER | F.RAMP)) continue; put(name, ox, oy, { crop: 1 }); } }
  }
  flora(ch, X, Y, c) {
    const { f, fo, rg, free, clear, at, put, claim, season, snow } = c, s = this.seed; let canopy = 0;
    // trees: jittered lattice whose spacing follows canopy density
    const step = 30, x0 = X * 16, y0 = Y * 16, taken = [], GB = this.inAmber(X >> 5, Y >> 5) ? null : greatNear(this, X >> 5, Y >> 5), open = (x, y) => !GB || Math.hypot((x - GB.x) / (GB.region === 'verdant' ? 12 : 10), (y - GB.y - 4) / (GB.region === 'verdant' ? 13 : 9)) > 1;
    for (let j = 0; j < 512 / step; j++) for (let i = 0; i < 512 / step; i++) {
      const gx = Math.floor(x0 / step) + i + 1, gy = Math.floor(y0 / step) + j + 1, q = hash2(gx, gy, s + 300), px = gx * step + (q & 31) - 6, py = gy * step + ((q >> 5) & 31) - 6; if (px < x0 || py < y0 || px >= x0 + 512 || py >= y0 + 512) continue;
      const tx = px / 16 - X, ty = py / 16 - Y, fr = at(fo, tx, ty), R = REGIONS[at(rg, tx, ty)], roll = hash2f(gx, gy, s + 301), dens = R.dens / 62, prob = fr > 0.1 ? 0.12 + fr * dens * 1.15 : 0.018 + (1 - R.open) * 0.05;
      if (roll > prob || !open(px / 16, py / 16)) continue; if (!free(px, py) || !free(px - 8, py) || !free(px + 8, py) || !free(px, py - 8) || at(f.D, tx, ty) < 0.8 || at(f.R, tx, ty) < 0.9 || !clear(px, py, 12)) continue;
      const kind = this.pickClump(R.trees, px, py, 0.011, s + 302, q); let ok = true; for (const t of taken) if (Math.abs(t[0] - px) < 17 && Math.abs(t[1] - py) < 13) { ok = false; break; } if (!ok) continue; taken.push([px, py]); canopy++; put(kind, px, py, { v: (q >>> 12) & 63, f: (q >>> 20) & 1 });
    }
    // undergrowth: species drift in patches rather than being scattered evenly
    const st = 15; for (let gy = Math.ceil(y0 / st); gy < (y0 + 512) / st; gy++) for (let gx = Math.ceil(x0 / st); gx < (x0 + 512) / st; gx++) {
      const q = hash2(gx, gy, s + 310), px = gx * st + (q & 15) - 7, py = gy * st + ((q >> 4) & 15) - 7; if (px < x0 || py < y0 || px >= x0 + 512 || py >= y0 + 512) continue; const tx = px / 16 - X, ty = py / 16 - Y, R = REGIONS[at(rg, tx, ty)], fr = at(fo, tx, ty);
      const patch = vnoise(px * 0.012, py * 0.012, s + 311), prob = (patch > 0.52 ? 0.3 + (patch - 0.52) * 1.5 : 0.055) * (1 - snow * 0.75) * (R.moist < 0.15 ? 0.32 : 1), roll = ((q >>> 8) & 1023) / 1023; if (roll > prob) continue;
      if (!free(px, py) || at(f.D, tx, ty) < 0.35 || at(f.R, tx, ty) < 0.25 || !clear(px, py, -2)) continue; let near = false; for (const t of taken) if (Math.abs(t[0] - px) < 10 && t[1] - py > -6 && t[1] - py < 8) { near = true; break; } if (near) continue;
      put(this.pickClump(R.under, px, py, 0.02, s + 312 + (fr > 0.4 ? 1 : 0), q), px, py, { v: (q >>> 18) & 31, f: (q >>> 24) & 1 });
    }
    // rocks gather below cliffs and on high ground
    for (let i = 0; i < 26; i++) { const q = hash2(X + i * 7, Y - i * 13, s + 320), px = x0 + (q & 511), py = y0 + ((q >> 9) & 511), under = !free(px, py - 14, F.FACE) && free(px, py), R = REGIONS[at(rg, px / 16 - X, py / 16 - Y)]; if (((q >>> 18) & 255) / 255 > (under ? 0.85 : 0.06 + R.relief * 0.14)) continue; if (!free(px, py) || !clear(px, py, 4) || at(f.R, px / 16 - X, py / 16 - Y) < 0.7 || at(f.D, px / 16 - X, py / 16 - Y) < 0.7) continue; put(this.pickClump(R.rocks, px, py, 0.02, s + 321, q), px, py, { v: (q >>> 26) & 31 }); }
    // the water's edge
    if (at(f.W, 16, 16) < 9) for (let i = 0; i < 90; i++) { const q = hash2(X - i * 11, Y + i * 5, s + 330), px = x0 + (q & 511), py = y0 + ((q >> 9) & 511), w = at(f.W, px / 16 - X, py / 16 - Y), R = REGIONS[at(rg, px / 16 - X, py / 16 - Y)]; if (R.water === WP.lava || R.water === WP.ice || R.temp < 0.1) continue; const patch = vnoise(px * 0.02, py * 0.02, s + 331); if (patch < 0.5) continue; if (w < -0.25 && w > -2.2 && at(f.RT, 0, 0) >= 0 && at(f.R, px / 16 - X, py / 16 - Y) > 1 && !free(px, py, F.WATER) && free(px, py, F.FACE | F.SOLID | F.BRIDGE | F.FALL)) put(w > -0.75 ? (q & 1024 ? 'reeds' : 'cattail') : (Math.hypot(at(f.FX, px / 16 - X, py / 16 - Y), at(f.FY, px / 16 - X, py / 16 - Y)) < 0.2 ? 'lilypad' : 'reeds'), px, py, { v: (q >>> 18) & 7 }); }
    ch.canopy = Math.min(1, canopy / 60); let wc = 0; for (let i = 0; i < ch.flags.length; i += 7) if (ch.flags[i] & F.WATER) wc++; ch.water = wc / (ch.flags.length / 7);
  }
  pickClump(tab, px, py, fq, s, q) { if (!tab.t) { let t = 0; for (const e of tab) t += e[1]; tab.t = t; } const n = clamp((vnoise(px * fq, py * fq, s) - 0.5) * 1.5 + 0.5, 0, 0.9999), r = ((q >>> 9) & 1023) / 1024; let v = (r < 0.55 ? n : ((q >>> 3) & 1023) / 1024) * tab.t; for (const e of tab) if ((v -= e[1]) < 0) return e[0]; return tab[0][0]; }
}
