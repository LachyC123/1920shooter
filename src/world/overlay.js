import { smoothLine } from '../core/noise.js';
import { CH } from '../art/ground.js';
// An overlay is anything deliberately placed on the generated land: the whole authored Amberlow region, or a
// single procedural town. Coordinates are absolute tiles (objects and buildings: absolute px).
export class Overlay {
  constructor(id, z = 0) { this.id = id; this.z = z; this.rect = null; this.flats = []; this.raises = []; this.rivers = []; this.lakes = []; this.roads = []; this.plazas = []; this.fields = []; this.mats = []; this.groves = []; this.walls = []; this.floors = []; this.buildings = []; this.objs = []; this.npcs = []; this.pois = []; this.rooms = []; this.tunnels = []; this.links = []; this.spawns = []; this._ix = null; }
  flat(x, y, r, level = null) { this.flats.push({ x, y, r, level }); return this; }
  raise(x, y, rx, ry, by, soft = 0.35) { this.raises.push({ x, y, rx, ry, by, soft }); return this; }
  river(pts, o = {}) { const L = smoothLine(pts, 4); for (let i = 0; i < L.length - 1; i++) this.rivers.push([L[i][0], L[i][1], L[i + 1][0], L[i + 1][1], L[i][2] ?? o.w ?? 2, L[i + 1][2] ?? o.w ?? 2, o.pal || 0]); return this; }
  lake(x, y, rx, ry, pal = 0) { this.lakes.push({ x, y, rx, ry, pal }); return this; }
  road(pts, w, kind, raw = false) { const L = raw ? pts : smoothLine(pts, 4); for (let i = 0; i < L.length - 1; i++) this.roads.push([L[i][0], L[i][1], L[i + 1][0], L[i + 1][1], w, kind]); return this; }
  plaza(x, y, rx, ry, kind) { this.plazas.push({ x, y, rx, ry, kind }); return this; }
  field(poly, mat, crop = null, ck = 0) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const p of poly) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); } this.fields.push({ poly, mat, crop, ck, x0, y0, x1, y1 }); return this; }
  mat(x, y, r, mat) { this.mats.push({ x, y, r, mat }); return this; }
  grove(x, y, r, f, ry = r) { this.groves.push({ x, y, r, ry, f }); return this; }
  wall(x, y, w, h, t) { this.walls.push({ x, y, w, h, t }); return this; }
  floor(x, y, w, h, t) { this.floors.push({ x, y, w, h, t }); return this; }
  room(x, y, rx, ry = rx, sq = 0) { this.rooms.push({ x, y, rx, ry, sq }); return this; }
  tunnel(pts, w) { const L = smoothLine(pts, 3); for (let i = 0; i < L.length - 1; i++) this.tunnels.push([L[i][0], L[i][1], L[i + 1][0], L[i + 1][1], w + (this.z ? 0.3 : 0)]); return this; }
  // objects take tile coordinates for authoring convenience
  add(s, tx, ty, o = {}) { const e = { s, x: Math.round(tx * 16), y: Math.round(ty * 16), v: 0, ...o }; this.objs.push(e); return e; }
  build(id, tx, ty, o) { const b = { id, x: Math.round(tx * 16), y: Math.round(ty * 16), ...o }; this.buildings.push(b); return b; }
  line(kind, x0, y0, x1, y1, gap = null) { // fences, hedges, walls along a segment, with an optional gateway [from, to] in tiles along it
    const horiz = Math.abs(x1 - x0) >= Math.abs(y1 - y0), n = Math.round(horiz ? Math.abs(x1 - x0) : Math.abs(y1 - y0));
    for (let i = 0; i <= n; i++) { if (gap && i >= gap[0] && i <= gap[1]) { if (i === gap[0] && kind === 'fence' && gap[1] - gap[0] === 1 && horiz) this.add('gate_h', x0 + ((x1 - x0) * (i + 0.5)) / n, y0); continue; } const t = i / (n || 1); this.add(kind + (horiz ? '_h' : '_v'), x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, { v: 0 }); }
    return this;
  }
  poi(id, x, y, r = 10, o = {}) { this.pois.push({ id, x, y, r, ...o }); return this; }
  link(x, y, to, o = {}) { this.links.push({ x, y, to, ...o }); return this; }
  index() {
    if (this._ix) return this._ix; const ix = new Map(), get = (cx, cy) => { const k = cx * 4096 + cy; let c = ix.get(k); if (!c) ix.set(k, (c = { rivers: [], roads: [], tunnels: [], rooms: [], lakes: [], plazas: [], fields: [], mats: [], groves: [], walls: [], floors: [], objs: [], buildings: [], flats: [], raises: [], npcs: [], pois: [], links: [], spawns: [] })); return c; };
    const span = (list, x0, y0, x1, y1, item, m = 7) => { for (let cy = Math.floor((y0 - m) / CH); cy <= Math.floor((y1 + m) / CH); cy++) for (let cx = Math.floor((x0 - m) / CH); cx <= Math.floor((x1 + m) / CH); cx++) get(cx, cy)[list].push(item); };
    for (const l of ['rivers', 'roads', 'tunnels']) for (const s of this[l]) span(l, Math.min(s[0], s[2]), Math.min(s[1], s[3]), Math.max(s[0], s[2]), Math.max(s[1], s[3]), s, 12);
    for (const r of this.rooms) span('rooms', r.x - r.rx, r.y - r.ry, r.x + r.rx, r.y + r.ry, r, 10);
    for (const r of this.lakes) span('lakes', r.x - r.rx, r.y - r.ry, r.x + r.rx, r.y + r.ry, r, 12); for (const r of this.plazas) span('plazas', r.x - r.rx, r.y - r.ry, r.x + r.rx, r.y + r.ry, r);
    for (const r of this.fields) span('fields', r.x0, r.y0, r.x1, r.y1, r); for (const l of ['mats', 'groves', 'flats']) for (const r of this[l]) span(l, r.x - r.r, r.y - (r.ry || r.r), r.x + r.r, r.y + (r.ry || r.r), r, l === 'flats' ? 20 : 7);
    for (const r of this.raises) span('raises', r.x - r.rx * 1.6, r.y - r.ry * 1.6, r.x + r.rx * 1.6, r.y + r.ry * 1.6, r); for (const l of ['walls', 'floors']) for (const r of this[l]) span(l, r.x, r.y, r.x + r.w, r.y + r.h, r);
    for (const l of ['objs', 'buildings', 'npcs', 'spawns']) for (const o of this[l]) get(Math.floor(o.x / 512), Math.floor(o.y / 512))[l].push(o); for (const l of ['pois', 'links']) for (const o of this[l]) get(Math.floor(o.x / CH), Math.floor(o.y / CH))[l].push(o);
    return (this._ix = ix);
  }
  at(cx, cy) { return this.index().get(cx * 4096 + cy); }
}
