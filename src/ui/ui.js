// The one door into everything on paper: HUD, conversations, reading, windows. The game talks to this class and nothing else in src/ui.
import { Hud, safe } from './hud.js';
import { Talk, Reader } from './talk.js';
import { Satchel, Shop, Craft, Chest, Museum } from './goods.js';
import { Journal } from './journal.js';
import { Pause, Settings, Slots, Wait, Ask, Title } from './menus.js';
import { MapWin } from './map.js';
const WINDOWS = { satchel: Satchel, inventory: Satchel, journal: Journal, map: MapWin, shop: Shop, craft: Craft, chest: Chest, museum: Museum, pause: Pause, settings: Settings, slots: Slots, wait: Wait, ask: Ask, title: Title };
const SWAP = { inv: 'satchel', map: 'map', journal: 'journal', menu: 'pause' }, LOOSE = new Set(['satchel', 'journal', 'map']), ONCE = new Set(['ok', 'back', 'menu', 'inv', 'map', 'journal']);
const now = () => performance.now();

export class UI {
  constructor(canvas, game) {
    this.canvas = canvas; this.ctx = canvas.getContext('2d'); this.game = game; this.stack = []; this.touch = false; this.pointing = 'keys'; this.dirty = true; this.held = {}; this.W = canvas.width; this.H = canvas.height; this.last = ''; this.talked = { t: -1e9 }; this.hud = new Hud(this); this.ctx.imageSmoothingEnabled = false;
  }
  get modal() { return this.stack.length > 0; }
  get top() { return this.stack[this.stack.length - 1] || null; }
  get calm() { const o = this.game.settings || {}; return o.flash === false || !!o.calm; }
  get playing() { const g = this.game; return !!g.s && (!g.mode || g.mode === 'play') && !this.stack.some((w) => w.kind === 'title'); }
  get pad() { const g = this.game; return (g.input?.device ?? g.device) === 'pad'; }
  resize(vw, vh, touch = this.touch) { vw |= 0; vh |= 0; this.touch = !!touch; if (this.canvas.width !== vw || this.canvas.height !== vh) { this.canvas.width = vw; this.canvas.height = vh; } this.W = vw; this.H = vh; this.ctx.imageSmoothingEnabled = false; this.dirty = true; if (!this.touch) this.hud.letGo(); }
  sfx(name, o) { try { this.game.sfx?.(name, o); } catch { /* sound is never worth stopping for */ } }

  frame(dt) {
    const c = this.ctx, n = this.stack.length, live = this.playing; dt = Math.min(0.1, dt || 0);
    if (!n) { const sig = live ? this.hud.sig() : ''; if (sig === this.last && !this.dirty && !(live && this.hud.busy())) return; this.last = sig; } else this.last = '';
    this.dirty = false; c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.clearRect(0, 0, this.W, this.H);
    if (live) this.hud.draw(c, this.W, this.H, dt, n > 0);
    let from = n - 1; while (from > 0 && !this.stack[from].solo) from--; for (let i = from; i < n; i++) { const w = this.stack[i]; if (w) w.render(c, this.W, this.H, dt); }
  }

  // ---- windows
  push(win) { return new Promise((done) => { win.done = done; const d = this.game.input?.down; this.seed = d && (d.use || d.attack || d.dodge) ? now() : 0; this.hud.letGo(); this.stack.push(win); this.dirty = true; }); }
  open(name, data = {}) { const C = WINDOWS[name]; if (!C) { console.warn('no such window', name); return Promise.resolve(null); } if (LOOSE.has(name) || name === 'pause') { const old = this.stack.find((w) => w.kind === name); if (old) return Promise.resolve(null); } this.sfx(name === 'map' ? 'map_open' : name === 'title' ? '' : 'ui_open'); return this.push(new C(this, data)); }
  close() { while (this.stack.length) this.shut(this.top); } // everything back in the satchel
  closeAll() { this.close(); }
  shut(win, v) { const i = this.stack.indexOf(win); if (i < 0) return; for (const w of this.stack.splice(i).reverse()) { if (w.gone) w.gone(); w.done?.(w === win ? v : undefined); } this.dirty = true; this.last = ''; }
  toggle(a) { const name = SWAP[a], t = this.top; if (!name) return; if (!t) { this.open(name); return; } if (t.kind === name) { this.sfx('ui_close'); this.shut(t); return; } if (LOOSE.has(t.kind) && LOOSE.has(name) && this.stack.length === 1) { this.shut(t); this.open(name); } }

  // ---- people and paper
  say(d) {
    const same = this.talked.name === d.name && now() - this.talked.t < 250, pages = (Array.isArray(d.pages) ? d.pages : [d.pages ?? d.text]).filter((p) => p !== undefined && p !== null), still = !pages.length && same && this.talked.page; const w = new Talk(this, { ...d, pages: still ? [this.talked.page] : pages });
    if (same) w.t = 1; if (still) w.n = 1e6; return this.push(w).then((v) => { this.talked = { name: d.name, page: pages[pages.length - 1] ?? this.talked.page, t: now() }; return v === undefined ? -1 : v; });
  }
  read(d) { return this.push(new Reader(this, d)); }
  ask(d) { return this.push(new Ask(this, d)); }
  toast(t, o) { this.hud.toast(t, o); this.dirty = true; }
  stamp(title, sub, big) { this.hud.stamp(title, sub, big); this.dirty = true; }
  prompt(t) { this.hud.prompt(t); }

  // ---- hands
  input(a, down = true) {
    const w = this.top; if (!w) return false; if (!down) { this.held[a] = 0; if (a === 'ok') this.seed = 0; w.input(a, false); return true; }
    if (ONCE.has(a)) { const t = now(), h = this.held[a] || (a === 'ok' ? this.seed : 0); this.held[a] = t; if (h && t - h < 700) return true; } // a held key repeats; one press is one press
    w.input(a, true); return true;
  }
  pointer(x, y, type, d = 0, id) {
    this.pointing = this.touch ? 'touch' : 'mouse'; const w = this.top, pid = id ?? (type === 'wheel' ? 0 : d); if (!w) return !!(this.playing && this.hud.pointer(x, y, type, pid, this.W, this.H));
    if (type !== 'wheel' && !w.multi) { if (type === 'down') { if (this.finger !== undefined && this.finger !== pid && this.touch) return true; this.finger = pid; } else if (this.touch && this.finger !== undefined && pid !== this.finger) return true; if (type === 'up') this.finger = undefined; }
    w.pointer(x, y, type, type === 'wheel' ? d : pid); return true;
  }
}
export { safe };
