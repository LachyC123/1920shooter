// Every living (and unliving) thing in Amberlow that is not a person.
// Three small painters do most of the work: `tube` (a shaded, tapering sausage: bodies, necks, tails),
// `limb` (legs, drawn as clean spans so they never shimmer) and `art` (ascii stamps: heads, birds, insects,
// where the character lives). All pose offsets are whole pixels, so markings do not crawl between frames.
// Conventions: side views face RIGHT, coordinates are relative to the ground anchor, y is negative upwards.
import { Px, C, mix, shade, withA, ascii, A_GLOW } from './px.js';
import { P, INK } from './palettes.js';
import { Rng, hash2f } from '../core/rng.js';
import { vnoise } from '../core/noise.js';
import { broadleaf } from './trees.js';

// ------------------------------------------------------------------ toolkit
const cl = (v, a, b) => (v < a ? a : v > b ? b : v);
const g = (c) => withA(c, A_GLOW);
const glowR = (r) => r.map(g);
const blend = (a, b, t) => a.map((c, i) => mix(c, shade(b, i), t)); // a coat between two palette ramps
const INKV = C('#1a1430');

// A canvas whose origin is the ground anchor. It has spare room all round, so a lunge or a raised wing is never
// cut off; `fit` trims every creature to the box its whole repertoire needs.
const SPARE = 14;
class Fig {
  constructor(w, h, ax, ay, m = SPARE) { this.m = m; this.w = w + 2 * m; this.h = h + 2 * m; this.ax = ax + m; this.ay = ay + m; this.p = new Px(this.w, this.h); this.x0 = this.y0 = 1e9; this.x1 = this.y1 = -1; }
  layer() { const { m } = this; return new Fig(this.w - 2 * m, this.h - 2 * m, this.ax - m, this.ay - m, m); }
  touch(x, y) { if (x < this.x0) this.x0 = x; if (x > this.x1) this.x1 = x; if (y < this.y0) this.y0 = y; if (y > this.y1) this.y1 = y; }
  set(x, y, c) { x = this.ax + Math.round(x); y = this.ay + Math.round(y); this.p.set(x, y, c); this.touch(x, y); return this; }
  on(x, y, c) { this.p.on(this.ax + Math.round(x), this.ay + Math.round(y), c); return this; }
  get(x, y) { return this.p.get(this.ax + Math.round(x), this.ay + Math.round(y)); }
  dots(list, c) { for (const [x, y] of list) this.on(x, y, c); return this; }
  // Composite another layer on top; pixels it borders are darkened, which draws the inner contour for free.
  put(f, seam = 0.34) {
    const s = f.p, d = this.p, W = this.w, X0 = Math.max(0, f.x0 - 1), X1 = Math.min(W - 1, f.x1 + 1), Y0 = Math.max(0, f.y0 - 1), Y1 = Math.min(this.h - 1, f.y1 + 1);
    if (seam) for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
      const k = y * W + x; if (s.d[k] || !d.d[k]) continue;
      if ((y && s.d[k - W]) || (x && s.d[k - 1]) || (x < W - 1 && s.d[k + 1]) || (y < this.h - 1 && s.d[k + W])) d.d[k] = mix(d.d[k], INKV, seam);
    }
    for (let y = Y0; y <= Y1; y++) for (let k = y * W + X0; k <= y * W + X1; k++) if (s.d[k]) d.d[k] = s.d[k];
    if (X1 >= X0 && Y1 >= Y0) { this.touch(X0, Y0); this.touch(X1, Y1); } return this;
  }
  stamp(spr, x, y, seam = 0.34) { return this.put(this.layer().blit(spr.p, Math.round(x) - spr.ox, Math.round(y) - spr.oy), seam); }
  blit(px, x, y) { x += this.ax; y += this.ay; this.p.blit(px, x, y); this.touch(x, y); this.touch(x + px.w - 1, y + px.h - 1); return this; }
  // pts: [[x, y, r], ...]; the spine is smoothed. pat(lx, ly, nx, ny, u) may return another ramp for markings.
  tube(pts, R, o = {}) {
    const { lo = 1, hi = R.length - 2, pat = null, flat = 1, gain = 1, bias = 0 } = o, S = [], P0 = pts[0];
    if (pts.length === 1) S.push([...pts[0], 0]);
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(pts.length - 1, i + 2)], n = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) * 1.5));
      for (let k = i ? 1 : 0; k <= n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t;
        const q = (j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3);
        S.push([q(0), q(1), Math.max(0.4, b[2] + (c[2] - b[2]) * t), (i + t) / (pts.length - 1)]); }
    }
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const s of S) { x0 = Math.min(x0, s[0] - s[2]); x1 = Math.max(x1, s[0] + s[2]); y0 = Math.min(y0, s[1] - s[2]); y1 = Math.max(y1, s[1] + s[2]); }
    for (let y = Math.floor(y0); y <= y1 + 1; y++) for (let x = Math.floor(x0); x <= x1 + 1; x++) {
      let best = 1, bs = null, bx = 0, by = 0;
      for (const s of S) { const nx = (x - s[0]) / s[2], ny = (y - s[1]) / (s[2] * flat), d = nx * nx + ny * ny; if (d <= best) { best = d; bs = s; bx = nx; by = ny; } }
      if (!bs) continue;
      const nz = Math.sqrt(1 - best), v = (-0.36 * bx - 0.72 * by + 0.5 * nz) * gain + bias, i = lo + (hi - lo) * cl((v + 0.3) / 1.12, 0, 1);
      const r = pat && pat(x - Math.round(P0[0]), y - Math.round(P0[1]), bx, by, bs[3]);
      this.set(x, y, shade(r || R, Math.round(i)));
    }
    return this;
  }
  ball(x, y, rx, ry, R, o = {}) { return this.tube([[x, y, rx]], R, { ...o, flat: ry / rx }); }
  // Legs and other sticks: clean integer spans, lit on the left.
  limb(pts, ws, R, tone, o = {}) {
    for (let i = 0; i + 1 < pts.length; i++) {
      const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], dx = x1 - x0, dy = y1 - y0, wa = ws[Math.min(i, ws.length - 1)], wb = ws[Math.min(i + 1, ws.length - 1)];
      const vert = Math.abs(dy) >= Math.abs(dx), n = Math.max(1, Math.round(Math.max(Math.abs(dx), Math.abs(dy))));
      for (let k = 0; k <= n; k++) { const t = k / n, w = Math.max(1, Math.round(wa + (wb - wa) * t)), cx = Math.round(x0 + dx * t - (vert ? (w - 1) / 2 : 0)), cy = Math.round(y0 + dy * t - (vert ? 0 : (w - 1) / 2));
        for (let j = 0; j < w; j++) this.set(cx + (vert ? j : 0), cy + (vert ? 0 : j), shade(R, tone + (w > 1 ? (j === 0 ? 1 : j === w - 1 ? -1 : 0) : 0))); }
    }
    return this;
  }
  poly(pts, fn) { const { m } = this; this.p.poly(pts.map(([x, y]) => [x + m, y + m]), (x, y) => fn(x - m, y - m)); for (const [x, y] of pts) this.touch(Math.round(x + m), Math.round(y + m)); return this; } // in the caller's box coordinates
  done(t = 0.8) { return this.p.outline(INK, t); }
}
// Ascii stamps. 0-6 first ramp, a-g second, A-G third, x ink, w white, y yellow, r tongue, h/H horn, p pink, * glow
const K = (a, b = a, c = b, more = {}) => {
  const k = { x: INK, X: P.ink[0], w: P.birchbark[5], W: P.limewash[4], y: P.weld[4], Y: P.weld[2], r: P.madder[4], R: P.madder[2], h: P.undyed[4], H: P.undyed[2], p: P.skin[4][1], q: P.skin[4][2], n: P.ink[2], ...more };
  for (let i = 0; i < 8; i++) { k[i] = shade(a, i); k['abcdefg'[i]] ??= shade(b, i); k['ABCDEFG'[i]] ??= shade(c, i); }
  return k;
};
const art = (rows, key, ox, oy) => { const p = ascii(rows, key); return { p, ox: ox ?? p.w >> 1, oy: oy ?? p.h - 1 }; };
const mirror = (s) => ({ p: s.p.flip(), ox: s.p.w - 1 - s.ox, oy: s.oy });

// ------------------------------------------------------------------ four legs
// A leg's cycle: reach, stand, push, swing. [dx, lift]
const cyc = (s, l) => [[s, 0], [0, 0], [-s, 0], [0, l]];
const at = (c, k) => c[((k % 4) + 4) % 4];
const GAIT = { // fn = fore near, ff = fore far, hn = hind near, hf = hind far
  walk: (k, s, l) => { const c = cyc(s, l); return { hn: at(c, k), fn: at(c, k + 3), hf: at(c, k + 2), ff: at(c, k + 1) }; }, // heavy, four-beat
  trot: (k, s, l) => { const c = cyc(s, l); return { hn: at(c, k), ff: at(c, k), hf: at(c, k + 2), fn: at(c, k + 2) }; }, // light, diagonal pairs
  gallop: (k, s, l) => [
    { hn: [s * 0.9, l], hf: [s * 0.5, l], fn: [-s * 0.6, l], ff: [-s * 0.2, l + 1] },
    { hn: [-s * 0.4, 0], hf: [s * 0.1, 0], fn: [s * 0.8, l + 1], ff: [s * 1.1, l] },
    { hn: [-s * 1.5, l], hf: [-s * 1.2, l - 1], fn: [s * 1.5, l], ff: [s * 1.2, l - 1] },
    { hn: [-s * 0.2, l + 1], hf: [s * 0.2, l], fn: [-s * 0.1, 0], ff: [s * 0.6, 0] }][k],
};
const STAND = { fn: [0, 0], ff: [0, 0], hn: [0, 0], hf: [0, 0] };

/* spec: { box:[w,h,ax,ay], R, legR, far (tones darker), ink,
     body:[[x,y,r]..] rump to chest, lo, hi, pat, hipF:[x,y], hipH:[x,y], gap:[dxFore,dxHind] of the far pair,
     leg:[wTop,wKnee,wFoot], tone, bend:[fore,hind], foot:'paw'|'hoof', footC, sock:[ramp, height],
     neck:(hx,hy)=>pts, neckO, head:{side,down,up,...}, hx, hy, tail:(f, pose)=>void, over:(f,pose,view)=>void
     front:{ body:[[x,y,r]..], legX, hindX, back (y of hind feet), hipY, head:[x,y], neck, up:{head,body,...} } } */
function quad(s) {
  const [W, H, ax, ay] = s.box, legR = s.legR || s.R, tone = s.tone ?? 3, far = s.far ?? 1, lw = s.leg, footC = s.footC ?? shade(legR, 1);
  const legCol = (R, d) => R.map((_, i) => shade(R, i - d));
  function leg(f, hip, foot, kind, dark, view) {
    const [x, y] = hip, fx = x + foot[0], fy = -foot[1] + (foot[2] || 0), R = dark ? legCol(legR, far) : legR, b = s.bend || [0.6, -1.4];
    const kx = (x + fx) / 2 + (view ? 0 : (kind === 'f' ? b[0] + foot[1] * 0.7 : b[1] - foot[1] * 0.15)), ky = y + (fy - y) * (kind === 'f' ? 0.52 : 0.5) - (foot[1] ? 0.5 : 0);
    f.limb([[x, y], [kx, ky], [fx, fy]], lw, R, tone);
    if (s.sock) { const S = dark ? legCol(s.sock[0], far) : s.sock[0]; for (let j = 0; j < s.sock[1]; j++) for (let i = -2; i <= 2; i++) { const c = f.get(fx + i, fy - j); if (c) f.on(fx + i, fy - j, shade(S, i < 0 ? tone + 1 : tone)); } }
    const wF = Math.max(1, Math.round(lw[2])), l = Math.round(fx - (wF - 1) / 2), F = dark ? mix(footC, INKV, 0.35) : footC;
    if (s.foot === 'hoof') { for (let i = 0; i < wF; i++) f.set(l + i, fy, F); if (!view && s.hoofToe) f.set(l + wF, fy, F); }
    else if (!view) { f.set(l + wF, fy, s.sock ? shade(s.sock[0], dark ? tone - 1 : tone) : F); if (s.bigPaw) { f.set(l + wF, fy - 1, shade(R, tone)); f.set(l + wF + 1, fy, F); } }
    else if (s.bigPaw) { f.set(l - 1, fy, F); f.set(l + wF, fy, F); }
  }
  const shiftPts = (pts, dx, dy, pitch = 0) => pts.map((q, i) => [q[0] + dx, q[1] + dy + (pitch ? Math.round(pitch * (0.5 - i / (pts.length - 1)) * 2) : 0), q[2]]);
  // pose: {legs, x, y (body offset), pitch (+ rump down, chest up), hx, hy, head, tail, ...}
  function side(o = {}) {
    const f = new Fig(W, H, ax, ay), L = o.legs || STAND, bx = o.x || 0, by = o.y || 0, pit = o.pitch || 0, G = s.gap || [2, 2];
    const hF = [s.hipF[0] + bx, s.hipF[1] + by - pit], hH = [s.hipH[0] + bx, s.hipH[1] + by + pit];
    const a = (hip, l, d) => [[hip[0] + d, hip[1]], [l[0] - bx, l[1]]];
    const l1 = f.layer(); if (!o.noLegs) { leg(l1, ...a(hH, L.hf, G[1]), 'h', 1); leg(l1, ...a(hF, L.ff, G[0]), 'f', 1); } f.put(l1, 0);
    if (s.tail && !s.tailFront) { const t = f.layer(); s.tail(t, bx, by + pit, o.tail || 0, 'side', o); f.put(t, 0.2); }
    const b = f.layer(); if (s.bodyFn) s.bodyFn(b, bx, by, pit, 'side', o); else b.tube(shiftPts(s.body, bx, by, pit), s.R, { lo: s.lo, hi: s.hi, pat: s.pat }); f.put(b, 0.45);
    if (!o.noLegs) { const l2 = f.layer(); if (s.thigh) l2.tube([[hH[0] + (s.thigh[2] || 0), hH[1], s.thigh[0]], [hH[0] - 0.6 + L.hn[0] * 0.2, hH[1] + s.thigh[1], s.thigh[0] * 0.55]], s.R, { lo: s.lo, hi: s.hi, pat: s.thighPat || null }); leg(l2, ...a(hH, L.hn, 0), 'h', 0); if (s.shoulder) l2.tube([[hF[0], hF[1], s.shoulder[0]], [hF[0] + 0.3, hF[1] + s.shoulder[1], s.shoulder[0] * 0.5]], s.R, { lo: s.lo, hi: s.hi }); leg(l2, ...a(hF, L.fn, 0), 'f', 0); f.put(l2, 0.16); }
    if (s.tail && s.tailFront) { const t = f.layer(); s.tail(t, bx, by + pit, o.tail || 0, 'side', o); f.put(t, 0.25); }
    if (o.lying) o.lying(f, bx, by);
    const hx = s.hx + bx + (o.hx || 0), hy = s.hy + by - pit + (o.hy || 0);
    if (s.over && s.overFirst) s.over(f, bx, by, 'side', o, hx, hy);
    if (s.neck) { const n = f.layer(); n.tube(s.neck(hx, hy, bx, by - pit), s.R, { lo: s.lo, hi: s.hi, pat: s.neckPat }); f.put(n, 0.07); }
    if (s.over && !s.overFirst) s.over(f, bx, by, 'side', o, hx, hy);
    f.stamp(s.head[o.head || 'side'] || s.head.side, hx, hy, 0.3);
    if (s.after) s.after(f, bx, by, 'side', o, hx, hy);
    return f.done(s.ink);
  }
  const F = s.front;
  function toward(o = {}, up = false) {
    const f = new Fig(W, H, ax, ay), L = o.legs || STAND, by = o.y || 0, U = up ? { ...F, ...(F.up || {}) } : F;
    const conv = (l) => [0, l[1], (up ? -1 : 1) * cl(Math.round(l[0] * (F.stride ?? 0.5)), -2, 2)], near = up ? 'h' : 'f', back = up ? 'f' : 'h';
    const nx = up ? F.hindX : F.legX, bx = up ? F.legX : F.hindX, N = U.hipY + by;
    const l1 = f.layer(); leg(l1, [-bx, N + F.back], [0, conv(L[back + 'n'])[1], conv(L[back + 'n'])[2] + F.back], back, 1, 1); leg(l1, [bx, N + F.back], [0, conv(L[back + 'f'])[1], conv(L[back + 'f'])[2] + F.back], back, 1, 1); f.put(l1, 0);
    const hx = U.head[0] + (o.fx || 0), hy = U.head[1] + by + (o.fy ?? (o.hy || 0));
    const headDraw = () => { if (F.neck) { const n = f.layer(); n.tube(F.neck(hx, hy, by, up), s.R, { lo: s.lo, hi: s.hi, pat: s.neckPatF }); f.put(n, 0.2); } if (s.over && !up) s.over(f, 0, by, 'down', o, hx, hy); f.stamp(s.head[up ? 'up' : (o.headD || 'down')] || s.head.down, hx, hy, 0.38); if (s.after) s.after(f, 0, by, up ? 'up' : 'down', o, hx, hy); };
    if (up) headDraw(); else if (s.tail) { const t = f.layer(); s.tail(t, 0, by, o.tail || 0, 'down', o); f.put(t, 0.2); }
    const l2 = f.layer(); leg(l2, [-nx, N], conv(L[near + 'n']), near, 0, 1); leg(l2, [nx, N], conv(L[near + 'f']), near, 0, 1);
    const b = f.layer(); if (s.bodyFn) s.bodyFn(b, 0, by, 0, up ? 'up' : 'down', o); else b.tube(shiftPts(U.body, 0, by), s.R, { lo: s.lo, hi: s.hi, pat: up ? (s.patU || s.patD) : s.patD });
    if (up) { f.put(l2, 0.2); f.put(b, 0.3); } else { f.put(b, 0.3); f.put(l2, 0.16); }
    if (up) { if (s.over) s.over(f, 0, by, 'up', o, hx, hy); if (s.tail) { const t = f.layer(); s.tail(t, 0, by, o.tail || 0, 'up', o); f.put(t, 0.35); } } else headDraw();
    return f.done(s.ink);
  }
  return { side, down: (o) => toward(o, false), up: (o) => toward(o, true), W, H, ax, ay, s };
}
const views = (q, poses, fps, only) => { const r = { fps }; for (const v of only || ['side', 'down', 'up']) r[v] = poses.map((p) => q[v](p)); return r; };
const seq = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
const rec = (q, anims, o = {}) => ({ ax: q.ax, ay: q.ay, w: q.W, h: q.H, anims, ...o });
const up1 = (R, n = 1) => R.map((_, i) => shade(R, i + n));

// Curled asleep, nose to tail: canines and cats. o: {rx, ry, tail:R, tip, head:[x,y], pat}
function curl(q, o) {
  const s = q.s, mk = (br) => {
    const f = new Fig(q.W, q.H, q.ax, q.ay), rx = o.rx, ry = o.ry + br, base = { lo: s.lo, hi: s.hi };
    f.tube([[-rx * 0.4, -ry, ry], [rx * 0.1, -ry - 0.4, ry + 0.4], [rx * 0.45, -ry * 0.9, ry * 0.9]], s.R, { ...base, pat: o.pat });
    const h = f.layer(); h.tube([[-rx * 0.42, -ry * 0.72, ry * 0.72]], s.R, base); f.put(h, 0.3); // haunch
    const t = f.layer(); t.tube([[-rx * 0.95, -ry * 0.7, 1.1], [-rx * 0.6, -1.8, o.tw ?? 1.8], [rx * 0.05, -1.2, o.tw ?? 1.8], [rx * 0.5, -1.2, 0.8]], o.tail || s.R, { ...base, pat: o.tip ? (x, y, a, b, u) => (u > 0.7 ? o.tip : null) : null }); f.put(t, 0.5);
    f.stamp(s.head.sleep, o.head[0], o.head[1], 0.6);
    return f.done(s.ink);
  };
  return { fps: 1.2, side: [mk(0), mk(0), mk(0.5), mk(0.5)] };
}
// Sitting up, front feet together. o: {w haunch, c:[x,y,r] chest, head:[x,y], tail:pts(wag)}
function sit(q, o) {
  const s = q.s, mk = (p) => { const f = new Fig(q.W, q.H, q.ax, q.ay), base = { lo: s.lo, hi: s.hi }, [cx, cy, cr] = o.c, t = f.layer(); t.tube(o.tail(p.tail || 0), o.tailR || s.R, { ...base, pat: o.tip ? (x, y, a, b, u) => (u > 0.72 ? o.tip : null) : null }); f.put(t, 0);
    const l = f.layer(); l.limb([[cx + 1.6, cy], [cx + 2.6, 0]], [s.leg[1]], up1(s.legR, -1), 3); f.put(l, 0); f.tube([[-3, -o.w * 0.95, o.w], [(cx - 3) / 2, cy * 0.62, o.w * 0.9], [cx, cy, cr]], s.R, { ...base, pat: o.pat });
    const h = f.layer(); h.tube([[-2.4, -o.w * 0.8, o.w * 0.82], [0, -1.2, 1.2]], s.R, base); h.limb([[-1, 0], [2, 0]], [1], s.sock ? s.sock[0] : s.legR, 4); f.put(h, 0.25);
    const k = f.layer(); k.limb([[cx + 0.4, cy + 1], [cx + 0.6, 0]], [s.leg[0], s.leg[1]], s.legR, 3); k.set(cx + 2, 0, s.sock ? shade(s.sock[0], 4) : shade(s.legR, 4)); if (s.sock) for (let j = 0; j < s.sock[1]; j++) for (let i = -1; i < 2; i++) k.on(cx + 0.6 + i, -j, shade(s.sock[0], 4 - (i > 0))); f.put(k, 0.2);
    const n = f.layer(); n.tube([[cx, cy, cr * 0.9], [o.head[0] - 1.4, o.head[1] + 1.4, cr * 0.72]], s.R, { ...base, pat: s.neckPat }); f.put(n, 0.1); f.stamp(s.head[p.head || 'side'] || s.head.side, o.head[0] + (p.hx || 0), o.head[1] + (p.hy || 0), 0.3); return f.done(s.ink); };
  return { fps: 2.5, side: (o.poses || [{}, { hy: 1 }, { hy: 1, tail: 1 }, { tail: 1 }]).map(mk) };
}

// ------------------------------------------------------------------ canines
const JAG = [0, 0.22, 0.1, 0.3, 0.05, 0.18, 0.26]; // ragged edge between coat colours, fixed to the body
const jag = (x) => JAG[((x % 7) + 7) % 7];
const coat = (D, L, hi = -0.22, lo = 0.42) => (x, y, nx, ny) => (D && ny < hi - jag(x) * 0.9 + 0.12 ? D : L && ny > lo + jag(x + 3) * 0.7 ? L : null);

function canineHead(R, L, o = {}) { // R coat, L pale muzzle and cheeks, E ears
  const k = K(R, L, o.E || up1(R, -1), { y: o.eye || P.weld[4], i: o.inner || shade(P.skin[4], 0) });
  return {
    side: art(['..A.C......', '..BACB.....', '.334443....', '.3344y4....', '2344455544n', '.23ddeeeex.', '..2cdd.....'], k, 3, 4),
    low: art(['...........', '.AB........', '..BB33.....', '.334443....', '2344y45544n', '.23ddeeeex.', '..2cdd.....'], k, 3, 4),
    bite: art(['.AB........', '..BB3......', '.333444555n', '2344y4eewx.', '.23cdRx....', '..2cddrrw..', '....cddd...'], k, 3, 4),
    down: art(['C.......B', 'BC.....AB', 'Ci4...3iA', '344433332', '344444432', '.4y444y3.', '.3e555d2.', '..e5n5d..', '...exd...'], k, 4, 5),
    downBite: art(['.........', 'C.......B', 'BC4...3BA', '344433332', '344444432', '.4y444y3.', '.3wxxxw2.', '..xrrrx..', '..dwrwd..'], k, 4, 5),
    up: art(['C.......B', 'BC.....BA', 'BBC...BBA', '444333332', '344333322', '.3333322.', '..22222..'], k, 4, 4),
    sleep: art(['.A..C......', '.BA.CB.....', '.3344443...', '23444x5554n', '.23cddeeex.', '..2ccdd....'], k, 3, 3),
  };
}
// The general four-legged animal: a handful of proportions in, a posable quad out.
function beast(o) {
  const { R, L, D, h = 8, x0 = -7, x1 = 5, rr = 3.1, rm = 2.7, rc = 3.9, hx = 11, hy = -15, t = {}, y = -h - 2.2, yc = y - 0.3, yr = y } = o, T = t.R || R, tl = t.len ?? 1, tw = t.w ?? 2;
  const W = o.front ?? 3, tipP = (a, b, c, d, u) => (u > (t.at ?? 0.74) ? (t.tip || D) : null), lo = o.lo ?? 1, hi = o.hi ?? 5;
  const tail = (f, bx, by, s, view) => {
    if (view === 'side') f.tube(t.up ? [[x0 - 2.6 + bx, y - 1 + by, tw * 0.6], [x0 - 5 * tl + bx, y - 3 + by, tw], [x0 - 5 * tl - 1 + bx + s, y - 7 * tl + by, tw * 0.6]]
      : [[x0 - 2.6 + bx, y - 0.6 + by, tw * 0.62], [x0 - 5.4 * tl + bx - s, y + 2 + by - Math.abs(s), tw], [x0 - 7 * tl + bx - s * 2, y + 6 * tl + by - Math.abs(s) * 2.4, tw * 0.55]], T, { lo: 1, hi: 5, pat: tipP });
    else if (view === 'up') f.tube(t.up ? [[0, y + 1 + by, tw * 0.6], [s, y - 3 + by, tw], [s * 2, y - 7 * tl + by, tw * 0.6]] : [[0, y - 0.5 + by, tw * 0.62], [s, y + 3 + by, tw * 0.95], [s * 2, y + 7 * tl + by, tw * 0.5]], T, { lo: 1, hi: 5, pat: tipP });
    else if (t.up) f.tube([[0, y - 4 + by, tw * 0.6], [s, y - 7 + by, tw], [s * 2, y - 7 - 3 * tl + by, tw * 0.6]], T, { lo: 1, hi: 5, pat: tipP });
  };
  return quad({
    box: o.box || [44, 28, 20, 24], R, legR: o.legR || R, lo, hi, leg: o.lw || [2.6, 2, 2], tone: o.tone ?? 3, far: o.far, bend: o.bend || [0.4, -1.6], ink: o.ink ?? 0.82, sock: o.sock, footC: o.footC ?? shade(o.legR || R, 4), foot: o.foot, hoofToe: o.hoofToe, bigPaw: o.bigPaw,
    body: [[x0, yr, rr], [(x0 + x1) / 2 - 1, y - 0.2, rm], [x1, yc, rc]], hipF: [x1 + (o.fx ?? 0.6), -h + 1], hipH: [x0 - 0.4, -h + 1], gap: o.gap || [2, 2], thigh: o.thigh === undefined ? [rr * 0.86, 2.6] : o.thigh, thighPat: o.thighPat, shoulder: o.shoulder === undefined ? [2.2, 2] : o.shoulder,
    pat: o.pat || coat(D, L), neck: o.neck === null ? null : o.neck || ((a, b, bx, by) => [[x1 - 1.4 + bx, yc - 0.5 + by, rc * 0.96], [a - 3, b + 2, o.nw ?? 3], [a - 1, b, o.nw2 ?? 2.4]]), neckPat: o.neckPat || coat(D, L, -0.4, 0.3), neckPatF: o.neckPatF,
    head: o.head, hx, hy, over: o.over, overFirst: o.overFirst, after: o.after, bodyFn: o.bodyFn, tail: o.tail === undefined ? tail : o.tail, tailFront: o.tailFront,
    front: { body: [[0, y - 2.4, rr], [0, y + 0.6, W + 0.9], [0, y + 2, W + 0.6]], legX: W - 0.6, hindX: W - 0.4, back: -4, hipY: -h + 2, stride: 0.45, head: [0, y - 1.6], ...(o.f || {}), up: { body: [[0, y - 3, W + 0.4], [0, y, W + 0.5], [0, y + 1.6, W + 0.4]], head: [0, y - 6.5], ...((o.f || {}).up || {}) } },
    patD: o.patD || ((x, yy, nx, ny) => (yy > 2 ? (Math.abs(nx) < 0.62 ? L : null) : D)), patU: o.patU || ((x, yy, nx) => (D && Math.abs(nx) < 0.62 ? D : null)),
  });
}
function canineAnims(q, o = {}) {
  const st = o.stride ?? 4, r = o.run ?? 4;
  return {
    idle: views(q, [{ tail: 0 }, { tail: 0, hy: 1 }, { tail: 1, hy: 1 }, { tail: 0 }], 2.5),
    walk: views(q, seq(4, (k) => ({ legs: GAIT.trot(k, st, 2), y: k & 1 ? -1 : 0, hy: k & 1 ? 1 : 0, tail: [0, 1, 0, 1][k] })), 8),
    run: views(q, seq(4, (k) => ({ legs: GAIT.gallop(k, r, 2), y: [-1, 0, -2, 0][k], pitch: [0, 1, 0, -1][k], hy: [1, 0, 1, 2][k], hx: [0, 1, 1, 0][k], tail: [2, 1, 3, 2][k] })), 12),
    ...(o.noAttack ? {} : { attack: { ...views(q, [{ x: -3, y: 2, hx: -1, hy: 4, head: 'low', tail: 1, fy: 2 }, { x: -3, y: 2, hx: -1, hy: 3, fy: 2, head: 'bite', headD: 'downBite', tail: 1 },
      { legs: { fn: [7, 2], ff: [8, 3], hn: [-3, 0], hf: [-2, 0] }, x: 4, y: -1, hx: 2, hy: 1, fy: 3, head: 'bite', headD: 'downBite', tail: 3 }, { legs: { fn: [3, 0], ff: [5, 0], hn: [0, 0], hf: [1, 0] }, x: 2, y: 1, hx: 1, hy: 3, fy: 3, tail: 1 }], 8), hit: 2 } }),
    hurt: views(q, [{ x: -2, y: 1, hx: -1, hy: 2, head: 'low', legs: { fn: [2, 0], ff: [3, 0], hn: [-1, 0], hf: [0, 0] } }], 6),
  };
}
const FLOPPY = (R, L, E, o = {}) => { // hanging ears: dogs that have never frightened anybody
  const k = K(R, L, E, { y: o.eye || P.ink[1], i: o.nose || INK });
  return {
    side: art(['...444.....', '.BB3454....', 'ABCB4y4....', 'ABCB45554i.', '.BB3ddeeex.', '..23cdr....'], k, 3, 3),
    low: art(['...........', '..BB444....', '.ABB3454...', 'ABCB4y4554i', '.BB3ddeeex.', '..23cd.....'], k, 3, 3),
    down: art(['..34443..', '.C44e443.', 'BC4yeyc3B', 'BB34e43BA', 'AB4eee3BA', '..deied..', '...xrx...'], k, 4, 3),
    up: art(['..34443..', '.C444433.', 'BC44433BA', 'BB33333BA', 'AB33332BA', '..22222..'], k, 4, 3),
    sleep: art(['...444.....', '.BB3454....', 'ABCB4x455i.', 'ABB3ddeeex.', '..22cdd....'], k, 3, 3),
  };
};

// ------------------------------------------------------------------ hoofed animals
const HOOF = P.umber[1];
function hoofAnims(q, o = {}) {
  const st = o.stride ?? 4, r = o.run ?? 5, gz = o.graze, li = o.lift ?? 2, A = {
    idle: views(q, [{ tail: 0 }, { tail: 0, hy: 1 }, { tail: 2, hy: 1, head: 'flick' }, { tail: -1 }], 2),
    walk: views(q, seq(4, (k) => ({ legs: GAIT.walk(k, st, li), hy: [0, 1, 0, 1][k], hx: [0, 1, 0, 1][k], tail: [0, 1, 0, -1][k] })), o.fps ?? 6),
  };
  if (r) A.run = views(q, seq(4, (k) => ({ legs: GAIT.gallop(k, r, li + 1), y: [-1, 0, -2, 0][k], pitch: [0, 1, 0, -1][k], hy: [1, 0, 1, 2][k], hx: [1, 0, 2, 1][k], tail: [2, 1, 3, 2][k] })), 12);
  if (gz) A.graze = views(q, [[0, 0], [1, 0], [1, -1], [0, 0]].map(([dx, dy], i) => ({ hx: gz[0] + dx, hy: gz[1] + dy, fy: gz[2] + dy, tail: [0, 0, 1, 0][i], head: 'eat' })), 3);
  A.hurt = views(q, [{ x: -2, pitch: 1, hx: -2, hy: -1, legs: { fn: [2, 1], ff: [3, 0], hn: [-1, 0], hf: [0, 0] }, tail: 2 }], 6);
  if (o.lie) A.sleep = views(q, [0, 0, 1, 1].map((b) => ({ y: o.lie.y, noLegs: 1, hx: o.lie.hx || 0, hy: (o.lie.hy || 0) + b, head: 'sleep', lying: (f, bx, by) => folded(f, q.s, bx, by, o.lie) })), 1.2, ['side']);
  return A;
}
function folded(f, s, bx, by, o) { // legs tucked under a resting body
  const l = f.layer(), R = s.legR, w = s.leg[1], a = s.hipF[0] + bx, b = s.hipH[0] + bx;
  l.limb([[a - 1, -3], [a + 4, -1.5], [a - 1, 0]], [w + 1, w, w], R, 3); l.limb([[b + 1, -3], [b + 6, -1], [b + 1, 0]], [w + 1, w, w], R, 3);
  l.set(a - 2, 0, s.footC); l.set(b + 7, 0, s.footC); f.put(l, 0.3);
}
const DEER = (R, L, E) => { const k = K(R, L, E); const H = {
  side: art(['A.B......', 'AB3B.....', '.B344....', '..34x4...', '..344455n', '..23deeex', '...2cd...'], k, 3, 4),
  flick: art(['.........', 'AB..B....', 'BB3344...', '..34x4...', '..344455n', '..23deeex', '...2cd...'], k, 3, 4),
  eat: art(['BA.......', 'AB33.....', '..3344...', '..344x4..', '..2344455', '...23dee.', '....2dnx.'], k, 3, 2),
  sleep: art(['A.B......', 'AB3B.....', '.B344....', '..3444...', '..34xx55n', '..23deeex', '...2cd...'], k, 3, 4),
  down: art(['BA.......AB', '.BB.....BA.', '..B34443A..', '...34443...', '...x444x...', '...34443...', '....454....', '....ene....', '.....d.....'], k, 5, 4),
  up: art(['BB.......AA', '.BB.....BA.', '..B44433A..', '...44433...', '...34332...', '...33332...'], k, 5, 3) }; return H; };
// Antlers: one swept main beam, brow tine low, the rest off its leading edge. size scales, n = tines.
function antlers(f, x, y, view, R, size = 1, n = 3, tone = 4) {
  const b = (pts, t, w = 1) => f.limb(pts, [w], R, t), z = (v) => v * size;
  if (view === 'side') for (const [d, t, m] of [[3, tone - 2, n - 2], [0, tone, n]]) {
    b([[x + d, y], [x + d - z(3), y - z(3)], [x + d - z(5), y - z(7)], [x + d - z(3.6), y - z(12)]], t); b([[x + d + 1, y - 1], [x + d + z(3), y - z(2)], [x + d + z(4), y - z(4)]], t);
    for (let i = 1; i < m; i++) { const u = i / n, px = x + d - z(2 + u * 3.6), py = y - z(1.6 + u * 7); b([[px, py], [px + z(3), py - z(1.6)], [px + z(3.4), py - z(4)]], t); }
  } else for (const s of [-1, 1]) {
    const t = s < 0 ? tone : tone - 1; b([[x + s, y], [x + s * z(4), y - z(3)], [x + s * z(6.4), y - z(7)], [x + s * z(5), y - z(12)]], t); b([[x + s, y - 1], [x + s * z(1.6), y - z(4)]], t);
    for (let i = 1; i < n; i++) { const u = i / n, px = x + s * z(3 + u * 3.6), py = y - z(2 + u * 6); b([[px, py], [px + s * z(i & 1 ? -1.8 : 2.4), py - z(2)], [px + s * z(i & 1 ? -1.6 : 3), py - z(4.4)]], t); }
  }
}
function deer(o) {
  const { R, L, k = 1, h = 9, y = -12.5 } = o, hx = o.hx ?? 10, hy = o.hy ?? -21;
  return beast({
    R, L, D: o.D || null, h, y, x0: -6 * k, x1: 5 * k, rr: 3.6 * k, rm: 3.2 * k, rc: 3.7 * k, hx, hy, lw: o.lw || [2.4, 1.4, 1], far: 2, foot: 'hoof', footC: HOOF, bend: [0.3, -1.5], front: 2.7 * k, box: o.box || [42, 40, 20, 36], legR: o.legR, tone: o.tone, hi: o.hi,
    thigh: [3 * k, 3 * k], shoulder: [2.4 * k, 2.4 * k], neck: (a, b, bx, by) => [[4.4 * k + bx, y - 1.4 * k + by, 3 * k], [(a + 5 * k + bx) / 2 + (b > -10 ? 1 : 0.4), (b + y + by) / 2, (o.nw ?? 2.2) * k], [a - 0.6, b + 0.6, 1.8 * k]],
    pat: o.pat || ((x, yy, nx, ny) => (ny > 0.45 + jag(x) * 0.5 ? L : null)), neckPat: o.neckPat || ((x, yy, nx, ny) => (nx > 0.35 && ny > 0 ? L : null)), head: o.head || DEER(R, L, up1(R, 1)),
    tail: (f, bx, by, s, view) => { const x = -6 * k - 3.4 * k; if (view === 'side') { f.tube([[x + bx, y - 1.4 + by, 1.3], [x - 0.8 + bx - Math.max(0, s - 1), y + 1.4 + by - s, 1.2]], L, { lo: 3, hi: 5 }); f.on(x + bx, y - 2 + by, shade(R, 2)); }
      else if (view === 'up') { f.tube([[-1.6 * k, y + 1 + by, 1.5 * k], [-1.6 * k, y + 3.4 + by, 1.3 * k]], L, { lo: 3, hi: 5 }); f.tube([[1.6 * k, y + 1 + by, 1.5 * k], [1.6 * k, y + 3.4 + by, 1.3 * k]], L, { lo: 3, hi: 5 }); f.tube([[0, y - 0.4 + by, 1], [s * 0.6, y + 3 + by, 1.2]], R, { lo: 1, hi: 4 }); } },
    over: o.over, after: o.after, overFirst: true,
    f: { body: [[0, y - 4, 3 * k], [0, y - 0.6, 3.6 * k], [0, y + 1.6, 3.2 * k]], legX: 2 * k, hindX: 2 * k, back: -4, hipY: -h + 1, head: [0, hy + 2], neck: (a, b, by) => [[0, y - 1 + by, 2.6 * k], [a, b + 1, 1.8 * k]], up: { body: [[0, y - 5, 3.2 * k], [0, y - 1, 3.7 * k], [0, y + 1.4, 3.3 * k]], head: [0, hy + 0.5] } },
    patD: (x, yy, nx) => (yy > 1 && Math.abs(nx) < 0.6 ? L : null), patU: () => null, neckPatF: (x, yy, nx) => (Math.abs(nx) < 0.5 ? L : null),
  });
}
const DOE = P.bark, spots = (R) => (f, bx, by, view) => { if (view === 'side') f.dots([[-7, -14], [-4, -15], [-1, -14], [2, -15], [-5, -12], [-2, -12], [1, -12.4]].map(([x, y]) => [x + bx, y + by]), shade(R, 6)); else f.dots((view === 'up' ? [[-2, -16], [1, -17], [2, -14], [-1, -13]] : [[-2, -17], [1, -17]]).map(([x, y]) => [x, y + by]), shade(R, 6)); };

const FARM_HEADS = {
  cow: (R, L, E, N = P.skin[4]) => { const k = K(R, L, E, { p: N[2], q: N[1] }); return {
    side: art(['h.........', '.h.3......', 'AB3444....', 'AA34x44...', '..3444ee..', '..344eeee.', '...23eppp.', '....2dpqn.', '.....2qq..'], k, 3, 4),
    flick: art(['h.........', '.h.3......', '.B3444....', 'BA34x44...', 'A.3444ee..', '..344eeee.', '...23eppp.', '....2dpqn.', '.....2qq..'], k, 3, 4),
    eat: art(['h..........', '.hB3.......', 'AAB344.....', '..344x4....', '..3444eee..', '..2344eeep.', '....23dppp.', '......2qpn.', '.......qq..'], k, 3, 3),
    sleep: art(['h.........', '.h.3......', 'AB3444....', 'AA3444....', '..3xxeee..', '..344eeee.', '...23eppp.', '....2dpqn.', '.....2qq..'], k, 3, 4),
    down: art(['h.........H', 'hh.......HH', '.h.34443.H.', 'BBC34e43BAA', '.BC44e44BA.', '...x4e4x...', '...34e43...', '...3eee2...', '...ppppq...', '...pnpnq...', '....pqq....'], k, 5, 5),
    up: art(['h.........H', 'hh.......HH', '.h.44433.H.', 'BBC44433BAA', '.BC44333BA.', '...34333...', '...33322...'], k, 5, 3) }; },
  pig: (R, L, E) => { const k = K(R, L, E, { p: P.skin[4][1], q: P.skin[4][2] }); return {
    side: art(['..BA......', '.BBBA4....', '.CBBA44...', '..CB4x44..', '..3444444q', '..3444444p', '..23444eqq', '...22333..'], k, 3, 4),
    eat: art(['.BA.......', 'BBBA4.....', 'CBBA444...', '.CB44x44..', '.34444444.', '.234444444', '..23344eqq', '....2223pq'], k, 2, 3),
    sleep: art(['..BA......', '.BBBA4....', '.CBBA44...', '..CB4444..', '..344xx44q', '..3444444p', '..23444eqq', '...22333..'], k, 3, 4),
    down: art(['.B.....A.', 'BBB...BBA', 'BCB444BCA', '.B44444A.', '.4x444x3.', '.44qqq43.', '.3qpqpq2.', '..3qqq2..', '...222...'], k, 4, 4),
    up: art(['.B.....A.', 'BBB...BBA', 'CBB444BBA', '.C44444A.', '.4444433.', '.3444332.', '..33322..'], k, 4, 3) }; },
  horse: (R, L, M) => { const k = K(R, L, M); return {
    side: art(['..4.3......', '..34C......', '.B34C4.....', 'BB344x4....', 'BA3444e4...', 'B.23444e4..', '...23444e4.', '....2344455', '.....23333n', '......2222x'], k, 4, 5),
    flick: art(['...........', '433.C......', '.B34C4.....', 'BB344x4....', 'BA3444e4...', 'B.23444e4..', '...23444e4.', '....2344455', '.....23333n', '......2222x'], k, 4, 5),
    eat: art(['.43.......', 'BB34C.....', 'BB344C4...', '.A3444x...', '..23444e..', '...2344e..', '...2344e4.', '....23444.', '....233n4.', '.....22x..'], k, 3, 2),
    sleep: art(['...........', '433.C......', '.B34C4.....', 'BB34444....', 'BA3xx4e4...', 'B.23444e4..', '...23444e4.', '....2344455', '.....23333n', '......2222x'], k, 4, 5),
    down: art(['..4...3..', '..44B43..', '..44B43..', '..44B43..', '..x4e4x..', '..34e43..', '...4e4...', '...4e4...', '..34443..', '..3n4n2..', '...333...'], k, 4, 4),
    up: art(['..4...3..', '..44B43..', '..44B33..', '..4BBA3..', '..3BBA2..', '..3BBA2..', '...BA2...'], k, 4, 3) }; },
  donkey: (R, L, M) => { const k = K(R, L, M); return {
    side: art(['.4.3.......', '.44.3......', '..44B......', '.B34B4.....', 'BB344w4....', 'BA34ex44...', '..233444...', '...234eeee.', '....23eeeen', '......ddddx'], k, 4, 6),
    flick: art(['...........', '44.3.......', '.444B......', '.B34B4.....', 'BB344w4....', 'BA34ex44...', '..233444...', '...234eeee.', '....23eeeen', '......ddddx'], k, 4, 6),
    eat: art(['44........', '.4433.....', '.BB44B....', '..3444w...', '..234ex4..', '...23444..', '....23eee.', '....2eeee.', '.....dnde.', '......xd..'], k, 3, 2),
    down: art(['.4.....3.', '.44...33.', '.4C4.3C3.', '..44B43..', '..44B43..', '..w444w..', '..x444x..', '..34443..', '..eeeed..', '..eneNd..', '...ddd...'], { ...k, N: P.ink[2] }, 4, 5),
    up: art(['.4.....3.', '.44...33.', '.44B..33.', '..44B43..', '..4BBA3..', '..3BBA2..', '...BA2...'], k, 4, 4) }; },
  sheep: (R, W, E) => { const k = K(R, W, E); return { // R face, W wool cap
    side: art(['..ee....', '.eefe...', 'Aeee33..', 'BB3y33..', '.B23333.', '..23333n', '...2222.'], k, 2, 4),
    flick: art(['..ee....', '.eefe...', 'Beee33..', '.B3y33..', 'BA23333.', '..23333n', '...2222.'], k, 2, 4),
    eat: art(['..ee....', '.eefe...', 'Aeee3...', 'BB33y3..', '.B233333', '...23333', '....222n'], k, 2, 3),
    sleep: art(['..ee....', '.eefe...', 'Aeee33..', 'BB3333..', '.B2xx33.', '..23333n', '...2222.'], k, 2, 4),
    down: art(['...eee...', '..eefee..', '.Beefed A', 'BA33333BA', '..y333y..', '..23332..', '...232...', '...nxn...'], k, 4, 4),
    up: art(['...eee...', '..eeffe..', '.BeefedA.', 'BAeeeedBA', '..eeedd..', '...dd....'], k, 4, 3) }; },
};
// Wool, drawn as a heap of soft lumps rather than noise.
function lumps(f, list, R, cx, cy, rx, ry, o = {}) {
  for (const [x, y, r] of list) { const l = f.layer(), nx = (x - cx) / rx, ny = (y - cy) / ry; l.tube([[x, y, r]], R, { lo: o.lo ?? 2, hi: o.hi ?? 6, bias: -0.34 * nx - 0.5 * ny + (o.bias || 0), gain: 0.75 }); f.put(l, 0.13); }
}
function sheepSpec(o) {
  const { R, F, k = 1, h = 6, shorn = false, lamb = false } = o, y = lamb ? -7 : -10.5, x0 = -6 * k, x1 = 5 * k, cx = -0.5 * k, rx = 9 * k, ry = 5.8 * k;
  const S = [[-6, 2, 3], [-2, 3, 3], [2, 3, 3], [6, 2, 3], [-7.4, -1, 3], [-3.6, 0, 3.2], [0.4, 0.4, 3.2], [4.4, 0, 3.2], [7.4, -1, 2.8], [-6, -3.4, 3], [-2, -3.8, 3.2], [2, -3.8, 3.2], [5.6, -3.4, 3]].map(([a, b, r]) => [a * k + cx, b * k + y, r * k]);
  const D = [[-3, -5.6, 2.8], [0.4, -6.2, 3], [3.2, -5.4, 2.6], [-4.2, -2.6, 2.8], [0, -2.8, 3.2], [4.2, -2.6, 2.6], [-4, 1, 2.8], [4, 1, 2.6], [0, 1.6, 3.2], [-2.6, 3.4, 2.4], [2.4, 3.4, 2.4]].map(([a, b, r]) => [a * k, b * k + y, r * k]);
  const mv = (l, bx, by) => l.map(([a, b, r]) => [a + bx, b + by, r]);
  return beast({
    R, L: null, D: null, legR: F, h, y, x0, x1, rr: 4.2 * k, rm: 4 * k, rc: 4.3 * k, hx: (shorn ? 10.4 : 11) * k, hy: lamb ? -10.4 : -14, lw: [2, 1.4, 1.4], foot: 'hoof', footC: P.ink[1], bend: [0.2, -0.8], thigh: null, shoulder: null, front: 3.4 * k, box: o.box || [36, 30, 16, 26], tone: 3, far: 1, nw: shorn ? 2.6 : 3 * k, nw2: 2.2 * k, hi: 6, lo: 2,
    bodyFn: shorn ? undefined : (f, bx, by, pit, view) => lumps(f, mv(view === 'side' ? S : D, bx, by), R, bx + (view === 'side' ? cx : 0), y + by, view === 'side' ? rx : 6 * k, ry, {}),
    head: FARM_HEADS.sheep(F, R, up1(F, 0)),
    tail: (f, bx, by, s, view) => { const T = lamb || shorn ? 1.2 : 1.6; if (view === 'side') f.tube([[x0 - 3.6 * k + bx, y - 1 + by, T], [x0 - 4.4 * k + bx - (s > 1 ? 1 : 0), y + 3 * k + by, T * 0.9]], R, { lo: 2, hi: 5 }); else if (view === 'up') f.tube([[0, y + by, T], [s * 0.5, y + 4 * k + by, T]], R, { lo: 2, hi: 6 }); },
    f: { head: [0, y - 1.4], legX: 2.4 * k, hindX: 2.4 * k, back: -3, hipY: -h + 1, up: { head: [0, y - 6 * k] } }, patD: () => null, patU: () => null,
  });
}

function cow(v) {
  const W = P.birchbark.slice(1).concat(P.birchbark[5]), belted = v === 2, R = belted ? P.char : W, B = belted ? W : blend(P.tile, P.umber, 0.35), y = -15.5;
  const blot = (l) => (x, yy) => l.some(([a, b, c, d]) => ((x - a) / c) ** 2 + ((yy - b) / d) ** 2 + (hash2f(x >> 1, yy >> 1, 5) - 0.5) * 0.3 < 1);
  const S = belted ? (x) => x > 5 + jag(x) && x < 13 : blot([[1, -4, 5, 5], [11, 1, 4.4, 6], [20, -3, 5, 5], [6, 5, 2, 2]]);
  return beast({
    R, L: null, D: null, h: 9, y, x0: -10, x1: 8, rr: 6, rm: 6.4, rc: 6.1, hx: 15.5, hy: -19, lw: [3.4, 2.4, 2.4], foot: 'hoof', footC: HOOF, bend: [0.3, -1.4], front: 5.6, box: [54, 40, 25, 35], far: 1, tone: belted ? 3 : 4, legR: R, thigh: [4.4, 3], thighPat: belted ? null : (x, yy) => (x < 2 && yy < 1 ? B : null), shoulder: [3.4, 3],
    pat: (x, yy) => (S(x, yy) ? B : null), neckPat: () => (belted ? null : B), nw: 4, nw2: 3.2, head: FARM_HEADS.cow(belted ? P.char : B, belted ? P.char : W, belted ? P.char : B, belted ? P.ash.slice(2) : P.skin[4]),
    over: (f, bx, by, view, o) => { if (view === 'side' && !o.noLegs) { const u = f.layer(); u.tube([[-6 + bx, -8.4 + by, 2.4]], P.skin[4], { lo: 1, hi: 3 }); u.set(-7 + bx, -6 + by, P.skin[4][1]); u.set(-5 + bx, -6 + by, P.skin[4][1]); f.put(u, 0.2); } }, overFirst: true,
    tail: (f, bx, by, s, view) => { const T = belted ? P.char : W; if (view === 'side') { f.limb([[-15.4 + bx, -19 + by], [-17 + bx - s, -13 + by], [-16.6 + bx - s * 1.6, -8 + by]], [1], T, 4); f.tube([[-16.6 + bx - s * 1.6, -7 + by, 1], [-16.6 + bx - s * 2, -4.6 + by, 1]], belted ? P.char : B, { lo: 1, hi: 3 }); } else if (view === 'up') { f.limb([[0, -20 + by], [s, -13 + by], [s * 1.6, -8 + by]], [1], T, 4); f.tube([[s * 1.6, -7 + by, 1.1], [s * 2, -5 + by, 1]], B, { lo: 1, hi: 3 }); } }, tailFront: true,
    f: { body: [[0, y - 5, 5.2], [0, y - 1, 6.5], [0, y + 1, 6.2]], legX: 4, hindX: 4, back: -5, hipY: -8, head: [0, y - 3], up: { body: [[0, y - 8, 5.8], [0, y - 2, 6.6], [0, y + 1, 6.2]], head: [0, y - 14] } },
    patD: belted ? (x, yy) => (yy > -3 && yy < 0 ? W : null) : (x, yy) => (((x - 4) / 4) ** 2 + ((yy + 1) / 6) ** 2 < 1 || ((x + 6) / 4) ** 2 + ((yy - 6) / 4) ** 2 < 1 ? B : null), patU: belted ? (x, yy) => (yy > 1 && yy < 7 ? W : null) : (x, yy) => (((x - 4) / 4) ** 2 + ((yy - 2) / 5) ** 2 < 1 || ((x + 5) / 4) ** 2 + ((yy - 8) / 4) ** 2 < 1 ? B : null),
  });
}
function pig(v) {
  const pink = P.skin[4].concat(P.skin[4][3]), PK = [mix(P.skin[4][0], P.plum[1], 0.4), P.skin[4][0], P.skin[4][1], mix(P.skin[4][1], P.skin[4][2], 0.5), P.skin[4][2], P.skin[4][3], P.plaster[6]], sad = v === 2, R = sad ? P.char : PK, y = -9;
  return beast({
    R, L: null, D: null, h: 4.4, y, x0: -7, x1: 5, rr: 5, rm: 5.4, rc: 5.1, hx: 10.5, hy: -9, lw: [2.6, 2, 2], foot: 'hoof', footC: P.umber[2], bend: [0.1, -0.6], front: 4, box: [40, 26, 18, 22], legR: R, thigh: [3.6, 2], shoulder: [2.6, 1.6], pat: sad ? (x) => (x > 5 && x < 10 ? PK : null) : null, neck: (a, b, bx, by) => [[6.4 + bx, y - 0.4 + by, 4.4], [a - 1, b + 0.4, 3.6]], neckPat: () => null,
    head: FARM_HEADS.pig(R, sad ? PK : R, up1(R, sad ? 0 : -1)), stride: 3,
    tail: (f, bx, by, s, view) => { const T = PK; if (view === 'side') { f.set(-12 + bx, -11 + by, T[3]); f.set(-13 + bx, -11 + by - (s > 0 ? 1 : 0), T[4]); f.set(-14 + bx, -12 + by, T[4]); f.set(-14 + bx, -13 + by, T[3]); f.set(-13 + bx, -13 + by, T[2]); } else if (view === 'up') { f.set(0, -10 + by, T[2]); f.set(1, -9 + by, T[4]); f.set(0, -8 + by, T[4]); f.set(-1, -8 + by, T[2]); } }, tailFront: true,
    f: { body: [[0, y - 2.4, 4.2], [0, y, 5.2], [0, y + 1, 5]], legX: 3, hindX: 3, back: -3, hipY: -4, head: [0, y - 1], up: { body: [[0, y - 5, 4.4], [0, y - 1, 5.2], [0, y + 0.6, 5]], head: [0, y - 7.5] } }, patD: () => null, patU: sad ? (x, yy) => (yy > 1 && yy < 5 ? PK : null) : () => null,
  });
}
function horse(v, ass = false) {
  const R = ass ? blend(P.greywood, P.umber, 0.35) : [blend(P.tile, P.umber, 0.45), P.stone, P.umber][(v - 1) % 3], M = ass ? P.umber : [P.wheat.slice(0, 5).map((c, i) => mix(c, P.umber[i], 0.35)), P.char, P.ink.concat(P.char.slice(3))][(v - 1) % 3], L = ass ? P.limewash : v === 1 ? P.birchbark.slice(1) : v === 2 ? P.ash : R;
  const k = ass ? 0.84 : 1, y = ass ? -13.4 : -17, h = ass ? 9 : 12, hx = ass ? 12 : 14, hy = ass ? -20 : -27, x0 = -9 * k, x1 = 7 * k;
  const dap = v === 2 && !ass ? (x, yy) => (vnoise(x * 0.62, yy * 0.62, 11) > 0.62 && yy < 3 ? up1(R, 1) : null) : null;
  return beast({
    R, L: ass ? L : null, D: null, h, y, x0, x1, rr: 5 * k, rm: 4.7 * k, rc: 5.2 * k, hx, hy, lw: [3, 2, 2].map((w) => w * (ass ? 0.9 : 1)), foot: 'hoof', footC: ass ? P.ink[2] : HOOF, hoofToe: true, bend: [0.4, -1.8], front: 4 * k, box: [58, 48, 27, 43], legR: R, sock: v === 1 && !ass ? [P.birchbark, 4] : null, hi: v === 2 && !ass ? 6 : 5,
    pat: ass ? (x, yy, nx, ny) => (ny > 0.55 ? L : x === 14 && yy < 0 ? M : null) : dap, thigh: [4 * k, 4 * k], shoulder: [3 * k, 3 * k],
    neck: (a, b, bx, by) => [[5.6 * k + bx, y - 1.4 + by, 4.6 * k], [(a + 7 * k + bx) / 2 + (b > -12 ? 1.4 : 0), (b + y + by) / 2 - (b > -12 ? 1 : 0), 3.4 * k], [a - 1.4, b, 2.7 * k]], neckPat: () => null, head: (ass ? FARM_HEADS.donkey : FARM_HEADS.horse)(R, L, M),
    over: (f, bx, by, view, o, a, b) => { // mane
      const m = f.layer(); if (view === 'side') { const mx = (a + 7 * k + bx) / 2, my = (b + y + by) / 2, low = b > -12; m.tube(low ? [[a - 3, b - 3, 1.1], [mx - 1, my - 4.4, 1.6], [4.6 * k + bx, y - 6 * k + by, 1.2]] : [[a - 3.4, b - 3, 1.2], [mx - 2.6, my - 1.4, ass ? 1.1 : 2], [3 * k + bx, y - 4 * k + by, ass ? 1 : 1.7]], M, { lo: 1, hi: 4 }); f.put(m, 0.3); }
      else if (view === 'up') { m.tube([[a, b + 1, 1.2], [0, y - 5 * k + by, 1.4], [0, y - 2 * k + by, 1]], M, { lo: 1, hi: 4 }); f.put(m, 0.3); } },
    tail: (f, bx, by, s, view) => { if (view === 'side') { if (ass) { f.limb([[-14 * k + bx, y - 2 + by], [-15.4 * k + bx - s, y + 4 + by]], [1], R, 3); f.tube([[-15.6 * k + bx - s, y + 5 + by, 1], [-15.6 * k + bx - s * 1.6, y + 8 + by, 1]], M, { lo: 1, hi: 3 }); } else f.tube([[-13.4 + bx, y - 2.6 + by, 1.2], [-16 + bx - s, y + 1 + by - Math.max(0, s), 1.9], [-16.4 + bx - s * 2, y + 7 + by - Math.max(0, s) * 1.6, 1.7], [-15.6 + bx - s * 2.2, y + 11 + by - Math.max(0, s) * 2.4, 0.7]], M, { lo: 1, hi: 4 }); }
      else if (view === 'up') f.tube([[0, y - 1 + by, 1.2], [s * 0.6, y + 4 + by, ass ? 1 : 2], [s, y + (ass ? 7 : 10) + by, ass ? 1.2 : 1]], M, { lo: 1, hi: 4 }); }, tailFront: false,
    f: { body: [[0, y - 5, 4.2 * k], [0, y - 1, 4.8 * k], [0, y + 1.6, 4.4 * k]], legX: 2.8 * k, hindX: 2.8 * k, back: -5, hipY: -h + 1, head: [0, hy + 1], neck: (a, b, by) => [[0, y - 2 + by, 3.8 * k], [a, b + 2, 2.6 * k]], up: { body: [[0, y - 6, 4.4 * k], [0, y - 1, 5 * k], [0, y + 1.4, 4.6 * k]], head: [0, hy - 1] } }, patD: () => null, patU: () => null,
  });
}

// ------------------------------------------------------------------ dogs and cats
const collieHead = () => { const k = K(P.char, P.birchbark.slice(1).concat(P.birchbark[5]), P.ink, { y: P.umber[4] }); return {
  side: art(['..C.B.....', '..CBBB....', '.3344f....', '.334yff...', '2334ffffn.', '.2feeffx..', '..dee.....'], k, 3, 4),
  low: art(['..........', '.CB.......', '..BB34....', '.3344ff...', '2334yfffn.', '.2feeffx..', '..dee.....'], k, 3, 4),
  bite: art(['..C.B.....', '..CBBB....', '.3344f....', '.334yfffn.', '2334ffww..', '.2ferRx...', '..deeff...'], k, 3, 4),
  down: art(['.C.....C.', 'BBB...BBB', 'B334f333B', '.334f433.', '.4y4f4y3.', '.34fff42.', '..ffnfe..', '..efre...'], k, 4, 4),
  downBite: art(['.C.....C.', 'BBB...BBB', 'B334f333B', '.334f433.', '.4y4f4y3.', '.34fnf42.', '..wxxxw..', '..xrrrx..', '..eeee...'], k, 4, 4),
  up: art(['.C.....C.', 'BBB...BBB', 'BB44433BA', '.4443333.', '.3443332.', '..33322..'], k, 4, 3),
  sleep: art(['.C...B....', '.BB.BB....', '.3344f....', '334xxfff..', '233ffffffn', '.2deeeee..'], k, 3, 3) }; };
const terrierHead = (R, E) => { const k = K(R, up1(R, 1), E); return {
  side: art(['..B.B...', '.BB4B...', '.34444..', '.344x5..', '23455566n', '.2456665.', '..34555..', '...4.5...'], k, 3, 4),
  low: art(['.........', '.B.B.....', '.BB44....', '.344x5...', '23455566n', '.2456665.', '..34555..', '...4.5...'], k, 3, 4),
  bite: art(['..B.B...', '.BB4B...', '.344455.', '.34x566n', '2345wwx.', '.24rRx..', '..34555.', '...4.5..'], k, 3, 4),
  down: art(['.B...B.', 'BB4.4BB', 'B44544A', '.4x5x4.', '.55655.', '.56n65.', '.45654.', '..4.4..'], k, 3, 4),
  up: art(['.B...B.', 'BB4.4BB', 'B44443A', '.44433.', '.34432.', '..222..'], k, 3, 3),
  sleep: art(['.B..B....', '.BB4B....', '.34445...', '34xx5566n', '.2456665.', '..34555..'], k, 3, 3) }; };
function dog(v) {
  const WH = P.birchbark.slice(1).concat(P.birchbark[5]);
  if (v === 1) return beast({ R: P.char, L: WH, D: null, h: 6, x0: -6, x1: 4, rr: 2.8, rm: 2.6, rc: 3.3, hx: 9, hy: -12.5, nw: 2.6, nw2: 2, lw: [2.2, 1.8, 1.6], front: 2.4, box: [44, 26, 22, 22], sock: [WH, 3], t: { w: 1.9, len: 1.05, tip: WH, at: 0.66 }, head: collieHead(),
    pat: (x, y, nx, ny) => (x > 9 + (ny > 0 ? -1 : 0) || ny > 0.55 ? WH : null), neckPat: (x, y, nx, ny) => (x < 3.5 || ny > 0.4 ? WH : null), patD: (x, y, nx) => (y > 0 ? WH : null), patU: (x, y) => (y < 1 ? WH : null) });
  if (v === 2) { const R = blend(P.sand, P.umber, 0.42), E = blend(P.umber, P.bark, 0.5); return beast({ R, L: up1(R, 1), D: null, h: 4, x0: -4, x1: 3, rr: 2.7, rm: 2.7, rc: 3, hx: 6.6, hy: -9.4, nw: 2.4, nw2: 2, lw: [2, 1.8, 1.8], front: 2.4, box: [36, 24, 18, 20], t: { w: 1.4, len: 0.62, up: true, tip: up1(R, 1) }, head: terrierHead(R, E), pat: (x, y, nx, ny) => (x > 0 && x < 6 && ny < 0.1 + jag(x) ? E.map((c, i) => mix(c, R[i], 0.3)) : null), patU: (x, y) => (y > 1 && y < 5 ? E : null), patD: () => null }); }
  const R = blend(P.russet, P.umber, 0.45), B = WH; return beast({ R: B, L: null, D: null, h: 7.6, x0: -6, x1: 5, rr: 2.8, rm: 2.4, rc: 3.5, hx: 10, hy: -15, nw: 2.4, nw2: 1.9, lw: [2.3, 1.6, 1.6], front: 2.5, box: [44, 30, 21, 26], tone: 3, hi: 5, t: { w: 1.1, len: 1, up: true, R: B }, head: FLOPPY(R, B, up1(R, -1)), thighPat: null,
    pat: (x, y) => ((x > 1 && x < 8 + jag(x + y) && y < 1.5) ? R : x > -3 && x < 1 && y < 0 ? P.char : null), neckPat: (x, y, nx, ny) => (ny < 0.2 ? R : null), patD: (x, y) => (y < 1 ? R : null), patU: (x, y) => (y < 7 ? R : null) });
}
const catHead = (R, L, E, eye, face = {}) => { const k = K(R, L, E, { y: eye, i: P.skin[4][1], z: shade(R, 4), Z: shade(R, 2), ...face }); return {
  side: art(['.B..B..', '.BB3BB.', '.34Z44.', '3444y4.', '2344eep', '.2deee.'], k, 2, 3),
  low: art(['.......', 'BB.BB..', '.34Z44.', '3444y4.', '2344eep', '.2deee.'], k, 2, 3),
  bite: art(['.......', 'BB..B..', '.34344.', '344y4ew', '234eerx', '.2deew.'], k, 2, 3),
  down: art(['B.....B', 'Bi...iB', '34Z4Z43', '34z4z43', '4y444y3', '.4eie3.', '..eee..'], k, 3, 3),
  downBite: art(['.......', 'B.....B', 'B4Z4Z4B', '34z4z43', '4y444y3', '.wxxxw.', '..erw..'], k, 3, 3),
  up: art(['B.....B', 'BB...BB', '34Z4Z43', '3444433', '3344332', '.23322.'], k, 3, 3),
  sleep: art(['.B..B..', '.BB3BB.', '.34Z44.', '34x4x4.', '234eie.', '.2deed.'], k, 2, 2),
  blink: art(['.B..B..', '.BB3BB.', '.34Z44.', '344xx4.', '2344eep', '.2deee.'], k, 2, 3) }; };
function cat(v) {
  const WH = P.birchbark.slice(1).concat(P.birchbark[5]), G = blend(P.russet, P.sand, 0.35), c = [ // ginger tabby, black with a bib, grey tabby, tortoiseshell-and-white
    { R: G, L: WH, S: up1(G, -1), eye: P.mossc[5] }, { R: P.char, L: WH, S: null, eye: P.weld[5], sock: [WH, 1] }, { R: P.rock, L: P.limewash, S: up1(P.rock, -2), eye: P.weld[4] }, { R: WH, L: WH, S: null, eye: P.teal[4], cal: 1 }][(v - 1) % 4];
  const { R, L, S } = c, cal = (x, y) => (c.cal ? (x < 3 && y < 0.5 ? P.russet : x > 6 && x < 11 && y < 0 ? P.char : null) : S && x % 3 === 0 && y < 1 ? S : null);
  const q = beast({ R, L, D: null, h: 4.6, x0: -5, x1: 3, rr: 2.3, rm: 2.2, rc: 2.5, hx: 6.6, hy: -9.6, nw: 1.9, nw2: 1.6, lw: [1.6, 1, 1], front: 1.9, box: [40, 24, 18, 20], sock: c.sock, shoulder: [1.6, 1.4], t: { w: 0.95, len: 1, up: true, tip: c.cal ? P.char : S || R, at: 0.8 }, head: catHead(R, L, c.cal ? P.russet : up1(R, S ? 0 : -1), c.eye, c.cal ? { 3: P.russet[4], 4: P.birchbark[4], Z: P.char[2] } : {}),
    pat: (x, y, nx, ny) => (ny > 0.5 ? L : cal(x, y)), neckPat: (x, y, nx, ny) => (ny > 0.3 ? L : null), patD: (x, y, nx) => (y > 1 && Math.abs(nx) < 0.6 ? L : null), patU: (x, y) => (c.cal ? (y < 2 ? P.char : P.russet) : S && y % 3 === 0 ? S : null) });
  const a = canineAnims(q, { stride: 3, run: 4 }), tl = (t) => [[-6, -1.6, 1], [-8.6, -1.4, 1], [-10, -2.6 - t, 0.9], [-9.4, -4.4 - t, 0.8]];
  return rec(q, { ...a, sit: sit(q, { w: 2.7, c: [0.4, -5.4, 2.1], head: [2.6, -8.6], tail: tl, tailR: c.cal ? P.char : null, pat: (x, y, nx, ny) => (nx > 0.35 ? L : cal(x + 2, y)), poses: [{}, {}, { tail: 1, head: 'blink' }, { tail: 1 }] }), sleep: curl(q, { rx: 6.4, ry: 2.8, head: [2.4, -2.4], tw: 1.1, tail: c.cal ? P.char : null, pat: (x, y) => cal(x + 4, y), tip: S }),
    stretch: views(q, [{ tail: 0 }, { x: -1, y: 1, pitch: -2, hx: 1, hy: 1, legs: { fn: [5, 0], ff: [6, 0], hn: [-1, 0], hf: [0, 0] }, tail: 1 }, { x: -1, y: 1, pitch: -2, hx: 1, hy: 1, head: 'blink', legs: { fn: [6, 0], ff: [7, 0], hn: [-1, 0], hf: [0, 0] }, tail: 2 }, { x: -1, y: 1, pitch: -2, hx: 1, hy: 1, head: 'blink', legs: { fn: [6, 0], ff: [7, 0], hn: [-1, 0], hf: [0, 0] }, tail: 1 }], 2.5, ['side']) });
}

// ------------------------------------------------------------------ bear, boar, badger, otter
const wildHeads = {
  bear: (R, L) => { const k = K(R, L, up1(R, -1)); return {
    side: art(['..B.......', '.3BB44....', '33B4444...', '33444x4...', '344444eee.', '23445eeeen', '.23444dexx', '..2233dd..'], k, 3, 4),
    bite: art(['..B.......', '.3BB44eee.', '33B4x4eeen', '334444ewxx', '34444wRrx.', '2344edrrw.', '.2333eddd.', '..2233....'], k, 3, 4),
    down: art(['.BB.....BA.', 'BC4444433BA', '.444444433.', '44444444433', '444x444x433', '3444eee4432', '.344enee32.', '..34xxd32..', '...2222....'], k, 5, 4),
    downBite: art(['.BB.....BA.', 'BC4444433BA', '.444444433.', '444x444x433', '3444enee432', '.34wxxxw32.', '..3xrrrx2..', '..3wRRRw2..', '...2ddd2...'], k, 5, 4),
    up: art(['.BB.....BA.', 'BC4444433BA', '.444444433.', '44444444333', '34444443332', '.344433322.', '..3333222..'], k, 5, 3),
    sleep: art(['..B.......', '.3BB44....', '33B4444...', '3344444...', '344xx4eee.', '23445eeeen', '.23444dexx', '..2233dd..'], k, 3, 4) }; },
  boar: (R, L) => { const k = K(R, L, up1(R, -1)); return {
    side: art(['.CB.......', '.BBB4.....', '33B4444...', '3344x444..', '33444444e.', '.33444444p', '..3w44eepq', '..3ww.2...'], k, 3, 3),
    low: art(['.CB.......', '.BBB4.....', '33B4444...', '3344x444..', '33444444e.', '.33444444p', '..3w44eepq', '..3ww.2...'], k, 3, 2),
    bite: art(['.......w..', '..CB..we.p', '.BBB444epq', '33B4x4444.', '33444444..', '.334445...', '..2333....'], k, 3, 3),
    down: art(['.B.....A.', 'BBB.C.BBA', 'BC44B44BA', '.444B443.', '.4x444x3.', '.34444 32.', '.w3444 2w.', '.w3ppq2w.', '..pnpnq..', '...qqq...'].map((r) => r.replace(/ /g, '')), k, 4, 4),
    up: art(['.B.....A.', 'BBB.C.BBA', 'BB44B43BA', '.444B433.', '.344B332.', '..33B22..'], k, 4, 3) }; },
  badger: () => { const k = K(P.stone, P.birchbark.slice(1).concat(P.birchbark[5]), P.char, { y: P.birchbark[5] }); return {
    side: art(['.B.eff...', 'eBBffff..', '.fBBAAff.', '.eeBByBffn', '..eefffee', '...ddee..'], k, 2, 3),
    bite: art(['.B.eff...', 'eBBffff..', '.fBBAAffn', '.eeByBww.', '..effrx..', '...deeff.'], k, 2, 3),
    down: art(['.f...f.', 'eBB.BBe', '.AAfAA.', '.BBfBB.', '.yBfBy.', '.eBfBe.', '..eee..', '...n...'], k, 3, 3),
    up: art(['.f...f.', 'eBB.BBe', '.BAfAB.', '.BBfBB.', '.BBfBA.', '..BeA..'], k, 3, 3),
    sleep: art(['.B.eff...', 'eBBffff..', '.fBBAAff.', '.eeBBBBffn', '..eefffee', '...ddee..'], k, 2, 3) }; },
  otter: (R, L) => { const k = K(R, L); return {
    side: art(['.334...', '3b444..', '3444x4.', '23444eon', '.2deeee', '..ddd..'].map((r) => r.replace('o', 'e')), k, 2, 3),
    bite: art(['.334...', '3b4445.', '344x4en', '2344wx.', '.2deer.', '..dddd.'], k, 2, 3),
    down: art(['.33432.', '2444432', '4x444x3', '34eee32', '.eenee.', '..ede..'], k, 3, 3),
    up: art(['.33432.', '2444432', '4444433', '3444332', '.33322.'], k, 3, 2),
    sleep: art(['.334...', '3b444..', '344xx4.', '23444een', '.2deeee', '..ddd..'], k, 2, 3) }; },
};
const lunge = (o = {}) => { const B = o.back ?? 2, F = o.fwd ?? 3; return [
  { x: -B, y: o.dip ?? 1, hx: -1, hy: o.low ?? 2, head: 'low', tail: 1, fy: 2, legs: { fn: [1, 0], ff: [2, 0], hn: [0, 0], hf: [1, 0] } }, { x: -B, y: o.dip ?? 1, hx: -1, hy: o.low ?? 2, head: 'bite', headD: 'downBite', tail: 1, fy: 2, legs: { fn: [1, 0], ff: [2, 0], hn: [0, 0], hf: [1, 0] } },
  { x: F, hx: 1, hy: o.up ?? 0, head: 'bite', headD: 'downBite', tail: 2, fy: 3, legs: { fn: [F + 2, 1], ff: [F + 3, 2], hn: [-1, 0], hf: [0, 0] } }, { x: 1, hy: 1, fy: 2, tail: 1, legs: { fn: [2, 0], ff: [3, 0], hn: [0, 0], hf: [1, 0] } }]; };
function bear() {
  const R = blend(P.bark, P.umber, 0.6), y = -12; return beast({ R, L: P.cliff, D: null, h: 6.4, y, x0: -8, x1: 6, rr: 6.2, rm: 6.4, rc: 6.6, hx: 12.6, hy: -13.6, lw: [4.4, 3.6, 3.6], bigPaw: true, footC: P.ink[2], bend: [0.3, -0.8], gap: [3, 3], front: 5.4, box: [48, 36, 22, 31], thigh: [4.6, 2.6], shoulder: [4.2, 2.4], nw: 5, nw2: 4, head: wildHeads.bear(R, P.cliff), neckPat: () => null, pat: () => null,
    neck: (a, b, bx, by) => [[4 + bx, y - 1.4 + by, 6.4], [a - 1.4, b + 0.6, 3.9]], tail: (f, bx, by, s, view) => { if (view !== 'down') f.ball(view === 'side' ? -14 + bx : 0, y - 2 + by, 1.6, 1.6, R, { lo: 1, hi: 4 }); }, tailFront: true,
    f: { body: [[0, y - 5, 5.4], [0, y - 1, 6.8], [0, y + 1, 6.4]], legX: 4, hindX: 4, back: -4, hipY: -5, head: [0, y - 2.4], up: { body: [[0, y - 6, 5.8], [0, y - 1, 7], [0, y + 1, 6.6]], head: [0, y - 9] } }, patD: () => null, patU: () => null });
}
const bristles = (R, y, x0, x1, h) => (f, bx, by, view, o) => { const l = f.layer(), up = o.bristle || 0; if (view === 'side') for (let x = x0; x <= x1; x += 1) { const z = h + (hash2f(x, 3, 9) > 0.5 ? 1 : 0) + up, yy = y(x); for (let j = 0; j < z; j++) l.set(x + bx - (j > 1 ? 1 : 0), yy + by - j, shade(R, j > z - 2 ? 2 : 1)); } else for (let j = view === 'up' ? -10 : -12; j < (view === 'up' ? 0 : -8); j++) { l.set(0, y(0) + 6 + by + j, shade(R, 2)); l.set(j & 1 ? 1 : -1, y(0) + 6 + by + j, shade(R, 1)); } f.put(l, 0.2); };
function boar() {
  const R = blend(P.umber, P.bark, 0.3), y = -10; return beast({ R, L: P.ash.slice(1), D: null, h: 5.4, y, yr: y + 0.6, yc: y - 0.8, x0: -7, x1: 4, rr: 4, rm: 5, rc: 5.4, hx: 10.4, hy: -9, lw: [2.8, 2, 1.6], foot: 'hoof', footC: P.ink[2], bend: [0.2, -1], front: 4, box: [42, 28, 20, 24], pat: (x, yy, nx, ny) => (ny > 0.2 + jag(x) ? up1(R, -1) : null), thigh: [3.2, 2.2], shoulder: [3, 2], neck: (a, b, bx, by) => [[4 + bx, y - 1 + by, 5.2], [a - 1, b, 3.6]], neckPat: () => null,
    head: wildHeads.boar(R, P.ash.slice(1)), over: bristles(P.char, (x) => Math.round(y - 3.4 - 2.6 * cl(1 - Math.abs(x - 4) / 12, 0, 1)), -8, 7, 2), overFirst: false,
    tail: (f, bx, by, s, view) => { if (view === 'side') { f.limb([[-11 + bx, y - 1 + by], [-12.4 + bx - s, y + 2.6 + by - s]], [1], R, 2); f.set(-12.4 + bx - s, y + 4 + by - s, P.char[1]); } else if (view === 'up') { f.limb([[0, y - 1 + by], [s, y + 4 + by]], [1], R, 1); f.set(s, y + 5 + by, P.char[0]); } }, tailFront: true,
    f: { body: [[0, y - 2.6, 3.8], [0, y - 0.6, 5.2], [0, y + 1, 4.8]], legX: 3, hindX: 2.6, back: -3, hipY: -5, head: [0, y - 0.4], up: { body: [[0, y - 4, 4.8], [0, y, 4.8], [0, y + 1.4, 4.2]], head: [0, y - 7] } }, patD: () => null, patU: () => null });
}
const strawSeed = 41;
// Straw quills over a dome: rows from the skirt to the crown so the upper ones overlap, exactly as a thatcher lays it.
function quills(f, cx, yb, rx, H, R, o) {
  const { dir, len = 6, seed = strawSeed, step = 2, rows = 6, bias = 0, squash = 0.5 } = o;
  for (let j = 0; j < rows; j++) { const v = j / (rows - 0.4), w = rx * Math.pow(1 - Math.pow(v, 2.1), squash), n = Math.max(1, Math.round((w * 2) / step));
    for (let i = 0; i <= n; i++) { const r = hash2f(i, j, seed), r2 = hash2f(i, j, seed + 7), u = n === 1 ? (i ? 0.4 : -0.4) : (i / n) * 2 - 1, x = cx + u * w + (r - 0.5) * 1.6, y = yb - v * H - (r2 - 0.5) * 1.8, [dx, dy] = dir(u, v, r2), L = len * (0.75 + r * 0.5);
      const t = 1.2 + v * 2.9 - u * 1.3 + (r2 - 0.5) * 1.6 + bias, x1 = x + dx * L, y1 = Math.min(o.floor ?? 0, y + dy * L), m = Math.max(1, Math.round(Math.max(Math.abs(x1 - x), Math.abs(y1 - y))));
      for (let k = 0; k <= m; k++) { const a = k / m, X = x + (x1 - x) * a, Y = y + (y1 - y) * a; f.set(X, Y, shade(R, Math.round(cl(t + (a < 0.3 ? -0.8 : a > 0.75 ? 0.9 : 0), 0, 6)))); if (r > 0.62 && a > 0.15) f.set(X + (Math.abs(dx) < Math.abs(dy) ? 1 : 0), Y + (Math.abs(dx) < Math.abs(dy) ? 0 : 1), shade(R, Math.round(cl(t - 2, 0, 6)))); } } }
}
function thatchback(v) {
  const R = v === 2 ? P.oldthatch : P.thatch, F = P.umber, k = K(F, P.dirt, up1(F, -1), { y: P.gold2[4] }), W = 50, H = 40, ax = 24, ay = 35, sd = strawSeed + v * 3;
  const head = {
    side: art(['.CB.......', '.BBB3.....', '3334444...', '33444y44..', '334444445e', '.23344455en', '..23e4wedx', '...22dw...'], k, 3, 3),
    low: art(['.CB.......', '.BBB3.....', '3334444...', '33444y44..', '334444445e', '.23344455en', '..23e4wedx', '...22dw...'], k, 3, 2),
    bite: art(['.CB.......', '.BBB3.....', '3334444...', '33444y45e.', '3344444eeen', '.2334wxxx.', '..23errw..', '...2edd...'], k, 3, 3),
    down: art(['..34443..', '.3444443.', '.4y444y3.', '.4455443.', '.w45543w.', '.w3ee32w.', '..enNe...', '...ddd...'], { ...k, N: P.ink[2] }, 4, 3),
    downBite: art(['..34443..', '.3444443.', '.4y444y3.', '.4455443.', '.w4ee43w.', '.wxxxxxw.', '..xrrrx..', '...ede...'], k, 4, 3), up: art(['.'], k, 0, 0) };
  const back = (br) => (u, vv, r) => [-0.95 + br * 0.25, 0.42 - br * 0.95 - vv * 0.25], front = (br) => (u, vv) => [u * (0.7 + br * 0.4), -0.5 - br * 0.5 + (1 - vv) * 0.3], rear = (br) => (u, vv) => [u * (0.6 + br * 0.5), 0.8 - br * 1.2];
  const q = beast({ R: F, L: P.dirt, D: null, h: 5, y: -9, x0: -7, x1: 5, rr: 5, rm: 5.4, rc: 5, hx: 11.6, hy: -8.4, lw: [3.4, 2.8, 2.8], bigPaw: true, footC: P.ink[2], front: 4.6, box: [W, H, ax, ay], thigh: null, shoulder: null, neck: (a, b, bx, by) => [[6 + bx, -9 + by, 4.6], [a - 1, b, 3.5]], neckPat: () => null, head, tail: null, bend: [0.2, -0.6],
    over: (f, bx, by, view, o) => { const l = f.layer(), br = o.bristle || 0; if (view === 'side') quills(l, -1 + bx, -4.4 + by, 11.4, 13, R, { dir: back(br), len: 6 + br * 1.5, seed: sd, rows: 7 }); else quills(l, 0, (view === 'up' ? -4 : -7) + by, view === 'up' ? 8.4 : 8, view === 'up' ? 15 : 11, R, { dir: view === 'up' ? rear(br) : front(br), len: 5 + br * 1.5, seed: sd, rows: 7 }); f.put(l, 0.45); }, overFirst: false,
    f: { body: [[0, -12, 5], [0, -9, 6.4], [0, -8, 6]], legX: 4, hindX: 4, back: -3, hipY: -4, head: [0, -9.4], up: { head: [0, -14] } }, patD: () => null, patU: () => null });
  // The disguise: a haycock, slightly too tidy.
  const hay = (sz, br = 0, legs = 0, peek = 0, face = 0) => { const f = new Fig(W, H, ax, ay), b = -legs, d = f.layer();
    if (legs) for (const [x, k] of [[-7, 1], [6, 1], [-9, 0], [4, 0]]) f.limb([[x, -5], [x, 0]], [3], k ? up1(F, -1) : F, 3);
    d.tube([[0, -5 + b, 11 * sz], [0, -9 + b, 9 * sz]], R, { lo: 0, hi: 2 }); d.p.each((x, y) => (y > f.ay + b ? 0 : undefined)); f.put(d, 0);
    const l = f.layer(); quills(l, 0, b - 1, 12.6 * sz, 19 * sz, R, { dir: (u, vv, r) => [u * 0.5 + (r - 0.5) * 0.3 + br * u * 0.5, 0.9 - br * 0.8], len: 6.5, seed: sd + 2, rows: 8, step: 1.9, floor: b }); f.put(l, 0);
    f.limb([[-1, -20 * sz + b], [-3, -23 * sz + b]], [1], R, 5); f.limb([[1, -20 * sz + b], [3, -22 * sz + b]], [1], R, 4); f.limb([[0, -20 * sz + b], [0, -23 * sz + b]], [1], R, 6);
    if (!legs) for (const [x, d] of [[-14, -2], [13, 2], [-9, -3], [9, 3]]) { f.set(x, 0, R[4]); f.set(x + Math.sign(d), 0, R[3]); }
    if (peek) { f.set(9, -4 + b, P.ink[0]); f.set(10, -4 + b, F[2]); f.set(10, -3 + b, P.ink[1]); f.set(9, -3 + b, F[1]); } if (face) f.stamp(head.side, 11, -7 + b, 0.5); return f.done(0.82); };
  const A = { idle: views(q, [{}, { hy: 1 }, { hy: 1, hx: 1 }, {}], 2.5), walk: views(q, seq(4, (i) => ({ legs: GAIT.walk(i, 4, 2), y: i & 1 ? -1 : 0, hy: i & 1 })), 7), run: views(q, seq(4, (i) => ({ legs: GAIT.gallop(i, 4, 2), y: [-1, 0, -2, 0][i], pitch: [0, 1, 0, -1][i], hy: [1, 0, 1, 2][i], head: 'low', bristle: 0.3 })), 11),
    attack: { ...views(q, [{ x: -2, y: 1, hx: -1, hy: 2, bristle: 1, head: 'low' }, { x: -3, y: 1, hx: -2, hy: 3, bristle: 1.2, head: 'low', legs: { fn: [-1, 2], ff: [2, 0], hn: [1, 0], hf: [2, 0] } }, { x: 5, y: -1, hx: 1, hy: 2, fy: 3, bristle: 0.2, head: 'bite', headD: 'downBite', legs: { fn: [7, 2], ff: [6, 1], hn: [-1, 0], hf: [-2, 1] } }, { x: 2, hx: 0, hy: 1, bristle: 0.5 }], 7), hit: 2 },
    hurt: views(q, [{ x: -2, y: 1, hx: -2, hy: 1, bristle: 1.2 }], 6), sleep: { fps: 1.2, side: [hay(1, 0), hay(1, 0), hay(1.03, 0), hay(1.03, 0, 0, 1)] }, special: { fps: 7, side: [hay(1, 0, 0, 1), hay(1.02, 0.5, 0, 1), hay(1, 0.3, 3, 1), hay(0.96, 0.8, 4, 0, 1), q.side({ bristle: 1.2, hy: -1, head: 'bite' }), q.side({ bristle: 0.5 })] } };
  return rec(q, A);
}

// ------------------------------------------------------------------ things that are not quite animals
const EMB = [1, 2, 3, 3, 3, 4, 5].map((i) => (i > 2 ? g(P.lava[i]) : P.lava[i])), HOT = [2, 3, 4, 5, 6, 6, 6].map((i) => g(P.lava[i]));
function ashhound() {
  const R = P.char, crack = (x, y) => { const n = vnoise(x * 0.34 + 9, y * 0.5 + 3, 5); return Math.abs(n - 0.5) < 0.05 ? EMB : null; };
  const q = beast({ R, L: P.ash, D: null, h: 9, x0: -7, x1: 6, rr: 3.2, rm: 2.7, rc: 4.4, hx: 12.6, hy: -16.4, nw: 3.4, lw: [2.8, 2, 1.8], bend: [0.4, -2], box: [48, 32, 21, 27], front: 3.2, head: canineHead(P.char, P.ash.slice(1), { E: P.ink.concat(P.char.slice(2)), eye: g(P.lava[5]), inner: g(P.lava[3]) }), pat: crack, neckPat: crack, patD: crack, patU: crack, thighPat: crack,
    t: { w: 1.4, len: 1.1, tip: HOT, at: 0.62 }, footC: g(P.lava[3]) });
  return rec(q, { ...canineAnims(q, { stride: 4, run: 6 }), sleep: curl(q, { rx: 9.5, ry: 4, head: [4, -3], pat: (x, y) => crack(x + 5, y + 2), tw: 1.4, tip: HOT }) }, { lights: [[0, -10, 34, 'fire']] });
}
function frostelk() {
  const R = blend(P.slate, P.snow, 0.35), L = P.snow; const q = deer({ R, L, k: 1.42, h: 13, y: -19, hx: 14, hy: -30, nw: 3.4, box: [62, 62, 28, 56], lw: [3.4, 2.2, 2], tone: 3, hi: 6, head: (() => { const k = K(R, L, up1(R, 1)); return {
    side: art(['.A.B.......', 'AB3B.......', '.B3444.....', '.33444x4...', '.2344445e..', '..34445ee..', '..23344eeen', '...2344eeex', '...d23.dd..', '...d.......'], k, 3, 5), down: art(['BA.......AB', '.BB.....BA.', '..B34443A..', '..3444443..', '..x44444x..', '...34443...', '...34e43...', '...4eee3...', '...enene...', '....ddd....', '.....d.....'], k, 5, 4), up: art(['BB.......AA', '.BB.....BA.', '..B44433A..', '..4444433..', '..3444332..', '...33332...'], k, 5, 3) }; })(),
    neckPat: (x, y, nx, ny) => (nx > 0.1 && ny > 0.1 ? L : null), over: (f, bx, by, view, o, a, b) => { if (view !== 'side' || o.head === 'eat') return; const l = f.layer(); for (let i = 0; i < 9; i++) { const t = i / 8, x = 8 + bx + (a - 9 - bx) * t, y = -17 + by + (b + 18 - by) * t; l.limb([[x, y], [x - 0.6, y + 3 + (i % 3)]], [1], P.snow, i & 1 ? 5 : 3); } f.put(l, 0.2); },
    after: (f, bx, by, view, o, a, b) => { const l = f.layer(); antlers(l, a + (view === 'side' ? -1 : 0), b - (view === 'side' ? 4 : 4), view === 'side' ? 'side' : 'front', P.ice, 1.45, 4, 5); f.put(l, 0); } });
  const a = hoofAnims(q, { stride: 5, run: 8, graze: [7, 26, 11], fps: 5 });
  return rec(q, { ...a, attack: { ...views(q, [{ x: -3, pitch: 1, hx: -2, hy: 2, legs: { fn: [-1, 4], ff: [1, 0], hn: [0, 0], hf: [1, 0] } }, { x: -3, y: 1, hx: 1, hy: 9, fy: 5, legs: { fn: [-2, 2], ff: [1, 0], hn: [0, 0], hf: [1, 0] } }, { x: 5, y: -1, hx: 4, hy: 11, fy: 8, legs: GAIT.gallop(2, 5, 2) }, { x: 4, pitch: 1, hx: 1, hy: -1, legs: { fn: [5, 0], ff: [6, 0], hn: [1, 0], hf: [2, 0] } }], 7), hit: 2 } }, { lights: [[8, -44, 30, 'cold']] });
}
function whiteStag() {
  const R = P.limewash.map((c, i) => mix(c, P.snow[i], 0.35)), q = deer({ R, L: P.birchbark.slice(1).concat(P.birchbark[5]), k: 1.2, h: 12, y: -16.5, hx: 12, hy: -28, nw: 2.6, box: [56, 60, 25, 55], lw: [2.8, 1.6, 1.4], tone: 4, hi: 6, far: 2,
    after: (f, bx, by, view, o, a, b) => { const l = f.layer(), S = view === 'side'; antlers(l, a + (S ? -1 : 0), b - (S ? 3 : 4), S ? 'side' : 'front', P.weld, 1.35, 3, 4); f.put(l, 0); // someone, once, tied a bell to him
      if (view !== 'up') { const eat = S && o.head === 'eat', bxx = S ? (eat ? a - 4 : a - 4) : 0, byy = S ? (eat ? b - 1 : b + 7) : b + 8, m = f.layer(); m.limb(S ? [[bxx - 3, byy - 4], [bxx, byy - 1], [bxx + 3, byy - 2]] : [[-3, byy - 2], [0, byy], [3, byy - 2]], [1], P.madder, 3); const sw = (o.tail || 0) & 1; m.set(bxx + sw, byy, P.bronze[5]); m.set(bxx - 1 + sw, byy + 1, P.bronze[6]); m.set(bxx + sw, byy + 1, P.bronze[5]); m.set(bxx + 1 + sw, byy + 1, P.bronze[3]); m.set(bxx - 1 + sw, byy + 2, P.bronze[4]); m.set(bxx + sw, byy + 2, P.bronze[1]); m.set(bxx + 1 + sw, byy + 2, P.bronze[2]); f.put(m, 0.3); } } });
  const a = hoofAnims(q, { stride: 4, run: 7, graze: [6, 23, 10], fps: 5, lie: { y: 10 } });
  return rec(q, { ...a, special: views(q, [{ pitch: 1, hy: -1 }, { x: -2, pitch: 3, hx: -2, hy: -2, legs: { fn: [3, 9], ff: [5, 11], hn: [1, 0], hf: [2, 0] } }, { x: -2, pitch: 3, hx: -2, hy: -1, tail: 1, legs: { fn: [5, 11], ff: [3, 9], hn: [1, 0], hf: [2, 0] } }, { hy: 1 }], 5) }, { lights: [[4, -26, 26, 'lamp']] });
}
// Mirejaw: a long wet patience with teeth. Asleep it is a log with sedge on it.
function mirejaw() {
  const R = blend(P.mud, P.mossc, 0.55), L = P.murk.slice(2), W = 66, H = 32, ax = 34, ay = 26, k = K(R, L, P.moss, { y: P.weld[5] });
  const S = { side: art(['..3x........', '.34y4.......', '344444433...', '2344444445n.', '33xx444444x.', '.2wxwxwxwxw.', '..fefeefee..', '...ddddd....'], k, 1, 4),
    open: art(['.......445..', '..3x.44444n.', '.34y4444xw..', '34444xwx....', '3344Rrr.....', '.23RrrRx....', '..2wxRrRwx..', '..fefewfeee.', '...dddddd...'], k, 1, 5),
    down: art(['..3.....2..', '.3y4...4y2.', '.34444443..', '.344444433.', '34444444433', '34544444533', '.344444443.', '.3n4445n33.', '.wxwxwxwxw.', '..3443332..'], { ...k, 3: R[4], 4: R[5], 5: R[6] }, 5, 4),
    downOpen: art(['..3.....2..', '.3y4...4y2.', '.34444443..', '.3n4445n33.', '.wxwxwxwxw.', '.xRrrrrrRx.', '.xRrrrrrRx.', '.wRrrrrrRw.', '.3wxwxwxw3.', '..4555543..'], k, 5, 4),
    up: art(['..3.....2..', '.3x4...4x2.', '.44444443..', '.344444433.', '..3444333..'], k, 5, 3) };
  const moss = (f, bx, by, pts) => { const l = f.layer(); for (const [x, y, n] of pts) for (let i = 0; i < n; i++) { l.set(x + i + bx, y + by - (i & 1), P.moss[2 + (i % 3)]); if (i % 2 === 0) l.set(x + i + bx, y - 1 + by - (i % 3), P.moss[4]); if (i % 3 === 1) l.limb([[x + i + bx, y - 1 + by], [x + i + 1 + bx, y - 5 + by]], [1], P.meadow, 4); } f.put(l, 0.15); };
  const side = (p = {}) => { const f = new Fig(W, H, ax, ay), bx = p.x || 0, by = p.y || 0, sw = p.sw || 0, L4 = p.legs || STAND, leg = (l, x, d, far) => { const R2 = far ? up1(R, -1) : R; l.limb([[x + bx, -4 + by], [x - 1 + d[0] * 0.5 + bx * 0.5, -2 - d[1]], [x + d[0], -d[1]]], [2.6, 2, 2], R2, 3); l.set(x + d[0] + 1, -d[1], shade(R2, 5)); l.set(x + d[0] + 2, -d[1], shade(R2, 4)); };
    const a = f.layer(); if (!p.sunk) { leg(a, -8, L4.hf, 1); leg(a, 9, L4.ff, 1); } f.put(a, 0);
    const b = f.layer(); b.tube([[-31 + bx, -2 + sw, 0.7], [-24 + bx, -3 - sw * 0.6, 1.9], [-16 + bx, -4 + by, 3], [-6 + bx, -5 + by, 4.2], [4 + bx, -5 + by, 4.4], [11 + bx, -5.4 + by, 3.8]], R, { lo: 1, hi: 5, pat: (x, y, nx, ny) => (ny > 0.45 ? L : null) }); for (let x = -27; x < 10; x += 3) b.on(x + bx, -4.6 + by - (x > -18 ? 2.6 + (x > -9 ? 1.6 : 0) : 0) + (x < -20 ? 0.6 : 0), R[2]); f.put(b, 0.4);
    moss(f, bx, by, [[-13, -8, 5], [-3, -9, 7], [7, -9, 3]]);
    const c = f.layer(); if (!p.sunk) { leg(c, -10, L4.hn); leg(c, 7, L4.fn); } f.put(c, 0.3); f.stamp(S[p.head || 'side'], 13 + bx + (p.hx || 0), -5 + by + (p.hy || 0), 0.35); if (p.sunk) f.p.each((x, y) => (y > f.ay - p.sunk ? 0 : undefined)); return f.done(0.82); };
  const front = (p = {}, up) => { const f = new Fig(W, H, ax, ay), by = p.y || 0, L4 = p.legs || STAND, a = f.layer(); for (const [s, d, y] of [[-1, up ? L4.hn : L4.fn, up ? -1 : -2], [1, up ? L4.hf : L4.ff, up ? -1 : -2]]) { a.limb([[s * 4, -6 + by], [s * 7, -5 - d[1] + y], [s * 8, y + 1 - d[1] + Math.round(d[0] * 0.4)]], [2.6, 2, 2], R, 3); a.set(s * 9, y + 1 - d[1] + Math.round(d[0] * 0.4), R[5]); } f.put(a, 0);
    const b = f.layer(); b.tube(up ? [[0, -18 + by, 4.4], [0, -11 + by, 5], [0, -6 + by, 3.4], [(p.sw || 0) * 2, 0, 1.6], [(p.sw || 0) * 3, 3, 0.8]] : [[0, -17 + by, 3.4], [0, -10 + by, 5], [0, -8 + by, 5]], R, { lo: 1, hi: 5 }); if (up) f.stamp(S.up, 0, -21 + by, 0.3); f.put(b, 0.4); moss(f, 0, by, up ? [[-4, -14, 5], [1, -9, 4]] : [[-3, -15, 6]]); if (!up) f.stamp(S[p.headD || 'down'], 0, -6 + by + (p.fy || 0), 0.7); return f.done(0.82); };
  const q = { side, down: (p) => front(p), up: (p) => front(p, 1), W, H, ax, ay };
  return rec(q, { idle: views(q, [{}, { sw: 1 }, { hy: 1, sw: 1 }, {}], 2), walk: views(q, seq(4, (i) => ({ legs: GAIT.walk(i, 3, 1), sw: [0, 1, 0, -1][i] })), 6), run: views(q, seq(4, (i) => ({ legs: GAIT.trot(i, 4, 2), y: -1 - (i & 1), sw: [2, 0, -2, 0][i] })), 10),
    attack: { ...views(q, [{ x: -4, y: 1, hy: 1 }, { x: -4, y: 1, head: 'open', headD: 'downOpen' }, { x: 6, y: -1, head: 'open', headD: 'downOpen', fy: 2, legs: { fn: [4, 0], ff: [5, 1], hn: [-3, 0], hf: [-2, 0] } }, { x: 5, head: 'side', fy: 2 }], 8), hit: 2 }, hurt: views(q, [{ x: -2, head: 'open', headD: 'downOpen', sw: 2 }], 6), sleep: { fps: 1, side: [side({ sunk: 3, y: 1 }), side({ sunk: 3, y: 1 }), side({ sunk: 3, y: 1, sw: 1 }), side({ sunk: 3, y: 1 })] }, special: { fps: 6, side: [side({ sunk: 3, y: 1 }), side({ sunk: 1, hy: -1 }), side({ y: -1, head: 'open', hy: -2 }), side({ head: 'side' })] } });
}

const CLAW = [[['.4..4', '45..4', '4544.', '3444.', '.33..'], ['4...4', '45..4', '45..4', '34443', '.333.']], [['.44..4.', '.454.54', '4455.43', '4454443', '3444433', '.33333.'], ['44....4', '454..54', '455..43', '4554443', '3444433', '.33333.']],
  [['..44..4.', '.455.54.', '4455.54.', '44554443', '34444433', '.344433.', '..3333..'], ['.44...4.', '455...54', '455...54', '44554443', '34444433', '.344433.', '..3333..']], [['..444..5..', '.4555..54.', '44555..543', '44555.5543', '4455554443', '3444444433', '.34444433.', '..333333..'], ['.444....5.', '4555....54', '4555....54', '44555..543', '4455554443', '3444444433', '.34444433.', '..333333..']]];
// Crabs, however housed. o: {R shell, L legs, claw size, shell(f, bx, by, view)}
function crab(o) {
  const [W, H, ax, ay] = o.box, R = o.R, n = o.pairs ?? 3, sp = o.spread ?? 9, hy = o.hip ?? -6;
  const draw = (view, p = {}) => { const f = new Fig(W, H, ax, ay), bx = p.x || 0, by = p.y || 0, back = view === 'up';
    const legs = (far) => { const l = f.layer(); for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const u = i / Math.max(1, n - 1), ph = (i + (s > 0 ? 1 : 0)) & 1, st = p.step === undefined ? 0 : [2, 0, -2, 0][(p.step + (ph ? 2 : 0)) % 4], li = p.step === undefined ? 0 : [0, 0, 0, 2][(p.step + (ph ? 2 : 0)) % 4]; if ((i === 0) !== !!far) continue;
      const rx = s * (3 + u * 2) + bx, fx = s * (sp - u * 2 + (i === 1 ? 2 : 0)) + st, fy = -2 + u * 2 - li; l.limb([[rx, hy + 2 + by], [s * (sp - 1 + (i === 1 ? 2 : 0) - u) + bx, hy - 1.6 + u * 2 + by - li], [fx, fy]], [2, 1.6, 1], far ? up1(R, -1) : R, 3); } f.put(l, 0.3); };
    const claws = () => { for (const t of [-1, 1]) { const C0 = CLAW[(o.claw ?? 0) + (o.big && t > 0 ? 1 : 0)][p.open ? 1 : 0], c1 = art(C0, K(R), undefined, undefined), cx = t * (o.cx ?? 9) + bx + (p.cx || 0), cy = (o.cy ?? -3) + by + (p.cy || 0), l = f.layer(); l.limb([[t * (o.arm ?? 5) + bx, hy + 3 + by], [cx + t, hy + 1 + by], [cx, cy]], [o.armW ?? 1.6], R, 3); f.put(l, 0.35); f.stamp(t > 0 ? c1 : mirror(c1), cx, cy, 0.45); } };
    legs(true); legs(false); if (back) claws(); { const b = f.layer(); o.shell(b, bx, by, view, p); f.put(b, 0.4); }
    if (!back) { if (o.face) o.face(f, bx, by, p); claws(); } return f.done(0.82); };
  return { draw, side: (p) => draw(o.sideFacing ? 'side' : 'down', p), down: (p) => draw('down', p), up: (p) => draw('up', p), W, H, ax, ay };
}
const eyestalks = (R, x, y, h, c = P.ink[0]) => (f, bx, by, p) => { const l = f.layer(); for (const s of [-1, 1]) { l.limb([[s * x + bx, y + by], [s * (x + 0.6) + bx, y - h + by - (p.eyes || 0)]], [1], R, 4); l.set(s * (x + 0.6) + bx, y - h - 1 + by, p.blink ? shade(R, 3) : c); if (!p.blink) l.set(s * (x + 0.6) + bx, y - h - 2 + by, P.birchbark[5]); } f.put(l, 0.3); };
const crabAnims = (q, atk) => ({ idle: views(q, [{}, { cy: 1 }, { cy: 1, blink: 1 }, { open: 1 }], 2.5), walk: views(q, seq(4, (i) => ({ step: i, y: i & 1 ? -1 : 0 })), 9), run: views(q, seq(4, (i) => ({ step: i, y: i & 1 ? -2 : -1, cy: -1 })), 14),
  attack: { ...views(q, atk || [{ y: 1, cy: -3, open: 1, x: -1 }, { y: 1, cy: -4, open: 1, x: -1 }, { y: -1, x: 3, cx: 3, cy: 1 }, { x: 1, cy: 0, open: 1 }], 8), hit: 2 }, hurt: views(q, [{ x: -2, y: 2, cy: 1, blink: 1 }], 6) });
// A jar, thrown on a wheel by someone who never imagined a tenant.
function potShape(f, bx, by, v, tilt = 0) {
  const st = [{ R: P.brick, r: [[-13, 4], [-12, 4.6], [-11, 3.4], [-10, 4], [-8, 6.4], [-6, 7.4], [-4, 7.4], [-2, 6.2], [-1, 5]], band: P.birchbark[3] }, { R: P.stone, r: [[-15, 3.6], [-14, 4], [-13, 3], [-12, 3.2], [-10, 5.6], [-8, 6.6], [-5, 6.8], [-2, 6], [-1, 5.4]], band: P.woad[2] }, { R: P.limewash, r: [[-12, 6], [-11, 6.6], [-10, 5.8], [-8, 7], [-5, 7.4], [-3, 6.6], [-1, 5]], band: P.woad[3] }][v - 1], a = st.r, top = a[0][0];
  for (let y = top; y <= -1; y++) { let i = 0; while (i < a.length - 2 && a[i + 1][0] < y) i++; const t = (y - a[i][0]) / (a[i + 1][0] - a[i][0]), w = a[i][1] + (a[i + 1][1] - a[i][1]) * t, sh = Math.round(tilt * (y - top) * -0.12 + tilt * 0.6);
    for (let x = -Math.round(w); x <= Math.round(w); x++) { const u = x / w, nz = Math.sqrt(Math.max(0, 1 - u * u)); let c = shade(st.R, Math.round(cl(1.2 + 4.2 * (-0.45 * u + 0.62 * nz) + (y < -7 ? 0.5 : 0) - (y > -4 ? 1 : 0), 1, 6)));
      if (y === top) c = Math.abs(x) < w - 1 ? P.ink[1] : shade(st.R, 5); if (y === top + 1 && Math.abs(x) < w - 1.2) c = v === 3 ? P.ink[1] : c;
      if (v === 1 && (y === -8 || y === -6 && (x & 1))) c = mix(c, st.band, 0.6); if (v === 2 && y > -9 && y < -4 && ((x + 40) % 5 === 2 || (y === -6 && (x + 40) % 5 !== 0))) c = mix(c, st.band, 0.75); if (v === 3 && (y === -9 || y === -4 || (y === -6 + ((x + 41) % 4 > 1 ? 1 : 0)))) c = mix(c, st.band, 0.85); if (v < 3 && u < -0.35 && u > -0.6 && y > top + 3 && y < -6) c = shade(st.R, 6); f.set(x + bx + sh, y + by, c); } }
  const crackX = 2 + bx; for (const [x, y] of [[0, -9], [1, -8], [0, -7], [1, -6], [2, -5]]) f.on(crackX + x, y + by, P.ink[1]);
}
function potcrab(v) {
  const R = blend(P.tile, P.russet, 0.3), W = 40, H = 30, ax = 20, ay = 26;
  const q = crab({ box: [W, H, ax, ay], R, spread: 12, hip: -5, claw: 0, cx: 9, cy: -1, arm: 4, big: 1, shell: (f, bx, by, view) => potShape(f, bx, by - 4, v), face: (f, bx, by, p) => { const l = f.layer(); l.tube([[-3.4 + bx, -3 + by, 1.5], [3.4 + bx, -3 + by, 1.5]], R, { lo: 2, hi: 5 }); f.put(l, 0.6); l.p.d.fill(0); l.set(-1 + bx, -2 + by, R[1]); l.set(1 + bx, -2 + by, R[1]); f.put(l, 0); eyestalks(R, 1.6, -4, 2, P.ink[0])(f, bx, by, p); } });
  const pot = (dy = 0, dx = 0, peep = 0) => { const f = new Fig(W, H, ax, ay); if (peep) for (const s of [-1, 1]) { f.limb([[s * 6, -1], [s * (6 + peep * 2), 0]], [1], R, 3); if (peep > 1) f.limb([[s * 5, -3], [s * 10, -5], [s * 11, 0]], [1], R, 3); } const l = f.layer(); potShape(l, dx, dy, v); f.put(l, 0.3); if (peep) { f.set(3 + dx, -14 - (v === 2 ? 2 : 0) + dy + (v === 3 ? 2 : 0), R[4]); f.set(3 + dx, -15 - (v === 2 ? 2 : 0) + dy + (v === 3 ? 2 : 0), P.ink[0]); } return f.done(0.82); };
  return rec(q, { ...crabAnims(q), sleep: { fps: 0.8, side: [pot(), pot(), pot(), pot()] }, special: { fps: 7, side: [pot(), pot(0, -1), pot(0, 1), pot(-1, 0, 1), pot(-2, 0, 2), q.side({ y: 1, cy: -2, open: 1 })] } });
}
function reefcrab() {
  const R = blend(P.madder, P.plum, 0.4), q = crab({ box: [56, 42, 28, 37], R, pairs: 4, spread: 20, hip: -10, claw: 2, cx: 12, cy: -3, arm: 6, armW: 2.4, big: 1, shell: (f, bx, by, view) => { f.tube([[-7 + bx, -12 + by, 4.6], [0 + bx, -12.6 + by, 6], [7 + bx, -12 + by, 4.6]], R, { lo: 1, hi: 5 }); f.dots([[-9, -12], [-4, -15], [5, -15], [9, -11], [2, -9], [-6, -9]].map(([x, y]) => [x + bx, y + by]), R[5]);
      const l = f.layer(), y = -16 + by; // the garden on its back
      l.tube([[-6 + bx, y + 1, 2.4], [-6 + bx, y - 1, 3]], P.tropic, { lo: 2, hi: 6 }); for (const [a, b] of [[-7, -1], [-5, 0], [-7, 1], [-4, -2]]) l.on(a + bx, y + b, P.tropic[2]); f.put(l, 0.4); const m = f.layer();
      m.limb([[2 + bx, y], [2 + bx, y - 8]], [2, 1.6], P.weld, 4); m.limb([[2 + bx, y - 3], [6 + bx, y - 5], [6 + bx, y - 9]], [2, 1.6], P.weld, 4); m.limb([[2 + bx, y - 5], [-1 + bx, y - 6], [-1 + bx, y - 10]], [1.6], P.weld, 4); f.put(m, 0.4); const n = f.layer(); n.tube([[8 + bx, y + 2, 2], [9 + bx, y, 2]], P.blossom, { lo: 2, hi: 6 }); for (let x = -9; x < 10; x++) if (hash2f(x, 2, 4) > 0.45) n.set(x + bx, -15 + by + (Math.abs(x) > 6 ? 1 : 0), P.verdi[3 + (x & 1)]); f.put(n, 0.3); },
    face: (f, bx, by, p) => { const l = f.layer(); for (let x = -2; x <= 2; x++) l.set(x + bx, -7 + by, x & 1 ? R[1] : R[5]); f.put(l, 0.3); eyestalks(R, 3, -9, 2, P.ink[0])(f, bx, by, p); } });
  return rec(q, crabAnims(q));
}
// Dunescuttler: built like a roof tile with opinions. Low plates, ten feet, a fan of tail it uses as a sail and a shovel.
function dunescuttler() {
  const R = P.sand, D = blend(P.sand, P.tile, 0.55), W = 48, H = 30, ax = 23, ay = 25;
  const plates = (f, pts, n) => pts.forEach(([x, y, r, ry], i) => { const l = f.layer(); l.ball(x, y, r, ry, i % 2 ? D : R, { lo: 1, hi: 5 }); f.put(l, 0.4); });
  const mk = (view, p = {}) => { const f = new Fig(W, H, ax, ay), bx = p.x || 0, by = p.y || 0, tl = p.tail || 0, S = view === 'side', l1 = f.layer(), l2 = f.layer();
    for (let i = 0; i < 5; i++) for (const s of [0, 1]) { const st = p.step === undefined ? 0 : [2, 0, -2, 0][(p.step + (i & 1 ? 2 : 0) + s * 2) % 4], li = p.step === undefined ? 0 : [0, 0, 0, 2][(p.step + (i & 1 ? 2 : 0) + s * 2) % 4]; if (S) { const x = -8 + i * 4 + bx; (s ? l1 : l2).limb([[x, -5 + by], [x - 2 + i, -7 + by - li + (s ? 0 : 1)], [x - 3 + i * 1.6 + st, (s ? -2 : 0) - li]], [1.6, 1, 1], s ? up1(D, -1) : D, 3); } else { const z = s ? 1 : -1, y = -11 + i * 2.4 + by; l1.limb([[z * 4, y], [z * 8, y - 2 - li], [z * (10 + (i === 2 ? 1 : 0)), y + 3 + st * 0.5 - li]], [1.6, 1, 1], D, 3); } }
    f.put(l1, 0);
    const fan = (l) => { for (let i = -2; i <= 2; i++) { const a = S ? Math.PI * (0.72 + i * 0.1) - tl * 0.22 : -Math.PI / 2 + i * 0.36, X = S ? -13 + bx : 0, Y = S ? -7 + by : (view === 'up' ? -3 : -15) + by, L = 9; const ex = X + Math.cos(a) * L * (S ? 1 : 1), ey = Y - Math.abs(Math.sin(a)) * L * (S ? 1 : view === 'up' ? -0.4 : 0.8); l.limb([[X, Y], [ex, ey]], [2, 2.4], i & 1 ? D : R, 4); l.set(ex, ey, P.tile[2]); } };
    if (S) { const t = f.layer(); fan(t); f.put(t, 0.3); plates(f, [[-11, -6, 3, 2.4], [-7, -7, 4, 3.4], [-2, -7.6, 4.6, 4], [3, -7.4, 4.6, 4], [8, -6.6, 4, 3.4]].map(([x, y, r, q]) => [x + bx, y + by, r, q])); f.put(l2, 0.25);
      const h = f.layer(), op = p.open || 0, hx = 12 + bx + (p.hx || 0), hy = -5 + by + (p.hy || 0); h.ball(hx, hy, 3, 2.6, D, { lo: 1, hi: 5 }); h.limb([[hx + 2, hy], [hx + 5, hy - 2 - op], [hx + 7, hy - op]], [1.6, 1.4, 1], P.umber, 3); h.limb([[hx + 2, hy + 1], [hx + 5, hy + 2 + op], [hx + 7, hy + 1 + op]], [1.6, 1.4, 1], P.umber, 2); h.set(hx + 1, hy - 1, P.ink[0]); h.set(hx, hy - 2, P.gold2[4]); f.put(h, 0.4); }
    else { if (view === 'down') { const t = f.layer(); fan(t); f.put(t, 0.3); } const P5 = [[0, -14, 4.2, 3.2], [0, -12, 5, 3.6], [0, -9.4, 5.6, 4], [0, -6.8, 5.2, 3.8], [0, -4.6, 4.2, 3]]; const hd = () => { const h = f.layer(), op = p.open || 0, up = view === 'up', y = (up ? -17 : -3) + by + (p.fy || 0) * (up ? -1 : 1), z = up ? -1 : 1; h.ball(0, y, 3.2, 2.6, D, { lo: 1, hi: 5 }); for (const s of [-1, 1]) h.limb([[s * 2, y + z], [s * (4 + op), y + z * 2.4], [s * (1.6 + op), y + z * 4]], [1.6, 1.4, 1], P.umber, 3); if (!up) { h.set(-2, y - 1, P.gold2[4]); h.set(2, y - 1, P.gold2[4]); h.set(-1, y, P.ink[0]); h.set(1, y, P.ink[0]); } f.put(h, 0.4); };
      if (view === 'up') { hd(); plates(f, P5.slice().map(([x, y, r, q]) => [x, y + by, r, q])); const t = f.layer(); fan(t); f.put(t, 0.35); } else { plates(f, P5.map(([x, y, r, q]) => [x, y + by, r, q])); hd(); } }
    return f.done(0.82); };
  const q = { side: (p) => mk('side', p), down: (p) => mk('down', p), up: (p) => mk('up', p), W, H, ax, ay };
  const bury = (d) => { const o = mk('side', { y: d > 4 ? 3 : 1, tail: -2 }), X = ax + SPARE, Y = ay + SPARE; o.each((x, y) => (y > Y - d ? 0 : undefined)); for (let x = -14 + d; x < 15 - d; x++) { const z = Math.round(hash2f(x, d, 3) * 2); o.set(X + x, Y - d + z + 1, P.sand[4]); o.set(X + x, Y - d + z + 2, P.sand[2]); } return o; };
  return rec(q, { idle: views(q, [{}, { tail: 1 }, { tail: 1, open: 1 }, {}], 3), walk: views(q, seq(4, (i) => ({ step: i, tail: i & 1 })), 11), run: views(q, seq(4, (i) => ({ step: i, y: -(i & 1), tail: 2 })), 16), attack: { ...views(q, [{ x: -3, y: 1, open: 2, tail: -1, fy: -1 }, { x: -3, y: 1, open: 3, tail: -2, fy: -1 }, { x: 5, y: -1, open: 0, hx: 2, tail: 2, fy: 3 }, { x: 2, open: 1 }], 9), hit: 2 }, hurt: views(q, [{ x: -2, y: 1, open: 2, tail: 3 }], 6), sleep: { fps: 1, side: [bury(6), bury(6), bury(5), bury(6)] }, special: { fps: 8, side: [bury(6), bury(4), bury(2), mk('side', { y: -1, open: 3, tail: 2 })] } });
}

// ------------------------------------------------------------------ birds
// Flight is seen from above and to the side: the far wing works up the screen, the near one down it.
function wing(f, sx, sy, tx, ty, ch, R, o = {}) {
  const n = Math.max(1, Math.round(Math.abs(ty - sy))), d = Math.sign(ty - sy) || 1, t = o.tone ?? 3, T = o.tip || R;
  for (let i = 0; i <= n; i++) { const u = i / n, y = Math.round(sy) + d * i, lead = sx + (tx - sx) * Math.pow(u, 1.6) + Math.sin(u * Math.PI) * ch * 0.2, c = Math.max(1, ch * (1 - 0.45 * u * u) * (u > 0.9 ? 0.55 : 1) - (i % 3 === 2 && ch > 3 ? 1 : 0));
    for (let x = 0; x < c; x++) { const a = x / c; f.set(lead - x, y, shade(u > (o.at ?? 0.62) || a > 0.62 ? T : R, t + (a < 0.3 ? 1 : a > 0.62 ? -1 : 0) + (o.bar && Math.abs(a - 0.45) < 0.12 ? 2 : 0))); } }
}
const FAR = [-0.95, -0.7, -0.12, -0.7], NEAR = [-0.28, 0.55, 0.9, 0.55];
function bird(o) {
  const [W, H, ax, ay] = o.box, { R, r, len, lh } = o, Wg = o.W || R, y0 = -lh - r + 0.5, nk = o.neck, hr = o.hr, beak = o.beak, up = o.rise ?? 0.8;
  const side = (p = {}) => {
    const f = new Fig(W, H, ax, ay), fly = p.flap !== undefined, x = p.x || 0, yb = (fly ? -o.span * 0.9 - 2 + (p.y || 0) : y0 + (p.y || 0)), L = p.legs || [[0, 0], [0, 0]], tilt = fly ? 0.3 : p.tilt ?? up, br = len * 0.62;
    if (fly) { const l = f.layer(); wing(l, x + br * 0.5, yb - r * 0.4, x - 1, yb - r * 0.4 + FAR[p.flap] * o.span, o.chord, Wg, { tone: 2, tip: o.tipR, at: o.tipAt, bar: o.bar }); f.put(l, 0); if (o.trail) f.limb([[x - len, yb], [x - len - o.trail, yb + 1]], [1], o.legR, 2); }
    else if (!p.noLegs) { const l = f.layer(), lx = o.lx ?? 0; for (const [i, d] of [[1, 1.6], [0, 0]]) { const c = shade(o.legR, i ? 1 : 3), fx = lx + d + L[i][0], fy = -L[i][1]; if (lh > 5) { l.limb([[lx + d * 0.6 + x, yb + r * 0.5], [lx + d * 0.6 + L[i][0] * 0.5 - 0.6, -lh * 0.5 - L[i][1] * 0.6], [fx, fy]], [1], o.legR, i ? 1 : 3); } else l.limb([[lx + d * 0.6 + x, yb + r * 0.6], [fx, fy]], [1], o.legR, i ? 1 : 3); l.set(fx + 1, fy, c); if (r > 3 || o.toes) { l.set(fx + 2, fy, c); l.set(fx - 1, fy, c); } } f.put(l, 0); }
    const t = f.layer(); if (o.tail) o.tail(t, x - len, yb + tilt, p.tail || 0, fly); f.put(t, 0.2);
    const b = f.layer(); b.tube([[x - len, yb + tilt, r * 0.5], [x - len * 0.2, yb + tilt * 0.3, r], [x + br, yb - tilt * 0.6, r * 0.84]], R, { lo: o.lo ?? 1, hi: o.hi ?? 5, pat: o.pat }); f.put(b, 0.3);
    if (o.puff) o.puff(f, x, yb, p);
    const hx = x + br + nk[0] + (p.hx || 0) + (fly && o.flyHead ? o.flyHead[0] : 0), hy = yb - tilt * 0.6 - nk[1] + (p.hy || 0) + (fly && o.flyHead ? o.flyHead[1] : 0), n = f.layer(), HR = o.H || R;
    const nR = o.nR || HR, kink = p.kink ?? o.kink ?? 0; if (!o.noNeck) n.tube(Math.hypot(hx - x - br, hy - yb) > 5 ? [[x + br, yb - tilt, r * 0.62], [(x + br + hx) / 2 + kink, (yb - tilt + hy) / 2 + Math.abs(kink) * 0.3, o.nr ?? hr * 0.7], [hx, hy, hr * 0.8]] : [[x + br, yb - tilt, r * 0.7], [hx, hy, hr * 0.9]], nR, { lo: 1, hi: 5, pat: o.neckPat }); n.tube([[hx, hy, hr]], HR, { lo: o.hlo ?? 1, hi: 5, pat: o.headPat }); f.put(n, 0.12);
    const k = f.layer(); for (const [a, c, q, open] of beak) if (!open || (open === 1 ? p.open : !p.open)) k.set(hx + a, hy + c + (p.open && c > 0 ? 1 : 0), q); if (o.crest) o.crest(k, hx, hy, p); f.put(k, 0.15); if (p.sleep) f.on(hx + o.eye[0], hy + o.eye[1], shade(HR, 1)); else f.set(hx + o.eye[0], hy + o.eye[1], o.eye[2] || P.ink[0]); if (o.eye[3] && !p.sleep) f.set(hx + o.eye[0] - 1, hy + o.eye[1], o.eye[3]);
    if (fly) { const l = f.layer(); wing(l, x + br * 0.5, yb - r * 0.2, x - 1.5, yb - r * 0.2 + NEAR[p.flap] * o.span, o.chord, Wg, { tone: 3, tip: o.tipR, at: o.tipAt, bar: o.bar }); f.put(l, 0.4); }
    else { const l = f.layer(), wr = r * (o.wr ?? 0.62), lift = p.wing || 0; if (lift) wing(l, x + br * 0.4, yb - r * 0.3, x - len * 0.9, yb - r * 0.3 - lift, o.chord, Wg, { tone: 3, tip: o.tipR, at: 0.5 }); else l.tube([[x + br * 0.42, yb - r * 0.12, wr], [x - len * 0.4, yb + tilt * 0.4, wr * 0.8], [x - len * (o.wl ?? 1.05), yb + tilt * 1.2, 0.6]], Wg, { lo: 1, hi: 5, pat: (a, c, nx, ny, u) => (u > (o.tipAt ?? 0.7) ? o.tipR || null : o.bar && Math.round(u * 10) === 4 ? up1(Wg, 2) : null) }); f.put(l, 0.38); }
    if (p.water !== undefined) { f.p.each((a, c) => (c > f.ay - (o.draft ?? 2) ? 0 : undefined)); const d = f.done(0.82), wl = f.ay - (o.draft ?? 2) + 1; for (let i = -len - 3; i < len + 4; i++) if ((Math.round(i) * 3 + p.water * 2 + 60) % 7 > 1) d.set(f.ax + i, wl, P.water[(Math.round(i) + 60) % 4 ? 5 : 6]); for (let i = -len - 2 + p.water; i < len; i += 3) d.set(ax + i, wl + 1, P.water[4]); return d; }
    return f.done(o.ink ?? 0.8);
  };
  return { side, W, H, ax, ay, o };
}
const only = ['side'];
function birdAnims(q, o = {}) {
  const st = o.stride ?? 2, pk = o.peck || [2, 5], A = {
    idle: views(q, o.still ? [{}, {}, {}, { hy: 1 }] : [{}, { hy: 1 }, { hx: -1 }, { tail: 1 }], o.idleFps ?? 2.5, only),
    walk: o.hop ? views(q, [{ y: 0, hy: 0 }, { y: -2, legs: [[1, 2], [1, 2]], tail: 1 }, { y: -3, legs: [[1, 3], [1, 3]], tail: 1 }, { y: 0, hy: 1 }], 10, only) : views(q, seq(4, (k) => ({ legs: [cyc(st, o.lift ?? 1)[k], cyc(st, o.lift ?? 1)[(k + 2) % 4]], hx: [1, 0, 1, 0][k], y: k & 1 ? 0 : 0, hy: k & 1 ? -1 : 0 })), o.fps ?? 7, only),
    peck: views(q, [{ tilt: 0, hx: pk[0] >> 1, hy: pk[1] >> 1 }, { tilt: -1, hx: pk[0], hy: pk[1] }, { tilt: -1, hx: pk[0], hy: pk[1] - 1, open: 1 }, { tilt: -1, hx: pk[0], hy: pk[1] }], 5, only),
    hurt: views(q, [{ y: -1, hx: -1, hy: -1, open: 1, wing: o.flutter ?? 4 }], 6, only) };
  if (!o.noFly) A.fly = views(q, seq(4, (k) => ({ flap: k, y: [1, 0, -1, 0][k] })), o.flyFps ?? 10, only);
  if (o.sleep !== false) A.sleep = views(q, [0, 0, 1, 1].map((b) => ({ y: o.sit ?? 2, noLegs: 1, hx: o.tuck?.[0] ?? -1, hy: (o.tuck?.[1] ?? 1) + (b ? 1 : 0), sleep: 1 })), 1.2, only);
  if (o.swim) A.swim = views(q, seq(4, (k) => ({ y: q.o.lh - 1 + (k === 2 ? 1 : 0), noLegs: 1, water: k, hx: k & 1 })), 4, only);
  return A;
}
const BK = P.weld;
function songbird(v) {
  const c = [{ R: P.umber, B: up1(P.tile, 2), H: P.umber, T: P.umber, bl: P.birchbark }, { R: P.woad, B: P.weld, H: P.birchbark, T: P.woad, bl: P.weld, cap: P.woad }, { R: blend(P.bark, P.weld, 0.4), B: P.weld, H: P.weld, T: P.umber, bl: P.birchbark }][v - 1];
  return bird({ box: [26, 20, 13, 17], R: c.R, r: 2.4, len: 3, lh: 2, neck: [0.6, 2], hr: 1.9, H: c.H, W: v === 2 ? P.teal : c.R, tipR: P.char, tipAt: 0.75, legR: P.umber, noNeck: false, nR: v === 1 ? up1(P.tile, 2) : c.H, wr: 0.5, span: 6, chord: 4, bar: v > 1, pat: (x, y, nx, ny) => (nx > -0.15 && ny > -0.3 ? c.B : ny > 0.2 ? c.bl : null), headPat: c.cap ? (x, y) => (y < -0.5 ? c.cap : null) : v === 1 ? (x, y, nx) => (nx > 0.05 && y > -1 ? up1(P.tile, 2) : null) : null,
    beak: [[2, 0, P.char[3]], [3, 0, P.char[4]]], eye: [1, -0.4, P.ink[0]], tail: (f, x, y, t) => f.limb([[x, y], [x - 3, y + 1 - t]], [1.6, 1.4], c.T, 2) });
}
const crow = () => { const R = blend(P.char, P.woad, 0.25); return bird({ box: [38, 30, 19, 25], R, r: 3, len: 4.4, lh: 3, neck: [1.6, 2.4], hr: 2.3, W: blend(P.char, P.woad, 0.4), tipR: P.char, legR: P.char, span: 11, chord: 6, toes: 1, lo: 0, hi: 4, beak: [[2, 0, P.char[4]], [3, 0, P.char[4]], [4, 0, P.char[3]], [2, 1, P.char[2]], [3, 1, P.char[2]]], eye: [1, -0.6, P.birchbark[4]], tail: (f, x, y, t) => f.limb([[x, y], [x - 5, y + 2 - t]], [2, 2.4], R, 1) }); };
const duck = (v) => { const D = v === 1, R = D ? P.stone : blend(P.umber, P.cliff, 0.4), H = D ? P.teal : blend(P.umber, P.bark, 0.5); return bird({ box: [38, 30, 18, 25], R, r: 3.2, len: 5.2, lh: 1.6, neck: [1.6, 3.8], hr: 2.1, H, nR: H, nr: 1.5, W: D ? P.greywood : P.umber, tipR: D ? P.woad : P.woad, tipAt: 0.78, legR: P.gold, span: 10, chord: 5, toes: 1, draft: 1, rise: 0.4, wl: 0.9, bar: !D, neckPat: D ? (x, y, nx, ny, u) => (u < 0.42 ? P.umber : u < 0.62 ? P.birchbark : null) : null, pat: D ? (x, y, nx) => (nx > 0.15 && x > 6 ? P.umber : null) : null, beak: [[2, 0, BK[4]], [3, 0, BK[4]], [4, 1, BK[3]], [2, 1, BK[3]], [3, 1, BK[2]]], eye: [0.6, -0.6, P.ink[0]], tail: (f, x, y, t) => { f.limb([[x, y], [x - 2.4, y - 1 - t]], [2, 1.4], D ? P.char : R, 2); if (D) f.set(x - 1, y - 3, P.char[1]); } }); };
const goose = () => { const R = P.limewash; return bird({ box: [46, 42, 21, 37], R, r: 4.4, len: 6.6, lh: 3.4, neck: [2, 9.4], hr: 2.2, nr: 1.6, kink: 0.6, W: P.limewash, tipR: P.stone, tipAt: 0.7, legR: P.tile, span: 14, chord: 7, toes: 1, lo: 2, hi: 6, rise: 0.4, wl: 0.95, draft: 2, flyHead: [5, 7], beak: [[2, 0, P.tile[5]], [3, 0, P.tile[5]], [4, 0, P.tile[4], 2], [2, 1, P.tile[4]], [3, 1, P.tile[4]], [4, -1, P.tile[4], 1]], eye: [0.6, -0.6, P.ink[0]], tail: (f, x, y, t) => f.limb([[x, y], [x - 3.4, y - 1.6 - t]], [3, 2], R, 4) }); };
const heronBird = () => { const R = blend(P.slate, P.snow, 0.25), H = P.limewash; return bird({ box: [54, 46, 23, 40], R, r: 3.8, len: 6, lh: 10, neck: [3, 10], hr: 1.9, H, nR: H, nr: 1.2, kink: -2, W: R, tipR: P.char, tipAt: 0.7, legR: P.weld, span: 16, chord: 8, trail: 7, flyHead: [-1, 8], rise: 1.2, neckPat: (x, y, nx) => (nx > 0.3 && (y & 1) ? P.char : null),
  beak: [[2, 0, BK[4]], [3, 0, BK[4]], [4, 0, BK[4]], [5, 0, BK[3]], [6, 0, BK[3]], [2, 1, BK[2]], [3, 1, BK[2]], [4, 1, BK[2]]], crest: (k, x, y) => { k.set(x, y - 2, P.char[1]); k.set(x - 1, y - 1, P.char[1]); k.set(x - 2, y, P.char[1]); k.set(x - 3, y + 1, P.char[1]); k.set(x - 4, y + 1, P.char[2]); }, eye: [1, -0.6, P.weld[5]], tail: (f, x, y, t) => f.limb([[x, y], [x - 3, y + 2 - t]], [2.4, 2], R, 2) }); };
const eagle = () => { const R = blend(P.umber, P.bark, 0.35), H = P.gold; return bird({ box: [60, 52, 30, 46], R, r: 4.4, len: 5.6, lh: 2.6, neck: [0.6, 5.4], hr: 2.7, H, nR: H, W: blend(P.umber, P.bark, 0.15), tipR: P.char, tipAt: 0.6, legR: P.weld, span: 20, chord: 9, toes: 1, rise: 2.4, bar: true, flyHead: [2, 3.4], wl: 1.2, lx: 0, beak: [[2, -1, P.birchbark[4]], [3, -1, P.birchbark[4]], [4, -1, P.slate[4]], [2, 0, P.weld[3]], [3, 0, P.slate[4]], [4, 0, P.slate[3]], [5, 0, P.slate[2]], [5, 1, P.slate[1]], [2, 1, P.weld[2]], [3, 1, P.slate[2], 1]], crest: (k, x, y) => { k.set(x + 1, y - 2, P.umber[2]); k.set(x, y - 2, P.umber[2]); k.set(x - 3, y + 1, P.gold[2]); k.set(x - 3, y + 3, P.gold[2]); }, eye: [1, -1, P.ink[0], P.birchbark[5]], tail: (f, x, y, t, fly) => f.limb([[x, y], [x - 5, y + (fly ? 0 : 3) - t]], [3, 4], R, 2) }); };
function hen(v) {
  const c = [{ R: blend(P.russet, P.umber, 0.35), W: P.russet, T: P.umber }, { R: P.limewash, W: P.limewash, T: P.stone }, { R: P.ash, W: P.stone, T: P.char }][v - 1];
  return bird({ box: [32, 26, 15, 22], R: c.R, r: 3.5, len: 3.8, lh: 2.4, neck: [1.4, 4], hr: 1.8, W: c.W, tipR: c.T, tipAt: 0.76, legR: P.weld, span: 7, chord: 5, toes: 1, rise: 0.3, wl: 0.9, pat: v === 3 ? (x, y) => ((x * 2 + y * 3) % 5 === 0 ? P.stone : null) : null, beak: [[2, 0, BK[4]], [3, 0, BK[3]], [1, 2, P.madder[3]], [2, 2, P.madder[3]]], crest: (k, x, y) => { k.set(x - 1, y - 2, P.madder[3]); k.set(x, y - 3, P.madder[4]); k.set(x, y - 2, P.madder[3]); k.set(x + 1, y - 2, P.madder[4]); }, eye: [1, 0, P.ink[0]],
    tail: (f, x, y, t) => { f.limb([[x + 1, y - 1], [x - 2, y - 4 - t]], [3, 2], c.T, 3); f.limb([[x, y], [x - 3, y - 2 - t]], [2, 1.4], c.T, 2); } });
}
const rooster = () => bird({ box: [38, 32, 18, 28], R: blend(P.madder, P.umber, 0.55), r: 3.8, len: 4, lh: 4, neck: [2, 5.6], hr: 1.9, H: P.weld, nR: P.weld, nr: 2, W: P.tile, tipR: P.teal, tipAt: 0.6, legR: P.weld, span: 8, chord: 6, toes: 1, rise: 0.2, wl: 0.9, beak: [[2, 0, BK[5]], [3, 0, BK[3]], [1, 2, P.madder[4]], [2, 2, P.madder[3]], [2, 3, P.madder[3]], [3, 1, BK[3], 1]], crest: (k, x, y) => { for (const [a, b, i] of [[-2, -2, 3], [-1, -2, 3], [0, -2, 3], [1, -2, 4], [2, -2, 3], [-2, -3, 4], [0, -3, 4], [2, -3, 4], [0, -4, 4]]) k.set(x + a, y + b, P.madder[i]); }, eye: [1, 0, P.ink[0]],
  tail: (f, x, y, t) => { f.limb([[x + 1, y], [x - 2, y - 6 - t], [x - 5, y - 6 - t], [x - 7, y - 2]], [3, 2, 1.6, 1], P.teal, 3); f.limb([[x + 1, y], [x - 2, y - 3], [x - 5, y - 1], [x - 5, y + 2]], [2, 2, 1.4, 1], P.teal, 1); f.limb([[x + 1, y - 2], [x, y - 8 - t], [x - 3, y - 9 - t]], [2, 1.4, 1], P.teal, 4); } });
const chick = () => bird({ box: [16, 14, 7, 11], R: P.weld, r: 2, len: 1.6, lh: 1.4, neck: [0.4, 2], hr: 1.7, W: P.weld, legR: P.gold, span: 3, chord: 2, lo: 2, hi: 5, wl: 0.8, beak: [[2, 0, P.gold[2]]], eye: [1, 0, P.ink[0]], tail: null, ink: 0.74 });
function owl() {
  const k = K(blend(P.bark, P.gold, 0.35), P.birchbark.slice(1).concat(P.birchbark[5]), P.umber, { y: P.weld[5] }), A = (rows) => { const f = new Fig(44, 36, 22, 31); f.stamp(art(rows, k, 5, 13), 0, 0, 0); return f.done(0.8); };
  const base = (face) => [...face, '34444444432', '3444f4f4432', '334fffff432', '323f4f4f322', '323ffffff22', '.32f4f4f32.', '..32fff32..', '...3h.h3...'];
  const F = ['...34443...', '..3444443..', '.34fffff43.', '.4feeceef4.', '.4fXfcfXf3.', '.3ffehhff3.'], blink = F.map((r) => r.replace('.4fXfcfXf3.', '.4fefcfef3.')), turn = ['...34443...', '..3444443..', '.344fffff3.', '.344feecef.', '.344fXfcXf.', '.334ffehf2.'];
  const q = bird({ box: [44, 36, 22, 31], R: blend(P.bark, P.gold, 0.35), r: 3.6, len: 4, lh: 2, neck: [0.6, 1.6], hr: 3.2, H: P.birchbark.slice(1).concat(P.birchbark[5]), W: blend(P.bark, P.gold, 0.35), tipR: P.cliff, tipAt: 0.66, bar: true, legR: P.weld, span: 14, chord: 7, pat: (x, y, nx, ny) => (ny > 0.2 ? P.birchbark : null), beak: [[2, 1, P.undyed[3]], [2, 2, P.undyed[2]]], eye: [1.4, -0.4, P.ink[0], P.ink[0]], tail: (f, x, y) => f.limb([[x, y], [x - 3, y]], [3, 3], P.bark, 3) });
  const fly = views(q, seq(4, (i) => ({ flap: i, y: [1, 0, -1, 0][i] })), 6, only);
  return rec(q, { idle: { fps: 1.5, side: [A(base(F)), A(base(F)), A(base(blink)), A(base(F)), A(base(turn)), A(base(turn))] }, walk: { fps: 5, side: [A(base(F)), A(['...........', ...base(F).slice(0, -1).filter((_, i) => i !== 9)]), A(base(F)), A(base(blink))] }, fly, attack: { fps: 8, side: [fly.side[0], fly.side[1], fly.side[2], fly.side[1]], hit: 2 }, sleep: { fps: 1, side: [A(base(blink)), A(base(blink))] }, hurt: { fps: 6, side: [A(base(turn))] } });
}
function heronKing() { // it is not doing anything. That is the trouble with it.
  const R = blend(P.slate, P.char, 0.45), PL = P.limewash, W = 84, H = 78, ax = 38, ay = 70;
  const fr = (p = {}) => { const f = new Fig(W, H, ax, ay), L = p.legs || [[0, 0], [0, 0]], x = p.x || 0, y = p.y || 0, hx = 9 + x + (p.hx || 0), hy = -52 + y + (p.hy || 0), sway = p.sway || 0;
    const l = f.layer(); for (const [i, d] of [[1, 3], [0, -1]]) { const fx = d + L[i][0], fy = -L[i][1]; l.limb([[d * 0.6 + x, -24 + y], [d + L[i][0] * 0.4 - 1.4, -12 - L[i][1] * 0.7], [fx, fy]], [1.6, 2, 1], P.weld, i ? 0 : 2); l.set(d + L[i][0] * 0.4 - 2, -12 - L[i][1] * 0.7, P.weld[i ? 1 : 3]); for (const t of [-2, 1, 2, 3]) l.set(fx + t, fy, P.weld[i ? 0 : 2]); } f.put(l, 0);
    const c = f.layer(); c.limb([[-8 + x, -26 + y], [-13 + x - sway, -17 + y]], [4, 1.4], R, 2); c.limb([[-6 + x, -24 + y], [-9 + x - sway, -14 + y]], [4, 1], R, 1); f.put(c, 0.2);
    const b = f.layer(); b.tube([[-8 + x, -26 + y, 2.6], [-3 + x, -29 + y, 6], [3 + x, -32 + y, 5.4]], R, { lo: 1, hi: 5 }); f.put(b, 0.3);
    const wg = f.layer(); if (p.spread) wing(wg, 2 + x, -32 + y, -8 + x, -32 - p.spread + y, 14, R, { tone: 3, tip: P.char, at: 0.55 }); else { wg.tube([[2 + x, -31 + y, 4.2], [-4 + x, -28 + y, 4], [-12 + x, -21 + y, 1]], R, { lo: 1, hi: 5, pat: (a, d, nx, ny, u) => (u > 0.72 ? P.char : null) }); for (let i = 0; i < 6; i++) wg.limb([[-1 - i * 1.7 + x, -27 + i * 0.7 + y], [-3 - i * 1.9 + x - (i & 1 ? sway : 0), -21 + (i % 3) + i * 0.8 + y]], [1], R, i & 1 ? 1 : 4); } f.put(wg, 0.4);
    const n = f.layer(), kx = p.strike ? 2 : -3; n.tube(p.strike ? [[4 + x, -34 + y, 3.2], [8 + x, -38 + y, 2.2], [hx - 3, hy - 1, 1.8], [hx, hy, 1.9]] : [[4 + x, -34 + y, 3.2], [8 + x, -39 + y, 2.1], [6 + x + kx * 0.4, -46 + y, 1.6], [hx - 1.4, hy + 2, 1.6], [hx, hy, 2]], PL, { lo: 1, hi: 5, pat: (a, d, nx) => (nx > 0.35 && (d + 60) % 3 ? P.char : null) });
    for (let i = 0; i < 5; i++) n.limb([[6 + x - i * 0.6, -33 + i + y], [7 + x - i + (i & 1 ? sway : 0), -26 + i * 1.4 + y]], [1], PL, 5 - (i % 3)); f.put(n, 0.35); // breast plumes hanging like a stole
    if (p.look) f.stamp(art(['.x.xcx.x.', '..xcccx..', '.ccccccc.', '.cXyccXyc'.replace('XyccXyc', 'wXcwXcc').slice(0, 9), '.ccchccc.', '..cchcc..', '...hhh...', '....h....', '....H....', '....H....'], { ...K(PL), c: PL[4], X: P.ink[0], w: P.birchbark[5], h: P.weld[3], H: P.weld[2] }, 4, 4), hx, hy, 0.4);
    else { const h = f.layer(); h.tube([[hx, hy, 2.8]], PL, { lo: 2, hi: 5 }); h.limb([[hx + 3, hy], [hx + 13, hy + (p.strike ? 2 : 1)]], [2.4, 1], P.weld, 3); h.limb([[hx + 3, hy + 1], [hx + 11, hy + (p.open ? 5 : p.strike ? 3 : 2)]], [1], P.weld, 1); f.put(h, 0.2); f.set(hx + 1, hy - 1, P.birchbark[5]); f.set(hx + 2, hy - 1, P.ink[0]); f.on(hx + 1, hy, PL[2]); f.on(hx + 2, hy, PL[2]); }
    const cr = f.layer(); for (const [a, d, e] of p.look ? [[-3, -7, -7], [0, -10, 0], [3, -7, 7]] : [[0, -10, -3], [-1, -7, -9], [-2, -2, -13], [1, -8, 3]]) cr.limb([[hx + a * 0.6, hy - 2], [hx + e * 0.6 + a * 0.3, hy + d]], [1.6, 1], P.char, 1); cr.set(hx + (p.look ? 0 : -1), hy + (p.look ? -10 : -10), P.bronze[6]); f.put(cr, 0.2); // the crown is only feathers, probably
    return f.done(0.84); };
  const front = (up) => (p = {}) => { const f = new Fig(W, H, ax, ay), L = p.legs || [[0, 0], [0, 0]], y = p.y || 0, hx = p.hx || 0, hy = -52 + y + (p.fy || 0), l = f.layer(); for (const [i, d] of [[0, -2], [1, 2]]) { const st = Math.round(L[i][0] * 0.4) * (up ? -1 : 1); l.limb([[d, -24 + y], [d * 1.2, -12 - L[i][1]], [d, -L[i][1] + st]], [1.6, 2, 1], P.weld, i ? 1 : 2); for (const t of [-2, 0, 2]) l.set(d + t, -L[i][1] + st + (t ? 0 : up ? -1 : 1), P.weld[2]); } f.put(l, 0);
    const b = f.layer(); b.tube([[0, -36 + y, 4], [0, -30 + y, 6.6], [0, -23 + y, 4.6]], R, { lo: 1, hi: 5 }); f.put(b, 0.3); for (const s of [-1, 1]) { const w = f.layer(); w.tube([[s * 4, -34 + y, 3], [s * 6, -28 + y, 3.2], [s * 4, -17 + y, 1.2]], R, { lo: 1, hi: 5, pat: (a, d, nx, ny, u) => (u > 0.7 ? P.char : null) }); f.put(w, 0.4); }
    const n = f.layer(); n.tube([[0, -34 + y, 3], [hx * 0.4, -42 + y, 1.8], [hx, hy + 2, 1.7]], up ? R : PL, { lo: 1, hi: 5, pat: up ? null : (a, d, nx) => (Math.abs(nx) < 0.4 && (d + 60) % 3 ? P.char : null) }); if (!up) for (let i = -2; i <= 2; i++) n.limb([[i, -33 + y], [i * 1.6, -24 + y + Math.abs(i)]], [1], PL, 5 - Math.abs(i)); f.put(n, 0.35);
    if (up) { const h = f.layer(); h.tube([[hx, hy, 3]], PL, { lo: 1, hi: 4 }); h.tube([[hx, hy - 1, 2.2], [hx, hy + 1, 1.4]], P.char, { lo: 0, hi: 3 }); f.put(h, 0.3); } else f.stamp(art(['..ccccc..', '.ccccccc.', '.wXcccXw.', '.dcchccd.', '..cchcc..', '...hhh...', '....h....', '....h....', '....H....', '....H....'], { c: PL[5], d: PL[3], X: P.ink[0], w: P.birchbark[5], h: P.weld[3], H: P.weld[2] }, 4, 3), hx, hy, 0.4);
    const cr = f.layer(); for (const [a, d, e] of [[-2, -9, -6], [0, -11, 0], [2, -9, 6], [-1, -5, -11], [1, -5, 11]]) cr.limb([[hx + a * 0.6, hy - 2], [hx + e * 0.7, hy + d]], [1.6, 1], P.char, 1); cr.set(hx, hy - 11, P.bronze[6]); f.put(cr, 0.2); return f.done(0.84); };
  const q = { side: fr, down: front(0), up: front(1), W, H, ax, ay }, step = (k) => ({ legs: [cyc(5, 5)[k], cyc(5, 5)[(k + 2) % 4]], hx: [2, 0, 2, 0][k], sway: k & 1 });
  return rec(q, { idle: { fps: 0.7, side: [fr(), fr(), fr({ sway: 1 }), fr({ look: 1 }), fr({ look: 1 }), fr()], down: [q.down(), q.down(), q.down(), q.down()], up: [q.up(), q.up(), q.up(), q.up()] }, walk: views(q, seq(4, step), 2.5), attack: { ...views(q, [{ hx: -4, hy: 3, spread: 8 }, { hx: -6, hy: 5, spread: 16, open: 1 }, { x: 2, y: 2, hx: 14, hy: 34, fy: 26, strike: 1 }, { hx: 2, hy: 4 }], 5), hit: 2 }, hurt: views(q, [{ x: -2, hx: -4, hy: 2, open: 1, spread: 10 }], 5), sleep: { fps: 0.6, side: [fr(), fr()] }, special: { fps: 3, side: [fr({ spread: 10 }), fr({ spread: 20, y: -1 }), fr({ spread: 20, look: 1, y: -1 }), fr({ spread: 20, look: 1 })] } });
}

// ------------------------------------------------------------------ small lives
const canvas = (W, H, ax, ay) => ({ W, H, ax, ay, new: () => new Fig(W, H, ax, ay) });
const strip = (fps, side) => ({ fps, side });
function rabbit(v) {
  const c = canvas(28, 24, 13, 20), R = v === 2 ? P.greywood : blend(P.cliff, P.umber, 0.5), L = P.birchbark;
  const fr = (p = {}) => { const f = c.new(), y = p.y || 0, s = p.st || 0, e = p.ears || 0, hx = 4 + s * 0.8 + (p.hx || 0), hy = -6.4 + y + (p.hy || 0);
    f.ball(-6 - s * 0.6, -3.6 + y, 1.7, 1.6, L, { lo: 2, hi: 5 }); const b = f.layer(); b.tube([[-3 - s * 0.6, -3.6 + y, 3.1], [1.4 + s * 0.4, -3.8 + y, 2.5]], R, { lo: 1, hi: 5, pat: (a, d, nx, ny) => (ny > 0.6 ? L : null) }); f.put(b, 0.4);
    const l = f.layer(); l.ball(-2.8 - s * 0.7, -2.6 + y, 2.4, 2.2, R, { lo: 1, hi: 5 }); const hf = p.hind || [0, 0], ff = p.fore || [0, 0]; l.limb([[-3.6 + hf[0], hf[1] || 0], [-0.6 + hf[0], hf[1] || 0]], [1], R, 4); l.limb([[2.4 + s * 0.4, -2 + y], [3 + ff[0], ff[1]]], [1.6, 1], R, 4); f.put(l, 0.25);
    const ear = (dx, t) => { const E = f.layer(), a = e === 1 ? [[hx - 1 + dx, hy - 1.6], [hx - 5 + dx, hy - 3]] : e === 2 ? [[hx - 1 + dx, hy - 1.6], [hx - 3 + dx * 2, hy - 6]] : [[hx - 1 + dx, hy - 1.6], [hx - 1.6 + dx * 1.4, hy - 6.4]]; E.limb(a, [1.4, 2], R, t); if (t > 2) E.on(a[1][0] + 0.4, a[1][1] + 1.5, P.skin[4][1]); f.put(E, 0.3); }; ear(1.6, 2);
    const h = f.layer(); h.tube([[hx - 0.6, hy, 2.2], [hx + 1.4, hy + 0.7, 1.4]], R, { lo: 1, hi: 5, pat: (a, d, nx, ny) => (ny > 0.55 ? L : null) }); f.put(h, 0.35); ear(-0.4, 4); if (p.shut) f.on(hx + 0.6, hy, shade(R, 1)); else f.set(hx + 0.6, hy - 0.4, P.ink[0]); f.set(hx + 2.6, hy + 0.4 - (p.nose || 0), P.skin[4][1]); return f.done(0.8); };
  const hop = [fr({ y: 0 }), fr({ y: -3, st: 2, ears: 1, hind: [-3, -2], fore: [3, -3] }), fr({ y: -2, st: 1.4, ears: 1, hind: [-1, -3], fore: [3, 0] }), fr({ st: 0, hind: [2, 0], ears: 2, hy: 1 })];
  return rec(c, { idle: strip(3, [fr(), fr({ nose: 1 }), fr({ ears: 2 }), fr({ nose: 1 })]), walk: strip(8, hop), run: strip(13, hop.map((_, i) => [fr({ st: 1, hind: [2, 0], fore: [0, 0], ears: 1, hy: 1 }), fr({ y: -4, st: 3, ears: 1, hind: [-4, -3], fore: [4, -4] }), fr({ y: -3, st: 2, ears: 1, hind: [-1, -4], fore: [4, -1] }), fr({ y: -1, st: 0, ears: 1, hind: [3, -1], fore: [0, 0] })][i])), graze: strip(4, [fr({ hx: 1, hy: 4, ears: 2 }), fr({ hx: 1, hy: 4, nose: 1, ears: 2 }), fr({ hx: 1, hy: 3, ears: 2 }), fr({ hx: 1, hy: 4, nose: 1, ears: 2 })]), sleep: strip(1, [fr({ hx: -1, hy: 2, ears: 1, shut: 1 }), fr({ hx: -1, hy: 3, ears: 1, shut: 1 })]), hurt: strip(6, [fr({ y: -2, ears: 1, hx: -1 })]), special: strip(4, [fr({ y: 0, hy: -2 }), up2(), up2(1), fr()]) });
  function up2(t = 0) { const f = c.new(); f.ball(-5, -2.6, 1.6, 1.5, L, { lo: 2, hi: 5 }); f.tube([[-1.6, -3, 3], [0.6, -7.6, 2.2]], R, { lo: 1, hi: 5, pat: (a, d, nx) => (nx > 0.45 ? L : null) }); f.limb([[-3, 0], [1.4, 0]], [1], R, 4); f.limb([[2, -7], [3, -5]], [1], R, 4); const l = f.layer(), hx = 1.6 + t, hy = -11; for (const [d, k] of [[1.2, 2], [-0.6, 4]]) l.limb([[hx - 0.6 + d, hy - 1.6], [hx - 1 + d * 1.4, hy - 6]], [1.4, 2], R, k); l.tube([[hx, hy, 2.1], [hx + 1.6, hy + 0.6, 1.4]], R, { lo: 1, hi: 5 }); f.put(l, 0.3); f.set(hx + 1, hy - 0.4, P.ink[0]); f.set(hx + 3, hy + 0.4, P.skin[4][1]); return f.done(0.8); }
}
function hedgehog() {
  const c = canvas(26, 18, 12, 14), R = P.umber, L = P.cliff, spines = (f, x, y, rx, H) => { const l = f.layer(); l.tube([[x, y - H * 0.5, rx * 0.9]], R, { lo: 0, hi: 2, flat: H / rx / 1.8 }); quills(l, x, y - 1, rx, H, blend(P.umber, P.undyed, 0.3), { dir: (u, v) => [-0.6 + u * 0.3, 0.4 - v * 0.7], len: 2.6, rows: 5, step: 1.8, seed: 9, bias: 0.4, floor: 0 }); f.put(l, 0.45); };
  const fr = (p = {}) => { const f = c.new(), y = p.y || 0, a = p.l || [0, 0], hx = 5.4 + (p.hx || 0), hy = -3 + y + (p.hy || 0); for (const [x, d] of [[-4, a[0]], [3, a[1]]]) f.limb([[x, -2], [x + d, 0]], [2, 1.6], L, 2); spines(f, -1.6, -1 + y, 5.8, 8 + (p.puff || 0)); const h = f.layer(); h.tube([[3.4 + (p.hx || 0), -3.4 + y, 2.4], [hx + 0.6, hy + 0.4, 1.7], [hx + 3.6, hy + 1, 0.7]], L, { lo: 2, hi: 6 }); f.put(h, 0.5); f.set(hx + 4.6, hy + 0.6, P.ink[0]); f.set(hx + 1, hy - 0.4, P.ink[0]); f.set(hx - 2, hy - 1.4, L[2]); return f.done(0.82); };
  const ball = (b = 0) => { const f = c.new(); spines(f, 0, 0, 6, 9 + b); f.set(4, -3, P.cliff[3]); f.set(5, -3, P.ink[1]); return f.done(0.82); };
  return rec(c, { idle: strip(3, [fr(), fr({ hy: 1 }), fr({ hx: 1 }), fr({ hx: 1, hy: 1 })]), walk: strip(7, [fr({ l: [1, -1] }), fr({ y: -1 }), fr({ l: [-1, 1] }), fr({ y: -1 })]), graze: strip(4, [fr({ hy: 1 }), fr({ hx: 1, hy: 1 })]), hurt: strip(6, [ball()]), sleep: strip(1, [ball(), ball(0.8)]), special: strip(6, [fr({ puff: 1, hx: -1 }), fr({ puff: 1, hx: -3, hy: 1 }), ball(1), ball()]) });
}
function squirrel() {
  const c = canvas(28, 24, 13, 20), R = P.russet, L = P.birchbark;
  const fr = (p = {}) => { const f = c.new(), y = p.y || 0, s = p.st || 0, t = p.tail || 0, up = p.up || 0, hx = 3.6 + s + (up ? -0.6 : 0), hy = (up ? -8.4 : -6) + y + (p.hy || 0);
    f.tube(s > 1 ? [[-4, -4 + y, 1.4], [-8, -5 + y, 2.4], [-11, -4.6 + y + t, 1.8]] : [[-3.6, -2.4 + y, 1.4], [-6.6, -5 + y, 2.3], [-6 - t * 0.5, -9.4 + y, 2.6], [-8.6 - t, -12 + y, 1.6]], R, { lo: 2, hi: 6, pat: (a, d, nx) => (nx < -0.45 ? up1(R, 1) : null) });
    const b = f.layer(); b.tube(up ? [[-1.6, -3, 2.6], [1, -6.4, 2]] : [[-2.4 - s * 0.5, -3.4 + y, 2.5], [1.4 + s * 0.5, -4 + y, 2.1]], R, { lo: 1, hi: 4, pat: (a, d, nx, ny) => ((up ? nx > 0.4 : ny > 0.5) ? L : null) }); const hf = p.hind || [0, 0], ff = p.fore || [0, 0]; b.limb([[-2.4 + hf[0], hf[1]], [0.4 + hf[0], hf[1]]], [1], R, 4); if (up) { b.limb([[1.6, -6], [3.4, -6 + (p.nib || 0)]], [1], R, 4); b.set(4, -6 + (p.nib || 0), P.timber[4]); b.set(4, -7 + (p.nib || 0), P.timber[2]); } else b.limb([[2 + s * 0.4, -2.6 + y], [2.8 + ff[0], ff[1]]], [1], R, 4); f.put(b, 0.4);
    const h = f.layer(); h.tube([[hx, hy, 1.9], [hx + 1.4, hy + 0.6, 1.2]], R, { lo: 1, hi: 4, pat: (a, d, nx, ny) => (ny > 0.5 ? L : null) }); h.set(hx - 1, hy - 2, R[3]); h.set(hx - 1, hy - 3, R[2]); h.set(hx + 0.6, hy - 2, R[3]); f.put(h, 0.3); f.set(hx + 0.8, hy - 0.3, P.ink[0]); f.set(hx + 2.4, hy + 0.4, P.ink[1]); return f.done(0.8); };
  const run = [fr({ st: 0, hind: [2, 0], tail: 1 }), fr({ y: -2, st: 2.4, hind: [-3, -1], fore: [3, -2] }), fr({ y: -2, st: 2, hind: [-2, -3], fore: [3, 0], tail: -1 }), fr({ y: -1, st: 0.6, hind: [2, -1], tail: 1 })];
  return rec(c, { idle: strip(4, [fr(), fr({ tail: 1 }), fr({ tail: 2 }), fr({ tail: 1 }), fr(), fr({ hy: -1 })]), walk: strip(9, run), run: strip(14, run), graze: strip(7, [fr({ up: 1 }), fr({ up: 1, nib: -1 }), fr({ up: 1 }), fr({ up: 1, nib: -1, tail: 1 })]), hurt: strip(6, [fr({ y: -2, tail: 2 })]), sleep: strip(1, [fr({ y: 1, hy: 2, tail: -1 }), fr({ y: 1, hy: 2, tail: -1 })]) });
}
function frog(v) {
  const c = canvas(26, 18, 11, 14), R = v === 2 ? blend(P.cliff, P.mossc, 0.3) : P.lime, L = P.birchbark;
  const fr = (p = {}) => { const f = c.new(), y = p.y || 0; if (p.leap) { f.limb([[-3, -3 + y], [-7, -2 + y], [-10, -1 + y]], [2, 1.4, 1], R, 3); f.tube([[-3, -4 + y, 2], [2, -5.4 + y, 2.5]], R, { lo: 1, hi: 5, pat: (a, d, nx, ny) => (ny > 0.35 ? L : null) }); f.limb([[3, -4 + y], [6, -2 + y]], [1.4, 1], R, 4); f.ball(3.6, -7.4 + y, 1.2, 1.2, R, { lo: 3, hi: 6 }); f.set(4, -7.4 + y, P.ink[0]); return f.done(0.8); }
    f.tube([[-3, -2.6, 2.3], [1.6, -3.8, 2.7]], R, { lo: 1, hi: 5, pat: (a, d, nx, ny) => (ny > 0.3 && nx > -0.4 ? L : null) }); if (p.throat) f.ball(3.8, -2.8, 1.3, 1.1, L, { lo: 2, hi: 4 }); const l = f.layer(); l.tube([[-2.6, -2, 2.1], [0, -1, 1]], R, { lo: 1, hi: 5 }); l.limb([[-4, 0], [0, 0]], [1], R, 4); l.limb([[2.6, -2], [3, 0], [4, 0]], [1.4, 1], R, 4); f.put(l, 0.35); f.ball(2.4, -6.2, 1.3, 1.2, R, { lo: 3, hi: 6 }); f.set(3, -6.2, p.blink ? R[2] : P.ink[0]); if (!p.blink) f.set(2, -6.4, P.gold2[4]); f.dots([[-3, -4], [-1, -5], [0, -4]], R[1]); return f.done(0.8); };
  return rec(c, { idle: strip(3, [fr(), fr({ throat: 1 }), fr(), fr({ throat: 1 }), fr({ blink: 1 }), fr()]), walk: strip(9, [fr(), fr({ leap: 1, y: -2 }), fr({ leap: 1, y: -4 }), fr({ leap: 1, y: 0 })]), sleep: strip(1, [fr({ blink: 1 }), fr({ blink: 1 })]), hurt: strip(6, [fr({ leap: 1, y: -1 })]), swim: strip(5, [fr({ leap: 1, y: 2 }), fr({ leap: 1, y: 3 })]) });
}
function snake() {
  const c = canvas(40, 22, 19, 18), R = blend(P.undyed, P.greywood, 0.35), Z = P.ink.concat(P.ink[2], P.ink[2], P.umber[1]), zig = (x, y, nx, ny) => { const w = [-1, 0, 1, 0][(x + 40) & 3], r = Math.round(ny * 1.5); return r === w || (r === 0 && w === -1) ? Z : null; };
  const head = (f, x, y, o = {}) => { const h = f.layer(); h.tube([[x - 1.4, y, 1.5], [x + 1, y + 0.2, 1.7], [x + 2.6, y + 0.4, 1]], R, { lo: 2, hi: 5 }); h.set(x - 1, y - 1, Z[1]); h.set(x, y - 1, Z[1]); if (o.open) { h.set(x + 2, y + 1, P.madder[3]); h.set(x + 3, y + 1, P.madder[4]); h.set(x + 3, y + 2, P.birchbark[5]); h.set(x + 2, y + 2, R[3]); h.set(x + 3, y, R[4]); } f.put(h, 0.35); f.set(x + 1, y - 0.4, P.madder[4]); if (o.tongue) { f.set(x + 4, y + 1, P.madder[3]); f.set(x + 5, y + (o.tongue > 1 ? 0 : 1), P.madder[4]); f.set(x + 5, y + 2, P.madder[4]); } };
  const slide = (k) => { const f = c.new(), pts = []; for (let i = 0; i <= 10; i++) { const u = i / 10; pts.push([-15 + u * 26, -2.6 + Math.sin(u * 9 - k * Math.PI / 2) * 1.9 * (1 - u * 0.4), 0.7 + Math.min(1, u * 3) * 0.9]); } f.tube(pts, R, { lo: 2, hi: 5, pat: zig }); const e = pts[10]; head(f, e[0] + 2, e[1], { tongue: k === 1 ? 1 : 0 }); return f.done(0.82); };
  const coil = (p = {}) => { const f = c.new(); f.tube([[-9, -0.8, 0.8], [-4, -0.8, 1.7], [4, -1.4, 2], [6.4, -3, 1.9], [1, -4, 1.9], [-5, -3.4, 1.9]], R, { lo: 1, hi: 5, pat: zig }); const l = f.layer(); l.tube([[-5, -3.6, 1.8], [-1, -5.6, 1.8], [3, -5.4, 1.7], ...(p.up ? [[4 + (p.x || 0) * 0.4, -8, 1.5], [3 + (p.x || 0), -10 + (p.y || 0), 1.4]] : [])], R, { lo: 1, hi: 5, pat: zig }); f.put(l, 0.45); if (p.up) head(f, 5 + (p.x || 0), -10.4 + (p.y || 0), p); else head(f, 5, -6, p); return f.done(0.82); };
  const strike = () => { const f = c.new(); f.tube([[-9, -0.8, 0.8], [-4, -0.8, 1.7], [3, -1.4, 1.9], [4, -3.4, 1.8], [-2, -4, 1.8]], R, { lo: 1, hi: 5, pat: zig }); const l = f.layer(); l.tube([[-2, -4.4, 1.7], [4, -6.4, 1.6], [12, -5.6, 1.4]], R, { lo: 1, hi: 5, pat: zig }); f.put(l, 0.4); head(f, 14, -5.4, { open: 1 }); return f.done(0.82); };
  return rec(c, { idle: strip(3, [coil(), coil({ tongue: 1 }), coil({ tongue: 2 }), coil(), coil()]), walk: strip(7, seq(4, slide)), run: strip(12, seq(4, slide)), attack: { fps: 8, side: [coil({ up: 1 }), coil({ up: 1, x: -4, y: 1, open: 1 }), strike(), coil({ up: 1, x: 1, tongue: 1 })], hit: 2 }, hurt: strip(6, [coil({ up: 1, x: -5, open: 1 })]), sleep: strip(1, [coil(), coil()]) });
}
function lizard() {
  const c = canvas(30, 14, 14, 11), R = blend(P.weld, P.greywood, 0.45), D = P.umber, L = P.undyed;
  const fr = (p = {}) => { const f = c.new(), s = p.sw || 0, st = p.l || 0, u = p.up || 0, a = f.layer(); for (const [x, d] of [[-3, -st], [3, st]]) a.limb([[x, -2], [x + 1 + d, 0]], [1], R, 1); f.put(a, 0);
    f.tube([[-12, -1 + s, 0.5], [-8, -1.4 - s, 0.9], [-3, -2.2, 1.7], [3, -2.6 - u * 0.5, 1.8]], R, { lo: 1, hi: 5, pat: (x, y, nx, ny, t) => (ny > 0.45 ? L : Math.abs(ny) < 0.3 && t > 0.2 ? D : null) }); const h = f.layer(); h.tube([[4, -3 - u * 0.6, 1.4], [6.4, -3.6 - u, 1.7], [9, -3 - u, 0.8]], R, { lo: 2, hi: 6 }); f.put(h, 0.3); for (const [x, d] of [[-3, st], [3, -st]]) f.limb([[x, -1.6], [x + d - 1, 0], [x + d + 1, 0]], [1], R, 5);
    f.done(0.72); f.set(7, -4 - u, p.shut ? D[2] : P.ink[0]); if (!p.shut) f.set(6, -4 - u, P.gold2[4]); return f.p; };
  return rec(c, { idle: strip(2, [fr(), fr({ up: 1 }), fr({ up: 1 }), fr()]), walk: strip(10, [fr({ l: 1, sw: 1 }), fr(), fr({ l: -1, sw: -1 }), fr()]), run: strip(18, [fr({ l: 2, sw: 1 }), fr({ l: 0 }), fr({ l: -2, sw: -1 }), fr({ l: 0 })]), sleep: strip(1, [fr({ shut: 1 }), fr({ shut: 1 })]), hurt: strip(6, [fr({ sw: 2 })]) });
}
function rat() {
  const R = blend(P.greywood, P.umber, 0.4), PK = P.skin[4], k = K(R, up1(R, 1), PK), q = beast({ R, L: up1(R, 1), D: null, legR: PK, h: 1.6, y: -3.6, x0: -4, x1: 2, rr: 2.9, rm: 2.7, rc: 2.2, hx: 5, hy: -4.2, lw: [1.4, 1, 1], tone: 1, footC: PK[2], bend: [0, -0.3], front: 2.2, box: [36, 18, 20, 14], thigh: null, shoulder: null, neck: (a, b, bx, by) => [[2 + bx, -3.8 + by, 2.1], [a - 0.6, b + 0.2, 1.6]], neckPat: () => null,
    tail: (f, bx, by, s, view) => { if (view === 'side') f.limb([[-6 + bx, -2 + by], [-10 + bx, -1 + by - s], [-14 + bx, -2 + by + s], [-16 + bx, -1 + by]], [1], PK, 1); else if (view === 'up') f.limb([[0, -2 + by], [s + 1, 1 + by], [-s, 4 + by]], [1], PK, 1); },
    head: { side: art(['.BC...', '3CC44..', '344x44.', '2344455B', '..3344..'], k, 1, 3), bite: art(['.BC...', '3CC445.', '34x445B', '2344w..', '..34r..'], k, 1, 3), down: art(['BC...CB', 'CC444CC', '.4x4x4.', '..444..', '..3B3..'], k, 3, 2), up: art(['BB...BB', 'BB444BB', '.44443.', '..333..'], k, 3, 2), sleep: art(['.BC...', '3CC44..', '3444x4.', '2344455B', '..3344..'], k, 1, 3) },
    f: { body: [[0, -5, 2.4], [0, -3.4, 2.8]], head: [0, -4], back: -2, hipY: -1, legX: 1.6, hindX: 1.6, up: { body: [[0, -6, 2.4], [0, -3.4, 3]], head: [0, -8] } }, patD: () => null, patU: () => null });
  return rec(q, { ...hoofAnims(q, { stride: 2, run: 3, lift: 1, graze: [1, 1, 1], fps: 10 }), attack: { ...views(q, lunge({ low: 1 }), 9), hit: 2 }, sleep: views(q, [{ y: 1, hx: -1, hy: 1, head: 'sleep', noLegs: 1 }, { y: 1, hx: -1, hy: 1, head: 'sleep', noLegs: 1 }], 1, only) });
}
function mole() {
  const c = canvas(26, 16, 12, 12), R = P.char, PK = P.skin[4], fr = (p = {}) => { const f = c.new(), s = p.s || 0, n = p.n || 0; f.limb([[-6, -3], [-8, -4]], [1], PK, 1); f.limb([[-4, -1], [-5 + s, 0]], [2, 1], PK, 1); f.tube([[-3.6, -3.4, 3], [1.4, -3.4, 3], [5 + n, -2.8, 1.5]], R, { lo: 1, hi: 5 }); f.limb([[6 + n, -2.6], [8 + n, -2.6]], [1.6, 1], PK, 2); const l = f.layer(); l.limb([[2.4 - s, -2], [4.4 - s, 0]], [3, 2.6], PK, 2); l.set(6 - s, 0, P.birchbark[4]); l.set(6 - s, -1, P.birchbark[4]); f.put(l, 0.4); return f.done(0.82); };
  const hill = (k) => { const f = c.new(), S = P.soil; if (k > 0) { const l = f.layer(), y = -2 - k * 2; l.tube([[0, y + 3, 2.8], [0, y, 2.6]], R, { lo: 1, hi: 5 }); f.put(l, 0); f.set(0, y - 1, PK[2]); f.set(1, y - 1, PK[1]); f.set(0, y - 2, PK[3]); if (k > 1) for (const t of [-1, 1]) { f.ball(t * 4, y + 2, 1.6, 1.4, PK, { lo: 1, hi: 3 }); f.set(t * 5, y, P.birchbark[4]); f.set(t * 3, y, P.birchbark[4]); } } const m = f.layer(); m.tube([[-5, -0.6, 2], [0, -1.6, 3.4], [5, -0.6, 2]], S, { lo: 1, hi: 5 }); m.p.each((x, y) => (y > m.ay ? 0 : undefined)); for (const [x, y] of [[-6, -2], [-3, -4], [2, -4], [5, -2], [0, -2], [-1, -5]]) m.set(x, y, S[5]); f.put(m, 0.4); return f.done(0.82); };
  return rec(c, { idle: strip(4, [fr(), fr({ n: 1 }), fr(), fr({ n: 1 })]), walk: strip(7, [fr({ s: 1 }), fr({ s: 0 }), fr({ s: -1 }), fr({ s: 0, n: 1 })]), special: strip(5, [hill(0), hill(1), hill(2), hill(2), hill(1), hill(0)]), sleep: strip(1, [hill(0), hill(0)]), hurt: strip(6, [fr({ s: 2 })]) });
}
const BATC = blend(P.umber, P.plum, 0.4);
function bat() {
  const k = K(BATC, up1(BATC, 1), P.skin[4], { y: P.weld[4] }), c = canvas(30, 26, 15, 22), A = (rows, y) => { const f = c.new(); f.stamp(art(rows, k, rows[0].length >> 1, rows.length - 1), 0, -7 + y, 0); return f.done(0.8); };
  const U = A(['1.....................1', '21...................12', '221.....3...3.....122.', '2221...43.34....1222.', '.22221.44444.122221..', '.222221y44y4122222...', '..22222444442222.....', '...2..23b43.2.2......', '.......333...........', '.......1.1...........'].map((r) => r.slice(0, 21)), -2), M = A(['.........3...3.........', '.1122222.43.34.2222211.', '1222222224444422222222.', '22222222.y4y4.222222222', '2.22.22..444..22.22.2.2', '..2...2..3b3..2...2....', '.........333...........', '.........1.1...........'], 0), D = A(['.......3...3.......', '.......43.34.......', '.....22444442 2.....'.replace(/ /g, ''), '....222y4y4222....', '...2222.444.2222...', '..22222.3b3.22222..', '..2222..333..2222..', '.222....1.1...222..', '.2.2...........2.2.', '.2...............2.'], 1);
  const hang = art(['....1.1....', '....3.3....', '...13331...', '..1244421..', '..1243421..', '..1243421..', '..1244421..', '...12421...', '...x444x...', '...43.34...', '...3...3...'], { ...k, x: P.ink[0] }), H = (b) => { const f = c.new(); f.stamp(hang, 0, -9 + b, 0); return f.done(0.8); }, fl = strip(12, [U, M, D, M]);
  return rec(c, { idle: strip(10, [U, M, D, M]), walk: fl, fly: fl, attack: { fps: 10, side: [U, U, D, M], hit: 2 }, hurt: strip(6, [D]), sleep: strip(1, [H(0), H(0), H(1), H(0)]) });
}
function butterfly(v) {
  const [a, b, e] = [[P.weld, P.gold2, P.birchbark[5]], [P.woad, P.teal, P.birchbark[5]], [P.russet, P.char, P.ink[1]], [P.birchbark, P.stone, P.char[2]]][v - 1], k = { ...K(up1(a, 1), b), z: P.ink[1], e, u: shade(a, 5), l: shade(a, 4), m: shade(a, 3), d: shade(b, 2) }, c = canvas(15, 16, 7, 13);
  const A = (r, y, an) => { const f = c.new(); f.stamp(art(r, k, r[0].length >> 1, r.length - 1), 0, -3 + y, 0); f.done(0.62); const t = -3 + y - r.length; for (const x of an) { f.set(x, t, P.ink[2]); f.set(x * 1.5, t - 1, P.ink[2]); } return f.p; };
  const open = A(['.uu...uu.', 'uluuzuulu', 'ullezelll', '.lluzull.', '..mmzmm..', '.mmd.dmm.', '.dd...dd.'], 0, [-1, 1]), half = A(['.u.u.', 'uuzuu', 'ulzlu', 'lezel', '.mzm.', 'md.dm', '.d.d.'], -1, [-1, 1]), shut = A(['.uu..', 'uuuz.', 'ullz.', 'lelz.', '.mmz.', '.dm..', '.dd..'], -2, [1, 2]);
  const fl = [open, half, shut, half]; return rec(c, { idle: strip(2, [shut, shut, half, open, open, half]), walk: strip(11, fl), fly: strip(11, fl), sleep: strip(1, [shut, shut]) });
}
function bee() { const k = { y: P.gold2[4], o: P.gold2[3], x: P.ink[1], w: P.ice[5], W: P.ice[3] }, c = canvas(11, 12, 5, 9), A = (r, y) => { const f = c.new(); f.stamp(art(r, k, 2, r.length - 1), 0, -2 + y, 0); return f.done(0.6); }; const a = A(['.wW..', '.yxyx', 'xoxo.'], 0), b = A(['wwW..', '.yxyx', 'xoxo.'], -1); const d = A(['.....', '.yxyx', 'xWWo.'], 0); return rec(c, { idle: strip(14, [a, d, b, d]), walk: strip(18, [a, d, b, d]), fly: strip(18, [a, d, b, d]), sleep: strip(1, [d, d]) }); }
function dragonfly(v) { const B = v === 2 ? P.madder : P.tropic, k = { ...K(B), w: P.ice[5], W: P.ice[3], x: P.ink[1] }, c = canvas(21, 18, 10, 14), A = (r, y) => { const f = c.new(); f.stamp(art(r, k, 8, 4), 0, -4 + y, 0); return f.done(0.62); }; const a = A(['....wW..wW....', '.....wW.wW....', '......wWwW....', '........44x...', '1232323345xx..'.slice(0, 13), '........33....'], 0), b = A(['..............', '..............', '........44x...', '1232323345xx..'.slice(0, 13), '.......w33....', '......wW.wW...', '.....wW..wW...'], 0), m = A(['..............', '..wwWW........', '....wwWWwWx...', '1232323345xx..'.slice(0, 13), '....WWww33....', '..WWww........'], 0); return rec(c, { idle: strip(16, [a, m, b, m]), walk: strip(20, [a, m, b, m]), fly: strip(20, [a, m, b, m]), sleep: strip(2, [m, m]) }); }
// Fish are only ever seen as somebody else's shadow.
function fishShadow(v, blind) {
  const L = blind ? 9 : v === 2 ? 11 : 6.4, w = blind ? 2.4 : v === 2 ? 2.4 : 2, c = canvas(Math.round(L * 2 + 12), 18, Math.round(L + 6), 11), R = blind ? [P.murk[4], P.murk[5], P.skin[4][2], P.skin[4][3], P.murk[7]] : [P.water[0], P.water[0], P.water[1], P.water[1], P.water[2]];
  const fr = (k, amp = 1) => { const f = c.new(), s = [0, 1, 0, -1][k % 4] * amp, y = -3, a = f.layer(); a.tube([[-L, y + s * 1.4, 0.7], [-L * 0.5, y + s * 0.5, w * 0.62], [L * 0.1, y - s * 0.3, w], [L * 0.62, y, w * 0.78], [L * 0.86, y, w * 0.3]], R, { lo: 1, hi: 3 }); a.limb([[-L, y + s * 1.4], [-L - 3, y + s * 2.4 - 2]], [1.6, 1], R, 1); a.limb([[-L, y + s * 1.4], [-L - 3, y + s * 2.4 + 2]], [1.6, 1], R, 1); a.limb([[L * 0.2, y - w + 0.5], [-L * 0.06, y - w - 1.4]], [1.6, 1], R, 1); a.limb([[L * 0.2, y + w - 0.5], [-L * 0.06, y + w + 1.4]], [1.6, 1], R, 1); f.put(a, 0);
    if (blind) { f.set(L * 0.6, y - 1, P.murk[4]); f.limb([[L * 0.8, y + 1], [L * 1.1, y + 3]], [1], R, 1); f.limb([[L * 0.8, y - 1], [L * 1.1, y - 3]], [1], R, 1); } else if (v === 2) for (let x = -6; x < 6; x += 3) f.on(x, y + (x & 1), P.water[2]);
    return f.p; };
  const sw = strip(5, seq(4, (k) => fr(k))); return rec(c, { idle: strip(2, seq(4, (k) => fr(k, 0.5))), walk: sw, swim: sw, run: strip(12, seq(4, (k) => fr(k, 1.6))) }, { flat: true });
}
function snail() {
  const c = canvas(28, 20, 13, 16), B = blend(P.murk, P.undyed, 0.4), G = [P.spore[1], P.spore[1], g(P.spore[2]), g(P.spore[3]), g(P.spore[3]), g(P.spore[4])];
  const fr = (p = {}) => { const f = c.new(), s = p.s || 0, e = p.e || 0; if (!p.hide) { f.tube([[-9 - s, -0.6, 0.8], [-4, -1.2, 1.5], [3, -1.6, 1.8], [7 + s, -3.4 - e * 0.4, 1.6]], B, { lo: 2, hi: 6 }); f.p.each((x, y) => (y > f.ay ? 0 : undefined)); }
    const l = f.layer(); l.tube([[-2, -6.4, 5.4]], P.teal, { lo: 1, hi: 4 }); const cx = -1.6, cy = -6; for (let a = 0; a < 13; a += 0.12) { const r = 0.5 + a * 0.36; if (r > 4.9) break; l.on(cx + Math.cos(a + 0.6) * r, cy + Math.sin(a + 0.6) * r, G[(p.dim ? 2 : 3) + (Math.cos(a + 2.6) > 0 ? 1 : 0) + ((p.t || 0) && a > 6 && a < 9 ? 1 : 0)]); } l.on(-4, -10, G[5]); f.put(l, 0.4); if (p.hide) for (let x = -5; x < 3; x++) f.set(x, 0, B[3]); f.done(0.8);
    if (!p.hide) for (const [x, y, h] of [[7 + s, -5, 4 + e], [10 + s, -4, 3 + e]]) { for (let k = 0; k <= h; k++) f.set(x + (k > 1 ? 1 : 0), y - k, B[k === h ? 6 : 5]); f.set(x + 1, y - h - 1, P.ink[1]); } return f.p; };
  return rec(c, { idle: strip(2, [fr(), fr({ e: 1 }), fr({ e: 1, t: 1 }), fr({ t: 1 })]), walk: strip(3, [fr(), fr({ s: 1 }), fr({ s: 2, t: 1 }), fr({ s: 1, t: 1 })]), graze: strip(2, [fr({ e: -2 }), fr({ e: -3 })]), sleep: strip(1, [fr({ hide: 1, dim: 1 }), fr({ hide: 1, dim: 1, t: 1 })]), hurt: strip(6, [fr({ hide: 1 })]) }, { lights: [[-2, -6, 40, 'spore']] });
}
function stoneToad() {
  const c = canvas(40, 30, 19, 25), R = P.rock, M = P.moss, pit = (f, dx, dy) => { for (const [x, y] of [[-6, -9], [-1, -12], [4, -8], [-9, -5], [1, -6]]) { f.on(x + dx, y + dy, R[2]); f.on(x + 1 + dx, y + dy, R[2]); f.on(x + dx, y + 1 + dy, R[5]); } const l = f.layer(); for (let x = -9; x < 4; x++) for (let y = -15; y < -7; y++) if (f.get(x + dx, y + dy) && vnoise(x * 0.4 + 5, y * 0.5, 8) > 0.58) l.set(x + dx, y + dy, M[y < -12 ? 4 : 2 + ((x + y) & 1)]); f.put(l, 0.15); };
  const body = (f, y, b) => f.tube([[-5, -5 + y, 5.4 + b], [2, -6.4 + y, 6 + b], [7, -6 + y, 4.4]], R, { lo: 1, hi: 6, flat: 0.98 });
  const fr = (p = {}) => { const f = c.new(), y = p.y || 0, b = p.b || 0; body(f, y, b); if (p.rock) { f.p.each((X, Y) => (Y > f.ay ? 0 : undefined)); pit(f, 0, y); f.on(9, -4, R[1]); f.on(10, -4, R[1]); f.on(8, -4, R[1]); for (const x of [-12, -7, 6, 11]) { f.set(x, 0, P.grass[4]); f.set(x, -1, P.grass[5]); } return f.done(0.82); }
    pit(f, 0, y); const l = f.layer(); l.tube([[-5, -3.6 + y, 3.6], [-1 + (p.h || 0), -1.4, 1.4]], R, { lo: 1, hi: 5 }); l.limb([[-6 + (p.h || 0), -(p.hl || 0)], [1 + (p.h || 0), -(p.hl || 0)]], [2], R, 3); l.limb([[7, -4 + y], [8 + (p.a || 0), -(p.al || 0)], [11 + (p.a || 0), -(p.al || 0)]], [3, 2, 1.6], R, 3); f.put(l, 0.35); const e = f.layer(); e.ball(8, -11 + y, 2.4, 2.2, R, { lo: 2, hi: 6 }); f.put(e, 0.35); if (p.shut) f.set(9, -11 + y, R[1]); else { f.set(8, -11 + y, P.gold2[4]); f.set(9, -11 + y, P.ink[0]); f.set(10, -11 + y, P.gold2[3]); } for (let x = 7; x < 13; x++) f.on(x, -5 + y + (x > 10 ? -1 : 0), R[1]); return f.done(0.82); };
  const face = (up, p = {}) => { const f = c.new(), y = p.y || 0; f.tube([[0, -10 + y, 6.4], [0, -6 + y, 7.6 + (p.b || 0)]], R, { lo: 1, hi: 6 }); f.p.each((X, Y) => (Y > f.ay + y ? 0 : undefined)); pit(f, 2, y - 1); const l = f.layer(); for (const t of [-1, 1]) l.limb([[t * 7, -4 + y], [t * 8, 0], [t * 10, 0]], [3, 2.4], R, 3); f.put(l, 0.3); if (!up) { for (const t of [-1, 1]) { const e = f.layer(); e.ball(t * 5, -13 + y, 2.4, 2.2, R, { lo: 2, hi: 6 }); f.put(e, 0.4); f.set(t * 5, -13 + y, P.ink[0]); f.set(t * 5 - 1, -13 + y, P.gold2[4]); f.set(t * 5 + 1, -13 + y, P.gold2[3]); } for (let x = -6; x <= 6; x++) f.on(x, -6 + y - (Math.abs(x) > 4 ? 1 : 0), R[1]); } return f.done(0.82); };
  const q = { ...c, side: fr, down: (p) => face(0, p), up: (p) => face(1, p) }, w = [{}, { y: -2, h: -3, a: 2, al: 3 }, { y: -4, h: -4, hl: 3, a: 3, al: 4 }, { y: 1, h: 1, a: 1 }];
  return rec(q, { idle: views(q, [{}, { b: 0.5 }, { b: 0.5 }, {}, { shut: 1 }], 2), walk: views(q, w, 6), hurt: views(q, [{ y: 1, shut: 1 }], 5), sleep: strip(0.8, [fr({ rock: 1, y: 2 }), fr({ rock: 1, y: 2 }), fr({ rock: 1, y: 2, b: 0.4 }), fr({ rock: 1, y: 2 })]), special: strip(4, [fr({ rock: 1, y: 2 }), fr({ y: 2, shut: 1 }), fr({ y: 1 }), fr()]) });
}

// ------------------------------------------------------------------ the under-things
// Hushling: it stands exactly as if it were listening, because that is how it eats.
function hushling() {
  const W = 48, H = 50, ax = 23, ay = 45, R = blend(P.stone, P.plum, 0.22), D = P.plum, EY = P.birchbark[5];
  const ear = (f, pts, w, dark) => { const l = f.layer(); l.tube(pts, dark ? up1(R, -1) : R, { lo: 1, hi: 5 }); if (!dark) l.limb(pts.map(([x, y], i) => [x + (w || 0), y + (i ? 1 : -1)]), [1, 1.6, 1], D, 1); f.put(l, 0.35); };
  const side = (p = {}) => { const f = new Fig(W, H, ax, ay), x = p.x || 0, y = p.y || 0, L = p.legs || [[0, 0], [0, 0]], A = p.arms || [[0, 0], [0, 0]], hx = 5 + x + (p.hx || 0), hy = -20 + y + (p.hy || 0), fl = p.flare || 0;
    const leg = (l, i, d) => { const [dx, li] = L[i], T = d ? up1(R, -1) : R; l.limb([[-2 + x, -10 + y], [1.6 + dx * 0.5 + x * 0.4, -6 - li * 0.7], [-1.6 + dx, -2 - li], [-0.6 + dx, -li], [2 + dx, -li]], [2, 1.4, 1, 1, 1], T, 3); };
    const arm = (l, i, d) => { const [dx, li] = A[i], T = d ? up1(R, -1) : R, ex = 7 + dx + x, ey = -4 - li + y * 0.5; l.limb([[3 + x, -16 + y], [2 + dx * 0.4 + x, -10 - li * 0.5 + y], [ex, ey]], [1.6, 1, 1], T, 3); for (const [a, b] of [[0, 3], [1.4, 2.6], [2.6, 1.6]]) l.limb([[ex, ey], [ex + a, ey + b]], [1], T, d ? 2 : 4); };
    const b0 = f.layer(); leg(b0, 1, 1); arm(b0, 1, 1); f.put(b0, 0); ear(f, [[hx - 1, hy - 2, 1], [hx - 1 - fl, hy - 8, 2.6 + fl * 0.3], [hx - 3 - fl * 2, hy - 15, 0.8]], 0, 1);
    const b = f.layer(); b.tube([[-2 + x, -10 + y, 2.2], [-2.4 + x, -14 + y, 1.9], [0.4 + x, -17.4 + y, 2.6], [3 + x, -17.4 + y, 2]], R, { lo: 1, hi: 5 }); for (const k of [-15, -13]) b.on(0 + x, k + y, R[1]); b.on(-1 + x, -14 + y, R[1]); f.put(b, 0.4); const l = f.layer(); leg(l, 0); f.put(l, 0.3);
    const h = f.layer(); h.tube([[2.6 + x, -17.6 + y, 1.4], [hx - 0.6, hy, 2.6], [hx + 2, hy + 1, 1.7]], R, { lo: 1, hi: 6 }); f.put(h, 0.35); if (p.open) { const m = f.layer(); m.tube([[hx + 1.4, hy + 1, 1.8], [hx + 4, hy + 1.6, 2.6]], P.ink, { lo: 0, hi: 1 }); f.put(m, 0.4); for (const [a, c] of [[6, 0], [6, 3], [4, -1], [4, 4]]) f.on(hx + a - 1, hy + c, D[3]); } f.set(hx + 1, hy - 0.6, p.shut ? R[1] : EY); if (!p.shut) f.on(hx + 2, hy - 0.6, R[1]);
    ear(f, [[hx - 2, hy - 2, 1.2], [hx - 4 - fl * 1.6, hy - 8, 3 + fl * 0.4], [hx - 8 - fl * 3, hy - 14 + fl, 0.8]], 0); const a = f.layer(); arm(a, 0); f.put(a, 0.4); return f.done(0.84); };
  const front = (up) => (p = {}) => { const f = new Fig(W, H, ax, ay), y = p.y || 0, L = p.legs || [[0, 0], [0, 0]], A = p.arms || [[0, 0], [0, 0]], hy = -19 + y + (p.fy || 0) * (up ? -0.3 : 1), fl = p.flare || 0, z = up ? -1 : 1;
    for (const [i, t] of [[0, -1], [1, 1]]) { const dy = Math.round(L[i][0] * 0.4) * z, li = L[i][1]; f.limb([[t * 1.6, -10 + y], [t * 3.6, -6 - li], [t * 2.4, -2 - li], [t * 2.8, dy - li]], [1.6, 1.2, 1, 1], R, 3); f.set(t * 2.8 + t, dy - li, R[4]); }
    const b = f.layer(); b.tube([[0, -17 + y, 3], [0, -13 + y, 2.4], [0, -10 + y, 2.2]], R, { lo: 1, hi: 5 }); if (!up) for (const k of [-15, -13]) { b.on(-1, k + y, R[1]); b.on(1, k + y, R[1]); } else for (let k = -17; k < -9; k += 2) b.on(0, k + y, R[2]); f.put(b, 0.3);
    for (const [i, t] of [[0, -1], [1, 1]]) { const a = f.layer(), [dx, li] = A[i], ex = t * (6 - (li > 3 ? 2 : 0)), ey = -4 - li + Math.round(dx * 0.3) + y * 0.5; a.limb([[t * 3, -17 + y], [t * 6, -11 + y - li * 0.4], [ex, ey]], [1.6, 1, 1], R, t < 0 ? 4 : 2); for (const c of [-1, 0, 1]) a.limb([[ex, ey], [ex + c * 1.4, ey + 3]], [1], R, 3); f.put(a, 0.35); }
    const E = () => { for (const t of [-1, 1]) { const l = f.layer(), pts = [[t * 2, hy - 1, 1.2], [t * (6 + fl), hy - 6, 3 + fl * 0.4], [t * (9 + fl * 2), hy - 13 + fl, 0.8]]; l.tube(pts, R, { lo: 1, hi: 5 }); if (!up) l.tube([[t * 3, hy - 2.4, 0.6], [t * (6 + fl), hy - 6, 1.6 + fl * 0.4], [t * (8 + fl * 2), hy - 11 + fl, 0.5]], D, { lo: 0, hi: 2 }); f.put(l, 0.35); } }; E();
    const h = f.layer(); h.tube([[0, hy - 0.6, 2.9], [0, hy + 1.6, 1.8]], R, { lo: 1, hi: 6 }); f.put(h, 0.4); if (!up) { if (p.open) { const m = f.layer(); m.ball(0, hy + 2, 2.4, 2.8, P.ink, { lo: 0, hi: 1 }); f.put(m, 0.4); f.set(-1, hy, D[3]); f.set(1, hy, D[3]); f.set(0, hy + 5, D[3]); } for (const t of [-1, 1]) f.set(t * 1.6, hy - 1, p.shut ? R[1] : EY); } return f.done(0.84); };
  const q = { side, down: front(0), up: front(1), W, H, ax, ay }, wk = (s, l) => seq(4, (k) => ({ legs: [cyc(s, l)[k], cyc(s, l)[(k + 2) % 4]], arms: [[cyc(s, 1)[(k + 2) % 4][0], 0], [cyc(s, 1)[k][0], 0]], y: k & 1 ? -1 : 0, hy: k & 1 }));
  return rec(q, { idle: views(q, [{}, { flare: 0.5 }, { hx: 1, flare: 1 }, { hy: 1 }, { shut: 1 }], 1.6), walk: views(q, wk(4, 3), 5), run: views(q, wk(6, 4).map((o) => ({ ...o, y: o.y + 2, hx: 2, hy: 2, flare: -0.5 })), 11), attack: { ...views(q, [{ x: -2, y: 1, flare: 1.5, hy: -1, arms: [[-2, 5], [-1, 4]] }, { x: -2, y: 2, flare: 2.5, open: 1, arms: [[-3, 7], [-2, 6]] }, { x: 3, y: 1, flare: 2, open: 1, hx: 3, hy: 2, fy: 3, arms: [[5, 7], [4, 8]], legs: [[5, 0], [-2, 0]] }, { x: 1, flare: 0.5, arms: [[2, 2], [1, 1]] }], 7), hit: 2 },
    hurt: views(q, [{ x: -3, y: 3, hy: 3, flare: -1, shut: 1, arms: [[-3, 12], [-2, 12]] }], 5), sleep: strip(1, [side({ y: 6, hy: 3, hx: -2, shut: 1, flare: -1 }), side({ y: 6, hy: 4, hx: -2, shut: 1, flare: -1 })]), special: views(q, [{ y: 2, hy: 2, flare: -1, shut: 1, arms: [[-3, 12], [-2, 12]] }, { y: 5, hy: 4, flare: -1, shut: 1, arms: [[-3, 14], [-2, 14]] }], 4) });
}
// Lanternjaw. The lure has glazing bars. Nobody has explained the glazing bars.
function lanternjaw() {
  const W = 72, H = 42, ax = 34, ay = 36, R = blend(P.murk, P.plum, 0.25), L = P.undyed, F = P.glow.map(g), k = K(R, L, P.madder, {});
  const lamp = (f, x, y, t) => { const l = f.layer(); for (let j = 0; j < 5; j++) for (let i = 0; i < 4; i++) l.set(x + i, y + j, F[(i === 1 || i === 2) && j > 0 && j < 4 ? 4 - (t && j === 1 ? 1 : 0) : 3 - (i === 3 || j === 4 ? 1 : 0)]); for (let i = -1; i < 5; i++) l.set(x + i, y - 1, P.iron[1]); l.set(x + 1, y - 2, P.iron[2]); l.set(x + 2, y - 2, P.iron[1]); for (let j = 0; j < 5; j += 2) l.set(x + 1.6, y + j, P.glow[1]); for (let i = 0; i < 4; i++) l.set(x + i, y + 5, P.iron[1]); f.put(l, 0); };
  const head = art(['....3333.......', '..344444433....', '.34444444443...', '3444x44444433..', '34444444444443.', '3344433333333x.', '.33xwxxwxxwxxw.', '.3xxxxxxxxxxxx.', '.44wxxwxxwxxwx5', '..455w55w55w554', '...3444455544..', '.....333333....'], k, 2, 6), open = art(['.........33....', '....33344443...', '..34444444443..', '.3444x4444443..', '34444444433xw..', '3444433xwxxx...', '333xwxxxx......', '.3xRRRxxxx.....', '.4xxRRRRxxxxw..', '..4wxxwxxwxxw55', '..445w55w55w554', '...34444555444.', '.....3333333...'], { ...k, R: P.madder[2] }, 2, 7);
  const down = art(['...33333333...', '..3444444433..', '.344444444433.', '.3x44444444x3.', '34444444444433', '34444444444433', '33333333333333', 'xwxxwxxwxxwxxx', 'xxxxxxxxxxxxxx', '5wxxwxxwxxwxw4', '55w55w55w55w54', '.455555555544.', '...44444444...'], k, 7, 7), dOpen = art(['...33333333...', '..3x444444x3..', '.344444444433.', '33333333333333', 'xwxxwxxwxxwxxx', 'xxxxxxxxxxxxxx', 'xxRRRRRRRRRRxx', 'xxRRRRRRRRRRxx', 'xxxRRRRRRRRxxx', '5wxxwxxwxxwxw4', '55w55w55w55w54', '.455555555544.', '...44444444...'], { ...k, R: P.madder[2] }, 7, 6);
  const side = (p = {}) => { const f = new Fig(W, H, ax, ay), x = p.x || 0, y = p.y || 0, s = p.sw || 0, st = p.l || 0, a = f.layer(); if (!p.flat) for (const [X, d] of [[-7, -st], [6, st]]) a.limb([[X + x, -4 + y], [X + 1 + d, 0], [X + 3 + d, 0]], [2, 1.4, 1], up1(R, -1), 3); f.put(a, 0);
    const b = f.layer(); b.tube([[-31 + x, -3 + s * 1.6, 0.6], [-25 + x, -3 - s * 1.4, 1.6], [-17 + x, -3.6 + s + y, 2.6], [-8 + x, -5 + y, 3.6], [2 + x, -6 + y, 4.4], [9 + x, -7 + y, 4.6]], R, { lo: 1, hi: 5, pat: (X, Y, nx, ny) => (ny > 0.4 ? L : null) }); for (let i = 0; i < 12; i++) b.set(-28 + i * 2.6 + x, -5 - i * 0.62 + (i > 8 ? 0.8 : 0) + y + (i < 3 ? s : 0), R[i & 1 ? 1 : 2]); for (let i = 0; i < 6; i++) b.on(-16 + i * 3 + x, -5 + y, P.murk[6]); f.put(b, 0.4);
    const c = f.layer(); if (!p.flat) for (const [X, d] of [[-9, st], [4, -st]]) c.limb([[X + x, -4 + y], [X + d, 0], [X + 3 + d, 0]], [2.4, 1.6, 1], R, 4); f.put(c, 0.35); const g3 = f.layer(); for (const [i, t] of [[0, 4], [1, 3], [2, 4]]) g3.limb([[7 + x, -9 + i * 2 + y], [2 - i + x, -12 + i * 3.4 + y]], [1.4, 1], C0, t); f.put(g3, 0.3);
    f.stamp(p.open ? open : head, 11 + x + (p.hx || 0), -8 + y + (p.hy || 0), 0.45); const hx = 14 + x + (p.hx || 0), hy = -13 + y + (p.hy || 0), lx = 25 + x + (p.lx || 0), ly = -20 + y + (p.ly || 0); const w = f.layer(); w.limb([[hx, hy], [hx + 1, hy - 8 + (p.ly || 0) * 0.5], [hx + 6, hy - 13 + (p.ly || 0)], [lx, ly - 5], [lx + 1, ly - 2]], [1], R, 4); f.put(w, 0.2); lamp(f, lx, ly, p.t); return f.done(0.82); };
  const front = (up) => (p = {}) => { const f = new Fig(W, H, ax, ay), y = p.y || 0, st = p.l || 0, a = f.layer(); for (const [t, d] of [[-1, st], [1, -st]]) { a.limb([[t * 4, -5 + y], [t * 8, -2], [t * 9, Math.round(d * 0.6)]], [2.4, 1.6, 1], R, 3); a.set(t * 10, Math.round(d * 0.6), R[4]); } f.put(a, 0); const lampAt = (z) => { const w = f.layer(); w.limb([[0, z], [-2, z - 6], [-1, z - 9]], [1], R, 4); f.put(w, 0.2); lamp(f, -3 + (p.lx || 0), z - 8 + (p.ly || 0) * 0.5, p.t); };
    if (up) { f.tube([[0, -20 + y, 6], [0, -16 + y, 5.6]], R, { lo: 1, hi: 5 }); lampAt(-24 + y); f.tube([[0, -14 + y, 4.8], [0, -8 + y, 3.8], [(p.sw || 0) * 1.4, -3, 2.4], [-(p.sw || 0) * 2, 1, 1.4], [(p.sw || 0) * 2, 4, 0.6]], R, { lo: 1, hi: 5 }); for (let i = 0; i < 9; i++) f.on(0, -16 + i * 2 + y, R[1]); } else { f.tube([[0, -18 + y, 3], [0, -13 + y, 4.6]], R, { lo: 1, hi: 4 }); const g3 = f.layer(); for (const t of [-1, 1]) for (let i = 0; i < 3; i++) g3.limb([[t * 5, -9 + i * 2 + y], [t * (10 - i), -14 + i * 3.4 + y]], [1.4, 1], C0, 4 - (t > 0)); f.put(g3, 0.3); f.stamp(p.open ? dOpen : down, 0, -5 + y + (p.fy || 0), 0.45); lampAt(-14 + y + (p.fy || 0) * 0.5); } return f.done(0.82); };
  const C0 = P.madder, q = { side, down: front(0), up: front(1), W, H, ax, ay };
  return rec(q, { idle: views(q, [{}, { ly: 1, t: 1 }, { ly: 1, lx: 1, sw: 1 }, { lx: 1, t: 1 }], 2.5), walk: views(q, seq(4, (i) => ({ l: [2, 0, -2, 0][i], sw: [1, 0, -1, 0][i], ly: i & 1 })), 6), run: views(q, seq(4, (i) => ({ l: [3, 0, -3, 0][i], sw: [2, 0, -2, 0][i], y: -(i & 1), ly: 2 })), 11),
    attack: { ...views(q, [{ x: -3, y: 1, ly: 5, lx: 1 }, { x: -4, y: 1, ly: -3, lx: -4, open: 1, t: 1 }, { x: 5, y: -1, ly: -4, lx: -6, open: 1, hx: 2, fy: 3 }, { x: 4, hx: 1, fy: 1, lx: -2 }], 7), hit: 2 }, hurt: views(q, [{ x: -3, y: 1, open: 1, sw: 2, ly: -3, lx: -3 }], 6), sleep: strip(1.5, [side({ flat: 1, y: 3, hy: 1, ly: -4 }), side({ flat: 1, y: 3, hy: 1, ly: -4, t: 1 }), side({ flat: 1, y: 3, hy: 1, ly: -5 }), side({ flat: 1, y: 3, hy: 1, ly: -4 })]) }, { lights: [[27, -18, 46, 'lamp']] });
}
// Knellwight: a Wick bell-guard with the guard left out. The helmet is a bell; the mace is its clapper.
function knellwight() {
  const W = 72, H = 66, ax = 34, ay = 56, I = blend(P.iron, P.rock, 0.35), B = P.bronze, V = P.verdi, T = P.plum, VO = P.ink[0], k = { ...K(B, V, I), x: VO, z: P.ink[1], T: T[2], U: T[3], S: T[1] };
  const helm = { side: art(['....44.....', '...4..3....', '..344433...', '.34555433..', '.3465e4332.', '.3465fd332.', '.34554c332.', '.3455xxxxxx', '.345543322.', '34566554332', '4555444333221', '.xxxxxxxxx.'], k, 5, 11), down: art(['.....44.....', '....4..3....', '...344433...', '..34555433..', '.3465544332.', '.3465e44332.', '.3465fd4332.', '.xxxxx4xxxx.', '.3455x4x332.', '34566555432.', '455554443332', '.xxxxxxxxxx.'], k, 6, 11), up: art(['.....44.....', '....4..3....', '...344433...', '..34555433..', '.3465544332.', '.34655443d2.', '.3465544fc2.', '.34655443d2.', '.3455544332.', '345665554321', '455554443332', '.xxxxxxxxxx.'], k, 6, 11) };
  const plate = (l, pts, R = I, o = {}) => l.tube(pts, R, { lo: 1, hi: 5, gain: 1.15, ...o });
  // mace: from hand h along angle a
  const mace = (f, hx, hy, a, len = 16, back = 7) => { const l = f.layer(), c = Math.cos(a), s = Math.sin(a), ex = hx + c * len, ey = hy + s * len; l.limb([[hx - c * back, hy - s * back], [ex, ey]], [1.6], P.timber, 3); f.put(l, 0.3); const m = f.layer(); m.tube([[ex, ey, 2.4], [ex + c * 3.4, ey + s * 3.4, 3.8]], B, { lo: 1, hi: 6 }); m.on(ex + c * 5, ey + s * 5, V[4]); m.on(ex + c * 2 - 1, ey + s * 2, V[3]); f.put(m, 0.4); };
  const gaunt = (f, x, y) => { const l = f.layer(); plate(l, [[x, y, 1.8]]); f.put(l, 0.4); };
  const side = (p = {}) => { const f = new Fig(W, H, ax, ay), x = p.x || 0, kn = p.kneel || 0, y = (p.y || 0) + kn * 8, L = p.legs || [[1, 0], [-1, 0]], hand = p.hand || [7, -15], a = p.a ?? -1.45, an = [];
    const leg = (i, d) => { const l = f.layer(), [dx, li] = L[i], R = d ? up1(I, -1) : I, hip = [(d ? 1 : -1) + x, -13 + y]; if (kn > 0.6) { if (i) { plate(l, [[hip[0], hip[1], 2.4], [hip[0] + 5, -6, 2.2], [hip[0] + 5.4, -1.6, 1.8]], R); l.limb([[hip[0] + 4, 0], [hip[0] + 8, 0]], [1.6], R, 3); } else { plate(l, [[hip[0], hip[1], 2.4], [hip[0] + 1, -1.8, 2.2], [hip[0] - 5, -1.2, 1.6]], R); } } else { plate(l, [[hip[0], hip[1], 2.4], [hip[0] + dx * 0.5 + 0.6, -7 - li * 0.6 + y * 0.4, 1.9], [hip[0] + dx, -2 - li, 1.8]], R); l.limb([[hip[0] + dx - 1, -li], [hip[0] + dx + 3, -li]], [2], R, 3); l.on(hip[0] + dx * 0.5 + 0.6, -7 - li * 0.6 + y * 0.4, B[5]); } f.put(l, 0.35); };
    leg(1, 1); if (p.behind) mace(f, hand[0] + x, hand[1] + y, a); { const l = f.layer(); plate(l, [[2 + x, -24 + y, 2], [hand[0] * 0.6 + 2 + x, (hand[1] - 24) / 2 + 2 + y, 1.6], [hand[0] + x + 1, hand[1] + y, 1.5]], up1(I, -1)); f.put(l, 0.3); } leg(0, 0);
    const t = f.layer(); t.poly([[ax - 5 + x, ay - 17 + y], [ax + 5 + x, ay - 17 + y], [ax + 6 + x, ay - 9 + y + kn * 2], [ax + 3 + x, ay - 7 + y + kn], [ax + 1 + x, ay - 10 + y], [ax - 1 + x, ay - 6 + y + kn], [ax - 4 + x, ay - 9 + y], [ax - 7 + x - (p.sw || 0), ay - 6 + y + kn]], (X, Y) => shade(T, 3 + ((X * 7) % 5 < 1 ? -1 : 0) - (Y > ay - 11 + y ? 1 : 0) - (X > ax + 2 + x ? 1 : 0))); f.put(t, 0.35);
    const b = f.layer(); plate(b, [[0 + x, -17.4 + y, 4], [0.4 + x, -23 + y, 5]]); for (let i = -4; i < 6; i++) b.on(i + x, -16 + y, B[i & 1 ? 3 : 4]); b.on(1 + x, -21 + y, B[5]); b.on(2 + x, -20 + y, V[4]); b.on(-2 + x, -19 + y, P.rust[3]); b.on(3 + x, -18 + y, P.rust[3]); f.put(b, 0.4); { const l = f.layer(); l.ball(1 + x, -27.4 + y, 2.6, 1.4, [VO, VO, VO], { lo: 0, hi: 1 }); f.put(l, 0.2); }
    f.stamp(helm.side, 1 + x + (p.hx || 0), -26.6 + y + (p.hy || 0) - (p.float ?? 1), 0.45); if (!p.behind) mace(f, hand[0] + x, hand[1] + y, a);
    const s2 = f.layer(), sh = [-0.4 + x, -24.4 + y]; plate(s2, [[sh[0], sh[1], 1.8], [hand[0] * 0.45 + x - 1.4, (hand[1] + sh[1] - y) / 2 + 1.6 + y, 1.7], [hand[0] + x, hand[1] + y, 1.7]]); f.put(s2, 0.4); const pa = f.layer(); plate(pa, [[sh[0], sh[1] - 0.6, 3.3]], I, { flat: 0.86 }); for (const i of [-2, 0, 2]) pa.on(sh[0] + i, sh[1] + 1.4, B[4]); f.put(pa, 0.45); gaunt(f, hand[0] + x, hand[1] + y); return f.done(0.84); };
  const front = (up) => (p = {}) => { const f = new Fig(W, H, ax, ay), kn = p.kneel || 0, y = (p.y || 0) + kn * 7, L = p.legs || [[0, 0], [0, 0]], z = up ? -1 : 1, hand = p.fhand || [9, -15], a = p.fa ?? -1.5, m = up ? -1 : 1;
    for (const [i, t] of [[0, -1], [1, 1]]) { const l = f.layer(), dy = Math.round(L[i][0] * 0.4) * z, li = L[i][1]; plate(l, [[t * 2.6, -13 + y, 2.5], [t * 3, -7 - li * 0.6 + (kn ? 2 : 0), 2], [t * 3, -2 - li + dy, 1.9]]); l.limb([[t * 3 - 1, dy - li], [t * 3 + 1, dy - li]], [2], I, 2); if (!up) l.on(t * 3, -7 - li * 0.6, B[5]); f.put(l, 0.35); }
    if (up || p.behind) mace(f, hand[0] * m, hand[1] + y, p.behind ? a : -1.6, p.fl ?? 16); const t = f.layer(); t.poly([[ax - 6, ay - 17 + y], [ax + 7, ay - 17 + y], [ax + 7, ay - 8 + y], [ax + 4, ay - 6 + y], [ax + 2, ay - 9 + y], [ax, ay - 5 + y], [ax - 2, ay - 8 + y], [ax - 5, ay - 6 + y], [ax - 6, ay - 9 + y]], (X, Y) => shade(T, 3 + ((X * 7) % 5 < 1 ? -1 : 0) - (Y > ay - 10 + y ? 1 : 0) - (X > ax + 3 ? 1 : 0))); f.put(t, 0.35);
    const b = f.layer(); plate(b, [[0, -17.6 + y, 4.8], [0, -22.6 + y, 6.2]]); for (let i = -5; i < 6; i++) b.on(i, -16 + y, B[i & 1 ? 3 : 4]); if (!up) { for (let j = 0; j < 5; j++) b.on(0, -22 + j + y, I[2]); b.on(-2, -21 + y, B[5]); b.on(-3, -20 + y, V[4]); b.on(-2, -19 + y, B[4]); b.on(3, -18 + y, P.rust[3]); } else b.dots([[0, -23 + y], [0, -21 + y], [0, -19 + y]], I[1]); f.put(b, 0.4); { const l = f.layer(); l.ball(0, -27.4 + y, 3, 1.4, [VO, VO, VO], { lo: 0, hi: 1 }); f.put(l, 0.2); }
    f.stamp(helm[up ? 'up' : 'down'], 0, -26.4 + y + (p.hy || 0) - (p.float ?? 1), 0.45); if (!up && !p.behind) mace(f, hand[0], hand[1] + y, a, p.fl ?? 16);
    for (const t2 of [-1, 1]) { const mine = t2 === m, hd = mine ? [hand[0] * m, hand[1] + y] : [t2 * 7.6, -14 + y - (kn ? 1 : 0)], s2 = f.layer(); plate(s2, [[t2 * 6.4, -23 + y, 1.9], [t2 * 7.8, (hd[1] - 23 + y) / 2, 1.7], [hd[0], hd[1], 1.7]]); f.put(s2, 0.4); const pa = f.layer(); plate(pa, [[t2 * 6.4, -24.4 + y, 3]], I, { flat: 0.86 }); f.put(pa, 0.45); gaunt(f, hd[0], hd[1]); } return f.done(0.84); };
  const q = { side, down: front(0), up: front(1), W, H, ax, ay }, half = { kneel: 0.5, legs: [[-2, 0], [3, 0]], hand: [8, -14], hy: 1 }, down2 = { kneel: 1, hand: [9, -13], a: -1.55, hy: 2, float: 0, fhand: [8, -13] };
  return rec(q, { idle: views(q, [{}, { sw: 1 }, { sw: 1, hy: -1 }, { hy: -1 }], 1.5), walk: views(q, seq(4, (i) => ({ legs: [cyc(4, 2)[i], cyc(4, 2)[(i + 2) % 4]], y: i & 1 ? -1 : 0, sw: i & 1, hy: i & 1 })), 5), run: views(q, seq(4, (i) => ({ legs: [cyc(5, 3)[i], cyc(5, 3)[(i + 2) % 4]], y: i & 1 ? -1 : 0, sw: 1, hy: i & 1, hand: [5, -17], a: -1.9 })), 8),
    attack: { ...views(q, [{ hand: [1, -25], a: -2.2, behind: 1, y: 0, legs: [[-2, 0], [1, 0]], fhand: [8, -25], fa: -1.3, fl: 12 }, { hand: [-2, -28], a: -2.7, behind: 1, hx: -1, legs: [[-3, 0], [1, 0]], fhand: [7, -28], fa: -1.7, fl: 9 }, { x: 3, y: 1, hand: [10, -16], a: 0.55, hx: 1, legs: [[-4, 0], [5, 0]], fhand: [6, -14], fa: 1.3, fl: 9 }, { x: 2, y: 1, hand: [9, -13], a: 0.75, legs: [[-3, 0], [4, 0]], fhand: [6, -14], fa: 1.1, fl: 9 }], 6), hit: 2 },
    hurt: views(q, [{ x: -2, hx: -2, hy: -2, legs: [[-2, 0], [2, 0]], a: -1.8, float: 3 }], 6), sleep: views(q, [down2, down2], 0.8), special: views(q, [{ hx: 1, hy: 1 }, half, down2, down2], 5) });
}
function caveSpider() {
  const W = 54, H = 36, ax = 26, ay = 30, R = blend(P.char, P.plum, 0.3), M = P.undyed, legR = blend(P.umber, P.char, 0.4);
  const mk = (view, p = {}) => { const f = new Fig(W, H, ax, ay), x = p.x || 0, y = p.y || 0, S = view === 'side', z = view === 'up' ? -1 : 1, st = (i) => (p.step === undefined ? [0, 0] : [[3, 0], [0, 0], [-3, 0], [0, 3]][(p.step + i * 2) % 4]), rear = p.rear || 0;
    const leg = (l, bx, by, kx, ky, fx, fy, d) => { l.limb([[bx, by], [kx, ky], [fx, fy]], [2, 1.4, 1], d ? up1(legR, -1) : legR, 4); l.set(kx, ky, shade(legR, 6)); };
    const far = f.layer(), near = f.layer(); if (S) for (let i = 0; i < 4; i++) { const u = i - 1.5, [a, li] = st(i), [b, lj] = st(i + 1), rr = rear && i > 2 ? rear : 0; leg(far, 3 + u + x, -8 + y, 3 + u * 7 + x, -17 + Math.abs(u) + y - li, 4 + u * 9.6 + b + rr, -3 - lj - rr * 3, 1); leg(near, 3 + u + x, -7 + y, 3 + u * 6.4 + x, -14 + Math.abs(u) + y - lj, 3 + u * 10.4 + a + rr, -li - rr * 2.4, 0); }
    else for (let i = 0; i < 4; i++) for (const t of [-1, 1]) { const u = i - 1.5, [a, li] = st(i + (t > 0 ? 1 : 0)), rr = rear && i > 2 ? rear : 0; leg(near, t * 2, (-9 + u * z) + y, t * (10 - Math.abs(u) * 1.4), -13 + u * 2.4 * z + y - li, t * (14 - Math.abs(u) * 2) , -6 + u * 4 * z + a * 0.6 * z - li - rr * 2, t > 0 && 0); }
    f.put(far, 0); if (view === 'down') f.put(near, 0);
    const ab = () => { const b = f.layer(), [cx, cy, r] = S ? [-7 + x, -10 + y + (p.puls || 0) * 0, 6] : [0, (view === 'up' ? -7 : -15) + y, 6]; b.tube([[cx, cy, r + (p.puls || 0) * 0.4]], R, { lo: 0, hi: 5, flat: 0.88 }); for (const [a, c] of [[-1, -4], [1, -4], [-2, -2], [0, -2], [2, -2], [-1, 0], [1, 0], [0, 2]]) b.on(cx + a, cy + c, M[3]); b.on(cx, cy - 3, M[4]); f.put(b, 0.4); };
    const th = () => { const b = f.layer(), [cx, cy] = S ? [3 + x, -8 + y - rear] : [0, (view === 'up' ? -13 : -8) + y]; b.tube(S ? [[cx - 1, cy, 3.2], [cx + 2.6, cy, 2.6]] : [[cx, cy, 3.6]], R, { lo: 1, hi: 5 }); f.put(b, 0.4); if (S) { const o = p.open || 0; f.limb([[cx + 4, cy + 1], [cx + 5 + o, cy + 4]], [1.6, 1], P.umber, 2); f.set(cx + 5 + o, cy + 5, M[4]); f.set(cx + 4, cy - 1, P.madder[5]); f.set(cx + 3, cy - 2, P.madder[4]); f.set(cx + 5, cy, P.madder[4]); f.limb([[cx + 4, cy], [cx + 7, cy - 1 - o], [cx + 8, cy + 2 - o]], [1], legR, 4); } else if (view === 'down') { for (const [a, b2] of [[-2, 0], [2, 0], [-1, -1], [1, -1]]) f.set(cx + a, cy + b2 + 1, P.madder[a & 1 ? 4 : 5]); for (const t of [-1, 1]) { f.limb([[cx + t, cy + 3], [cx + t * (1 + (p.open || 0)), cy + 5]], [1], P.umber, 3); f.set(cx + t * (1 + (p.open || 0)), cy + 6, M[4]); } } };
    if (view === 'up') { th(); f.put(near, 0); ab(); } else { ab(); th(); if (S) f.put(near, 0.35); } return f.done(0.84); };
  const q = { side: (p) => mk('side', p), down: (p) => mk('down', p), up: (p) => mk('up', p), W, H, ax, ay };
  return rec(q, { idle: views(q, [{}, { puls: 1 }, { puls: 1, open: 1 }, {}], 2.5), walk: views(q, seq(4, (i) => ({ step: i, y: i & 1 ? -1 : 0 })), 10), run: views(q, seq(4, (i) => ({ step: i, y: i & 1 ? -2 : 0 })), 15), attack: { ...views(q, [{ x: -3, y: 2, rear: 1 }, { x: -4, y: -1, rear: 2, open: 2 }, { x: 5, y: 1, open: 2 }, { x: 2, open: 1 }], 8), hit: 2 }, hurt: views(q, [{ x: -2, y: 4, puls: 1 }], 6), sleep: strip(1, [mk('side', { y: 4 }), mk('side', { y: 4, puls: 1 })]), special: strip(6, [mk('side', { y: -1, rear: 1 }), mk('side', { y: -2, rear: 2, open: 2 }), mk('side', { y: -2, rear: 3, open: 2 }), mk('side', { y: -1, rear: 1 })]) });
}
// Mirewisp: cold light with the outline of a thought in it. No ink; it is not that sort of solid.
function mirewisp() {
  const c = canvas(26, 34, 12, 30), G = [P.spore[2], P.spore[3], P.ice[4], P.ice[5], P.ice[6]].map(g);
  const fr = (t, o = {}) => { const f = c.new(), s = o.s ?? 1, cy = -13 + [0, -1, -1, 0][t % 4], w = [0, 1.2, 0, -1.2][t % 4], ln = o.lean || 0; for (let yy = Math.ceil(-17 * s); yy < 6 * s; yy++) { const v = (yy / s + 17) / 23, r = (v < 0.62 ? Math.pow(v / 0.62, 1.5) * 5.4 : Math.sqrt(Math.max(0, 1 - ((v - 0.62) / 0.38) ** 2)) * 5.4) * s, cx = Math.sin(v * 5 + t * 1.57) * (1 - v) * 2.4 + w * (1 - v) - ln * (1 - v) * 7; for (let x = Math.floor(cx - r); x <= cx + r; x++) { const d = Math.abs(x - cx) / (r || 1), e = (1 - d) * 0.8 + v * 0.35 - (v > 0.85 ? 0.3 : 0); if (r > 0.4) f.set(x, cy + yy, G[e > 0.92 ? 4 : e > 0.7 ? 3 : e > 0.46 ? 2 : e > 0.24 ? 1 : 0]); } }
    if (!o.noFace) { const fy = cy - 1; for (const a of [-2, 1]) { f.set(a, fy, P.woad[1]); f.set(a, fy + 1, P.woad[1]); } if (o.mouth) { f.set(-1, fy + 4, P.woad[1]); f.set(0, fy + 4, P.woad[1]); f.set(-1, fy + 5, P.woad[1]); f.set(0, fy + 5, P.woad[1]); } } for (const [a, b] of [[-7, -20], [6, -24], [8, -14], [-6, -8]].filter((_, i) => (i + t) % 4 !== 0)) f.set(a + (t & 1), b - t, G[1]); return f.p; };
  const loop = (o) => seq(4, (t) => fr(t, o)), v3 = (fps, a) => ({ fps, side: a, down: a, up: a });
  return rec(c, { idle: v3(6, loop({})), walk: { fps: 8, side: loop({ lean: 1 }), down: loop({}), up: loop({ noFace: 1 }) }, attack: { ...v3(8, [fr(0, { s: 0.7 }), fr(1, { s: 0.6, mouth: 1 }), fr(2, { s: 1.25, mouth: 1 }), fr(3, { s: 1.1 })]), hit: 2 }, hurt: v3(8, [fr(1, { s: 0.6 })]), sleep: strip(4, loop({ s: 0.45, noFace: 1 })), special: v3(8, [fr(0, { s: 0.8 }), fr(1, { s: 0.5, noFace: 1 }), fr(2, { s: 0.3, noFace: 1 }), fr(3, { s: 0.2, noFace: 1 })]) }, { lights: [[0, -14, 56, 'cold']] });
}
function bigMoth() {
  const W = 56, H = 50, ax = 27, ay = 44, R = blend(P.umber, P.undyed, 0.42), D = P.umber, E = P.weld, FZ = P.undyed.concat(P.birchbark[5]);
  const wingF = (f, t, y, sp, lo, up) => { const l = f.layer(), w = 20 * sp, c = t < 0 ? 0 : -1; // fore and hind wing, seen from above
    l.poly([[ax + 0.5 + t * 2, ay + y - 5], [ax + t * w * 0.7, ay + y - 13 + (1 - sp) * 6], [ax + t * w, ay + y - 12 + (1 - sp) * 8], [ax + t * w * 0.94, ay + y - 3], [ax + t * w * 0.5, ay + y + 1], [ax + t * 2, ay + y + 1]], (X, Y) => { const u = Math.abs(X - ax) / w, v = (Y - ay - y + 13) / 14; return shade(u > 0.86 ? D : Math.abs(u - 0.66 + (v - 0.5) * 0.16) < 0.045 || Math.abs(u - 0.3) < 0.05 ? D : R, 4 + c - (v > 0.8 ? 1 : 0) + (v < 0.25 ? 1 : 0)); });
    l.poly([[ax + 0.5 + t * 2, ay + y], [ax + t * w * 0.62, ay + y + 1], [ax + t * w * 0.66, ay + y + 8], [ax + t * w * 0.34, ay + y + 11], [ax + t * 2, ay + y + 6]], (X, Y) => shade(Y > ay + y + 8 ? D : R, 3 + c)); f.put(l, 0.35);
    const ex = t * w * 0.5, ey = y - 6; if (sp > 0.45) { const e = f.layer(); e.ball(ex, ey, 2.7 * Math.min(1, sp + 0.1), 2.7, E, { lo: 2, hi: 5 }); e.ball(ex, ey, 1.5, 1.5, P.ink, { lo: 0, hi: 1 }); e.set(ex - 1, ey - 1, P.birchbark[5]); f.put(e, 0.45); } };
  const front = (up) => (p = {}) => { const f = new Fig(W, H, ax, ay), y = -16 + (p.y || 0), sp = p.sp ?? 1; wingF(f, -1, y, sp); wingF(f, 1, y, sp); const b = f.layer(); b.tube(up ? [[0, y - 5, 2.6], [0, y + 1, 2.4], [0, y + 8, 1.2]] : [[0, y - 6, 1.4], [0, y - 1, 2.6], [0, y + 3, 3]], FZ, { lo: 1, hi: 5 }); for (const j of up ? [2, 4, 6] : [-6, -4]) { b.on(-1, y + j, D[2]); b.on(0, y + j, D[2]); b.on(1, y + j, D[2]); } f.put(b, 0.45); const h = f.layer(), hy = up ? y - 8 : y + 5; h.ball(0, hy, 2.4, 2, FZ, { lo: 2, hi: 6 }); if (!up) { h.set(-2, hy, P.ink[0]); h.set(2, hy, P.ink[0]); } f.put(h, 0.4); const an = f.layer(), s = up ? -1 : 1; for (const t of [-1, 1]) { an.limb([[t, hy + s], [t * 4, hy + s * 3], [t * 5, hy + s * 5]], [1], D, 3); an.set(t * 5, hy + s * 3, D[4]); an.set(t * 3, hy + s * 4, D[4]); } f.put(an, 0.2); return f.done(0.8); };
  const side = (p = {}) => { const f = new Fig(W, H, ax, ay), y = -17 + (p.y || 0), k = p.k ?? 1, x = p.x || 0, far = [1, 0.8, 0.3, 0.8][k], near = [-0.35, 0.62, 0.95, 0.62][k];
    const w = (q, t, tone, sc) => { const l = f.layer(), V = (pts) => pts.map(([a, b]) => [ax + x + a, ay + y - b * q * t]), sh = (X, Y) => { const u = Math.abs(Y - ay - y) / (19 * Math.abs(q) + 0.1), v = (X - ax - x + 12) / 20; return shade(u > 0.86 || Math.abs(u - 0.68 + (v - 0.5) * 0.2) < 0.05 || Math.abs(u - 0.28) < 0.05 ? D : R, tone + (v > 0.82 ? 1 : v < 0.2 ? -1 : 0)); };
      l.poly(V([[-3, 0], [-4, 11], [-9, 13], [-14, 9], [-12, 3], [-8, 0]]), sh); f.put(l, sc); const m = f.layer(); m.poly(V([[5, 0], [8, 14], [5, 20], [0, 19], [-6, 13], [-4, 0]]), sh); f.put(m, 0.35); if (Math.abs(q) > 0.5) { const e = f.layer(); e.ball(1.6 + x, y - 11 * q * t, 2.6, 2.6 * Math.min(1, Math.abs(q) + 0.1), E, { lo: 2, hi: 5 }); e.ball(1.6 + x, y - 11 * q * t, 1.4, 1.3, P.ink, { lo: 0, hi: 1 }); e.set(0.6 + x, y - 11 * q * t - 1, P.birchbark[5]); f.put(e, 0.45); } };
    w(far, 1, 3, 0); const b = f.layer(); b.tube([[-11 + x, y + 1.6, 1.3], [-5 + x, y + 0.4, 2.5], [2 + x, y, 3.2]], FZ, { lo: 1, hi: 5 }); for (const j of [-10, -8, -6]) for (const d of [-1, 0, 1, 2]) b.on(j + x, y + d, D[3]); f.put(b, 0.45); if (near < 0) { w(-near, 1, 4, 0.35); } const h = f.layer(); h.ball(6.4 + x, y, 2.3, 2.1, FZ, { lo: 2, hi: 6 }); h.set(7.4 + x, y, P.ink[0]); h.limb([[7 + x, y - 2], [10 + x, y - 5], [13 + x, y - 5]], [1], D, 4); for (const a of [9, 11, 13]) h.set(a + x, y - 6, D[5]); f.put(h, 0.4); if (near > 0) w(near, -1, 4, 0.4); return f.done(0.8); };
  const rest = (o = 0) => { const f = new Fig(W, H, ax, ay); wingF(f, -1, -11, 0.72 + o); wingF(f, 1, -11, 0.72 + o); const b = f.layer(); b.tube([[0, -15, 2.4], [0, -9, 2.2], [0, -4, 1]], FZ, { lo: 1, hi: 5 }); b.ball(0, -18, 2, 1.7, FZ, { lo: 2, hi: 6 }); for (const t of [-1, 1]) b.limb([[t, -19], [t * 4, -21]], [1], D, 3); f.put(b, 0.4); return f.done(0.8); };
  const q = { side, down: front(0), up: front(1), W, H, ax, ay }, fl = [{ k: 0, sp: 0.62, y: 1 }, { k: 1, sp: 1 }, { k: 2, sp: 0.7, y: -1 }, { k: 3, sp: 1 }];
  return rec(q, { idle: views(q, fl, 7), walk: views(q, fl, 9), fly: views(q, fl, 9), run: views(q, fl, 13), attack: { ...views(q, [{ k: 0, sp: 0.5, y: -3, x: -2 }, { k: 0, sp: 0.4, y: -4, x: -3 }, { k: 2, sp: 1, y: 3, x: 5 }, { k: 1, sp: 0.8, x: 2 }], 8), hit: 2 }, hurt: views(q, [{ k: 2, sp: 0.45, y: 3 }], 6), sleep: strip(1, [rest(), rest(), rest(0.05), rest()]) });
}
// Old Mossback. The tree was a stake somebody drove in to tie a boat to.
function mossback() {
  const W = 116, H = 112, ax = 54, ay = 102, SK = blend(P.mossc, P.rock, 0.45), SH = blend(P.umber, P.rock, 0.4), rng = new Rng(77);
  const cells = seq(26, () => [rng.range(-1, 1), rng.range(-1, 0.25)]).concat(seq(9, (i) => [-1 + i / 4, 0.32])), tree = broadleaf(12, { size: 0.62, moss: 0.6, tall: 0.92 });
  const shell = (rx, ry, sx) => { const f = new Fig(W, H, ax, ay), cy = -14;
    for (let y = -ry; y <= 7; y++) for (let x = -rx; x <= rx; x++) { const nx = x / rx, ny = y / (y < 0 ? ry : 13), d = nx * nx + ny * ny; if (d > 1 || (y > 4 && (x * x) / (rx * rx) > 0.94)) continue; const nz = Math.sqrt(1 - d), u = Math.asin(cl(nx, -1, 1)) / 1.57 + sx * 0, v = y / ry; let d1 = 9, d2 = 9, id = 0; cells.forEach(([a, b], i) => { const q = Math.hypot((u - a) * 1.5, (v - b) * 1.05); if (q < d1) { d2 = d1; d1 = q; id = i; } else if (q < d2) d2 = q; });
      let i = 0.6 + 5.4 * cl((-0.52 * nx - 0.66 * ny + 0.46 * nz + 0.36) / 1.24, 0, 1); const edge = d2 - d1; if (edge < 0.04) i -= 2; else if (edge < 0.09) i += 0.7; else if (Math.floor(d1 * 26) % 3 === 0) i -= 0.7; let RR = SH; const m = vnoise(x * 0.13 + 7, y * 0.16 + 3, 21) + (-ny) * 0.28; if (m > 0.72 && edge > 0.03) { RR = P.moss; i = i * 0.8 + (vnoise(x * 0.8, y * 0.8, 4) > 0.6 ? 0.8 : -0.1); } if (y > 3) { RR = SH; i = 1.4 + ((x + 60) % 7 < 1 ? -1 : 0.8) - (nx > 0.4 ? 0.7 : 0); } f.set(x, cy + y, shade(RR, Math.round(cl(i, 0, RR.length - 1)))); }
    const l = f.layer(); for (let n = 0; n < 60; n++) { const x = Math.round((hash2f(n, 1, 5) * 2 - 1) * rx * 0.86), yy = cy - Math.sqrt(1 - (x / rx) ** 2) * ry * (0.62 + hash2f(n, 2, 5) * 0.38), hgt = 1 + Math.floor(hash2f(n, 3, 5) * 4); l.limb([[x, yy], [x + (n % 3) - 1, yy - hgt]], [1], P.meadow, 2 + (n % 4)); if (n % 11 === 0) l.set(x, yy - hgt, P.blossom[5]); if (n % 13 === 0) l.set(x, yy - hgt, P.weld[5]); } f.put(l, 0.1);
    for (const [x, y] of [[-rx * 0.62, cy - ry * 0.3], [-rx * 0.55, cy - ry * 0.2], [rx * 0.58, cy - ry * 0.35]]) { const m = f.layer(); m.limb([[x, y], [x, y - 2]], [1], P.birchbark, 4); m.ball(x, y - 3, 2, 1.3, P.tile, { lo: 2, hi: 6 }); f.put(m, 0.4); } // mushrooms, rent-free
    const t = f.layer(); t.blit(tree.px, -7 - tree.ax, cy - ry + 4 - tree.ay); f.put(t, 0.3); return f.p; };
  const S1 = shell(37, 25, 0), S2 = shell(31, 27, 0), over = (f, s, dy) => { const l = f.layer(); l.blit(s, -l.ax, dy - l.ay); f.put(l, 0.5); };
  const wr = (x, y, nx, ny, u) => (Math.floor((u ?? 0) * 11) % 2 && ny < 0.5 ? up1(SK, -1) : null);
  const leg = (f, x, d, li, dark, w = 5) => { const l = f.layer(), R = dark ? up1(SK, -1) : SK; l.tube([[x, -11, w], [x + d * 0.6, -6 - li, w * 0.92], [x + d, -2.6 - li, w * 0.96]], R, { lo: 1, hi: 5 }); l.p.each((X, Y) => (Y > l.ay - li ? 0 : undefined)); for (const a of [-3, 0, 3]) { l.set(x + d + a + 1, -li, P.undyed[dark ? 2 : 4]); l.set(x + d + a, -li, P.undyed[dark ? 1 : 3]); } for (const [a, b] of [[-2, -6], [1, -8], [2, -4], [-3, -9]]) l.on(x + d + a, b - li, R[1]); f.put(l, 0.35); };
  const headS = (f, x, y, p) => { const n = f.layer(); n.tube([[28, -14 + (p.y || 0), 6], [x - 6, y + 4, 4.8], [x, y, 4.6]], SK, { lo: 1, hi: 5, pat: wr }); f.put(n, 0.4); const h = f.layer(); h.tube([[x, y - 1, 5.2], [x + 5, y, 4.2], [x + 8, y + 1, 2.6]], SK, { lo: 1, hi: 5 }); h.limb([[x + 10, y - 1], [x + 11, y + 2]], [2, 1], P.undyed, 2); for (let i = 1; i < 10; i++) h.on(x + i, y + 3 - (i > 7 ? 1 : 0), SK[0]); if (p.open) for (let i = 4; i < 10; i++) h.on(x + i, y + 4, P.madder[2]); f.put(h, 0.35); f.on(x + 5, y - 2, p.shut ? SK[1] : P.ink[0]); f.on(x + 4, y - 2, p.shut ? SK[1] : P.gold2[4]); f.on(x + 6, y - 2, SK[1]); for (const i of [3, 4, 5, 6]) f.on(x + i, y - 3, SK[1]); f.on(x + 4, y, SK[1]); f.on(x + 3, y + 1, SK[1]); for (const [a, b] of [[-2, 6], [0, 7], [2, 6], [4, 6]]) f.limb([[x + a, y + 4], [x + a - 1, y + b + (a & 2 ? 2 : 0)]], [1], P.moss, a & 2 ? 3 : 2); };
  const side = (p = {}) => { const f = new Fig(W, H, ax, ay), L = p.legs || STAND, y = p.y || 0; if (!p.noLegs) { leg(f, -20, L.hf[0], L.hf[1], 1); leg(f, 25, L.ff[0], L.ff[1], 1); } f.tube([[-34, -9 + y, 3], [-41, -6 + y + (p.tail || 0), 1.2]], SK, { lo: 1, hi: 4 }); if (!p.noHead) headS(f, 45 + (p.hx || 0), -19 + y + (p.hy || 0), p); if (!p.noLegs) { leg(f, -27, L.hn[0], L.hn[1], 0, 5.6); leg(f, 18, L.fn[0], L.fn[1], 0, 5.6); } over(f, S1, y); if (p.noLegs) f.p.each((X, Y) => (Y > f.ay ? 0 : undefined)); return f.done(0.82); };
  const front = (up) => (p = {}) => { const f = new Fig(W, H, ax, ay), L = p.legs || STAND, y = p.y || 0; for (const t of [-1, 1]) { const [d, li] = t < 0 ? (up ? L.hn : L.fn) : up ? L.hf : L.ff; leg(f, t * 20, 0, li + Math.max(0, Math.round(-d * 0.3)), 0, 5.8); } if (up) { f.tube([[0, -4 + y, 2.4], [(p.tail || 0), 1 + y, 1]], SK, { lo: 1, hi: 4 }); over(f, S2, y); const l = f.layer(); l.tube([[0, -8 + y, 2.6], [(p.tail || 0), -2 + y, 1.2]], SK, { lo: 1, hi: 5 }); f.put(l, 0.4); } else { over(f, S2, y); const hy = -10 + y + (p.fy || 0), h = f.layer(); h.tube([[0, hy - 5, 6], [0, hy, 6.4], [0, hy + 4, 4]], SK, { lo: 1, hi: 5 }); for (let x = -4; x <= 4; x++) h.on(x, hy + 4 - (Math.abs(x) > 2 ? 1 : 0), SK[0]); h.limb([[0, hy + 2], [0, hy + 4]], [2], P.undyed, 2); f.put(h, 0.6); for (const t of [-1, 1]) { f.on(t * 4, hy - 1, p.shut ? SK[1] : P.ink[0]); f.on(t * 3, hy - 1, p.shut ? SK[1] : P.gold2[4]); f.on(t * 4, hy - 2, SK[1]); f.on(t * 3, hy - 2, SK[1]); f.on(t * 5, hy - 2, SK[1]); f.on(t * 5, hy + 1, SK[1]); f.limb([[t * 2, hy + 7], [t * 2, hy + 9]], [1], P.moss, 3); } } return f.done(0.82); };
  const q = { side, down: front(0), up: front(1), W, H, ax, ay };
  return rec(q, { idle: views(q, [{}, { hy: 1 }, { hy: 1, tail: 1 }, { shut: 1 }], 1), walk: views(q, seq(4, (k) => ({ legs: GAIT.walk(k, 4, 3), y: k & 1 ? -1 : 0, hx: [0, 1, 2, 1][k], hy: k & 1, tail: k & 1 })), 2.5), graze: views(q, [{ hy: 12, hx: 2 }, { hy: 12, hx: 2, open: 1 }, { hy: 11, hx: 1 }, { hy: 12, hx: 2, open: 1 }], 1.5), hurt: views(q, [{ hx: -9, hy: 3, shut: 1 }], 3), sleep: strip(0.5, [side({ noLegs: 1, noHead: 1, y: 7 }), side({ noLegs: 1, noHead: 1, y: 7 })]), special: strip(1.5, [side({ noLegs: 1, noHead: 1, y: 7 }), side({ noLegs: 1, y: 7, hx: -6, hy: 4, shut: 1 }), side({ noLegs: 1, y: 6, hx: -2, hy: 3 }), side({ y: 2 }), side()]), attack: { ...views(q, [{ hx: -4, hy: 1 }, { hx: -6, hy: 1, open: 1 }, { hx: 5, hy: 2, open: 1, fy: 3 }, { hx: 2, hy: 1 }], 4), hit: 2 } });
}

const wolfR = [P.greywood, blend(P.char, P.greywood, 0.3)];
const foxR = blend(P.russet, P.tile, 0.25);
export const CREATURES = {
  wolf: { n: 2, make: (v = 1) => { const dk = v % 2 === 0, R = wolfR[dk ? 1 : 0], L = dk ? P.greywood : blend(P.limewash, P.greywood, 0.25), D = dk ? P.ink.concat(P.char.slice(2)) : P.char, q = beast({ R, L, D, legR: dk ? R : blend(P.greywood, P.birchbark, 0.3), hi: 6, head: canineHead(R, L, { E: D }) });
    return rec(q, { ...canineAnims(q), sleep: curl(q, { rx: 9.5, ry: 4, head: [4, -3], pat: coat(D, null, -0.1) }) }); } },
  fox: { n: 1, make: () => { const R = foxR, L = P.birchbark.slice(1), K2 = P.umber, q = beast({ R, L, D: null, h: 6, x0: -6, x1: 4, rr: 2.5, rm: 2.2, rc: 2.9, hx: 9, hy: -12, nw: 2.4, lw: [2, 1.4, 1], front: 2, box: [46, 24, 23, 20], sock: [P.umber, 4], t: { w: 2.6, len: 1.15, tip: L, at: 0.72 }, head: canineHead(R, L, { E: K2, eye: P.weld[5] }) });
    return rec(q, { ...canineAnims(q, { stride: 3, run: 4 }), sleep: curl(q, { rx: 7.5, ry: 3.2, head: [3, -2], tip: L }) }); } },
  deer: { n: 1, make: () => { const q = deer({ R: DOE, L: P.plaster, over: spots(DOE) }); return rec(q, hoofAnims(q, { stride: 3, run: 6, graze: [5, 18, 8], lie: { y: 8, hy: 0 }, fps: 7 })); } },
  stag: { n: 1, make: () => { const R = blend(P.bark, P.umber, 0.5), q = deer({ R, L: P.plaster, k: 1.14, h: 11, y: -15, hx: 11, hy: -25, nw: 3, box: [50, 52, 23, 47], lw: [2.8, 1.6, 1.4], neckPat: (x, y, nx, ny) => (nx > 0.1 ? P.umber : null), after: (f, bx, by, view, o, a, b) => { const l = f.layer(); antlers(l, a + (view === 'side' ? -1 : 0), b - (view === 'side' ? 3 : 4), view === 'side' ? 'side' : 'front', P.undyed, 1, 3, 4); f.put(l, 0); } }); return rec(q, hoofAnims(q, { stride: 4, run: 6, graze: [6, 21, 9], fps: 6 })); } },
  sheep: { n: 2, make: (v = 1) => { const q = sheepSpec({ R: v % 2 ? P.limewash : P.birchbark.slice(1).concat(P.birchbark[5]), F: P.char, shorn: v % 2 === 0 }); return rec(q, hoofAnims(q, { stride: 3, run: 4, graze: [2, 9, 5], lie: { y: 4 } })); } },
  lamb: { n: 1, make: () => { const q = sheepSpec({ R: P.limewash, F: P.char, k: 0.68, h: 5, lamb: true, box: [28, 24, 13, 20] }); return rec(q, hoofAnims(q, { stride: 2, run: 4, graze: [2, 6, 3], lie: { y: 4 }, fps: 8 })); } },
  cow: { n: 2, make: (v = 1) => { const q = cow(v % 2 ? 1 : 2); return rec(q, hoofAnims(q, { stride: 4, run: 0, graze: [3, 13, 6], lie: { y: 8 }, fps: 5 })); } },
  pig: { n: 2, make: (v = 1) => { const q = pig(v % 2 ? 1 : 2); return rec(q, hoofAnims(q, { stride: 3, run: 4, graze: [1, 4, 2], lie: { y: 3, hy: 1 }, fps: 7 })); } },
  horse: { n: 3, make: (v = 1) => { const q = horse(((v - 1) % 3) + 1); return rec(q, hoofAnims(q, { stride: 5, run: 7, graze: [4, 21, 9], fps: 6 })); } },
  donkey: { n: 1, make: () => { const q = horse(1, true); return rec(q, hoofAnims(q, { stride: 4, run: 5, graze: [3, 14, 7], fps: 6 })); } },
  dog: { n: 3, make: (v = 1) => { v = ((v - 1) % 3) + 1; const q = dog(v), WH = P.birchbark.slice(1), a = canineAnims(q, { stride: [3, 2, 4][v - 1], run: [5, 3, 5][v - 1] }), c = [{ rx: 8, ry: 3.4, head: [3, -3], tip: WH, pat: (x) => (x > 5 ? WH : null) }, { rx: 6, ry: 2.9, head: [2, -3] }, { rx: 8, ry: 3.2, head: [3, -3], tw: 1.1, pat: (x) => (x < 8 ? blend(P.russet, P.umber, 0.45) : null) }][v - 1];
    const st = [{ w: 3.1, c: [2.4, -8, 2.9], head: [5.4, -12.4], tip: WH, tail: (t) => [[-6, -1.6, 1.4], [-9, -1.4 - t, 1.8], [-12, -2 - t * 2, 1]] }, { w: 2.8, c: [1.6, -6, 2.6], head: [3.8, -9.4], tail: (t) => [[-5, -3, 1], [-6.4, -5, 1.2], [-6 - t, -7, 0.8]] }, { w: 3.2, c: [2.6, -9.4, 3], head: [5.6, -14.4], tail: (t) => [[-6, -1.4, 1], [-9.4, -1.4 - t, 1], [-12, -3 - t * 2, 0.8]] }][v - 1];
    return rec(q, { ...a, sit: sit(q, st), sleep: curl(q, c), special: views(q, [{ hx: -1, tail: 1 }, { x: 1, hx: 1, hy: -1, head: 'bite', headD: 'downBite', tail: 0 }, { x: 1, hx: 1, hy: -1, head: 'bite', headD: 'downBite', tail: 1 }, { tail: 0 }], 7) }); } },
  cat: { n: 4, make: (v = 1) => cat(v) },
  bear: { n: 1, make: () => { const q = bear(), a = hoofAnims(q, { stride: 5, run: 6, graze: [2, 8, 4], lie: { y: 6, hy: 2 }, fps: 5 }); return rec(q, { ...a, attack: { ...views(q, [{ x: -2, pitch: 2, hx: -2, hy: -1, legs: { fn: [1, 3], ff: [2, 2], hn: [0, 0], hf: [0, 0] } }, { x: -2, pitch: 3, hx: -2, hy: -2, head: 'bite', headD: 'downBite', legs: { fn: [3, 9], ff: [3, 5], hn: [0, 0], hf: [0, 0] } }, { x: 4, y: 1, pitch: 0, hx: 1, hy: 2, fy: 3, head: 'bite', headD: 'downBite', legs: { fn: [9, 2], ff: [6, 0], hn: [1, 0], hf: [2, 0] } }, { x: 2, hy: 1, legs: { fn: [4, 0], ff: [5, 0], hn: [1, 0], hf: [2, 0] } }], 6), hit: 2 } }); } },
  boar: { n: 1, make: () => { const q = boar(), a = hoofAnims(q, { stride: 3, run: 5, graze: [1, 4, 2], lie: { y: 4, hy: 2 }, fps: 7 }); return rec(q, { ...a, attack: { ...views(q, [{ x: -2, y: 1, hx: -1, hy: 3, bristle: 1, legs: { fn: [-1, 2], ff: [1, 0], hn: [1, 0], hf: [1, 0] } }, { x: -2, y: 1, hx: -1, hy: 3, bristle: 1, legs: { fn: [-3, 1], ff: [1, 0], hn: [1, 0], hf: [1, 0] } }, { x: 4, y: -1, hx: 1, hy: 3, fy: 3, head: 'low', legs: GAIT.gallop(2, 5, 2) }, { x: 4, y: 0, hx: 1, hy: -1, pitch: 1, head: 'bite', legs: { fn: [5, 1], ff: [6, 0], hn: [1, 0], hf: [2, 0] } }], 8), hit: 2 } }); } },
  badger: { n: 1, make: () => { const G = P.stone, q = beast({ R: G, L: P.char, D: null, legR: P.char, h: 2.6, y: -5.8, x0: -6, x1: 4, rr: 4, rm: 4.3, rc: 3.4, hx: 8.4, hy: -6, lw: [2.6, 2.4, 2.4], bigPaw: true, footC: P.greywood[4], bend: [0, -0.4], front: 3.4, box: [36, 20, 18, 16], thigh: null, shoulder: null, tone: 2, pat: (x, y, nx, ny) => (ny > 0.35 + jag(x) ? P.char : null), neck: (a, b, bx, by) => [[4 + bx, -5.8 + by, 3.2], [a - 1, b + 0.4, 2.2]], neckPat: (x, y, nx, ny) => (ny > 0.2 ? P.char : null), t: { w: 1.6, len: 0.55, R: P.limewash }, head: wildHeads.badger(), f: { head: [0, -6.6], back: -3, hipY: -2, up: { head: [0, -12] } }, patD: (x, y) => (y > 0 ? P.char : null), patU: () => null });
    return rec(q, { ...hoofAnims(q, { stride: 3, run: 3, lift: 1, graze: [1, 2, 1], fps: 8 }), attack: { ...views(q, lunge(), 8), hit: 2 }, sleep: curl(q, { rx: 7, ry: 3.4, head: [3, -3], tw: 1.2, tail: P.limewash }) }); } },
  otter: { n: 1, make: () => { const R = blend(P.umber, P.bark, 0.4), L = P.cliff.map((c, i) => mix(c, P.birchbark[Math.min(5, i)], 0.3)), q = beast({ R, L, D: null, h: 2.4, y: -4.8, x0: -6, x1: 4, rr: 2.7, rm: 2.9, rc: 2.6, hx: 7.6, hy: -8, nw: 2.4, nw2: 2, lw: [1.8, 1.6, 1.6], bend: [0, -0.4], front: 2.6, box: [38, 18, 19, 14], thigh: null, shoulder: null, footC: shade(R, 2), tail: (f, bx, by, s, view) => { if (view === 'side') f.tube([[-8 + bx, -4.4 + by, 1.8], [-12 + bx, -2.4 + by - s, 1.5], [-16 + bx, -1.4 + by - s * 2, 0.8]], R, { lo: 1, hi: 4 }); else if (view === 'up') f.tube([[0, -5 + by, 1.8], [s, -1 + by, 1.5], [s * 2, 2 + by, 0.8]], R, { lo: 1, hi: 4 }); }, head: wildHeads.otter(R, L), f: { head: [0, -7], back: -3, hipY: -2, up: { head: [0, -11] } } });
      const swim = (i) => { const f = new Fig(q.W, q.H, q.ax, q.ay), w = P.water; f.tube([[-6, -1.6, 1.8], [0, -1.4, 2], [5, -2, 2]], R, { lo: 1, hi: 4 }); f.stamp(q.s.head.side, 7, -4 + (i & 1), 0.3); f.p.each((x, y) => (y > f.ay - 1 ? 0 : undefined)); const o = f.done(0.82), a = (x, y, c) => o.set(f.ax + x, f.ay + y, c); for (let x = -13 - (i % 2); x < 14; x++) if ((x * 3 + i * 2) % 7 > 1) a(x, 0, w[x % 5 === 0 ? 6 : 5]); for (let x = -9 + i; x < 9; x += 3) a(x, 1, w[4]); a(12, -1, w[6]); return o; };
      const flt = (i) => { const f = new Fig(q.W, q.H, q.ax, q.ay), w = P.water; f.tube([[-12, -1, 1], [-7, -1.6, 1.8], [0, -2, 2.8], [5, -2, 2.4]], R, { lo: 1, hi: 4, pat: (x, y, nx, ny) => (x > 5 && ny < 0.3 ? L : null) }); f.stamp(q.s.head.down, 8, -3, 0.3); f.limb([[1, -4], [2, -5]], [1], R, 2); f.limb([[4, -4], [3, -5]], [1], R, 2); f.set(2, -6 - (i === 1), P.stone[5]); f.set(3, -6 - (i === 1), P.stone[3]); f.set(-8, -4, R[3]); f.set(-9, -4, R[2]); f.p.each((x, y) => (y > f.ay ? 0 : undefined)); const o = f.done(0.82); for (let x = -13 + (i & 1); x < 14; x += 1) if ((x + 40 + i) % 5 > 1) o.set(f.ax + x, f.ay + 1, w[5]); return o; };
      return rec(q, { ...hoofAnims(q, { stride: 2, run: 4, lift: 1, fps: 9 }), attack: { ...views(q, lunge(), 9), hit: 2 }, sleep: curl(q, { rx: 6, ry: 2.6, head: [3, -2.4], tw: 1.4 }), swim: { fps: 5, side: seq(4, swim) }, special: { fps: 3, side: seq(4, flt) } }); } },
  thatchback: { n: 2, make: (v = 1) => thatchback(v) },
  potcrab: { n: 3, make: (v = 1) => potcrab(((v - 1) % 3) + 1) },
  ashhound: { n: 1, make: ashhound },
  frostelk: { n: 1, make: frostelk },
  dunescuttler: { n: 1, make: dunescuttler },
  mirejaw: { n: 1, make: mirejaw },
  reefcrab: { n: 1, make: reefcrab },
  white_stag: { n: 1, make: whiteStag },
  songbird: { n: 3, make: (v = 1) => { const q = songbird(((v - 1) % 3) + 1); return rec(q, birdAnims(q, { hop: 1, peck: [2, 3], flyFps: 14, flutter: 3, idleFps: 4 })); } },
  crow: { n: 1, make: () => { const q = crow(); return rec(q, birdAnims(q, { peck: [2, 5], stride: 2, flyFps: 9 })); } },
  duck: { n: 2, make: (v = 1) => { const q = duck(v % 2 ? 1 : 2); return rec(q, birdAnims(q, { peck: [2, 5], stride: 1, swim: 1, tuck: [-4, 2], sit: 1, flyFps: 13 })); } },
  goose: { n: 1, make: () => { const q = goose(), a = birdAnims(q, { peck: [3, 13], stride: 2, swim: 1, tuck: [-6, 9], sit: 3, flyFps: 8, flutter: 8 }); return rec(q, { ...a, attack: { ...views(q, [{ hx: 1, hy: 5, wing: 6, open: 1 }, { hx: 0, hy: 7, wing: 9, open: 1, tilt: 1 }, { x: 3, hx: 5, hy: 9, wing: 7, open: 1, legs: [[3, 0], [-1, 0]] }, { hx: 2, hy: 5, wing: 5 }], 8, only), hit: 2 } }); } },
  heron: { n: 1, make: () => { const q = heronBird(), a = birdAnims(q, { still: 1, idleFps: 1, stride: 4, lift: 4, fps: 3, peck: [4, 19], flyFps: 5, tuck: [-4, 8], sit: 0, flutter: 10 }); a.sleep = views(q, [{ hx: -5, hy: 8, sleep: 1, legs: [[0, 0], [1, 6]] }, { hx: -5, hy: 8, sleep: 1, legs: [[0, 0], [1, 6]] }], 1, only); return rec(q, a); } },
  owl: { n: 1, make: owl },
  eagle: { n: 1, make: () => { const q = eagle(), a = birdAnims(q, { stride: 2, peck: [3, 6], flyFps: 5, idleFps: 1.5, flutter: 10, tuck: [0, 1], sit: 0 }); return rec(q, { ...a, special: { fps: 1.5, side: [q.side({ flap: 1 }), q.side({ flap: 1, y: 1 }), q.side({ flap: 3, y: 1, hy: 1 }), q.side({ flap: 3 })] }, attack: { fps: 7, side: [q.side({ flap: 0 }), q.side({ flap: 0, y: -1 }), q.side({ flap: 2, y: 2, open: 1 }), q.side({ flap: 1 })], hit: 2 } }); } },
  hen: { n: 3, make: (v = 1) => { const q = hen(((v - 1) % 3) + 1); return rec(q, birdAnims(q, { peck: [2, 7], stride: 2, noFly: 0, tuck: [-1, 2], flyFps: 12 })); } },
  rooster: { n: 1, make: () => { const q = rooster(), a = birdAnims(q, { peck: [3, 9], stride: 2, tuck: [-1, 3], sit: 3, flyFps: 12 }); return rec(q, { ...a, special: views(q, [{ hy: 1 }, { hy: -1, hx: -1, tilt: 1 }, { hy: -3, hx: 1, tilt: 2, open: 1, wing: 3 }, { hy: -3, hx: 1, tilt: 2, open: 1, wing: 4 }, { hy: -2, open: 1, tilt: 1 }, {}], 6, only), attack: { ...views(q, [{ y: 1, hy: 1 }, { y: -2, wing: 5, legs: [[2, 3], [1, 2]] }, { x: 3, y: -3, wing: 7, legs: [[4, 3], [3, 4]], open: 1 }, { x: 1 }], 9, only), hit: 2 } }); } },
  chick: { n: 1, make: () => { const q = chick(); return rec(q, birdAnims(q, { peck: [1, 2], stride: 1, noFly: 1, sit: 1, flutter: 2, fps: 10, tuck: [0, 1] })); } },
  the_heron_king: { n: 1, make: heronKing },
  rabbit: { n: 2, make: (v = 1) => rabbit(v % 2 ? 1 : 2) },
  hedgehog: { n: 1, make: hedgehog },
  squirrel: { n: 1, make: squirrel },
  frog: { n: 2, make: (v = 1) => frog(v % 2 ? 1 : 2) },
  snake: { n: 1, make: snake },
  lizard: { n: 1, make: lizard },
  rat: { n: 1, make: rat },
  mole: { n: 1, make: mole },
  bat: { n: 1, make: bat },
  butterfly: { n: 4, make: (v = 1) => butterfly(((v - 1) % 4) + 1) },
  bee: { n: 1, make: bee },
  dragonfly: { n: 2, make: (v = 1) => dragonfly(v % 2 ? 1 : 2) },
  fish_shadow: { n: 2, make: (v = 1) => fishShadow(v % 2 ? 1 : 2) },
  blindfish_shadow: { n: 1, make: () => fishShadow(1, true) },
  glowsnail: { n: 1, make: snail },
  stonetoad: { n: 1, make: stoneToad },
  hushling: { n: 1, make: hushling },
  lanternjaw: { n: 1, make: lanternjaw },
  knellwight: { n: 1, make: knellwight },
  cavespider: { n: 1, make: caveSpider },
  mirewisp: { n: 1, make: mirewisp },
  bigmoth: { n: 1, make: bigMoth },
  old_mossback: { n: 1, make: mossback },
};

// Trim to one shared box with a pixel to spare on each side, and move the anchor to match.
function fit(c) {
  const all = new Set(); for (const a of Object.values(c.anims)) for (const v of ['side', 'down', 'up']) for (const f of a[v] || []) all.add(f);
  let x0 = c.ax, y0 = c.ay, x1 = c.ax, y1 = c.ay; // measured in the caller's box; frames carry SPARE extra
  for (const f of all) { const b = f.bounds(); if (!b) continue; x0 = Math.min(x0, b.x - SPARE); y0 = Math.min(y0, b.y - SPARE); x1 = Math.max(x1, b.x + b.w - 1 - SPARE); y1 = Math.max(y1, b.y + b.h - 1 - SPARE); }
  x0--; y0--; x1++; y1++;
  const cut = new Map([...all].map((f) => [f, f.crop(x0 + SPARE, y0 + SPARE, x1 - x0 + 1, y1 - y0 + 1)]));
  const anims = {}; for (const [n, a] of Object.entries(c.anims)) { anims[n] = { ...a }; for (const v of ['side', 'down', 'up']) if (a[v]) anims[n][v] = a[v].map((f) => cut.get(f)); }
  return { ...c, anims, ax: c.ax - x0, ay: c.ay - y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}
for (const e of Object.values(CREATURES)) { const paint = e.make; e.make = (v = 1) => fit(paint((((Math.floor(v) - 1) % e.n) + e.n) % e.n + 1)); }
