// People and paper: the conversation box and the reading of books, letters, notices, signs and stones.
import { Win, text, measure, wrap, fit, S, K, P } from './core.js';
import { drawPerson } from '../art/people.js';
import { itemIcon } from '../art/items.js';
const { Px, INK, mix } = S;

const faces = new WeakMap();
export function bust(look, pose = 'idle0') { // head and shoulders at 2x in a small brass oval
  let m = faces.get(look); if (!m) faces.set(look, (m = {})); if (m[pose]) return m[pose];
  const W = 50, H = 56, p = new Px(W, H), cx = 24.5, cy = 27.5, me = drawPerson(look, 'down', pose), b = me.bounds() || { y: 6 }, top = Math.max(0, Math.min(b.y - 2, look.child ? 14 : 8)), back = [P.teal[1], P.teal[2], mix(P.teal[2], P.teal[3], 0.5)];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const a = (x - cx) / 22.4, c = (y - cy) / 25.4, d = a * a + c * c; if (d > 1) continue; const sx = Math.floor((x - 1) / 2) + 4, sy = Math.floor((y - 3) / 2) + top, v = me.get(sx, sy); p.set(x, y, v ? (v | 0xff000000) >>> 0 : back[y - x * 0.4 < 14 ? 2 : y < 38 ? 1 : 0]); if (d > 0.86 && x + y > 60) p.on(x, y, mix(p.get(x, y), INK, 0.3)); }
  const R = [P.weld[0], P.weld[1], P.weld[2], P.gold2[3], P.gold2[4]]; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const a = (x - cx) / 24.6, c = (y - cy) / 27.6, d = Math.sqrt(a * a + c * c), e = Math.hypot((x - cx) / 21.6, (y - cy) / 24.6); if (d > 1 || e < 1) continue; const u = (x - cx + y - cy) / 50; p.set(x, y, d > 0.965 || e < 1.03 ? INK : u < -0.3 ? R[4] : u < 0.05 ? R[3] : u < 0.35 ? R[2] : R[1]); }
  return (m[pose] = p);
}

export class Talk extends Win {
  constructor(ui, d) {
    super(ui, d); this.kind = 'talk'; this.dim = 0; this.rise = true; this.pages = (d.pages || []).map(String); this.pi = 0; this.n = 0; this.beat = 0; this.said = 0; this.choosing = false; this.since = 0; this.cs = d.choices || []; let h = 7; for (const c of String(d.name || '?')) h = (h * 31 + c.charCodeAt(0)) >>> 0; this.pitch = d.pitch || (d.look?.child ? 1.45 : d.look?.old ? 0.86 : 0.92 + (h % 40) / 100); if (d.sfx) this.sfx(d.sfx);
  }
  layout(W, H) { // split long pages so that nothing ever runs off the paper
    const slim = W < 340, face = this.d.look ? (slim ? 0 : 58) : 0, w = slim ? W - 6 : Math.min(W - 16, 272 + face), tw = w - 26 - face, rows = slim ? 5 : 4; if (this.lw !== tw) { this.lw = tw; this.sheets = []; for (const p of this.pages) { const L = wrap(p, tw); for (let i = 0; i < Math.max(1, L.length); i += rows) this.sheets.push(L.slice(i, i + rows)); } if (!this.sheets.length) this.sheets = [[]]; this.pi = Math.min(this.pi, this.sheets.length - 1); }
    return { slim, face, w, h: rows * 11 + 22, tw, rows };
  }
  len() { return this.sheets[this.pi].reduce((a, l) => a + l.length, 0); }
  draw(ctx, W, H, dt) {
    const q = this.layout(W, H), x = (W - q.w) >> 1, y = H - q.h - (this.ui.touch && !q.slim ? 6 : 7), L = this.sheets[this.pi], total = this.len(), sp = [26, 44, 80, 1e6][this.g.settings?.textSpeed ?? 1];
    if (this.n < total) { this.ui.dirty = true; if (this.beat > 0) this.beat -= dt; else { const a = Math.floor(this.n); this.n = Math.min(total, this.n + dt * sp); const flat = L.join(''), b = Math.floor(this.n); for (let i = a; i < b; i++) { const c = flat[i]; if (/[a-z0-9]/i.test(c) && ++this.said % 4 === 1 && sp < 1e5) this.sfx('talk', { pitch: this.pitch * (0.94 + ((this.said * 7) % 13) / 100) }); if (sp < 1e5 && /[.!?;:]/.test(c) && flat[i + 1] !== '.' && i < total - 1) { this.beat = 0.16; this.n = i + 1; break; } if (sp < 1e5 && c === ',') { this.beat = 0.07; this.n = i + 1; break; } } } }
    const done = this.n >= total, last = this.pi === this.sheets.length - 1; if (done && last && this.cs.length) this.choosing = true; if (this.choosing) this.since += dt;
    S.shadow(ctx, x, y, q.w, q.h); S.panel(ctx, 'leather', x, y, q.w, q.h, { stitch: false, seed: 2 }); S.panel(ctx, 'paper', x + 4, y + 4, q.w - 8, q.h - 8, { seed: S.seedOf(this.d.name || 'x') % 11 + 1, fox: 1, rag: 0.6 });
    this.area('page', x, y, q.w, q.h, { ok: () => this.next(), mute: true, skip: this.choosing }); let tx = x + 13; if (q.face) { S.img(ctx, bust(this.d.look, !done && this.t % 0.36 < 0.18 ? 'idle1' : 'idle0'), x + 7, y - 4); tx = x + 7 + q.face; }
    if (this.d.name) { const slimFace = q.slim && this.d.look; if (slimFace) S.img(ctx, bust(this.d.look), x + 2, y - 48); const nw = measure(this.d.name) + 20, nx = slimFace ? x + 54 : tx - 4; S.panel(ctx, 'label', nx, y - 9, nw, 17, { seed: 6 }); text(ctx, this.d.name, nx + 10, y - 4, K.red); }
    let left = Math.floor(this.n); const ty = y + 12; L.forEach((l, i) => { if (left > 0) text(ctx, l, tx, ty + i * 11, K.ink, { max: left }); left -= l.length; });
    if (done && !this.choosing) { const b = this.t % 0.8 < 0.4 ? 0 : 1; S.img(ctx, last ? S.sprite('fin', () => { const p = new Px(7, 7); p.rect(1, 1, 5, 5, K.wax); p.set(2, 2, P.madder[5]); p.rect(2, 6, 4, 1, P.madder[1]); return p; }) : S.ARROW('down', K.wax), x + q.w - 17, y + q.h - 15 + b); }
    if (this.choosing) this.choices(ctx, W, H, x, y, q);
  }
  choices(ctx, W, H, x, y, q) {
    const n = this.cs.length, cw = Math.min(q.slim ? W - 12 : 268, Math.max(...this.cs.map((c) => measure(c.t ?? c))) + 40), lines = this.cs.map((c) => wrap(c.t ?? c, cw - 36)), hs = lines.map((l) => l.length * 11 + 6), five = hs.slice(0, 5).reduce((a, b) => a + b, 0), all = hs.reduce((a, b) => a + b, 0), room = y - 30, h = Math.min(n > 5 ? five : all, room), bx = q.slim ? W - cw - 4 : x + q.w - cw, by = y - h - 12 - (q.slim && cw > W - 60 && this.d.look ? 42 : this.d.name && bx < x + 12 + q.face + measure(this.d.name) + 24 ? 9 : 0);
    S.shadow(ctx, bx, by, cw, h + 10); S.panel(ctx, 'paper', bx, by, cw, h + 10, { seed: 13, tone: 'old', fox: 0 });
    this.list('c', bx + 6, by + 5, cw - 10, h, n, (i) => hs[i], (i, rx, ry, rw, rh, hot) => { const c = this.cs[i]; if (hot) { S.rect(ctx, rx, ry + 1, rw - 2, rh - 2, mix(P.plaster[4], P.madder[4], 0.35)); S.rect(ctx, rx, ry + rh - 2, rw - 2, 1, K.wax); } lines[i].forEach((l, k) => text(ctx, l, rx + 18, ry + 4 + k * 11, hot ? P.madder[0] : c.dim ? K.faint : K.ink)); if (hot) S.img(ctx, S.HAND(), rx + (this.t % 0.8 < 0.4 ? 0 : 1), ry + 2); else S.rect(ctx, rx + 9, ry + 7, 2, 2, c.dim ? K.ghost : K.soft); }, { ok: (i) => { if (this.since > 0.14) this.close(i); } });
  }
  next() { if (this.choosing) return; if (this.n < this.len()) { this.n = this.len(); this.beat = 0; return; } if (this.pi < this.sheets.length - 1) { this.pi++; this.n = 0; this.sfx('page', { vol: 0.5 }); } else if (!this.cs.length) this.close(-1); }
  key(a) { if (this.choosing) return a === 'tabL' || a === 'tabR'; if (a === 'ok' || a === 'right' || a === 'down') { this.next(); return true; } return ['inv', 'map', 'journal', 'up', 'left', 'tabL', 'tabR'].includes(a); }
  back() { if (this.n < this.len()) { this.n = this.len(); return; } if (this.pi < this.sheets.length - 1) { this.next(); return; } this.close(-1); }
}

// ---------------------------------------------------------------- reading
export class Reader extends Win {
  constructor(ui, d) { super(ui, d); this.kind = 'read'; this.at = 0; this.turn = 0; this.st = d.style || 'book'; this.src = (Array.isArray(d.pages) ? d.pages : [d.pages || d.text || '']).map(String); this.dim = this.st === 'sign' || this.st === 'grave' ? 0.35 : 0.55; this.sfx('page'); }
  flow(w, rows, first) { // -> [{ title?, lines }] in physical pages
    const key = w + '/' + rows; if (this.fk === key) return this.pg; this.fk = key; const out = []; this.src.forEach((p, k) => { const L = wrap(p, w); let i = 0; do { const r = k === 0 && i === 0 ? rows - first : rows; out.push({ title: k === 0 && i === 0, lines: L.slice(i, i + r) }); i += r; } while (i < L.length); }); return (this.pg = out);
  }
  draw(ctx, W, H, dt) { this.turn = Math.max(0, this.turn - dt); ({ book: this.book, letter: this.letter, notice: this.notice, sign: this.sign, grave: this.grave }[this.st] || this.book).call(this, ctx, W, H); }
  arrows(x, y, w, h) { const ctx = this.ctx, n = Math.ceil(this.pg.length / this.per); this.area('page', x, y, w, h, { ok: () => this.flip(this.at + 1 < n ? 1 : 0), mute: true }); if (this.at > 0) { this.area('prev', x, y, w >> 2, h, { ok: () => this.flip(-1), skip: true, mute: true }); } return n; }
  flip(d) { const n = Math.ceil(this.pg.length / this.per); if (!d || this.at + d >= n) { this.close(); return; } if (this.at + d < 0) return; this.at += d; this.turn = 0.24; this.dir = d; this.sfx('page'); }
  key(a) { if (a === 'ok' || a === 'right' || a === 'down') { this.flip(1); return true; } if (a === 'left' || a === 'up') { this.flip(-1); return true; } return ['inv', 'map', 'journal', 'tabL', 'tabR'].includes(a); }
  outside() { this.close(); }
  head(x, y, w, lines) { const ctx = this.ctx; lines.forEach((l, i) => text(ctx, l, x + (w >> 1), y + i * 16, K.ink, { font: 'display', align: 'center' })); y += lines.length * 16; if (this.d.by) { wrap(this.d.by, w).forEach((l) => { text(ctx, l, x + (w >> 1), y + 1, K.soft, { align: 'center' }); y += 11; }); } S.fleuron(ctx, x + (w >> 1) - 32, y + 5, 64); return y + 17; }
  headRows(w) { const t = this.d.title ? wrap(this.d.title, w, { font: 'display' }) : []; const px = t.length * 16 + (this.d.by ? wrap(this.d.by, w).length * 11 : 0) + (t.length || this.d.by ? 17 : 0); return { t, rows: Math.ceil(px / 11) }; }
  more(x, y, n) { if (n > 1) text(this.ctx, `${this.at + 1} of ${n}`, x, y, K.faint, { align: 'center' }); }
  book(ctx, W, H) {
    const two = W >= 420, pw = two ? Math.min(178, (W - 50) >> 1) : Math.min(210, W - 26), ph = Math.min(two ? 224 : 300, H - 56), m = 14, tw = pw - m * 2 + 2, rows = Math.floor((ph - 36) / 11), hd = this.headRows(tw); this.per = two ? 2 : 1; const pg = this.flow(tw, rows, hd.rows), bw = pw * this.per + 16, bh = ph + 14, x = (W - bw) >> 1, y = ((H - bh) >> 1) - 2;
    S.shadow(ctx, x, y, bw, bh); S.panel(ctx, 'leather', x, y, bw, bh, { seed: S.seedOf(this.d.title || 'b'), stitch: false, brass: 1, dark: S.seedOf(this.d.title || 'b') % 2 }); const n = this.arrows(x, y, bw, bh);
    for (let k = 0; k < this.per; k++) { const px = x + 8 + k * pw; for (let e = 3; e > 0; e--) S.rect(ctx, px + (k ? e - 1 : -e + 1) + (this.per === 1 ? 1 : 0), y + 7 + e, pw, ph - e, e % 2 ? P.plaster[3] : P.plaster[2]); S.panel(ctx, 'paper', px, y + 7, pw, ph, { seed: 20 + k, rag: 0.5, fox: 1, round: 1 }); if (two) for (let g = 0; g < 5; g++) { ctx.globalAlpha = [0.4, 0.26, 0.16, 0.1, 0.05][g]; S.rect(ctx, k ? px + g : px + pw - 1 - g, y + 8, 1, ph - 2, P.umber[1]); ctx.globalAlpha = 1; } }
    for (let k = 0; k < this.per; k++) { const i = this.at * this.per + k, q = pg[i], px = x + 8 + k * pw + m; if (!q) continue; let ty = y + 21; if (q.title && (hd.t.length || this.d.by)) ty = this.head(px, ty - 4, tw, hd.t); q.lines.forEach((l, j) => text(ctx, l, px, ty + j * 11, K.ink)); text(ctx, String(i + 1), px + (tw >> 1), y + ph - 6, K.faint, { align: 'center' }); }
    if (this.turn > 0 && two) { const p = 1 - this.turn / 0.24, back = this.dir < 0, f = back ? 1 - p : p, mid = x + 8 + pw, lx = Math.round(mid + pw * Math.cos(f * Math.PI)), a = Math.min(mid, lx), b = Math.max(mid, lx); if (b - a > 6) { S.panel(ctx, 'paper', a, y + 5, b - a, ph, { seed: 22, rag: 0, fox: 0, round: 0 }); ctx.globalAlpha = 0.3; S.rect(ctx, lx < mid ? b - 6 : a, y + 6, 6, ph - 2, P.umber[2]); ctx.globalAlpha = 1; } }
    this.foot(ctx, W, y + bh, n); this.seal(x + bw - 13, y - 7);
  }
  foot(ctx, W, y, n) { if (!this.ui.touch && W > 330) this.hints(n > 1 ? [['E', this.at + 1 < n ? 'Turn the page' : 'Put it back'], ['Esc', 'Close']] : [['E', 'Done']], W >> 1, y + 7); }
  letter(ctx, W, H) {
    const w = Math.min(222, W - 14), m = 18, tw = w - m * 2, rowsMax = Math.floor((H - 110) / 11), hd = this.headRows(tw - 40), all = this.src.reduce((a, p) => Math.max(a, wrap(p, tw).length), 0); this.per = 1; const rows = Math.min(rowsMax, Math.max(8, all + hd.rows)), pg = this.flow(tw, rows, hd.rows), h = rows * 11 + 62, x = (W - w) >> 1, y = Math.max(8, (H - h) >> 1) - 4;
    S.shadow(ctx, x, y, w, h); S.panel(ctx, 'paper', x, y, w, h, { seed: S.seedOf(this.d.title || 'l'), fold: [0.34, 0.67], fox: 2, ear: 1 }); const n = this.arrows(x, y, w, h), q = pg[this.at]; ctx.globalAlpha = 0.75; if (!this.at) S.img(ctx, S.PMARK(P.madder[3], { r: 13, bars: 22, seed: 5 }), x + w - 60, y + 9); ctx.globalAlpha = 1;
    let ty = y + 18; if (q.title && (hd.t.length || this.d.by)) { hd.t.forEach((l) => { text(ctx, l, x + m, ty, K.ink, { font: 'display' }); ty += 16; }); if (this.d.by) { text(ctx, this.d.by, x + m, ty, K.soft); ty += 11; } ty = Math.max(ty + 8, y + 46); } q.lines.forEach((l, j) => text(ctx, l, x + m, ty + j * 11, P.woad[1])); this.more(x + (w >> 1), y + h - 15, n); this.foot(ctx, W, y + h, n); this.seal(x + w - 12, y - 7);
  }
  notice(ctx, W, H) {
    const w = Math.min(216, W - 30), m = 16, tw = w - m * 2, hd = this.headRows(tw), all = this.src.reduce((a, p) => Math.max(a, wrap(p, tw).length), 0); this.per = 1; const rows = Math.min(Math.floor((H - 96) / 11), Math.max(5, all + hd.rows)), pg = this.flow(tw, rows, hd.rows), h = rows * 11 + 40, x = (W - w) >> 1, y = Math.max(16, (H - h) >> 1) - 4;
    S.panel(ctx, 'wood', x - 12, y - 10, w + 24, h + 20, { seed: 7, R: P.greywood }); S.shadow(ctx, x, y, w, h, 0.5); S.panel(ctx, 'paper', x, y, w, h, { seed: S.seedOf(this.d.title || 'n'), tone: 'old', rag: 2, fox: 3, ear: 1 }); const n = this.arrows(x, y, w, h), q = pg[this.at]; for (const nx of [x + 7, x + w - 12]) S.img(ctx, S.PIN(), nx, y + 5);
    let ty = y + 17; if (q.title && (hd.t.length || this.d.by)) ty = this.head(x + m, ty, tw, hd.t); q.lines.forEach((l, j) => text(ctx, l, x + m, ty + j * 11, K.ink)); this.more(x + (w >> 1), y + h - 15, n); this.foot(ctx, W, y + h + 10, n); this.seal(x + w + 2, y - 15);
  }
  carved(ctx, W, H, kind) { // short words cut into wood or stone
    const stone = kind === 'slab', mw = Math.min(stone ? 176 : 236, W - 50), T = this.d.title ? wrap(this.d.title, mw, { font: 'display' }) : []; this.per = 1; const lh = stone ? 13 : 17, pg = this.flow(mw, Math.floor((H - 150) / lh), 0), q = pg[this.at], rows = Math.max(...pg.map((p) => p.lines.length)), tw = Math.max(90, ...T.map((l) => measure(l, 'display')), ...pg.flatMap((p) => p.lines.map((l) => measure(l)))), planks = T.length + rows + (this.d.by ? 1 : 0), th = stone ? T.length * 17 + (T.length ? 6 : 0) + rows * lh + (this.d.by ? 14 : 0) : planks * lh, w = tw + (stone ? 50 : 52), h = th + (stone ? 62 : 2), x = (W - w) >> 1, y = Math.max(12, (H - h) >> 1) - (stone ? 0 : 26);
    if (!stone) for (const px of [x + (w >> 2) - 4, x + w - (w >> 2) - 4]) S.img(ctx, S.cached('post', () => { const p = new Px(9, 70); for (let j = 0; j < 70; j++) for (let i = 0; i < 9; i++) p.set(i, j, i === 0 || i === 8 || j > 68 ? INK : P.timber[i < 3 ? 4 : i < 6 ? 3 : 2]); return p; }), px, y + h - 6); S.panel(ctx, kind, x, y, w, h, { seed: S.seedOf(this.d.title || this.src[0]) % 9 + 1, ...(stone ? {} : { n: planks }) }); const n = this.arrows(x, y, w, h);
    const ink = stone ? P.stone[0] : P.plaster[5], lit = stone ? P.stone[6] : P.timber[0], cx = x + (w >> 1); let ty = y + (stone ? 26 : 6); T.forEach((l) => { text(ctx, l, cx, ty - (stone ? 0 : 3), ink, { font: 'display', align: 'center', shadow: lit }); ty += 17; }); if (T.length && stone) ty += 5; q.lines.forEach((l) => { text(ctx, l, cx, ty, ink, { align: 'center', shadow: lit }); ty += lh; }); if (this.d.by) text(ctx, this.d.by, cx, ty + 3, ink, { align: 'center', shadow: lit }); this.foot(ctx, W, y + h + (stone ? 2 : 62), n);
  }
  sign(ctx, W, H) { this.carved(ctx, W, H, 'wood'); }
  grave(ctx, W, H) { this.carved(ctx, W, H, 'slab'); }
}
export { itemIcon, fit };
