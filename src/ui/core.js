// One small window kit shared by every sheet in the satchel. Windows draw themselves afresh each frame and, while drawing,
// declare what can be pointed at (area, list, pane). Keyboard, pad, mouse and touch all act on those same declarations, so
// nothing can be reachable by one and not by another.
import { text, measure, wrap, fit } from './font.js';
import * as S from './skin.js';
const { K, P } = S;
const DIR = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const inside = (a, x, y) => x >= a.x && y >= a.y && x < a.x + a.w && y < a.y + a.h;

export class Win {
  constructor(ui, data = {}) { this.ui = ui; this.g = ui.game; this.d = data; this.areas = []; this.views = []; this.lists = {}; this.sc = {}; this.focus = null; this.t = 0; this.dim = 0.52; this.kind = 'win'; this.press = null; this.clip = null; }
  get s() { return this.g.s; }
  // ---- frame
  render(ctx, W, H, dt) {
    this.t += dt; this.prev = this.areas; this.areas = []; this.views = []; this.lists = {}; this.hand = null; this.ctx = ctx; this.W = W; this.H = H; this.clip = null;
    if (this.dim) { ctx.globalAlpha = Math.min(1, this.t / 0.12) * this.dim; S.rect(ctx, 0, 0, W, H, P.ink[1]); ctx.globalAlpha = 1; }
    const off = this.rise === false || this.t > 0.13 ? 0 : Math.round((1 - this.t / 0.13) ** 2 * 10); if (off) { ctx.save(); ctx.translate(0, off); }
    this.draw(ctx, W, H, dt);
    if (!this.areas.some((a) => a.id === this.focus && !a.skip)) { const d = this.areas.find((a) => a.first && !a.skip) || this.areas.find((a) => !a.skip); const was = this.focus; this.focus = d ? d.id : null; if (this.focus !== was) this.ui.dirty = true; }
    if (this.hand && this.ui.pointing !== 'touch') { const a = this.t * 2.4 % 1 < 0.5 ? 0 : 1; S.img(ctx, S.HAND(), this.hand[0] - 15 - a, this.hand[1]); }
    if (off) ctx.restore();
  }
  draw() {}
  sfx(n, o) { this.ui.sfx(n, o); }
  close(v) { this.ui.shut(this, v); }
  // ---- declarations
  area(id, x, y, w, h, o = {}) { const c = this.clip; if (c) { const x1 = Math.min(x + w, c.x + c.w), y1 = Math.min(y + h, c.y + c.h); x = Math.max(x, c.x); y = Math.max(y, c.y); w = x1 - x; h = y1 - y; if (w < 2 || h < 2) return false; } this.areas.push({ id, x: x | 0, y: y | 0, w: w | 0, h: h | 0, ...o }); return this.focus === id && !o.skip; }
  hot(id) { return this.focus === id; }
  // A scrolling region; `inner` draws with content coordinates already offset by the scroll
  view(id, x, y, w, h, tall, inner) {
    const max = Math.max(0, tall - h), t = Math.max(0, Math.min(max, this.sc[id] || 0)); this.sc[id] = t; this.views.push({ id, x, y, w, h, max });
    const c = this.ctx, was = this.clip; c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); this.clip = { x, y, w, h }; inner(y - Math.round(t)); this.clip = was; c.restore(); if (max) S.thread(c, x + w - 1, y + 1, h - 2, t / max); return max;
  }
  // Rows of equal or listed heights. draw(i, x, y, w, h, hot); o.ok(i); rows are at least 16 px for thumbs.
  list(id, x, y, w, h, n, rowH, draw, o = {}) {
    if (typeof rowH === 'number' && !o.head && n * rowH > h) h = Math.max(rowH, Math.floor(h / rowH) * rowH); const top = [0]; for (let i = 0; i < n; i++) top.push(top[i] + (typeof rowH === 'function' ? rowH(i) : rowH)); const bar = top[n] > h ? 7 : 0; this.lists[id] = { n, top, h, head: o.head }; let first = o.at || 0; while (o.head && first < n - 1 && o.head(first)) first++;
    if (this.want && this.want[0] === id) { const i = Math.min(n - 1, this.want[1]); this.want = null; this.reveal(id, i); this.focus = id + ':' + i; }
    this.view(id, x, y, w, h, top[n], (y0) => { for (let i = 0; i < n; i++) { const yy = y0 + top[i], hh = top[i + 1] - top[i]; if (yy > y + h || yy + hh < y) continue; const hot = o.head && o.head(i) ? false : this.area(id + ':' + i, x, yy, w - bar, hh, { ok: () => o.ok && o.ok(i), sel: o.sel, first: i === first, i, on: o.on && (() => o.on(i)) }); draw(i, x, yy, w - bar, hh, this.focus === id + ':' + i || hot); } });
    return +(String(this.focus).startsWith(id + ':') ? this.focus.slice(id.length + 1) : -1);
  }
  reveal(id, i) { const L = this.lists[id]; if (!L) return; const t = this.sc[id] || 0, a = L.top[i], b = L.top[i + 1]; if (a < t) this.sc[id] = a; else if (b > t + L.h) this.sc[id] = b - L.h; }
  // A block of text that can be read with the keys when it does not fit
  pane(id, x, y, w, h, tall, inner) { if (tall > h) { const hot = this.area(id, x, y, w, h, { pane: true }); if (hot) this.edge(x - 3, y - 2, w + 4, h + 4); } return this.view(id, x, y, w, h, tall, inner); }
  prose(id, str, x, y, w, h, o = {}) { const L = wrap(str, w - 9, o), lh = o.lh || 11; return this.pane(id, x, y, w, h, L.length * lh, (y0) => L.forEach((l, i) => { const yy = y0 + i * lh; if (yy > y - 12 && yy < y + h) text(this.ctx, l, x, yy, o.c || K.ink, o); })); }
  // ---- furniture
  btn(id, str, x, y, w, o = {}) {
    const h = o.h || 17, hot = this.area(id, x, y, w, h, { ok: o.off ? () => this.sfx('error') : o.ok, first: o.first, off: o.off, nav: o.nav }), c = this.ctx, on = hot || o.on; S.panel(c, 'label', x, y, w, h, { tone: o.off ? 'kraft' : on ? 'red' : o.tone || 'fresh', seed: (x * 7 + y * 3 + w) % 9 + 1 });
    const col = o.off ? P.umber[4] : on ? K.cream : K.ink, iw = o.icon ? 17 : 0, tw = measure(str) + iw; let tx = x + ((w - tw) >> 1); if (o.icon) { S.img(c, S.icon(o.icon, col, on ? K.cream : K.wax), tx, y + ((h - 12) >> 1)); tx += iw; } text(c, str, tx, y + ((h - 7) >> 1), col); if (hot && o.hand) this.hand = [x, y + ((h - 9) >> 1)]; return hot;
  }
  tick(x, y, w, h) { this.edge(x, y, w, h); }
  edge(x, y, w, h, col = K.wax) { // four brass-coloured brackets that breathe
    const c = this.ctx, b = this.t * 2.4 % 1 < 0.5 ? 0 : 1; x -= b; y -= b; w += b * 2; h += b * 2;
    for (const [d, k] of [[1, P.ink[1]], [0, col]]) for (const [X, Y, sx, sy] of [[x, y, 1, 1], [x + w - 1, y, -1, 1], [x, y + h - 1, 1, -1], [x + w - 1, y + h - 1, -1, -1]]) { const n = 5; S.rect(c, sx > 0 ? X : X - n + 1, Y + d * sy, n, 1, k); S.rect(c, X + d * sx, sy > 0 ? Y : Y - n + 1, 1, n, k); }
  }
  // the open satchel: leather, a title label, a wax seal to close with, and a strip along the bottom for hints
  frame(title, w, h, o = {}) {
    const c = this.ctx, W = this.W, H = this.H, slim = W < 330; w = Math.min(w, W - (slim ? 4 : 14)); h = Math.min(h, H - (slim ? 14 : 22)); const x = (W - w) >> 1, y = ((H - h) >> 1) + (slim ? 4 : 5);
    S.shadow(c, x, y, w, h); S.panel(c, 'leather', x, y, w, h, { brass: 1, seed: S.seedOf(title) % 20 + 1 });
    if (title) { const tw = Math.min(measure(title, 'display') + 26, w - 48), tx = x + ((w - tw) >> 1); S.shadow(c, tx, y - 10, tw, 21, 0.3); S.panel(c, 'label', tx, y - 10, tw, 22, { seed: 3 }); text(c, fit(title, tw - 14, { font: 'display' }), x + (w >> 1), y - 6, K.ink, { font: 'display', align: 'center' }); }
    if (o.close !== false) this.seal(x + w - 13, y - 8);
    const hint = !slim && !this.ui.touch && o.hints !== null; if (hint) this.hints(o.hints || [['E', 'Choose'], ['Esc', 'Close']], x + (w >> 1), y + h - 18);
    return { x: x + 9, y: y + 15, w: w - 18, h: h - 15 - (hint ? 22 : 9), slim, fx: x, fy: y, fw: w, fh: h };
  }
  seal(x, y) { x = Math.min(x, this.W - 18); const hot = this.area('close', x - 3, y - 3, 23, 23, { ok: () => { this.sfx('ui_back'); this.back ? this.back(true) : this.close(); }, skip: true }); S.img(this.ctx, S.SEAL_X(), x, y - (this.over === 'close' ? 1 : 0)); return hot; }
  hints(list, cx, y) { const c = this.ctx, pad = this.ui.pad, m = { E: 'A', Esc: 'B', Q: 'LB', F: 'RB', I: 'Y' }; const L = list.map(([k, t]) => [pad ? m[k] || k : k, t]); let w = -10; for (const [k, t] of L) w += Math.max(11, measure(k) + 6) + (t ? 4 + measure(t) + 10 : 2); let x = cx - (w >> 1); for (const [k, t] of L) { x += S.keycap(c, k, x, y - 2, text, measure) + (t ? 4 : 2); if (t) x = text(c, t, x, y, K.onLeather, { shadow: P.ink[1] }) + 9; } }
  // cloth index tabs along the top edge of a sheet; names shorten to icons when there is no room
  tabs(list, cur, x, y, w, set) {
    const c = this.ctx, full = list.map((t) => measure(t.name) + 13), wide = full.reduce((a, b) => a + b + 2, 0) <= w, tw = wide ? full : list.map(() => Math.min(30, Math.floor((w - list.length) / list.length))); let X = x;
    list.forEach((t, i) => { const on = i === cur, h = on ? 18 : 15, ww = tw[i], yy = y + 18 - h, R = t.R || P.madder; this.area('tab:' + i, X, y, ww, 18, { ok: () => { if (i !== cur) { this.sfx('page'); set(i); } }, skip: true });
      const ink = on ? K.cream : mixTab(R, 5); S.img(c, S.cached('tab' + i + ww + on + h, () => { const p = new S.Px(ww, h); for (let b = 0; b < h; b++) for (let a = 0; a < ww; a++) { if (b === 0 && (a < 2 || a > ww - 3)) continue; if (b === 1 && (a < 1 || a > ww - 2)) continue; const e = Math.min(a, ww - 1 - a, b); p.set(a, b, e === 0 || (b === 1 && (a < 2 || a > ww - 3)) ? P.ink[1] : on ? (b === 1 || a === 1 ? R[4] || R[3] : a === ww - 2 ? R[1] : R[2]) : (b === 1 ? R[2] : R[1])); } if (on) for (let a = 3; a < ww - 3; a += 4) { p.set(a, h - 3, R[4] || R[3]); p.set(a + 1, h - 3, R[4] || R[3]); } return p; }), X, yy);
      if (wide) text(c, t.name, X + 7, yy + 4, on ? K.cream : ink); else S.img(c, S.icon(t.icon, on ? K.cream : ink, on ? K.cream : ink), X + ((ww - 12) >> 1), yy + 2); X += ww + 2; });
    return X;
  }
  // ---- acting on them
  find(id) { return this.areas.find((a) => a.id === id); }
  go(id, quiet) { if (id === this.focus) return; this.focus = id; const m = /^(.*):(\d+)$/.exec(id || ''); if (m && this.lists[m[1]]) this.reveal(m[1], +m[2]); const a = this.find(id); if (a && a.on) a.on(); if (!quiet) this.sfx('ui_move'); this.ui.dirty = true; }
  move(d) {
    const cur = this.find(this.focus), m = /^(.*):(\d+)$/.exec(this.focus || ''), L = m && this.lists[m[1]], [dx, dy] = DIR[d]; if (cur && cur.adj && dx) { cur.adj(dx); return; }
    if (L && dy) { let i = +m[2] + dy; while (L.head && i >= 0 && i < L.n && L.head(i)) i += dy; if (i < 0 && L.head) this.sc[m[1]] = 0; if (i >= 0 && i < L.n) { this.reveal(m[1], i); this.go(m[1] + ':' + i); return; } }
    if (cur && cur.pane && dy) { const v = this.views.find((q) => q.id === cur.id), t = this.sc[cur.id] || 0, n = Math.max(0, Math.min(v.max, t + dy * 22)); if (n !== t) { this.sc[cur.id] = n; return; } }
    if (cur && cur.nav && cur.nav[d] !== undefined) { const j = cur.nav[d]; if (j && this.find(j)) this.go(j); return; }
    const c = cur || { x: this.W / 2, y: 0, w: 0, h: 0, id: '' }, cx = c.x + c.w / 2, cy = c.y + c.h / 2; let best = null, bs = 1e9;
    for (const a of this.areas) { if (a.skip || a === cur || (L && dy && a.id.startsWith(m[1] + ':'))) continue; const ax = a.x + a.w / 2, ay = a.y + a.h / 2, along = dx ? (ax - cx) * dx : (ay - cy) * dy; const gap = dx ? (dx > 0 ? a.x - (c.x + c.w) : c.x - (a.x + a.w)) : dy > 0 ? a.y - (c.y + c.h) : c.y - (a.y + a.h); if (along <= 2 || gap < -3) continue; const lap = dx ? Math.min(a.y + a.h, c.y + c.h) - Math.max(a.y, c.y) : Math.min(a.x + a.w, c.x + c.w) - Math.max(a.x, c.x), off = dx ? Math.abs(ay - cy) : Math.abs(ax - cx), score = Math.max(0, gap) + (lap > 0 ? off * 0.2 : off * 2.2 + 12); if (score < bs) { bs = score; best = a; } }
    if (!best && L && dx) for (const a of this.areas) { if (a.skip || a.id.startsWith(m[1] + ':') || a.y < c.y) continue; const d = a.y * 4 + Math.abs(a.x - c.x); if (d < bs) { bs = d; best = a; } } // a list with nothing beside it: on to whatever comes after
    if (best) { const q = /^(.*):(\d+)$/.exec(best.id); if (q && this.lists[q[1]] && this.last && this.last[q[1]] !== undefined && this.find(q[1] + ':' + this.last[q[1]])) best = this.find(q[1] + ':' + this.last[q[1]]); if (m) (this.last ||= {})[m[1]] = +m[2]; this.go(best.id); }
  }
  act() { const a = this.find(this.focus); if (a && a.ok) { if (!a.mute) this.sfx('ui_ok'); a.ok(); } }
  input(a, down) {
    if (!down) return true; this.ui.dirty = true; this.ui.pointing = 'keys'; if (this.key && this.key(a)) return true;
    if (DIR[a]) this.move(a); else if (a === 'ok') this.act(); else if (a === 'back' || a === 'menu') { this.sfx('ui_back'); if (this.back) this.back(); else this.close(); } else if (['inv', 'map', 'journal'].includes(a)) this.ui.toggle(a);
    return true;
  }
  pointer(x, y, type, d = 0) {
    this.ui.dirty = true; const at = () => { for (let i = this.areas.length - 1; i >= 0; i--) if (inside(this.areas[i], x, y)) return this.areas[i]; return null; };
    if (type === 'wheel') { const v = this.views.find((q) => q.max && inside(q, x, y)); if (v) this.sc[v.id] = Math.max(0, Math.min(v.max, (this.sc[v.id] || 0) + Math.sign(d) * 24)); else if (this.wheel) this.wheel(Math.sign(d), x, y); return true; }
    const a = at(); if (type === 'down') { this.press = { a, x, y, was: a && this.focus === a.id, view: this.views.find((q) => q.max && inside(q, x, y)), t0: null }; if (a && !a.skip) this.go(a.id, true); if (a && a.drag) a.drag(x, y, 'down'); return true; }
    const p = this.press;
    if (type === 'move') { this.over = a ? a.id : null; if (!p) { if (a && !a.skip && a.id !== this.focus) { this.go(a.id, true); } return true; } if (p.a && p.a.drag) { p.a.drag(x, y, 'move'); return true; } if (!p.moved && Math.abs(x - p.x) + Math.abs(y - p.y) > 5) p.moved = true; if (p.moved && p.view) { this.sc[p.view.id] = Math.max(0, Math.min(p.view.max, (this.sc[p.view.id] || 0) - (y - (p.ly ?? p.y)))); } p.ly = y; return true; }
    if (type === 'up') { this.press = null; if (!p) return true; if (p.a && p.a.drag) { p.a.drag(x, y, 'up'); return true; } if (p.moved && p.view) return true; if (p.a && a && a.id === p.a.id) { if (a.sel && !p.was) { this.sfx('ui_move'); return true; } if (a.ok) { if (!a.mute && a.id !== 'close') this.sfx('ui_ok'); a.ok(); } } else if (!p.a && !a && this.outside) this.outside(); }
    return true;
  }
}
const mixTab = (R, i) => S.mix(R[Math.min(i, R.length - 1)], P.plaster[4], 0.3);
export { text, measure, wrap, fit, S, K, P };
