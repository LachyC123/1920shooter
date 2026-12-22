import { F } from '../art/ground.js';
import { ART, sprite } from '../art/registry.js';
// Can somebody on foot really get from here to there? Looks at the finished ground, 8px at a time, and only makes the chunks it has to.
const cells = (gen, z, cx, cy) => {
  const c = gen.generate(z, cx, cy), solid = new Uint8Array(4096), X = cx * 512, Y = cy * 512, stamp = (o, ft) => { const rs = Array.isArray(ft[0]) ? ft.map(([a, b, w, h]) => [o.x + a, o.y + b, o.x + a + w, o.y + b + h]) : [[o.x - ft[0] / 2, o.y - ft[1], o.x + ft[0] / 2, o.y + 1]]; for (const r of rs) for (let y = Math.max(0, Math.ceil((r[1] - Y - 2) / 8 - 0.5)); y <= Math.min(63, Math.floor((r[3] - Y + 2) / 8 - 0.5)); y++) for (let x = Math.max(0, Math.ceil((r[0] - X - 2) / 8 - 0.5)); x <= Math.min(63, Math.floor((r[2] - X + 2) / 8 - 0.5)); x++) solid[y * 64 + x] = 1; };
  for (const o of c.objs) { if (o.walk || !ART[o.s]) continue; const s = sprite(o.s, o.v); if (s && s.foot && s.foot.length) stamp(o, s.foot); } for (const b of c.buildings) { const ft = b.foot || (b.land && ART[b.land] && sprite(b.land, b.v || 0).foot); if (ft && ft.length) stamp(b, ft); } return { f: c.flags, l: c.lvl, solid };
};
export function walkable(gen, z, x0, y0, x1, y1, { chunks = 34, near = 3, cache = new Map() } = {}) {
  let made = 0; const at = (x, y) => { const cx = x >> 6, cy = y >> 6, k = cy * 512 + cx; let c = cache.get(k); if (c === undefined) { if (made >= chunks || cx < 0 || cy < 0 || cx > 511 || cy > 511) return null; made++; c = cells(gen, z, cx, cy); cache.set(k, c); } return c; };
  const ok = (x, y) => { const c = at(x, y); if (!c) return false; const i = (y & 63) * 64 + (x & 63); return !c.solid[i] && !(c.f[i] & F.SOLID) && !(c.f[i] & F.FACE && !(c.f[i] & F.RAMP)); };
  const TX = Math.floor(x1 / 8), TY = Math.floor(y1 / 8), h = (x, y) => Math.hypot(x - TX, y - TY), W = 32768, seen = new Set(), Q = []; let best = 1e9; // buckets by distance to go, so the nearest hope is tried first
  const push = (x, y) => { const k = y * W + x; if (seen.has(k) || !ok(x, y)) return false; seen.add(k); const d = Math.min(2047, Math.floor(h(x, y) / 2)); (Q[d] ||= []).push(k); if (d < best) best = d; return true; };
  const sx = Math.floor(x0 / 8), sy = Math.floor(y0 / 8); let begun = false; for (let r = 0; r < 7 && !begun; r++) for (let j = -r; j <= r && !begun; j++) for (let i = -r; i <= r && !begun; i++) begun = push(sx + i, sy + j); if (!begun) return false;
  for (let n = 0; n < 260000; n++) { while (best < 2048 && !(Q[best] && Q[best].length)) best++; if (best >= 2048) return false; const k = Q[best].pop(), x = k % W, y = (k - x) / W; if (Math.abs(x - TX) <= near && Math.abs(y - TY) <= near) return true; const a = at(x, y), i = (y & 63) * 64 + (x & 63), fl = a.f[i], lv = a.l[i];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy, b = at(X, Y); if (!b) continue; const m = (Y & 63) * 64 + (X & 63); if (b.l[m] > lv && !((b.f[m] | fl) & (F.RAMP | F.BRIDGE | F.WATER))) continue; push(X, Y); } }
  return false;
}
