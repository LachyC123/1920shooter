// The mixing desk: buses, rooms, voices.
//
//   music --.                                              .-- (bells keep a thread of themselves here)
//   sfx   --+--> [room sends -> convolvers] --> hush filter --> hush gain --> glue --> ceiling --> out
//   amb   --'                                              '-- interface sounds join after the hush
import { Bank } from './bank.js';
import { SPACES, SFX, FAUNA, DRUMS, noteStep } from './render.js';
import { clamp } from './dsp.js';

export const LIMIT = { sfx: 10, ui: 2, amb: 6, mus: 14, bell: 8, loop: 14 }; // forty voices, plus beds
const VOL = { master: 0.9, music: 0.7, sfx: 0.9, amb: 0.8 };

export class Engine {
  constructor(ctx, { rng = Math.random, seed = 1, offline = false, vol = {}, worker } = {}) {
    this.ctx = ctx; this.rand = rng; this.offline = offline;
    this.bank = new Bank(ctx, { seed, sync: offline, worker });
    this.voices = []; this.count = { sfx: 0, ui: 0, amb: 0, mus: 0, bell: 0, loop: 0 };
    this.lx = 0; this.ly = 0; this.space = ''; this.rooms = {}; this.last = new Map(); this.recent = new Map(); this.hush = 0; this.indoors = false; this.vol = { ...VOL };
    const G = (v = 1, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
    this.G = G;
    const ceil = this.ceil = ctx.createWaveShaper(), N = 2049, c = new Float32Array(N);
    // Straight up to 0.62, then bends over and never reaches 1. Louder than that is the listener's business.
    for (let i = 0; i < N; i++) { const x = (i / (N - 1)) * 2 - 1, a = Math.abs(x), y = a < 0.62 ? a : 0.62 + 0.34 * Math.tanh((a - 0.62) / 0.34); c[i] = Math.sign(x) * y; }
    ceil.curve = c; ceil.connect(ctx.destination);
    const comp = this.comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -15; comp.knee.value = 14; comp.ratio.value = 3.2; comp.attack.value = 0.006; comp.release.value = 0.24;
    comp.connect(G(1, ceil)); // browsers add make-up gain inside the compressor; with these settings it is close to unity
    this.master = G(this.vol.master, comp);
    this.hushG = G(1, this.master);
    this.hushF = ctx.createBiquadFilter(); this.hushF.type = 'lowpass'; this.hushF.frequency.value = 20000; this.hushF.Q.value = 0.5; this.hushF.connect(this.hushG);
    this.thread = G(0, this.master);
    this.sum = G(1, this.hushF);
    this.bus = { music: G(1, this.sum), sfx: G(1, this.sum), amb: G(1, this.sum), bell: G(1, this.sum), ui: G(1, this.master) };
    this.bus.bell.connect(this.thread);
    this.duck = G(1, this.bus.music);
    this.roomIn = G(1);
    this.send = { sfx: G(1, this.roomIn), amb: G(1, this.roomIn), bell: G(1, this.roomIn) };
    // Music sits in its own room, always the same one: it is not in the world.
    this.hallIn = G(1);
    this.bank.want('space', 'hall', 0, (b) => { const v = ctx.createConvolver(); v.normalize = false; v.buffer = b; this.hallIn.connect(v); v.connect(G(1, this.duck)); });
    this.setVolumes(vol, true);
  }
  get now() { return this.ctx.currentTime; }
  ramp(p, v, tc = 0.1) { p.setTargetAtTime(v, this.ctx.currentTime, tc); }
  setVolumes(v, instantly = false) {
    for (const k in VOL) if (typeof v[k] === 'number' && v[k] === v[k]) this.vol[k] = clamp(v[k], 0, 1);
    const q = (x) => x * x * 0.4 + x * 0.6; // sliders feel more even this way
    const to = (g, x) => (instantly ? (g.gain.value = x) : this.ramp(g.gain, x, 0.04));
    to(this.master, q(this.vol.master)); to(this.bus.music, q(this.vol.music));
    for (const b of [this.bus.sfx, this.bus.bell, this.bus.ui, this.send.sfx, this.send.bell]) to(b, q(this.vol.sfx));
    to(this.bus.amb, q(this.vol.amb)); to(this.send.amb, q(this.vol.amb));
  }
  setHush(h) {
    if (Math.abs(h - this.hush) < 0.015 && !(h === 0 && this.hush)) return; this.hush = h;
    this.ramp(this.hushF.frequency, 20000 * Math.pow(0.017, Math.pow(h, 0.7)), 0.22); this.ramp(this.hushG.gain, 1 - 0.8 * h, 0.22); this.ramp(this.thread.gain, 0.3 * h, 0.2);
  }
  // Rooms are built once and kept; only what goes *in* is crossfaded, so tails ring out where they began.
  // An empty room is unplugged (see sweep) and costs nothing.
  room(name, then) {
    const r = this.rooms[name]; if (r) return then?.(r);
    this.bank.want('space', name, 0, (b) => {
      if (!this.rooms[name]) { const c = this.ctx.createConvolver(), inp = this.G(0); c.normalize = false; c.buffer = b; inp.connect(c); c.connect(this.G(SPACES[name].wet, this.sum)); this.rooms[name] = { inp, on: false, off: 0 }; }
      then?.(this.rooms[name]);
    });
  }
  setSpace(name) {
    if (name === this.space || !SPACES[name]) return; this.space = name;
    for (const k in this.rooms) if (k !== name && this.rooms[k].on) { this.fade(this.rooms[k], 0); this.rooms[k].off = this.now + 0.5; }
    this.room(name, (r) => { if (this.space !== name) return; if (!r.on) { this.roomIn.connect(r.inp); r.on = true; } this.fade(r, 1); });
  }
  fade(r, v) { const p = r.inp.gain, t = this.now; p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); p.linearRampToValueAtTime(v, t + 0.35); }
  sweep() { for (const k in this.rooms) { const r = this.rooms[k]; if (r.on && k !== this.space && this.now > r.off) { this.roomIn.disconnect(r.inp); r.on = false; } } }

  // --- voices -----------------------------------------------------------------------------------------------------
  admit(cat, prio) {
    if (this.count[cat] < LIMIT[cat]) return true;
    let w = null, best = Infinity;
    for (const v of this.voices) if (v.cat === cat && !v.dying) { const s = v.prio * 1000 + v.level * Math.exp((-4 * (this.now - v.t0)) / v.len); if (s < best) { best = s; w = v; } }
    if (!w || w.prio > prio) return false;
    this.release(w, cat === 'sfx' ? 0.03 : cat === 'loop' ? 0.2 : 0.12); return true;
  }
  release(v, t = 0.05) {
    if (v.dying) return; v.dying = true; this.count[v.cat]--;
    const n = this.now; v.g.gain.cancelScheduledValues(n); v.g.gain.setValueAtTime(v.g.gain.value, n); v.g.gain.setTargetAtTime(0, n, t / 3);
    for (const s of v.src) try { s.stop(n + t * 2); } catch { /* already over */ }
  }
  track(cat, prio, level, len, src, nodes, g) {
    const v = { cat, prio, level, len, t0: this.now, src, nodes, g, dying: false };
    this.voices.push(v); this.count[cat]++;
    src[0].onended = () => {
      src[0].onended = null; for (const n of nodes) n.disconnect(); for (const s of src) s.disconnect();
      const i = this.voices.indexOf(v); if (i >= 0) { this.voices[i] = this.voices[this.voices.length - 1]; this.voices.pop(); }
      if (!v.dying) { v.dying = true; this.count[cat]--; }
    };
    return v;
  }
  // Play a buffer once (or loop it). o: { cat, prio, out, send, sendTo, gain, rate, pan, lp, hp, when, att, loop, offset, wander }
  play(buf, o) {
    const cat = o.cat || 'sfx', prio = o.prio ?? 1, ctx = this.ctx; if (!(o.gain > 0.0004) && !o.loop) return null;
    if (!this.admit(cat, prio)) return null;
    const t = Math.max(this.now, o.when || 0), src = ctx.createBufferSource(), g = ctx.createGain(), nodes = [g];
    src.buffer = buf; if (o.rate && o.rate !== 1) src.playbackRate.value = o.rate; let head = src, flt = null;
    if (o.lp && o.lp < 14000) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; f.Q.value = 0.4; head.connect(f); head = flt = f; nodes.push(f); }
    head.connect(g); let tail = g;
    if (o.pan) { const p = ctx.createStereoPanner(); p.pan.value = clamp(o.pan, -1, 1); g.connect(p); tail = p; nodes.push(p); }
    tail.connect(o.out); let sg = null;
    if (o.send > 0.001) { sg = ctx.createGain(); sg.gain.value = o.send; tail.connect(sg); sg.connect(o.sendTo); nodes.push(sg); }
    const len = buf.duration / (o.rate || 1);
    if (o.att) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(o.gain, t + o.att); } else g.gain.value = o.gain;
    if (o.wander) { // far sound comes over the fields in patches
      let u = t + (o.att || 0.05); while (u < t + len) { u += 0.5 + this.rand() * 0.9; g.gain.linearRampToValueAtTime(o.gain * (1 - o.wander * this.rand()), u); }
    }
    if (o.loop) { src.loop = true; src.start(t, (o.offset || 0) % buf.duration); } else src.start(t, o.offset || 0);
    const v = this.track(cat, prio, o.gain, o.loop ? 1e9 : len, [src], nodes, g); v.out = o.out; v.filter = flt; v.panner = tail !== g ? tail : null; v.sg = sg; v.source = src;
    return v;
  }
  // Position -> hearing. Writes into this.h to avoid garbage. Returns false when out of earshot.
  hear(x, y, range) {
    const h = this.h || (this.h = { pan: 0, gain: 1, lp: 20000, d: 0 });
    if (typeof x !== 'number' || typeof y !== 'number' || x !== x || y !== y) { h.pan = 0; h.gain = 1; h.lp = 20000; h.d = 0; return true; }
    const dx = x - this.lx, dy = (y - this.ly) * 1.15, d = Math.sqrt(dx * dx + dy * dy), u = d / range; h.d = d;
    if (u >= 1) return false;
    h.pan = clamp(dx / (150 + d * 0.35), -0.85, 0.85); h.gain = (1 - u) * (1 - u) / (1 + u * 0.8); h.lp = 17000 * Math.exp(-u * 2.3) + 500;
    return true;
  }
  // One-shot by name. kind sfx|fauna; far: 0..1 extra distance as filtering.
  shot(kind, name, o = {}) {
    const d = (kind === 'sfx' ? SFX : FAUNA)[name]; if (!d) return false;
    const r = this.rand, t = this.now, key = name, prev = this.recent.get(key) ?? -1;
    if (t - prev < 0.03 && !o.when) return false; this.recent.set(key, t);
    const range = o.range || d.r || 260; if (!this.hear(o.x, o.y, range)) return false;
    const h = this.h, pan = o.pan ?? h.pan, vol = o.vol ?? 1;
    let v = Math.floor(r() * d.n); if (d.n > 1 && v === this.last.get(key)) v = (v + 1) % d.n; this.last.set(key, v);
    if (d.n > 1 && kind === 'sfx' && !this.bank.has(kind, name, v)) for (let k = 1; k < d.n; k++) { const w = (v + k) % d.n; if (this.bank.has(kind, name, w)) { this.bank.warmOne(kind, name, v); v = w; break; } }
    const rate = (o.pitch || 1) * (1 + (r() * 2 - 1) * (d.p ?? 0.05)), gain = vol * h.gain * (d.dry ? 1 : 0.88 + r() * 0.24), lp = Math.min(o.lp || 20000, h.lp, d.dry ? 20000 : 9000 + r() * 11000);
    const far = 1 - h.gain, cat = o.cat || (d.dry ? 'ui' : 'sfx'), bus = o.bus || (cat === 'ui' ? 'ui' : cat === 'amb' ? 'amb' : 'sfx');
    const opt = { cat, prio: o.prio ?? d.prio ?? 1, gain, rate, pan, lp, out: this.bus[bus], send: d.dry ? 0 : (o.send ?? (d.send || 1)) * (1 + far * 0.8) * 0.8, sendTo: this.send[bus] || this.send.sfx, when: o.when, att: o.att, wander: o.wander };
    const small = d.dur < 1.3 && !this.offline;
    if (small && !this.bank.has(kind, name, v)) { this.play(this.bank.now(kind, name, v), opt); if (kind === 'sfx') this.bank.warm(kind, name); return true; }
    this.bank.want(kind, name, v, (b) => { if (this.now - t < 0.4) this.play(b, opt); });
    return true;
  }
  note(inst, midi, o) {
    const s = noteStep(inst, midi), b = this.bank.get('note', inst, s); if (!b) return null;
    o.rate = Math.pow(2, (midi - s + (o.cents || 0) / 100) / 12); o.cat = o.cat || 'mus'; return this.play(b, o);
  }
  drum(name, o) { const b = this.bank.get('drum', name, Math.floor(this.rand() * DRUMS[name].n)); if (!b) return null; o.cat = 'mus'; return this.play(b, o); }
  close() { this.bank.close(); for (const v of [...this.voices]) this.release(v, 0.01); }
}
