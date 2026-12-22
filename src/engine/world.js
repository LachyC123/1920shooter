import { Px } from '../art/px.js';
import { sprite, ART } from '../art/registry.js';
import { F, CC, CPX } from '../art/ground.js';
import { findSite } from '../world/errands.js';
import { WorldGen } from '../world/chunkgen.js';
import { REGIONS } from '../world/regions.js';
import { NZ } from '../world/links.js';
import { DEFAULT_USE } from '../data/uses.js';

const key = (cx, cy) => cx * 4096 + cy, B64 = 64, BN = CPX / B64;
// The loaded part of the world: which chunks exist, what they are made of, and what can be walked on.
export class World {
  constructor(R, seed, season, workerFactory) {
    this.R = R; this.factory = workerFactory; this.seed = seed; this.season = season; this.gen = new WorldGen(seed, season); this.chunks = new Map(); this.pending = new Map(); this.z = 0; this.ep = 1; this.handles = new Map(); this.room = null; this.workers = []; this.queue = []; this.gone = {}; this.onChunk = null; this.onDrop = null; this.errors = [];
    const n = workerFactory ? Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 4) - 1)) : 0;
    for (let i = 0; i < n; i++) { try { const w = workerFactory(); w.busy = 0; w.up = false; w.onerror = (e) => { this.errors.push('worker ' + (e.message || 'failed')); w.dead = true; }; w.onmessage = ({ data }) => this.recv(w, data); w.postMessage({ t: 'init', seed, season }); this.workers.push(w); } catch { /* generate on this thread instead */ } }
  }
site(town, on, salt) { // looking for somewhere a thing could be lost takes a while, so it has a worker to itself and never holds up the ground
    if (!this.scout && this.factory) { try { const w = (this.scout = this.factory()); w.jobs = new Map(); w.onerror = () => { w.dead = true; for (const f of w.jobs.values()) f(null); }; w.onmessage = ({ data: m }) => { if (m.t !== 'site') return; const f = w.jobs.get(m.n); w.jobs.delete(m.n); f && f(m.q); }; w.postMessage({ t: 'init', seed: this.seed, season: this.season }); } catch { this.factory = null; } }
    const w = this.scout; if (!w || w.dead) return Promise.resolve(findSite(this.gen, town, on, salt)); return new Promise((ok) => { const n = (this.sn = (this.sn || 0) + 1); w.jobs.set(n, ok); w.postMessage({ t: 'site', n, town, on, salt }); });
  }
  recv(w, m) { if (m.t === 'ready') { w.up = true; return; }  w.busy--; if (m.t === 'fail') { this.errors.push(m.err); this.pending.delete(m.k); return; } if (m.ep !== this.ep) return; this.pending.delete(m.k); this.admit(m.c); }
  setLayer(z) { if (z === this.z && !this.stale) return; this.stale = false; for (const c of this.chunks.values()) this.drop(c); this.chunks.clear(); this.pending.clear(); this.z = z; this.ep++; }
  setSeason(s) { if (s === this.season) return; this.season = s; this.gen.season = s; for (const w of this.workers) w.postMessage({ t: 'season', season: s }); this.handles.clear(); this.stale = true; this.setLayer(this.z); }
  // ---- streaming
  update(px, py, vw, vh, fast) {
    if (this.room) return; const M = 150, x0 = Math.floor((px - vw / 2 - M) / CPX), x1 = Math.floor((px + vw / 2 + M) / CPX), y0 = Math.floor((py - vh / 2 - M) / CPX), y1 = Math.floor((py + vh / 2 + M + 60) / CPX), want = [];
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) { if (cx < 0 || cy < 0 || cx > 511 || cy > 511) continue; const k = key(cx, cy), c = this.chunks.get(k); if (c) { c.seen = performance.now(); continue; } if (!this.pending.has(k)) want.push([Math.hypot((cx + 0.5) * CPX - px, (cy + 0.5) * CPX - py), k, cx, cy]); }
    want.sort((a, b) => a[0] - b[0]); const live = this.workers.filter((w) => !w.dead);
    for (const [, k, cx, cy] of want) { const w = live.filter((q) => q.up).sort((a, b) => a.busy - b.busy)[0]; if (w) { if (w.busy > 1) break; w.busy++; this.pending.set(k, 1); w.postMessage({ t: 'gen', k, ep: this.ep, z: this.z, cx, cy }); } else if (!live.length || fast) { this.admit(this.gen.generate(this.z, cx, cy)); break; } }
    if (this.chunks.size > 26) { let old = null; for (const c of this.chunks.values()) if (!old || c.seen < old.seen) old = c; if (old && performance.now() - old.seen > 2500) { this.drop(old); this.chunks.delete(key(old.cx, old.cy)); } }
  }
  ready(px, py, vw, vh) { if (this.room) return true; for (let cy = Math.floor((py - vh / 2) / CPX); cy <= Math.floor((py + vh / 2) / CPX); cy++) for (let cx = Math.floor((px - vw / 2) / CPX); cx <= Math.floor((px + vw / 2) / CPX); cx++) if (cx >= 0 && cy >= 0 && cx < 512 && cy < 512 && !this.chunks.has(key(cx, cy))) return false; return true; }
  drop(c) { this.R.dropTex(c.tex); c.tex = null; this.onDrop && this.onDrop(c); }
  admit(c) {
    c.seen = performance.now(); c.tex = this.R.groundTex(c.rgba, CPX); c.id = key(c.cx, c.cy); this.prepare(c); this.chunks.set(c.id, c); this.onChunk && this.onChunk(c); return c;
  }
  // Resolve art, footprints and persistent state for every object in a chunk or room
  prepare(c) {
    c.cells = Array.from({ length: BN * BN }, () => []); const X = c.cx * CPX, Y = c.cy * CPX, outs = [];
    for (const o of c.objs) { o.id = c.room ? `${c.room}:${o.x}:${o.y}` : `${c.z}:${o.x}:${o.y}`; const a = this.look(o.s, o.v); if (!a) continue; o.art = a; if (o.use === undefined) { const u = DEFAULT_USE[o.s]; if (u) { o.use = u.use; o.data = { ...u.data, ...o.data }; } } let st = this.gone[o.id]; if (st && st.back && this.now && this.now() > st.back) { delete this.gone[o.id]; st = null; } if (st) this.applyState(o, st); this.solidify(c, o); outs.push(o); }
    for (const b of c.buildings) { if (b.land && b.land[0] === '@') continue; if (b.px) { b.px = Object.assign(new Px(1, 1), b.px); b.art = { px: b.px, ax: b.ax, ay: b.ay, foot: b.foot, lights: (b.lights || []).map((l) => [l[0], l[1], l[2], 'lamp']), smoke: b.smoke, h: null, dyn: true }; } else if (b.land) { if (this.variant && b.use === 'great') b.v = this.variant(b); b.art = this.look(b.land, b.v || 0); if (b.art) { const d = b.art.door || (b.art.raw && b.art.raw.door); if (d && !b.door) b.door = d; } } if (!b.art) continue; b.s = b.land || 'house'; b.bld = true; this.solidify(c, b); outs.push(b); }
    c.objs = outs; for (const o of outs) { o.c = c; if (c.water > 0.004) { for (let q = 4; q < 30; q += 6) if (this.cellOf(c, o.x, o.y + q) & F.WATER) { o.refl = true; break; } } }
    c.solid = !!c.dark; return c;
  }
  look(name, v = 0) { // art record with GPU handles
    const A = ART[name]; if (!A) return null; const i = (((v | 0) % A.n) + A.n) % A.n, k = name + '|' + i; let r = this.handles.get(k); if (r) return r; const s = sprite(name, i, this.season); r = { raw: s, name, foot: s.foot, lights: s.lights, sway: s.sway || 0, flat: s.flat, fps: s.fps || 8, door: s.door, smoke: s.smoke, h: null, fr: null, wallY: s.wallY }; this.handles.set(k, r); return r;
  }
  frame(a, t) { // current GPU handle for an art record, painting and packing it on first sight
    if (a.dyn) { if (!this.R.alive(a.h)) a.h = this.R.packDyn(a.px, a.ax, a.ay); return a.h; }
    const s = a.raw; if (s.frames && s.frames.length > 1) { a.fr ||= []; const i = Math.floor(t * a.fps) % s.frames.length; if (!this.R.alive(a.fr[i])) a.fr[i] = this.R.pack(s.frames[i], s.ax, s.ay); return a.fr[i]; }
    if (!this.R.alive(a.h)) a.h = this.R.pack(s.px, s.ax, s.ay); return a.h;
  }
  applyState(o, st) { if (st === 1 || st.gone) o.gone = true; else o.st = st; if (st.as) { const a = this.look(st.as, o.v); if (a) { o.s = st.as; o.art = a; o.gone = false; } } }
  setState(o, st) { this.gone[o.id] = st; const c = o.c; if (c) this.unsolid(c, o); o.gone = false; this.applyState(o, st); if (!o.gone && c) this.solidify(c, o); }
  feet(o) { const f = o.art.foot; if (!f || !f.length) return null; const rs = Array.isArray(f[0]) ? f.map(([dx, dy, w, h]) => [o.x + dx, o.y + dy, o.x + dx + w, o.y + dy + h]) : [[o.x - f[0] / 2, o.y - f[1], o.x + f[0] / 2, o.y + 1]]; return rs; }
  solidify(c, o) { if (o.gone || o.walk) return; const rs = this.feet(o); if (!rs) return; const X = c.cx * CPX, Y = c.cy * CPX; for (const r of rs) { const e = [r[0], r[1], r[2], r[3], o]; for (let y = Math.max(0, Math.floor((r[1] - Y) / B64)); y <= Math.min(BN - 1, Math.floor((r[3] - Y) / B64)); y++) for (let x = Math.max(0, Math.floor((r[0] - X) / B64)); x <= Math.min(BN - 1, Math.floor((r[2] - X) / B64)); x++) c.cells[y * BN + x].push(e); } }
  unsolid(c, o) { for (const l of c.cells) for (let i = l.length - 1; i >= 0; i--) if (l[i][4] === o) l.splice(i, 1); }
  // ---- queries. Coordinates are absolute px (or room px while indoors)
  chunkAt(x, y) { return this.room || this.chunks.get(key(Math.floor(x / CPX), Math.floor(y / CPX))); }
  cellOf(c, x, y) { const a = Math.floor(x / 8) - c.cx * CC, b = Math.floor(y / 8) - c.cy * CC; return a < 0 || b < 0 || a >= CC || b >= CC ? 0 : c.flags[b * CC + a]; }
  cell(x, y) { const c = this.chunkAt(x, y); return c ? this.cellOf(c, x, y) : F.SOLID; }
  level(x, y) { const c = this.chunkAt(x, y); if (!c) return 0; const a = Math.floor(x / 8) - c.cx * CC, b = Math.floor(y / 8) - c.cy * CC; return a < 0 || b < 0 || a >= CC || b >= CC ? 0 : c.lvl[b * CC + a]; }
  objHit(x0, y0, x1, y1, skip) { // first solid footprint overlapping a box; buildings can overhang into the next chunk
    for (let cy = Math.floor((y0 - 90) / CPX); cy <= Math.floor((y1 + 110) / CPX); cy++) for (let cx = Math.floor((x0 - 130) / CPX); cx <= Math.floor((x1 + 130) / CPX); cx++) { const c = this.room || this.chunks.get(key(cx, cy)); if (!c) continue; const l = c.cells, X = c.cx * CPX, Y = c.cy * CPX, a0 = Math.max(0, Math.min(BN - 1, Math.floor((x0 - X) / B64))), a1 = Math.max(0, Math.min(BN - 1, Math.floor((x1 - X) / B64))), b0 = Math.max(0, Math.min(BN - 1, Math.floor((y0 - Y) / B64))), b1 = Math.max(0, Math.min(BN - 1, Math.floor((y1 - Y) / B64))); for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) for (const e of l[b * BN + a]) if (x0 < e[2] && x1 > e[0] && y0 < e[3] && y1 > e[1] && e[4] !== skip) return e; if (this.room) return null; } return null;
  }
  // Can a walker standing at (ox, oy) move to (x, y)? w,h: half width and depth of its feet
  free(x, y, ox, oy, o = {}) {
    const w = o.w ?? 4, h = o.h ?? 4; for (const [dx, dy] of [[-w, 0], [w, 0], [-w, -h], [w, -h]]) { const f = this.cell(x + dx, y + dy); if (f & F.SOLID) return false; if (f & F.FACE && !(f & F.RAMP)) return false; if (f & F.WATER && !(f & F.BRIDGE)) { if (o.dry) return false; } else if (o.wet) return false; }
    if (ox !== undefined && !this.room) { const f0 = this.cell(ox, oy), f1 = this.cell(x, y); if (!((f0 | f1) & (F.RAMP | F.BRIDGE | F.WATER)) && this.level(ox, oy) !== this.level(x, y)) return false; }
    const e = this.objHit(x - w, y - h, x + w, y + 1, o.skip); return !e || (ox !== undefined && !!this.objHit(ox - w, oy - h, ox + w, oy + 1, o.skip) && Math.hypot(x - (e[0] + e[2]) / 2, y - (e[1] + e[3]) / 2) > Math.hypot(ox - (e[0] + e[2]) / 2, oy - (e[1] + e[3]) / 2)); // something already overlapping may always move apart
  }
  near(x, y, r, fn) { const go = (c) => { for (const o of c.objs) if (!o.gone && Math.abs(o.x - x) < r && Math.abs(o.y - y) < r) fn(o); }; if (this.room) return go(this.room); for (let cy = Math.floor((y - r) / CPX); cy <= Math.floor((y + r) / CPX); cy++) for (let cx = Math.floor((x - r) / CPX); cx <= Math.floor((x + r) / CPX); cx++) { const c = this.chunks.get(key(cx, cy)); if (c) go(c); } }
  addObj(o) { const c = this.chunkAt(o.x, o.y); if (!c) return null; const a = this.look(o.s, o.v || 0); if (!a) return null; o.art = a; o.c = c; o.v ||= 0; o.id ||= 'x' + Math.random().toString(36).slice(2); this.solidify(c, o); c.objs.push(o); return o; }
  removeObj(o) { o.gone = true; if (o.c) { this.unsolid(o.c, o); const i = o.c.objs.indexOf(o); if (i >= 0) o.c.objs.splice(i, 1); } }
  regionAt(x, y) { return REGIONS[this.gen.regionAt(Math.floor(x / 16), Math.floor(y / 16))]; }
  // Nearest standable spot, spiralling outward: used whenever something has to be put down somewhere
  settle(x, y, o = {}, max = 160) { for (let r = 0; r <= max; r += 8) for (let a = 0; a < (r ? 12 : 1); a++) { const q = (a / 12) * 6.283 + r * 0.13, nx = x + Math.cos(q) * r, ny = y + Math.sin(q) * r * 0.8; if (this.free(nx, ny, undefined, undefined, { dry: true, ...o })) return [nx, ny]; } return null; }
  // Coarse A* on a 16px lattice, restricted to loaded ground. Returns a list of points or null.
  path(x0, y0, x1, y1, max = 2600) {
    const S = 16, k = (a, b) => a * 65536 + b, a0 = Math.round(x0 / S), b0 = Math.round(y0 / S), a1 = Math.round(x1 / S), b1 = Math.round(y1 / S), open = [[0, a0, b0]], g = new Map([[k(a0, b0), 0]]), from = new Map(), done = new Set(); let n = 0, best = null, bd = 1e9;
    while (open.length && n++ < max) { let m = 0; for (let i = 1; i < open.length; i++) if (open[i][0] < open[m][0]) m = i; const [, a, b] = open[m]; open[m] = open[open.length - 1]; open.pop(); const q = k(a, b); if (done.has(q)) continue; done.add(q); const h = Math.hypot(a - a1, b - b1); if (h < bd) { bd = h; best = q; } if (h < 1.01) { best = q; bd = 0; break; }
      for (const [dx, dy, c] of [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.42], [-1, 1, 1.42], [1, -1, 1.42], [-1, -1, 1.42]]) { const na = a + dx, nb = b + dy, nk = k(na, nb); if (done.has(nk)) continue; const px = na * S, py = nb * S; if (!this.free(px, py, a * S, b * S, { dry: true })) continue; const road = this.cell(px, py) & F.RAMP, ng = g.get(q) + c * (road ? 0.72 : 1.15); if (ng < (g.get(nk) ?? 1e9)) { g.set(nk, ng); from.set(nk, q); open.push([ng + Math.hypot(na - a1, nb - b1) * 0.8, na, nb]); } } }
    if (best === null || bd > 6) return null; const out = []; for (let q = best; q !== undefined; q = from.get(q)) out.push([Math.floor(q / 65536) * S, (q % 65536) * S]); out.reverse(); if (bd < 1.1) out.push([x1, y1]); return out;
  }
}
export { NZ };
