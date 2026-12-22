// The title, and everything about the game rather than in it: pausing, settings, pigeonholes for saves, resting.
import { Win, text, measure, wrap, fit, S, K, P } from './core.js';
import { clock, safe } from './hud.js';
import { logo, drawLogo } from './logo.js';
import { store, serialise, deserialise } from '../game/state.js';
const { Px, INK, mix } = S;
const LAST = 'lowbell.last';
const lastSlot = () => { try { const v = localStorage.getItem(LAST); return v === null ? null : +v; } catch { return null; } }, keep = (i) => { try { localStorage.setItem(LAST, i); } catch { /* private window */ } };
const hrs = (s) => { const m = Math.floor((s || 0) / 60), h = Math.floor(m / 60); return h ? `${h}h ${m % 60}m` : `${m}m`; };
export const infoOf = (i) => safe(() => store.info(i), null), SLOTS = [0, 1, 2];

// ---------------------------------------------------------------- a plain question
export class Ask extends Win {
  constructor(ui, d) { super(ui, d); this.kind = 'ask'; this.dim = 0.4; }
  draw(ctx, W, H) {
    const w = Math.min(230, W - 16), L = wrap(this.d.text || '', w - 34), T = wrap(this.d.title || 'Sure?', w - 34, { font: 'display' }), h = 50 + T.length * 16 + L.length * 11, x = (W - w) >> 1, y = (H - h) >> 1; S.shadow(ctx, x, y, w, h); S.panel(ctx, 'paper', x, y, w, h, { seed: 17, ear: 1 }); T.forEach((l, i) => text(ctx, l, x + 17, y + 12 + i * 16, K.ink, { font: 'display' })); L.forEach((l, i) => text(ctx, l, x + 17, y + 15 + T.length * 16 + i * 11, K.soft)); const bw = (w - 40) >> 1;
    this.btn('no', this.d.no || 'No', x + 17, y + h - 28, bw, { ok: () => this.close(false), first: this.d.first !== 'yes' }); this.btn('yes', this.d.yes || 'Yes', x + 23 + bw, y + h - 28, bw, { ok: () => this.close(true), first: this.d.first === 'yes' });
  }
  back() { this.close(false); } key(a) { return ['inv', 'map', 'journal', 'tabL', 'tabR'].includes(a); }
}

// ---------------------------------------------------------------- pause
export class Pause extends Win {
  constructor(ui, d) { super(ui, d); this.kind = 'pause'; }
  draw(ctx, W, H) {
    const s = this.s, rows = [['Resume', () => this.close(), 'use'], ['Settings', () => this.ui.open('settings'), 'gear'], ['Save', () => this.ui.open('slots', { mode: 'save' }), 'lock'], ['Load', () => this.ui.open('slots', { mode: 'load' }), 'letters'], ['Save to a file', () => this.out(), 'log'], ['Load from a file', () => this.in(), 'matters'], ['Quit to the title', () => this.quit(), 'wait']];
    const slim = W < 330, w = slim ? 190 : 330, r = this.frame('A breather', w, slim ? 270 : 188, { hints: [['E', 'Choose'], ['Esc', 'Back to it']] }), bw = slim ? r.w : 148, g = Math.min(20, Math.floor((slim ? 142 : r.h - 2) / rows.length)); let y = r.y + 6; rows.forEach(([t, f, ic], i) => { this.btn('p:' + i, t, r.x, y, bw, { ok: f, icon: ic, hand: !slim }); y += g; });
    const px = slim ? r.x : r.x + bw + 8, py = slim ? y + 4 : r.y + 6, pw = slim ? r.w : r.w - bw - 8, ph = slim ? r.y + r.h - py : g * rows.length - 3; S.panel(ctx, 'paper', px, py, pw, ph, { seed: 23, ear: 1, tone: 'old' }); if (!s) return; const tx = px + 11, done = Object.values(s.letters).filter((v) => v === 'done').length; text(ctx, `Day ${Math.floor(s.t / 1440) + 1}`, tx, py + 9, K.ink, { font: 'display' }); text(ctx, clock((s.t / 60) % 24), px + pw - 12, py + 13, K.soft, { align: 'right' }); S.ruleLine(ctx, tx, py + 27, pw - 22);
    const L = [['Letters', `${done} of 7`], ['Places', Object.keys(s.found || {}).length], ['Lands', Object.keys(s.regions || {}).length], ['Pennies', s.p.coins], ['On the road', hrs(s.played)]]; L.slice(0, Math.floor((ph - 32) / 12)).forEach(([a, b], i) => { text(ctx, a, tx, py + 33 + i * 12, K.soft); text(ctx, String(b), px + pw - 12, py + 33 + i * 12, K.ink, { align: 'right' }); });
    if (!slim && ph > 118) { const where = safe(() => this.g.regionName(), ''); if (where) { ctx.globalAlpha = 0.7; S.img(ctx, S.PMARK(P.madder[3], { r: 10, bars: 16, seed: 4 }), px + pw - 52, py + ph - 27); ctx.globalAlpha = 1; text(ctx, fit(where, pw - 60), tx, py + ph - 17, K.red); } }
  }
  out() { try { const a = document.createElement('a'), u = URL.createObjectURL(new Blob([this.text()], { type: 'application/json' })); a.href = u; a.download = `lowbell-day-${Math.floor(this.s.t / 1440) + 1}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 4000); this.ui.toast('A copy of everything, folded small. It is in your downloads.', { kind: 'note' }); } catch { this.ui.toast('The copy would not come out.', { kind: 'bad' }); } }
  text() { const t = safe(() => this.g.act('export'), null); return typeof t === 'string' ? t : serialise(this.s); }
  in() {
    const f = document.createElement('input'); f.type = 'file'; f.accept = '.json,application/json'; f.onchange = async () => { const file = f.files && f.files[0]; if (!file) return; let s; try { s = deserialise(await file.text()); } catch { this.ui.toast('That is not a satchel. It may once have been.', { kind: 'bad' }); return; } const i = await this.ui.open('slots', { mode: 'into', title: 'Keep it where?' }); if (i === undefined || i === null || i.slot === undefined) return; if (!store.save(i.slot, s)) { this.ui.toast('The browser will not hold on to it.', { kind: 'bad' }); return; } keep(i.slot); this.ui.closeAll(); this.g.act('load', { slot: i.slot }); }; f.click();
  }
  async quit() { const y = await this.ui.ask({ title: 'Stop for now?', text: 'It keeps what you have done. The kettle is always on at the post office.', yes: 'Stop here', no: 'Not yet' }); if (y) { this.close(); this.g.act('quit'); } }
}

// ---------------------------------------------------------------- pigeonholes
export class Slots extends Win {
  constructor(ui, d) { super(ui, d); this.kind = 'slots'; this.solo = true; this.mode = d.mode || 'load'; this.dim = d.dim ?? 0.52; this.info = SLOTS.map(infoOf); }
  draw(ctx, W, H) {
    const slim = W < 330, title = this.d.title || { save: 'Save', load: 'Load', new: 'A new carrier', continue: 'Carry on', into: 'Keep it where?' }[this.mode], can = this.mode === 'load' || this.mode === 'continue', r = this.frame(title, slim ? 232 : 340, 196, { hints: [['E', { save: 'Save here', new: 'Start here', into: 'Keep here' }[this.mode] || 'Load'], ['F', 'Clear out'], ['Esc', 'Back']] }), h = Math.min(56, Math.floor((r.h - 6) / 3)); this.lists = {};
    SLOTS.forEach((i) => { const x = r.x, y = r.y + 6 + i * h, q = this.info[i], cw = r.w - (q ? 0 : 0), hot = this.area('s:' + i, x, y, cw, h - 4, { ok: () => this.pickSlot(i), sel: false, first: i === (this.d.at ?? lastSlot() ?? 0) });
      S.panel(ctx, 'wood', x, y, cw, h - 3, { seed: 5 + i, R: P.umber }); S.rect(ctx, x + 4, y + 4, cw - 8, h - 11, INK); const lift = hot ? 2 : 0; if (q) { const py = y + 5 - lift; S.panel(ctx, 'paper', x + 5, py, cw - 10, h - 12 + lift, { seed: 60 + i, tone: hot ? 'fresh' : 'old', fox: 1 }); const st = S.sprite('slotst' + i, () => S.stampFrame(20, 17, [P.madder, P.woad, P.mossc][i])); S.img(ctx, st, x + cw - 40, py + 5); S.img(ctx, S.BELLET(), x + cw - 33, py + 10); ctx.globalAlpha = 0.6; if (!slim) S.img(ctx, S.PMARK(P.umber[1], { r: 10, bars: 14, seed: i + 2 }), x + cw - 62, py + 7); ctx.globalAlpha = 1; text(ctx, `Day ${q.day}`, x + 14, py + 6, K.ink, { font: 'display' }); const ix = x + 14 + Math.max(58, measure(`Day ${q.day}`, 'display') + 12); text(ctx, `${q.letters} of 7 letters`, ix, py + 7, K.ink); text(ctx, `${q.found} place${q.found === 1 ? '' : 's'}, ${hrs(q.played)}`, ix, py + 19, K.soft); if (hot) S.rect(ctx, x + 14, py + 22, measure(`Day ${q.day}`, 'display'), 1, K.wax); }
      else { text(ctx, can ? 'Nothing here' : 'An empty pigeonhole', x + (cw >> 1), y + (h >> 1) - 6, hot ? K.thread : K.onLeatherDim, { align: 'center' }); }
      if (hot) this.edge(x - 1, y - 1, cw + 2, h - 1, P.gold2[4]); if (q && this.ui.touch) { this.area('x:' + i, x + cw - 20, y - 2, 20, 20, { ok: () => this.clear(i), skip: true }); S.img(ctx, S.SEAL_X(), x + cw - 16, y - 4); } });
  }
  key(a) { if (a === 'tabR') { this.clear(+String(this.focus).slice(2) || 0); return true; } return ['inv', 'map', 'journal', 'tabL'].includes(a); }
  async clear(i) { if (!this.info[i]) { this.sfx('error'); return; } if (await this.ui.ask({ title: 'Clear it out?', text: `Day ${this.info[i].day} goes in the stove, and there is no copy.`, yes: 'Into the stove', no: 'Leave it be' })) { store.drop(i); if (lastSlot() === i) safe(() => localStorage.removeItem(LAST)); this.info = SLOTS.map(infoOf); this.sfx('light_fire'); } }
  async pickSlot(i) {
    const m = this.mode, q = this.info[i]; if ((m === 'load' || m === 'continue') && !q) { this.sfx('error'); return; } if ((m === 'new' || m === 'into' || (m === 'save' && i !== lastSlot())) && q && !(await this.ui.ask({ title: 'Somebody is in it', text: `That one holds day ${q.day}. It would be written over.`, yes: 'Write over it', no: 'Leave it' }))) return;
    keep(i); if (m === 'save') { this.g.act('save', { slot: i }); this.close({ slot: i }); return; } if (m === 'load' && !this.d.pick) { this.ui.closeAll(); this.g.act('load', { slot: i }); return; } this.close({ slot: i });
  }
}

// ---------------------------------------------------------------- settings
const SET = [['master', 'Volume', 'vol'], ['music', 'Music', 'vol'], ['sfx', 'Sounds', 'vol'], ['amb', 'Weather and birds', 'vol'], ['zoom', 'Zoom', ['As it fits', '1x', '2x', '3x', '4x', '5x', '6x']], ['shake', 'Screen shake', ['Off', 'On']], ['textSpeed', 'Text speed', ['Slow', 'Steady', 'Quick', 'All at once']], ['flash', 'Flashing light', ['Reduced', 'As it comes']]];
const DEF = { master: 0.8, music: 0.55, sfx: 0.8, amb: 0.8, zoom: 0, shake: 1, textSpeed: 1, flash: 1 };
export class Settings extends Win {
  constructor(ui, d) { super(ui, d); this.kind = 'settings'; this.solo = true; this.page = 0; }
  get o() { return this.g.settings || (this.g.settings = {}); }
  val(k) { const v = this.o[k]; return v === undefined || v === null ? DEF[k] : v === true ? 1 : v === false ? 0 : v; }
  put(k, v) { if (this.val(k) === v) return; this.o[k] = k === 'shake' || k === 'flash' ? !!v : v; safe(() => this.g.applySettings(), 0); if (this.g.applySettings === undefined) safe(() => store.saveSettings(this.o), 0); this.sfx('ui_move'); }
  draw(ctx, W, H) {
    if (this.page) return this.controls(ctx, W, H); const slim = W < 330, rh = slim ? 27 : 21, r = this.frame('Settings', slim ? 226 : 350, SET.length * rh + 74, { hints: [['< >', 'Change'], ['Esc', 'Done']] }); S.panel(ctx, 'paper', r.x, r.y + 4, r.w, r.h - 6, { seed: 29, tone: 'fresh' });
    SET.forEach(([k, name, kind], i) => { const x = r.x + 10, y = r.y + 10 + i * rh, w = r.w - 20, v = this.val(k), vol = kind === 'vol', cx = slim ? x + 8 : x + 144, cw = slim ? w - 16 : w - 152, cy = slim ? y + 10 : y; const step = (d) => this.put(k, vol ? Math.max(0, Math.min(1, Math.round(v * 10 + d) / 10)) : (v + d + kind.length) % kind.length);
      const hot = this.area('o:' + i, x - 4, y, w + 8, rh - 2, vol ? { adj: step, drag: (px, py, ph) => { if (ph === 'down' && px < cx - 8 && !slim) return; this.put(k, Math.max(0, Math.min(1, Math.round((px - cx - 2) / (cw - 4) * 10) / 10))); } } : { adj: step, ok: () => step(1) }); if (hot) S.rect(ctx, x - 4, y - 1, w + 8, rh - 2, mix(P.plaster[4], P.madder[4], 0.25)); text(ctx, name, x, slim ? y + 1 : y + 6, hot ? K.red : K.ink);
      if (vol) { const yy = cy + 11; S.rect(ctx, cx, yy, cw, 3, P.weld[1]); S.rect(ctx, cx, yy, cw, 1, P.gold2[4]); for (let t = 0; t <= 10; t++) S.rect(ctx, cx + Math.round(t * (cw - 1) / 10), yy + 2, 1, t % 5 ? 2 : 4, P.umber[1]); S.img(ctx, S.BOB(), cx + Math.round(v * (cw - 1)) - 3, yy - 9 + (hot && this.t % 0.8 < 0.4 ? 1 : 0)); } else { const mid = cx + (cw >> 1); text(ctx, kind[Math.round(v)] ?? kind[0], mid, cy + 6, K.ink, { align: 'center' }); S.img(ctx, S.ARROW('left', hot ? K.wax : K.faint), cx, cy + 6); S.img(ctx, S.ARROW('right', hot ? K.wax : K.faint), cx + cw - 7, cy + 6); this.area('l' + i, cx - 6, cy, 24, 18, { ok: () => step(-1), skip: true }); this.area('r' + i, cx + cw - 18, cy, 24, 18, { ok: () => step(1), skip: true }); } });
    this.btn('keys', 'Which key does what', r.x + ((r.w - 130) >> 1), r.y + 11 + SET.length * rh, 130, { ok: () => { this.page = 1; this.focus = null; } });
  }
  controls(ctx, W, H) {
    const slim = W < 330, T = this.ui.touch ? [['Left thumb', 'Walk'], ['The hand', 'Use, read, speak'], ['The blade', 'Strike'], ['The boot', 'Roll'], ['The strap', 'Satchel'], ['The chart', 'Map'], ['The lamp', 'Lantern'], ['The loops', 'Quick pockets'], ['Two fingers', 'Draw the map nearer']] : [['W A S D', 'Stick', 'Walk'], ['Shift', 'LT', 'Run'], ['E', 'A', 'Use, read, speak'], ['J, click', 'X', 'Strike'], ['Space', 'B', 'Roll'], ['1 to 4', '', 'Quick pockets'], ['F', 'RB', 'Lantern'], ['Q', 'LB', 'Horn'], ['R', 'R3', 'Change tool'], ['I', 'Y', 'Satchel'], ['M', 'Back', 'Map'], ['L', 'L3', 'Journal'], ['Esc', 'Start', 'Stop a while']];
    const r = this.frame('Keys', slim ? 226 : 300, T.length * 13 + (this.ui.touch ? 46 : 70), { hints: [['Esc', 'Back']] }); S.panel(ctx, 'paper', r.x, r.y + 4, r.w, r.h - 6, { seed: 30, tone: 'old' }); const x = r.x + 12, two = T[0].length > 2; let y = r.y + 13; if (two) { text(ctx, 'Keys', x, y, K.red); text(ctx, 'Pad', x + 66, y, K.red); y += 13; } T.forEach((q) => { text(ctx, q[0], x, y, K.ink); if (two) text(ctx, q[1], x + 66, y, K.ink); text(ctx, q[q.length - 1], x + (two ? 106 : 74), y, K.soft); S.rect(ctx, x, y + 10, r.w - 24, 1, K.ghost); y += 13; }); this.area('none', r.x, r.y, 4, 4, { ok: () => { this.page = 0; } });
  }
  back(hard) { if (this.page && !hard) { this.page = 0; this.focus = 'keys'; return; } if (this.page) { this.page = 0; return; } this.close(); }
  key(a) { return ['inv', 'map', 'journal', 'tabL', 'tabR'].includes(a); }
}

// ---------------------------------------------------------------- resting: a watch with its back off
export class Wait extends Win {
  constructor(ui, d) { super(ui, d); this.kind = 'wait'; const h = this.now(); this.n = d.bed ? Math.max(1, Math.round((h < 6.5 ? 7 - h : 31 - h)) || 1) : 1; if (this.n > 24) this.n = 8; this.show = this.n; }
  now() { return safe(() => this.g.hour(), 8); }
  draw(ctx, W, H, dt) {
    const slim = W < 330, r = this.frame(this.d.title || 'Wait a while', slim ? 200 : 292, slim ? 262 : 166, { hints: [['< >', 'Hours'], ['E', this.d.bed ? 'Sleep' : 'Wait'], ['Esc', 'Never mind']] }), h0 = this.now(), cx = slim ? r.x + (r.w >> 1) : r.x + 62, cy = r.y + 64; this.show += (this.n - this.show) * Math.min(1, dt * 12); if (Math.abs(this.show - this.n) > 0.01) this.ui.dirty = true; const h1 = h0 + this.show;
    S.img(ctx, DIAL(), cx - 58, cy - 58); for (let q = 0.4; q < this.show; q += 0.2) { const a = ((h0 + q) % 12) / 12 * 6.2832 - 1.5708, R = 41 - Math.floor(q / 12) * 4; S.rect(ctx, Math.round(cx + Math.cos(a) * R), Math.round(cy + Math.sin(a) * R), 2, 2, ((h0 + q) % 24 < 5.5 || (h0 + q) % 24 > 20.5) ? K.blue : K.wax); }
    const hand = (v, R, c, t) => { const a = v * 6.2832 - 1.5708; for (let k = -5; k < R; k++) S.rect(ctx, Math.round(cx + Math.cos(a) * k - t / 2), Math.round(cy + Math.sin(a) * k - t / 2), t, t, c); }; hand((h0 % 12) / 12, 22, P.umber[4], 2); hand((h1 % 12) / 12, 26, INK, 3); hand(h1 % 1, 36, INK, 1); S.rect(ctx, cx - 2, cy - 2, 5, 5, P.gold2[3]); S.rect(ctx, cx - 1, cy - 1, 2, 2, P.gold2[5]);
    this.area('dial', cx - 54, cy - 54, 108, 108, { nav: { down: 't:0', up: 'go' }, adj: (d) => this.set(this.n + d), ok: () => this.go2(), first: true, drag: (x, y, ph) => { if (ph === 'up') return; const a = (Math.atan2(y - cy, x - cx) + 1.5708 + 6.2832) % 6.2832 / 6.2832 * 12; let n = Math.round((a - h0 % 12 + 24) % 12) || 12; if (Math.abs(n + 12 - this.n) < Math.abs(n - this.n)) n += 12; this.set(n); } });
    const px = slim ? r.x : r.x + 128, py = slim ? cy + 62 : r.y + 6, pw = slim ? r.w : r.w - 128, ph = r.y + r.h - py; S.panel(ctx, 'paper', px, py, pw, ph, { seed: 33 }); const nxt = (h0 + this.n) >= 24; text(ctx, `${this.n} hour${this.n === 1 ? '' : 's'}`, px + (pw >> 1), py + 9, K.ink, { font: 'display', align: 'center' }); text(ctx, `until ${clock((h0 + this.n) % 24)}${nxt ? ', tomorrow' : ''}`, px + (pw >> 1), py + 27, K.soft, { align: 'center' });
    const T = [['Dawn', 6], ['Noon', 12], ['Dusk', 18.5], ['Midnight', 24]], bw = (pw - 24) >> 1; let y = py + 43; T.forEach(([t, h], i) => this.btn('t:' + i, t, px + 10 + (i & 1) * (bw + 4), y + (i >> 1) * 19, bw, { nav: { ...(i & 1 ? {} : { left: 'dial' }), ...(i < 2 ? { up: 'dial' } : {}) }, ok: () => this.set(Math.max(1, Math.round((h - h0 + 48) % 24) || 24)) })); y += 42; if (py + ph - y > 18) this.btn('go', this.d.bed ? 'Lie down' : 'Sit and wait', px + 10, Math.min(y, py + ph - 24), pw - 20, { nav: { left: 'dial', down: 'dial' }, ok: () => this.go2(), tone: 'fresh' });
  }
  set(n) { n = ((n - 1 + 24) % 24) + 1; if (n !== this.n) { this.n = n; this.sfx('ui_move'); } } go2() { const hours = this.n; this.close({ hours }); if (!this.d.bed && this.d.act !== false) this.g.act('wait', { hours }); }
  key(a) { if (a === 'tabL' || a === 'tabR') { this.set(this.n + (a === 'tabL' ? -1 : 1)); return true; } return ['inv', 'map', 'journal'].includes(a); }
}
const DIAL = () => S.sprite('dial', () => { const n = 117, c = 58, p = new Px(n, n), B = [P.weld[0], P.weld[1], P.weld[2], P.gold2[3], P.gold2[4], P.gold2[5]]; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const d = Math.hypot(x - c, y - c), u = (x - c + y - c) / 82; if (d > 57) continue; if (d > 48) { const v = d > 55.6 ? -1 : d > 53 ? (u < -0.3 ? 5 : u < 0.2 ? 3 : 1) : d > 50 ? (u < -0.2 ? 4 : u < 0.4 ? 2 : 1) : (u < 0 ? 0 : 3); p.set(x, y, v < 0 ? INK : B[v]); } else p.set(x, y, d > 47 ? P.umber[1] : d > 45.4 && u < 0.1 ? P.plaster[3] : P.plaster[5]); }
  for (let i = 0; i < 60; i++) { const a = i / 60 * 6.2832, big = i % 5 === 0; for (let k = 0; k < (big ? 5 : 2); k++) p.set(Math.round(c + Math.cos(a) * (46 - k)), Math.round(c + Math.sin(a) * (46 - k)), big ? P.ink[2] : P.umber[3]); } for (const [i, g] of [[0, 'XII'], [1, 'III'], [2, 'VI'], [3, 'IX']]) { const a = i / 4 * 6.2832 - 1.5708, w = [...g].reduce((q, l) => q + (l === 'I' ? 3 : 6), 0) - 1; let x = Math.round(c + Math.cos(a) * 34 - w / 2); const y = Math.round(c + Math.sin(a) * 34 - 4); for (const l of g) { if (l === 'I') { p.rect(x, y, 2, 8, INK); x += 3; } else if (l === 'V') { p.line(x, y, x + 2, y + 7, INK); p.line(x + 1, y, x + 2, y + 6, INK); p.line(x + 4, y, x + 2, y + 7, INK); x += 6; } else { p.line(x, y, x + 4, y + 7, INK); p.line(x + 1, y, x + 5, y + 7, INK); p.line(x + 4, y, x, y + 7, INK); x += 6; } } }
  return p; });

// ---------------------------------------------------------------- the title
export class Title extends Win {
  constructor(ui, d) { super(ui, d); this.kind = 'title'; this.dim = 0; this.rise = false; this.info = SLOTS.map(infoOf); }
  draw(ctx, W, H) {
    const slim = W < 330, L = (this.logos ||= {})[W] ||= logo(W), k = this.info.map((q, i) => (q ? i : -1)).filter((i) => i >= 0), last = k.includes(lastSlot()) ? lastSlot() : k[0], low = H < 300;
    S.img(ctx, VEIL(W, H), 0, 0); const inn = Math.min(1, this.t / 0.9), lx = (W - L.w) >> 1, ly = Math.round(H * (slim ? 0.13 : low ? 0.08 : 0.13)); ctx.globalAlpha = Math.ceil(inn * 6) / 6; drawLogo(ctx, L, lx, ly, this.t); ctx.globalAlpha = 1;
    const rows = []; if (last !== undefined) rows.push(['Continue', () => this.close({ action: 'continue', slot: last }), `Day ${this.info[last].day}, ${this.info[last].letters} of 7 letters`]); rows.push(['New game', () => this.fresh(k)]); if (k.length) rows.push(['Load', () => this.load()]); rows.push(['Settings', () => this.ui.open('settings')]);
    const bw = 126, bh = this.ui.touch ? 23 : 19, x = (W - bw) >> 1, top = ly + L.h + 6, room = H - top - (slim ? 40 : 24); let y = top + Math.max(2, Math.floor((room - rows.length * (bh + 3)) * (slim ? 0.36 : 0.5))); rows.forEach(([t, f, sub], i) => { const a = Math.min(1, Math.max(0, (this.t - 0.35 - i * 0.07) / 0.2)); if (a <= 0) return; const off = Math.round((1 - a) ** 2 * 8); S.shadow(ctx, x, y + off, bw, bh, 0.35); const hot = this.btn('m:' + i, t, x, y + off, bw, { h: bh, ok: f, first: i === 0, hand: true }); if (hot && sub && !slim) { const sw = measure(sub) + 16; S.panel(ctx, 'label', x + bw + 7, y + off + 1, sw, 17, { tone: 'kraft', seed: 8 }); text(ctx, sub, x + bw + 15, y + off + 6, K.ink); } y += bh + 3; });
    const f = this.ui.touch ? 'Sound on, if you can' : 'Best with the sound on'; text(ctx, f, W >> 1, H - 13, P.plaster[4], { align: 'center', outline: INK });
  }
  async fresh(k) { let slot = SLOTS.find((i) => !k.includes(i)); if (k.length) { const r = await this.ui.open('slots', { mode: 'new', at: slot ?? 0, dim: 0.4 }); if (!r) return; slot = r.slot; } keep(slot); this.close({ action: 'new', slot }); }
  async load() { const r = await this.ui.open('slots', { mode: 'load', pick: true, dim: 0.4 }); this.info = SLOTS.map(infoOf); if (r) this.close({ action: 'continue', slot: r.slot }); }
  back() { /* there is nowhere further back than this */ } key(a) { return ['inv', 'map', 'journal', 'tabL', 'tabR', 'menu', 'back'].includes(a); }
}
const VEIL = (W, H) => S.sprite('veil' + W + 'x' + H, () => { const c = document.createElement('canvas'); c.width = W; c.height = H; const q = c.getContext('2d'), im = q.createImageData(W, H), d = im.data, I = P.ink[0]; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const u = Math.abs(x / W - 0.5) * 2, v = Math.abs(y / H - 0.46) * 2, k = Math.max(0, u * u * 0.5 + v * v * 0.62 - 0.12), b = ((x & 1) * 2 + (y & 1) * 3 - ((x & 1) & (y & 1)) * 4) / 4, a = Math.min(4, Math.floor(k * 5 + b * 0.9)) * 0.13, i = (y * W + x) * 4; d[i] = I & 255; d[i + 1] = (I >>> 8) & 255; d[i + 2] = (I >>> 16) & 255; d[i + 3] = a * 255; } q.putImageData(im, 0, 0); return c; });
