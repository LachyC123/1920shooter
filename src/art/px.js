// Pixel buffer and painting primitives shared by every art module. No DOM, so it runs in
// Node (contact sheets), in workers (terrain, buildings) and on the main thread (atlas).
//
// Colour format: Uint32 little-endian RGBA (0xAABBGGRR). Alpha is a *material channel*:
//   0        transparent
//   251      window glass: lit from inside at night when the instance says someone is home
//   252      always emissive (flame, glow-worm, rune)
//   253      foliage (may be tinted by season / wind highlight)
//   255      ordinary opaque
export const A_WINDOW = 251, A_GLOW = 252;

export function C(hex, a = 255) {
  const n = parseInt(hex.slice(1), 16);
  return ((a << 24) | ((n & 255) << 16) | (n & 0xff00) | (n >> 16)) >>> 0;
}
export const rgb = (r, g, b, a = 255) => ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
export const R = (c) => c & 255, Gc = (c) => (c >>> 8) & 255, B = (c) => (c >>> 16) & 255, A = (c) => c >>> 24;
export const withA = (c, a) => ((c & 0xffffff) | (a << 24)) >>> 0;
export function mix(a, b, t) {
  const r = R(a) + (R(b) - R(a)) * t, g = Gc(a) + (Gc(b) - Gc(a)) * t, bl = B(a) + (B(b) - B(a)) * t;
  return ((A(a) << 24) | (Math.round(bl) << 16) | (Math.round(g) << 8) | Math.round(r)) >>> 0;
}
export const ramp = (...hx) => hx.map((h) => C(h));
export const shade = (rmp, v) => rmp[v < 0 ? 0 : v >= rmp.length ? rmp.length - 1 : v | 0]; // integer index, clamped
export const shadeF = (rmp, f) => shade(rmp, Math.floor(f * rmp.length)); // 0..1

export class Px {
  constructor(w, h) { this.w = w; this.h = h; this.d = new Uint32Array(w * h); }
  get(x, y) { return x < 0 || y < 0 || x >= this.w || y >= this.h ? 0 : this.d[y * this.w + x]; }
  set(x, y, c) { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = c; return this; }
  // paint only where something already exists: for shading and surface detail
  on(x, y, c) { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < this.w && y < this.h && this.d[y * this.w + x]) this.d[y * this.w + x] = c; return this; }
  under(x, y, c) { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < this.w && y < this.h && !this.d[y * this.w + x]) this.d[y * this.w + x] = c; return this; }
  rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); return this; }
  frame(x, y, w, h, c) { this.rect(x, y, w, 1, c); this.rect(x, y + h - 1, w, 1, c); this.rect(x, y, 1, h, c); this.rect(x + w - 1, y, 1, h, c); return this; }
  line(x0, y0, x1, y1, c, t = 1) {
    x0 |= 0; y0 |= 0; x1 |= 0; y1 |= 0;
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let e = dx + dy;
    for (;;) {
      if (t === 1) this.set(x0, y0, c); else this.rect(x0 - (t >> 1), y0 - (t >> 1), t, t, c);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; }
    }
    return this;
  }
  ellipse(cx, cy, rx, ry, c) {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const a = (x - cx) / rx, b = (y - cy) / ry; if (a * a + b * b <= 1) this.set(x, y, typeof c === 'function' ? c(x, y, a, b) : c);
    }
    return this;
  }
  poly(P, c) {
    let y0 = 1e9, y1 = -1e9; for (const p of P) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    for (let y = Math.floor(y0); y <= y1; y++) {
      const xs = [];
      for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
        const a = P[i], b = P[j], yy = y + 0.5;
        if ((a[1] > yy) !== (b[1] > yy)) xs.push(a[0] + ((yy - a[1]) * (b[0] - a[0])) / (b[1] - a[1]));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.round(xs[k]); x < Math.round(xs[k + 1]); x++) this.set(x, y, typeof c === 'function' ? c(x, y) : c);
    }
    return this;
  }
  blit(s, x, y, flip = false) {
    x |= 0; y |= 0;
    for (let j = 0; j < s.h; j++) for (let i = 0; i < s.w; i++) { const c = s.d[j * s.w + (flip ? s.w - 1 - i : i)]; if (c) this.set(x + i, y + j, c); }
    return this;
  }
  each(fn) { for (let y = 0, k = 0; y < this.h; y++) for (let x = 0; x < this.w; x++, k++) if (this.d[k]) { const r = fn(x, y, this.d[k]); if (r !== undefined) this.d[k] = r; } return this; }
  clone() { const p = new Px(this.w, this.h); p.d.set(this.d); return p; }
  flip() { const p = new Px(this.w, this.h); for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) p.d[y * this.w + x] = this.d[y * this.w + this.w - 1 - x]; return p; }
  pad(l, t, r = l, b = t) { const p = new Px(this.w + l + r, this.h + t + b); p.blit(this, l, t); return p; }
  crop(x, y, w, h) { const p = new Px(w, h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) p.d[j * w + i] = this.get(x + i, y + j); return p; }
  bounds() {
    let x0 = this.w, y0 = this.h, x1 = -1, y1 = -1;
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (this.d[y * this.w + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  }
  // Selective outline: the outline takes the hue of its neighbour, pushed toward ink. Pass t=1 for solid ink.
  outline(ink = C('#1a1420'), t = 0.72, diag = false) {
    const add = [];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (this.d[y * this.w + x]) continue;
      let n = this.get(x, y - 1) || this.get(x - 1, y) || this.get(x + 1, y) || this.get(x, y + 1);
      if (!n && diag) n = this.get(x - 1, y - 1) || this.get(x + 1, y - 1) || this.get(x - 1, y + 1) || this.get(x + 1, y + 1);
      if (n) add.push(y * this.w + x, withA(mix(n, ink, t), 255));
    }
    for (let i = 0; i < add.length; i += 2) this.d[add[i]] = add[i + 1];
    return this;
  }
  // darken existing pixels by mixing toward ink inside a region test
  tone(fn, ink = C('#1a1430')) { return this.each((x, y, c) => { const t = fn(x, y, c); return t > 0 ? mix(c, ink, t) : t < 0 ? mix(c, C('#fff2c8'), -t) : undefined; }); }
}

// ASCII authored sprites: rows of characters with a key {char: colour}. '.' and ' ' are empty.
export function ascii(rows, key) {
  if (typeof rows === 'string') rows = rows.replace(/^\n/, '').replace(/\n\s*$/, '').split('\n');
  const w = Math.max(...rows.map((r) => r.length)), p = new Px(w, rows.length);
  rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) { const c = key[r[x]]; if (c) p.set(x, y, c); } });
  return p;
}
