// What is on screen while you are walking: as little as possible. Everything here fades out when it has nothing to say.
import { text, measure, wrap, fit, even } from './font.js';
import * as S from './skin.js';
import { itemIcon, rarityFrame } from '../art/items.js';
import { ITEMS } from '../data/items.js';
import { season, seasonIx, dayOfSeason, day } from '../game/state.js';
const { K, P, Px, C, mix, INK, ascii } = S;
export const clock = (h) => { const m = Math.floor((h % 1) * 60 / 10) * 10, H = Math.floor(h), k = H % 12 || 12; return `${k}:${String(m).padStart(2, '0')} ${H < 12 ? 'am' : 'pm'}`; };
export const icon16 = (id) => S.canvasOf(itemIcon(id));
export function slot(ctx, x, y, id, n = 1, o = {}) { // one pocket, 18x18, with whatever is in it
  const it = id && ITEMS[id]; S.img(ctx, rarityFrame(it ? it.tier || 0 : 0), x, y); if (it) S.img(ctx, itemIcon(id), x + 1, y + 1); if (o.ghost && !it) S.img(ctx, o.ghost, x + 3, y + 3);
  if (n > 1) { const t = String(n), w = measure(t); text(ctx, t, x + 18 - w, y + 11, K.cream, { outline: INK }); } if (o.worn) { S.img(ctx, WORN(), x + 12, y - 1); }
}
const WORN = () => S.sprite('worn', () => ascii(`
.ooooo.
o35332o
o3o3o2o
o33o32o
o3o3o2o
o22211o
.ooooo.`, { o: P.madder[0], 5: P.madder[5], 3: P.madder[3], 2: P.madder[2], 1: P.madder[1] }));
const HEART = () => S.sprite('heart', () => ascii(`
.oo.oo.
o44o33o
o43333o
o33332o
.o332o.
..o2o..
...o...`, { o: P.madder[0], 4: P.madder[5], 3: P.madder[3], 2: P.madder[2] }));
const LEG = () => S.sprite('leg', () => ascii(`
.oooo..
.o43o..
.o43o..
.o43oo.
.o4333o
.o3332o
.oooooo`, { o: P.bark[0], 4: P.weld[4], 3: P.weld[3], 2: P.weld[2] }));
function bar(ctx, x, y, w, v, R, blink) { // ink trough with a hand-coloured fill
  S.rect(ctx, x + 1, y, w - 2, 7, INK); S.rect(ctx, x, y + 1, w, 5, INK); S.rect(ctx, x + 1, y + 1, w - 2, 5, P.umber[0]); const f = Math.round((w - 2) * Math.max(0, Math.min(1, v))); if (f < 1) return;
  S.rect(ctx, x + 1, y + 1, f, 5, blink ? R[4] : R[3]); S.rect(ctx, x + 1, y + 1, f, 1, R[Math.min(R.length - 1, 5)]); S.rect(ctx, x + 1, y + 5, f, 1, R[2]); S.rect(ctx, x + f, y + 2, 1, 3, R[2]); for (let i = 12; i < f - 2; i += 12) S.rect(ctx, x + i, y + 4, 1, 2, R[1]);
}
// ---------------------------------------------------------------- the watch
const RIM = () => S.sprite('rim', () => { const p = new Px(33, 36), B = [P.bronze[2], P.weld[1], P.weld[2], P.gold2[3], P.gold2[4], P.gold2[5]]; p.rect(14, 0, 5, 2, B[2]); p.rect(15, 0, 2, 1, B[4]); p.rect(15, 2, 3, 2, B[1]);
  for (let y = 0; y < 33; y++) for (let x = 0; x < 33; x++) { const d = Math.hypot(x - 16, y - 16), u = (x - 16 + y - 16) / 32; if (d > 15.4 || d < 11.6) continue; const v = d > 14.4 ? (u < 0 ? 4 : 1) : d > 12.8 ? (u < -0.35 ? 5 : u < 0.1 ? 3 : 2) : (u < 0 ? 1 : 3); p.set(x, y + 3, B[v]); }
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; p.set(Math.round(16 + Math.cos(a) * 13.5), Math.round(19 + Math.sin(a) * 13.5), B[0]); } p.outline(INK, 0.9); return p; });
const SKY = [[0, P.woad[0], P.woad[1]], [4.6, P.woad[1], P.plum[2]], [5.8, P.woad[3], P.russet[5]], [7.5, P.ice[2], P.ice[4]], [12, P.ice[1], P.ice[3]], [17, P.ice[1], P.wheat[5]], [19, P.woad[2], P.russet[4]], [20.4, P.woad[1], P.plum[3]], [21.6, P.woad[0], P.woad[1]], [24, P.woad[0], P.woad[1]]];
const LANDS = [[P.grass[4], P.grass[2]], [P.grass[5], P.grass[3]], [P.gold[4], P.gold[2]], [P.snow[4], P.snow[2]]];
const SPRIG = [`
..5.....
.545.55.
..5.5445
.2..o55.
..22o...
....oo..`, `
...55...
..5445..
5542455.
.54455..
..o55...
.oo.....`, `
...5....
.5.4.5..
54444445
.544445.
5444444.
...o5...
...o....`, `
.55..55.
54455445
.544445.
..5rr5..
...rr...
........`];
const sprig = (i) => S.sprite('sprig' + i, () => { const R = [P.blossom, P.lime, P.russet, P.deep][i], p = ascii(SPRIG[i], { 5: R[5], 4: R[4], 2: P.lime[3], o: P.bark[2], r: P.madder[3] }).pad(1, 1); return p.outline(INK, 0.85); });
function face(h, six, w) { // painted fresh for each tenth of an hour, then kept
  const p = new Px(25, 25), wet = w === 'rain' || w === 'storm', dull = wet || w === 'overcast' || w === 'fog' || w === 'snow'; let k = 0; while (k < SKY.length - 2 && SKY[k + 1][0] <= h) k++; const a = SKY[k], b = SKY[k + 1], t = (h - a[0]) / (b[0] - a[0]); let hi = mix(a[1], b[1], t), lo = mix(a[2], b[2], t); if (dull) { hi = mix(hi, P.slate[3], 0.55); lo = mix(lo, P.slate[5], 0.5); } const mid = mix(hi, lo, 0.5), L = LANDS[six], dark = h < 5.4 || h > 20.4;
  for (let y = 0; y < 25; y++) for (let x = 0; x < 25; x++) if (Math.hypot(x - 12, y - 12) < 12.4) p.set(x, y, y < 7 ? hi : y < 12 ? mid : lo);
  if (dark && !dull) for (const [x, y] of [[5, 6], [9, 3], [17, 5], [20, 9], [12, 8], [3, 11]]) p.on(x, y, P.wheat[5]);
  const sun = h > 5 && h < 20.6, q = sun ? (h - 5) / 15.6 : ((h + 24 - 20.6) % 24) / 8.4, ang = Math.PI * (1 - q), sx = Math.round(12 + Math.cos(ang) * 9), sy = Math.round(15 - Math.sin(ang) * 11);
  p.ellipse(sx, sy, 2.4, 2.4, (x, y) => (p.get(x, y) ? (sun ? P.gold2[4] : P.birchbark[4]) : 0)); if (sun) p.on(sx - 1, sy - 1, P.gold2[5]); else { p.on(sx + 1, sy, P.birchbark[3]); p.on(sx - 1, sy + 1, P.birchbark[3]); }
  for (let x = 0; x < 25; x++) { const g = Math.round(17 + Math.sin(x * 0.3 + 1) * 1.6); for (let y = g; y < 25; y++) p.on(x, y, dark ? mix(L[1], P.woad[0], 0.5) : y === g ? L[0] : L[1]); }
  const c = P.ink[2]; p.rect(7, 13, 2, 5, c); p.set(7, 12, c); p.set(8, 12, c); p.set(7, 11, c); p.rect(9, 15, 5, 3, c); p.set(12, 16, P.glow[3]); p.set(8, 14, dark ? P.glow[3] : P.slate[4]); // St Tolleth's, or somebody's
  if (dull && w !== 'fog') { const A = wet ? P.slate[3] : P.slate[5], B = wet ? P.slate[2] : P.slate[4]; for (const [x, y, l] of [[4, 6, 8], [6, 4, 5], [12, 8, 9], [14, 6, 5]]) { p.line(x, y, x + l, y, A); p.line(x, y + 1, x + l, y + 1, A); p.line(x + 1, y + 2, x + l, y + 2, B); } }
  if (wet) for (const [x, y] of [[6, 11], [10, 13], [15, 12], [19, 14], [12, 17], [17, 18], [5, 16], [21, 18]]) { p.on(x, y, P.water[6]); p.on(x - 1, y + 1, P.water[5]); } if (w === 'storm') for (const [x, y] of [[16, 10], [15, 11], [14, 12], [15, 12], [16, 12], [15, 13], [14, 14], [13, 15]]) p.on(x, y, P.glow[4]);
  if (w === 'snow') for (const [x, y] of [[6, 11], [10, 14], [15, 12], [19, 15], [12, 18], [17, 19], [5, 17], [8, 8]]) p.on(x, y, P.snow[5]); if (w === 'fog') for (const y of [9, 12, 15, 18]) for (let x = (y % 2) * 3; x < 25; x++) if ((x + y * 3) % 11 < 8) p.on(x, y, P.slate[6]);
  return p;
}
export function drawClock(ctx, W, g) {
  const s = g.s, h = safe(() => g.hour(), (s.t / 60) % 24), w = safe(() => g.weatherNow().kind, 'clear'), six = seasonIx(s), x = W - 37, y = 2, t = clock(h), tw = measure('12:00 pm') + 16;
  S.panel(ctx, 'label', x - tw + 6, y + 10, tw + 4, 17, { seed: 7 }); text(ctx, t, x - 3, y + 15, K.ink, { align: 'right' });
  S.img(ctx, S.cached('face' + Math.floor(h * 5) + six + w, () => face(Math.floor(h * 5) / 5, six, w)), x + 4, y + 7); S.img(ctx, RIM(), x, y); S.img(ctx, sprig(six), x - 3, y + 26);
}
export const safe = (f, d) => { try { const v = f(); return v === undefined || v === null ? d : v; } catch { return d; } };

// ---------------------------------------------------------------- HUD
const lasts = (q) => 4.2 + q.t.length * 0.034; // a slip stays about as long as it takes to read twice, less if it is short
export class Hud {
  constructor(ui) { this.ui = ui; this.g = ui.game; this.va = 0; this.vt = 0; this.coins = null; this.coinT = 0; this.coinD = 0; this.pr = null; this.prT = 0; this.toasts = []; this.cards = []; this.touches = new Map(); this.stick = null; this.low = 0; }
  sig() { const p = this.g.s.p; return [p.hp | 0, p.st | 0, p.hpMax, p.coins, p.hot.join(), p.hot.map((id) => (id ? this.countOf(id) : 0)).join(), Math.floor(safe(() => this.g.hour(), 0) * 6), safe(() => this.g.weatherNow().kind, ''), this.pr, (p.buffs || []).length, this.ui.touch, (this.g.danger || 0) > 0.12].join('|'); }
  countOf(id) { let n = 0; for (const e of this.g.s.p.inv) if (e.id === id) n += e.n; return n; }
  busy() { const p = this.g.s.p, hurt = p.hp < p.hpMax || p.st < p.stMax || (this.g.danger || 0) > 0.12; return this.toasts.length || this.cards.length || this.coinT > 0 || this.prT < 0.2 || (this.va > 0 && this.va < 1) || (hurt && this.va < 1) || (!hurt && this.va > 0) || this.stick || p.hp < p.hpMax * 0.3 || (p.buffs || []).length; }
  toast(t, o = {}) { const last = this.toasts.find((q) => q.t === t && q.icon === o.icon && q.age < 2.6); if (last) { last.n++; last.age = Math.min(last.age, 0.3); return; } this.toasts.push({ t: String(t), n: 1, icon: o.icon, kind: o.kind || (o.icon ? 'item' : 'note'), age: 0, y: null }); if (this.toasts.length > 7) this.toasts.shift(); }
  stamp(title, sub, big) { if (this.cards.some((c) => c.title === title)) return; this.cards.push({ title, sub, big, t: 0 }); if (this.cards.length > 3) this.cards.splice(1, 1); }
  prompt(t) { t = t ? String(t).replace(/^E {1,3}/, '') : null; if (t === this.pr) return; if (!this.pr || !t) this.prT = 0; this.pr = t; }
  draw(ctx, W, H, dt, quiet) {
    if (!quiet) { this.vitals(ctx, dt); drawClock(ctx, W, this.g); this.purse(ctx, W, dt); this.pockets(ctx, W, H); if (this.ui.touch) this.pads(ctx, W, H); this.label(ctx, W, H, dt); }
    this.slips(ctx, W, H, dt); if (!quiet) this.card(ctx, W, H, dt);
  }
  vitals(ctx, dt) {
    const p = this.g.s.p, need = p.hp < p.hpMax - 0.5 || p.st < p.stMax - 0.5 || (this.g.danger || 0) > 0.12; this.vt = need ? 1.6 : this.vt - dt; this.va = Math.max(0, Math.min(1, this.va + (this.vt > 0 ? dt * 7 : -dt * 1.6))); this.low += dt; let x = 5, y = 5;
    if (this.va > 0) { ctx.globalAlpha = Math.ceil(this.va * 5) / 5; const lo = p.hp < p.hpMax * 0.3 && !this.ui.calm && this.low % 0.8 < 0.4, w = Math.round(Math.min(110, 6 + p.hpMax * 0.5)), v = Math.round(Math.min(96, 4 + p.stMax * 0.42)); S.img(ctx, HEART(), x, y); bar(ctx, x + 9, y, w, p.hp / p.hpMax, P.madder, lo); S.img(ctx, LEG(), x, y + 10); bar(ctx, x + 9, y + 10, v, p.st / p.stMax, P.weld, false); ctx.globalAlpha = 1; y += 21; }
    for (const b of (p.buffs || []).slice(0, 6)) { const id = b.id || b.item; if (!id || !ITEMS[id]) continue; S.img(ctx, itemIcon(id), x, y); const left = b.t ?? b.secs ?? b.left, max = b.max ?? b.dur ?? ITEMS[id].secs; if (left && max) { S.rect(ctx, x + 1, y + 16, 14, 2, INK); S.rect(ctx, x + 1, y + 16, Math.max(1, Math.round(14 * Math.min(1, left / max))), 1, P.weld[4]); } x += 18; }
  }
  purse(ctx, W, dt) {
    const c = this.g.s.p.coins; if (this.coins === null) this.coins = c; if (c !== this.coins) { this.coinD = (this.coinT > 0 ? this.coinD : 0) + c - this.coins; this.coins = c; this.coinT = 3; } if (this.coinT <= 0) return; this.coinT -= dt;
    const d = (this.coinD > 0 ? '+' : '') + this.coinD, n = String(c), w = measure(n) + measure(d) + 26, x = W - w - (this.ui.touch ? 30 : 4), y = 42 + (this.coinT < 0.2 ? -2 : 0); ctx.globalAlpha = Math.min(1, this.coinT / 0.3); S.panel(ctx, 'label', x, y, w, 16, { seed: 4 }); S.img(ctx, S.PENNY(), x + 5, y + 4); text(ctx, n, x + 16, y + 5, K.ink); text(ctx, d, x + 20 + measure(n), y + 5, this.coinD > 0 ? K.green : K.red); ctx.globalAlpha = 1;
  }
  pocketBox(W, H) { const w = 4 * 20 + 8; return { x: this.ui.touch ? (W - w) >> 1 : 5, y: H - 29, w, h: 25 }; }
  pockets(ctx, W, H) {
    const hot = this.g.s.p.hot; if (!hot.some(Boolean)) return; const b = this.pocketBox(W, H); S.panel(ctx, 'leather', b.x, b.y, b.w, b.h, { stitch: false, seed: 5, round: 2 }); for (let i = 0; i < 4; i++) { const x = b.x + 5 + i * 20, y = b.y + 4, n = hot[i] ? this.countOf(hot[i]) : 0; if (hot[i] && !n) ctx.globalAlpha = 0.45; slot(ctx, x, y, hot[i], n); ctx.globalAlpha = 1; if (!this.ui.touch) text(ctx, String(i + 1), x + 1, y - 3, K.thread, { outline: INK }); }
  }
  label(ctx, W, H, dt) {
    this.prT += dt; if (!this.pr) return; const up = Math.min(1, this.prT / 0.12), slim = W < 330, key = this.ui.touch ? null : this.ui.pad ? 'A' : 'E', L = wrap(this.pr, Math.min(240, W - 60)), tw = Math.max(...L.map((l) => measure(l))), kw = key ? 15 : 14, w = tw + kw + 20, h = 9 + L.length * 11, x = (W - w) >> 1, y = H - (slim || this.ui.touch ? 118 : 52) - (h - 20) + Math.round((1 - up) * 4);
    S.shadow(ctx, x, y, w, h, 0.35); S.panel(ctx, 'label', x, y, w, h, { seed: 2 }); const yy = y + ((h - 12) >> 1); if (key) S.keycap(ctx, key, x + 7, yy, text, measure); else S.img(ctx, S.icon('use', K.soft), x + 6, yy); L.forEach((l, i) => text(ctx, l, x + 7 + kw, y + 6 + i * 11, K.ink));
  }
  slips(ctx, W, H, dt) { // toasts: little receipts, newest at the bottom
    const left = this.ui.touch; let y = left ? 30 : 62; this.toasts = this.toasts.filter((q) => (q.age += dt) < lasts(q));
    const slip = (q) => { if (q.L && q.of === W + '.' + q.n) return q.L; const t = q.t + (q.n > 1 ? ` (x${q.n})` : ''), room = W - (left && W < 330 ? 120 : 90); let L; for (const w of [150, 190, 230]) { L = wrap(t, Math.min(w, room)); if (L.length <= 4) break; } q.of = W + '.' + q.n; return (q.L = L); };
    const show = []; let tall = 0; for (const q of this.toasts.slice(-5).reverse()) { tall += Math.max(20, slip(q).length * 11 + 8) + 3; if (show.length && tall > H * 0.56) break; show.unshift(q); }
    for (const q of show) {
      const ic = q.icon && ITEMS[q.icon], glyph = { quest: 'matters', skill: 'skills', bad: 'rumours', note: 'log' }[q.kind], L = slip(q), tw = Math.max(...L.map((l) => measure(l))), w = tw + (ic || glyph ? 30 : 16), h = Math.max(20, L.length * 11 + 8), life = lasts(q), a = Math.min(1, q.age / 0.16), z = Math.min(1, (life - q.age) / 0.3); if (q.y === null) q.y = y; q.y += Math.sign(y - q.y) * Math.min(Math.abs(y - q.y), dt * 120);
      const off = Math.round((1 - a) ** 2 * (w + 8)) + Math.round((1 - z) ** 2 * (w + 8)), x = left ? 4 - off : W - w - 4 + off, yy = Math.round(q.y), bad = q.kind === 'bad', col = bad ? K.cream : K.ink; S.shadow(ctx, x, yy, w, h, 0.3); S.panel(ctx, 'paper', x, yy, w, h, { seed: S.seedOf(q.t) % 7 + 1, tone: bad ? 'red' : 'fresh', fox: 0, round: 1 });
      if (ic) S.img(ctx, itemIcon(q.icon), x + 4, yy + ((h - 16) >> 1)); else if (glyph) S.img(ctx, S.icon(glyph, bad ? K.cream : q.kind === 'quest' ? K.red : q.kind === 'skill' ? K.gold : K.soft), x + 6, yy + ((h - 12) >> 1)); L.forEach((l, i) => text(ctx, l, x + (ic || glyph ? 22 : 7), yy + ((h - L.length * 11) >> 1) + 2 + i * 11, col)); y += h + 3;
    }
  }
  card(ctx, W, H, dt) { // a place name, franked
    const c = this.cards[0]; if (!c) return; const was = c.t; c.t += dt; const hold = c.big ? 4.4 : 3, F = { font: 'display', track: c.big ? 2 : 0 }, edge = this.ui.touch && W < 330 ? 28 : 0, room = W - 34 - edge, name = measure(c.title, F) > room - (c.big ? 40 : 30) ? wrap(c.title, room - 40, F) : [c.title], sub = c.sub ? even(c.sub, Math.min(room - (edge ? 62 : 30), 250)) : [];
    if (c.t > hold + 0.5) { this.cards.shift(); return; } if (was === 0) this.ui.sfx('ui_open'); if (was < 0.44 && c.t >= 0.44) this.ui.sfx('hit_wood', { pitch: 0.65, vol: 0.5 });
    const tw = Math.max(...name.map((l) => measure(l, F)), ...sub.map((l) => measure(l)), 40), pad = c.big ? 24 : 16, w = Math.min(W - 8 - edge, tw + pad * 2 + (c.big ? 30 : 20)), h = name.length * 16 + sub.length * 11 + (c.big ? 24 : 14), inn = Math.min(1, c.t / 0.2), y0 = Math.round(H * (c.big ? 0.15 : 0.12)), shake = c.t > 0.44 && c.t < 0.52 && !this.ui.calm ? 1 : 0, x = ((W - edge - w) >> 1) + shake, y = Math.max(W < 330 ? 44 : 12, y0) - Math.round((1 - inn) ** 2 * (y0 + h)) + shake;
    ctx.globalAlpha = Math.max(0, Math.min(1, Math.ceil((hold + 0.5 - c.t) / 0.5 * 5) / 5)); S.shadow(ctx, x, y, w, h, 0.35); S.panel(ctx, 'paper', x, y, w, h, { seed: S.seedOf(c.title), fox: 1 }); if (c.big) { const n = Math.floor((w - 8) / 8); for (let i = 0; i < n; i++) { S.rect(ctx, x + 5 + i * 8, y + 3, 4, 2, i % 2 ? K.blue : K.wax); S.rect(ctx, x + 5 + i * 8, y + h - 5, 4, 2, i % 2 ? K.blue : K.wax); } }
    let yy = y + (c.big ? 11 : 6); const cx = x + (w >> 1) - 8; for (const l of name) { text(ctx, l, cx, yy, K.ink, { ...F, align: 'center' }); yy += 16; } for (const l of sub) { text(ctx, l, cx, yy + 1, K.soft, { align: 'center' }); yy += 11; }
    if (c.t > 0.38) { const land = c.t >= 0.44, m = S.PMARK(P.madder[3], c.big ? { r: 14, bars: 24, seed: S.seedOf(c.title) } : { r: 9, bars: 12, seed: S.seedOf(c.title) }), mx = x + w - m.w + (c.big ? 4 : 4), my = y + h - m.h + 6 - (land ? 0 : 7); const al = ctx.globalAlpha; ctx.globalAlpha = al * (land ? 0.82 : 0.45); S.img(ctx, m, mx, my); ctx.globalAlpha = al; if (land && c.t < 0.7) for (const [a, b] of [[-3, 4], [m.w - 6, -2], [8, m.h + 1], [m.w >> 1, -3]]) S.rect(ctx, mx + a, my + b, 1, 1, P.madder[3]); }
    ctx.globalAlpha = 1;
  }
  // ---------------------------------------------------------------- touch: a stick wherever the left thumb lands, brass buttons under the right
  btns(W, H) { return [{ a: 'use', x: W - 25, y: H - 64, r: 18, big: 1 }, { a: 'attack', x: W - 60, y: H - 42, r: 15 }, { a: 'dodge', x: W - 21, y: H - 23, r: 14 }, { a: 'menu', x: W - 15, y: 56, r: 11 }, { a: 'satchel', x: W - 15, y: 81, r: 11 }, { a: 'map', x: W - 15, y: 106, r: 11 }, { a: 'lantern', x: W - 15, y: 131, r: 11 }]; }
  pads(ctx, W, H) {
    const st = this.stick, bx = st ? st.x : 38, by = st ? st.y : H - 46; ctx.globalAlpha = st ? 0.85 : 0.5; S.img(ctx, ring(24), bx - 25, by - 25); S.img(ctx, knob(11, 0), bx - 12 + Math.round((st?.mx || 0) * 15), by - 12 + Math.round((st?.my || 0) * 15)); ctx.globalAlpha = 1; const held = new Set([...this.touches.values()].map((t) => t.a));
    for (const b of this.btns(W, H)) { const d = held.has(b.a); ctx.globalAlpha = d ? 1 : 0.86; S.img(ctx, knob(b.r, d ? 1 : 0), b.x - b.r - 1, b.y - b.r - 1 + (d ? 1 : 0)); S.img(ctx, S.icon(b.a, K.ink, P.madder[2]), b.x - 6, b.y - 6 + (d ? 1 : 0)); ctx.globalAlpha = 1; }
  }
  pointer(x, y, type, id, W, H) {
    const g = this.g, touch = this.ui.touch; if (type === 'wheel') return false;
    if (type === 'down') {
      const b = this.g.s.p.hot.some(Boolean) && this.pocketBox(W, H); if (b && x >= b.x && x < b.x + b.w && y >= b.y - 2) { const i = Math.floor((x - b.x - 4) / 20), it = g.s.p.hot[Math.max(0, Math.min(3, i))], k = it ? g.s.p.inv.findIndex((e) => e.id === it) : -1; if (k >= 0) g.act('use', { i: k }); this.touches.set(id, { a: 'pocket', quiet: 1 }); return true; }
      if (!touch) return false; for (const q of this.btns(W, H)) if (Math.hypot(x - q.x, y - q.y) < q.r + 4) { this.touches.set(id, { a: q.a }); this.ui.dirty = true; g.press?.(q.a, true); return true; }
      if (x < W * 0.55 && y > 60 && !this.stick) { this.stick = { id, x: Math.max(26, x), y: Math.min(H - 26, y), mx: 0, my: 0 }; this.touches.set(id, { a: 'stick', quiet: 1 }); return true; } return false;
    }
    const t = this.touches.get(id); if (!t) return false;
    if (type === 'move') { const st = this.stick; if (t.a === 'stick' && st) { let mx = (x - st.x) / 20, my = (y - st.y) / 20; const l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l; } if (l < 0.2) mx = my = 0; st.mx = mx; st.my = my; g.touch?.({ mx, my }); } return true; }
    this.touches.delete(id); this.ui.dirty = true; if (t.a === 'stick') { this.stick = null; g.touch?.({ mx: 0, my: 0 }); } else if (!t.quiet) g.press?.(t.a, false); return true;
  }
  letGo() { for (const [, t] of this.touches) if (!t.quiet) this.g.press?.(t.a, false); this.touches.clear(); if (this.stick) { this.stick = null; this.g.touch?.({ mx: 0, my: 0 }); } }
}
const ring = (r) => S.sprite('ring' + r, () => { const n = r * 2 + 3, p = new Px(n, n), c = r + 1; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const d = Math.hypot(x - c, y - c), u = (x - c + y - c) / r; if (d <= r + 0.4 && d > r - 3) p.set(x, y, d > r - 0.6 || d < r - 2.2 ? INK : u < 0 ? P.gold2[3] : P.weld[1]); else if (d < r - 8 && d > r - 9.2 && (x + y) % 3) p.set(x, y, P.plaster[4]); } return p; });
const knob = (r, down) => S.sprite('knob' + r + down, () => { const n = r * 2 + 3, p = new Px(n, n), c = r + 1, T = [P.plaster[3], P.plaster[4], P.plaster[5], P.plaster[6]]; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const d = Math.hypot(x - c, y - c), u = (x - c + y - c) / r; if (d > r + 0.4) continue; p.set(x, y, d > r - 0.7 ? INK : d > r - 2.8 ? (u < -0.4 ? P.gold2[4] : u < 0.5 ? P.weld[2] : P.weld[1]) : d > r - 3.8 ? P.weld[0] : down ? T[0] : u < -0.5 ? T[3] : u < 0.7 ? T[2] : T[1]); } return p; });
export { season, dayOfSeason, day };
