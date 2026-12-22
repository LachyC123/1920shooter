// LOWBELL audio. No files: every sound is computed from arithmetic when it is first needed.
//
//   const audio = new GameAudio();
//   addEventListener('pointerdown', () => audio.unlock());
//   audio.update(dt, env); audio.sfx('door_open', { x, y }); audio.bell(57, { x, y, size: 'church' }); audio.music('forest');
//
// Everything is a harmless no-op until unlock() succeeds, and for ever if WebAudio is missing.
import { Engine } from './engine.js';
import { Ambience, BED_LOOPS } from './ambience.js';
import { Music } from './music.js';
import { SFX, SFX_NAMES } from './sfxdefs.js';
import { THEMES } from './score.js';
import { FAUNA, SPACES } from './render.js';
import { bellSize, bellDecay } from './bell.js';
import { clamp, lerp } from './dsp.js';

const TICK = 0.1;

export class GameAudio {
  // opts.context: an existing AudioContext or OfflineAudioContext. opts.rng: () => 0..1. opts.seed: timbre seed.
  // opts.worker: URL of a bundled worker.js, or false to render on the main thread between frames.
  constructor(opts = {}) {
    this.opts = opts; this.E = null; this.amb = null; this.mus = null; this.vol = {}; this.theme = null; this.acc = 0; this.queue = []; this.failed = false; this.asleep = false;
  }
  get ready() { return !!this.E; }
  get context() { return this.E?.ctx || null; }

  unlock() {
    if (this.failed) return false;
    try {
      if (!this.E) {
        const Ctx = globalThis.AudioContext || globalThis.webkitAudioContext, given = this.opts.context;
        if (!given && !Ctx) { this.failed = true; return false; }
        const ctx = given || new Ctx({ latencyHint: 'interactive' });
        const offline = typeof OfflineAudioContext !== 'undefined' && ctx instanceof OfflineAudioContext;
        this.E = new Engine(ctx, { rng: this.opts.rng, seed: this.opts.seed ?? 1500, offline, vol: this.vol, worker: this.opts.worker });
        this.amb = new Ambience(this.E); this.mus = new Music(this.E);
        if (this.theme) this.mus.set(this.theme);
        if (!offline) this.prewarm();
      }
      if (!this.asleep && this.E.ctx.state === 'suspended' && !this.E.offline) this.E.ctx.resume?.()?.catch?.(() => {});
      return true;
    } catch (err) { this.failed = true; this.E = null; this.error = err; return false; }
  }
  // The things you will hear in the first minute, then the ones too heavy to render mid-frame.
  prewarm() {
    const b = this.E.bank;
    for (const s of ['ui_move', 'ui_ok', 'ui_back', 'ui_open', 'ui_close', 'talk', 'step_grass', 'step_dirt', 'step_wood', 'step_stone', 'page', 'door_open', 'door_close', 'pickup', 'bush']) b.warm('sfx', s);
    for (const l of ['wind', 'leaves', 'fire', 'stream', 'murmur', 'crickets', 'rain', 'roof']) b.warmOne('loop', l, 0);
    for (const s of ['out', 'forest', 'interior', 'church', 'nether', 'cave', 'cellar', 'deep']) this.E.room(s);
    for (const s of ['swing', 'hit_flesh', 'hit_wood', 'hurt', 'dodge', 'block', 'step_leaves', 'step_water', 'step_snow', 'step_sand', 'chest_open', 'drawer', 'pot_break', 'map_open', 'quill']) b.warm('sfx', s);
    for (const s of ['discover', 'letter', 'discover_big', 'levelup', 'secret', 'die', 'thunder', 'tree_fall', 'stone_slide', 'howl', 'owl', 'horn']) b.warm('sfx', s);
    for (const l of BED_LOOPS) b.warmOne('loop', l, 0);
    for (const l of ['falls', 'windmill', 'machine', 'bees']) b.warmOne('loop', l, 0);
  }
  setVolumes(v = {}) { this.vol = { ...this.vol, ...v }; this.E?.setVolumes(this.vol); }
  suspend() { this.asleep = true; if (this.E && !this.E.offline) this.E.ctx.suspend?.()?.catch?.(() => {}); }
  resume() { this.asleep = false; if (this.E && !this.E.offline) this.E.ctx.resume?.()?.catch?.(() => {}); }

  // env may be null (title screen, loading): the world falls quiet and music carries on.
  update(dt, env) {
    const E = this.E; if (!E) return;
    if (env) { if (typeof env.x === 'number') E.lx = env.x; if (typeof env.y === 'number') E.ly = env.y; }
    this.acc += dt > 0 ? Math.min(dt, 0.5) : 0; if (this.acc < TICK - 0.001) return; const d = this.acc; this.acc = 0;
    if (E.ctx.state === 'suspended' && !E.offline) return;
    E.setHush(env ? clamp(+env.hush || 0, 0, 1) : 0);
    E.sweep(); if (env) this.amb.tick(d, env); else this.amb.rest(d); this.mus.tick();
    const q = this.queue, ahead = E.now + 0.35;
    for (let i = 0; i < q.length;) if (q[i].t <= ahead) { const j = q[i]; q.splice(i, 1); this.strike(j.note, j.o, j.t); } else i++;
  }

  // While the context sleeps, sounds would pile up and all go off on waking. Let one or two through (the click that woke it).
  deaf() { const E = this.E, s = E.ctx.state; return s === 'closed' || (s !== 'running' && !E.offline && (this.asleep || E.voices.length > 2)); }

  // { x, y, vol, pitch, delay }
  sfx(name, o) {
    const E = this.E; if (!E || !SFX[name] || this.deaf()) return false;
    try { return E.shot('sfx', name, o ? { x: o.x, y: o.y, vol: o.vol, pitch: o.pitch, when: o.delay ? E.now + o.delay : undefined } : undefined); } catch (err) { this.error = err; return false; }
  }

  // note: MIDI number of the strike note. size: 0 (handbell) .. 1 (the Low Bell), or 'hand' | 'shop' | 'ship' | 'parish' |
  // 'church' | 'abbey' | 'great' | 'low'; guessed from the note if absent. crack: 0..1. far: 0..1 or true. vol, delay optional.
  bell(note, o = {}) {
    if (!this.E || typeof note !== 'number' || note !== note) return 0; const size = bellSize(o.size, note);
    if (o.delay > 0.3) this.queue.push({ t: this.E.now + o.delay, note, o }); else this.strike(note, o, this.E.now + (o.delay || 0));
    return bellDecay(size);
  }
  strike(note, o, when) {
    if (this.deaf()) return; const E = this.E, size = Math.round(bellSize(o.size, note) * 40) / 40, crack = Math.round(clamp(+o.crack || 0, 0, 1) * 10) / 10;
    // Bells carry. Loud ones carry over hills: distance dulls the strike long before it hides the hum.
    const reach = 500 + 5200 * size, far = o.far === true ? 0.65 : clamp(+o.far || 0, 0, 1); let pan = 0, d = 0;
    if (typeof o.x === 'number' && typeof o.y === 'number') { const dx = o.x - E.lx, dy = o.y - E.ly; d = Math.hypot(dx, dy); if (d > reach * 1.6) return; pan = clamp(dx / (260 + d * 0.7), -0.7, 0.7); }
    const u = d / reach + far * 0.85, near = Math.max(0, 1 - u / 1.7), away = clamp(u * 1.6, 0, 1), inside = E.indoors && (far > 0.05 || d > 340) ? 1 : 0;
    const gain = (o.vol ?? 1) * near * near * lerp(1, 0.75, inside) * (0.95 + E.rand() * 0.08) * (0.72 + 0.34 * size) / (1 + (d / 420) * 0.5), lp = (900 + 13500 * Math.exp(-u * 3.4)) * lerp(1, 0.38, inside) * (0.88 + E.rand() * 0.24);
    const t0 = E.now;
    E.bank.want('bell', `${note},${size},${crack}`, 0, (buf) => {
      if (E.now - t0 > 1.2 || this.E !== E || this.deaf()) return;
      E.play(buf, { cat: 'bell', prio: far > 0.5 ? 1 : 2, gain, lp, pan, when: Math.max(when, E.now), att: away > 0.25 ? 0.012 + 0.05 * away : 0, wander: away > 0.35 ? 0.3 * away : 0, out: E.bus.bell, send: 0.4 + away * 2.2, sendTo: E.send.bell });
      if (gain > 0.12) this.mus.duck(1.2 + 2.6 * size, gain > 0.3 ? 0.3 : 0.55);
    });
  }
  // Ring several. interval in seconds. opts: bell options, plus rounds (repeat), hunt (plain hunt: neighbours swap places
  // each round, as ringers do), jitter (0..1, how good the ringers are).
  peal(notes, interval = 0.4, o = {}) {
    if (!this.E || !Array.isArray(notes) || !notes.length) return 0; let row = notes.slice(); const n = row.length, rounds = Math.max(1, o.rounds | 0 || 1), j = o.jitter ?? 0.25; let t = o.delay || 0;
    for (let k = 0; k < rounds; k++) {
      for (let i = 0; i < n; i++) { if (typeof row[i] === 'number') this.bell(row[i], { ...o, vol: (o.vol ?? 1) * (0.9 + this.E.rand() * 0.12), delay: Math.max(0.001, t + (this.E.rand() - 0.5) * 0.12 * j * interval) }); t += interval; }
      if (k % 2) t += interval; // the handstroke gap
      if (o.hunt) { row = row.slice(); for (let i = k % 2; i + 1 < n; i += 2) [row[i], row[i + 1]] = [row[i + 1], row[i]]; }
    }
    return t;
  }
  // Optional: have a bell cast ahead of time so its first stroke costs nothing.
  prepare(note, o = {}) { this.E?.bank.warmOne('bell', `${note},${Math.round(bellSize(o.size, note) * 40) / 40},${Math.round(clamp(+o.crack || 0, 0, 1) * 10) / 10}`, 0); }

  music(theme) { this.theme = theme ?? null; this.mus?.set(this.theme); }

  stats() {
    const E = this.E; if (!E) return { ready: false }; let one = 0; for (const k in E.count) if (k !== 'loop') one += E.count[k];
    return { ready: true, state: E.ctx.state, voices: one, loops: E.count.loop, count: { ...E.count }, held: E.voices.length, bytes: E.bank.bytes, buffers: E.bank.map.size, pending: E.bank.queue.length + E.bank.ids.size, worker: !!E.bank.worker, theme: this.mus.theme, playing: !!this.mus.piece && this.mus.piece.t0 >= 0, space: E.space };
  }
  // Silence everything now (leaving the context usable).
  silence() { this.queue.length = 0; this.mus?.stopAll(); this.amb?.stopAll(); this.theme = null; if (this.E) for (const v of [...this.E.voices]) this.E.release(v, 0.05); }
  dispose() { if (!this.E) return; this.silence(); this.E.close(); if (!this.opts.context) this.E.ctx.close?.()?.catch?.(() => {}); this.E = null; this.failed = true; }
}
export { SFX_NAMES, THEMES };
export const FAUNA_NAMES = Object.keys(FAUNA);
export const SPACE_NAMES = Object.keys(SPACES);
