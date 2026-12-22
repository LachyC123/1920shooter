// Plays the score. A Piece is a finite performance: built whole when it begins (so the choices make sense together),
// then fed to the audio clock a few hundred milliseconds ahead. The director puts long silences between pieces.
import { TUNES, SCORE, LINES, parse, chords } from './score.js';
import { noteStep } from './render.js';
import { mtof, clamp, lerp } from './dsp.js';

const AHEAD = 0.45;
// Live, sliding voices. h: harmonic amplitudes (0 = saw), n: detuned copies, body: [freq, q, dB], lp: [quiet, loud] cutoff.
const LINE = {
  fiddle: { h: 0, n: 1, body: [[290, 3, 5], [520, 3, 3], [1150, 2, 4], [2900, 1.6, 6]], lp: [2600, 5200], vib: [5.7, 13], att: 0.022, rel: 0.045, glide: 0.012, air: [3400, 0.016], vol: 0.085, pan: 0.12, bow: 1 },
  reed: { h: [1, 0.2, 0.5, 0.14, 0.27, 0.08, 0.13, 0.05, 0.07], n: 1, body: [[900, 1.4, 4]], lp: [900, 2300], vib: [4.8, 8], att: 0.055, rel: 0.13, glide: 0.018, air: [1900, 0.02], vol: 0.078, pan: 0.22 },
  flute: { h: [1, 0.26, 0.1, 0.035, 0.012], n: 1, body: [], lp: [1400, 3400], vib: [5.1, 9], att: 0.07, rel: 0.16, glide: 0.02, air: [2300, 0.055], vol: 0.08, pan: -0.2 },
  horn: { h: [1, 0.92, 0.74, 0.58, 0.42, 0.3, 0.2, 0.13, 0.08, 0.05], n: 1, body: [[480, 1.2, 3]], lp: [420, 1500], vib: [4.4, 4], att: 0.09, rel: 0.24, glide: 0.03, air: [900, 0.012], vol: 0.105, pan: -0.15 },
  voice: { h: 0, n: 3, body: [[520, 4, 13], [980, 5, 9], [2700, 4, 7]], lp: [1100, 2100], vib: [5.0, 17], att: 0.2, rel: 0.34, glide: 0.06, air: [1500, 0.02], vol: 0.075, pan: 0, cut: 420 },
  voicelow: { h: 0, n: 2, body: [[380, 4, 12], [760, 5, 8]], lp: [700, 1100], vib: [4.4, 12], att: 0.7, rel: 1, glide: 0.1, air: [900, 0.02], vol: 0.09, pan: 0.1 },
  viol: { h: 0, n: 2, body: [[220, 3, 4], [440, 3, 3]], lp: [380, 900], vib: [4.2, 6], att: 0.9, rel: 1.4, glide: 0.05, air: [1800, 0.006], vol: 0.1, pan: -0.1 },
  viollow: { h: 0, n: 2, body: [[180, 3, 4], [390, 3, 4], [1100, 2, 3]], lp: [700, 1700], vib: [5, 9], att: 0.05, rel: 0.09, glide: 0.02, air: [2400, 0.012], vol: 0.12, pan: 0.1, bow: 1 },
};

export class Line {
  constructor(E, name, out, { pan, gain = 1 } = {}) {
    const P = this.P = LINE[name], c = E.ctx, t = E.now; this.E = E; this.on = false; this.last = 0; this.ok = false;
    if (!E.admit('mus', 2)) return;
    this.amp = c.createGain(); this.amp.gain.value = 0;
    this.f = c.createBiquadFilter(); this.f.type = 'lowpass'; this.f.frequency.value = P.lp[0]; this.f.Q.value = 0.6;
    const nodes = [this.amp, this.f], pre = c.createGain(); pre.gain.value = 1 / P.n; nodes.push(pre);
    this.vg = c.createGain(); this.vg.gain.value = 0; const lfo = c.createOscillator(); lfo.frequency.value = P.vib[0] * (0.96 + E.rand() * 0.08); lfo.connect(this.vg); nodes.push(this.vg);
    this.osc = [];
    for (let i = 0; i < P.n; i++) {
      const o = c.createOscillator();
      if (P.h) { let w = (E.waves ||= {})[name]; if (!w) { const im = new Float32Array(P.h.length + 1); P.h.forEach((v, k) => { im[k + 1] = v; }); w = E.waves[name] = c.createPeriodicWave(new Float32Array(im.length), im); } o.setPeriodicWave(w); } else o.type = 'sawtooth';
      o.detune.value = P.n === 1 ? 0 : (i - (P.n - 1) / 2) * 13; this.vg.connect(o.detune); o.connect(pre); this.osc.push(o);
    }
    let h = pre; for (const [f, q, g] of P.body) { const b = c.createBiquadFilter(); b.type = 'peaking'; b.frequency.value = f; b.Q.value = q; b.gain.value = g; h.connect(b); h = b; nodes.push(b); }
    if (P.cut) { const b = c.createBiquadFilter(); b.type = 'highpass'; b.frequency.value = P.cut * 0.6; h.connect(b); h = b; nodes.push(b); }
    h.connect(this.f); this.f.connect(this.amp);
    const src = [...this.osc, lfo], air = E.bank.get('loop', 'wind');
    if (air) { const s = c.createBufferSource(); s.buffer = air; s.loop = true; const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = P.air[0]; b.Q.value = 0.8; const g = c.createGain(); g.gain.value = P.air[1] * 14; s.connect(b); b.connect(g); g.connect(this.amp); src.push(s); nodes.push(b, g); }
    this.lvl = c.createGain(); this.lvl.gain.value = P.vol * gain; const pn = c.createStereoPanner(); pn.pan.value = pan ?? P.pan;
    this.amp.connect(this.lvl); this.lvl.connect(pn); pn.connect(out); nodes.push(this.lvl, pn);
    for (const s of src) s.start(t);
    this.v = E.track('mus', 2, 1, 1e9, src, nodes, this.amp); this.ok = true;
  }
  // Notes must arrive in time order. slur: arrive without re-attacking.
  note(t, midi, dur, vel, slur = false) {
    if (!this.ok || this.v.dying) return; const P = this.P, f = mtof(midi), a = this.amp.gain, long = dur > 0.45;
    const gl = slur ? P.glide : this.on && t - this.last < 0.03 ? P.glide * 0.6 : 0.003;
    for (const o of this.osc) o.frequency.setTargetAtTime(f, t, gl);
    if (!slur || !this.on) {
      if (P.bow && this.on) a.setTargetAtTime(vel * 0.35, t - 0.018, 0.006); // the bow turns round
      a.setTargetAtTime(vel, t, P.att / 2.2);
    } else a.setTargetAtTime(vel, t, 0.03);
    this.f.frequency.setTargetAtTime(lerp(P.lp[0], P.lp[1], vel) * clamp(0.6 + f / 900, 0.7, 1.6), t, P.att);
    if (long) { a.setTargetAtTime(vel * 0.78, t + dur * 0.35, dur * 0.3); this.vg.gain.setTargetAtTime(0, t, 0.02); this.vg.gain.setTargetAtTime(P.vib[1], t + Math.min(0.35, dur * 0.3), 0.18); }
    else this.vg.gain.setTargetAtTime(P.vib[1] * 0.25, t, 0.05);
    this.end = t + dur; this.last = t + dur; this.on = true;
  }
  rest(t) { if (this.ok && !this.v.dying) this.amp.gain.setTargetAtTime(0, t, this.P.rel / 2); this.on = false; }
  free(t = 0.2) { if (this.ok) this.E.release(this.v, t); this.ok = false; }
}

const ARP = { 6: [0, 1, 2, 3, 2, 1], 8: [0, 1, 2, 3, 4, 3, 2, 1], 10: [0, 1, 2, 3, 4, 3, 2, 3, 2, 1] };
const PERC = { // [eighth, drum, level, chance], per bar length
  soft: { 6: [[0, 'frame', 0.3, 0.8], [3, 'frameHi', 0.3, 0.7], [5, 'shaker', 0.5, 0.5], [2, 'shaker', 0.6, 0.6]], 8: [[0, 'frame', 0.3, 0.8], [4, 'frameHi', 0.35, 0.8], [2, 'shaker', 0.5, 0.6], [6, 'shaker', 0.5, 0.6]] },
  stomp: { 6: [[0, 'stomp', 0.8, 1], [3, 'stomp', 0.6, 0.95], [5, 'clack', 0.3, 0.2]], 8: [[0, 'stomp', 0.8, 1], [4, 'stomp', 0.6, 0.95], [2, 'clack', 0.4, 0.35], [6, 'clack', 0.4, 0.5]] },
  march: { 6: [[0, 'frame', 0.35, 0.9]], 8: [[0, 'frame', 0.4, 0.95], [4, 'frameHi', 0.35, 0.8], [6, 'frameHi', 0.25, 0.35], [7, 'frameHi', 0.2, 0.3]] },
  war: { 6: [[0, 'deep', 0.85, 1], [3, 'frame', 0.7, 0.9], [2, 'frameHi', 0.6, 0.55], [5, 'frameHi', 0.6, 0.75], [4, 'shaker', 0.8, 0.5]] },
  sand: { 6: [[0, 'frame', 0.4, 0.9], [2, 'shaker', 0.6, 0.7], [3, 'frameHi', 0.3, 0.6], [5, 'shaker', 0.5, 0.7]], 8: [[0, 'frame', 0.5, 0.95], [3, 'frameHi', 0.4, 0.8], [6, 'frameHi', 0.35, 0.6], [4, 'frame', 0.25, 0.3], [2, 'shaker', 0.5, 0.5]] },
  slow: { 8: [[0, 'deep', 0.5, 0.5]] },
};

export class Piece {
  // out: destination node. o.solo: lead line only (a fiddler in the square rather than a band).
  constructor(E, theme, out, o = {}) {
    this.E = E; this.S = SCORE[theme]; this.theme = theme; this.o = o; this.ev = []; this.i = 0; this.lines = {}; this.t0 = -1; this.done = false; this.stopping = false; this.need = new Map(); this.asked = E.now;
    const S = this.S; this.out = E.G((S.vol ?? 0.8) * (o.vol ?? 1), out);
    if (o.hall !== 0) { this.send = E.G(S.dry ? 0.12 : 0.42); this.out.connect(this.send); this.send.connect(E.hallIn); }
    if (S.scatter) this.wander(); else this.perform();
    this.ev.sort((a, b) => a.t - b.t);
    const last = this.ev[this.ev.length - 1]; this.len = last ? last.t + (last.d || 1) : 1;
    for (const e of this.ev) if (e.k === 'n') { const s = noteStep(e.i, e.p); this.need.set(`${e.i}/${s}`, [e.i, s]); }
    for (const [i, s] of this.need.values()) E.bank.warmOne('note', i, s);
    if (S.perc && !o.solo) for (const n of new Set((Object.values(PERC[S.perc]).flat()).map((p) => p[1]))) E.bank.warm('drum', n);
  }
  ready() { for (const [i, s] of this.need.values()) if (!this.E.bank.has('note', i, s)) return false; return true; }
  add(k, t, i, p, d, v, x) { this.ev.push({ k, t: Math.max(0, t), i, p, d, v, x: x || 0 }); }

  perform() {
    const S = this.S, R = this.E.rand, o = this.o, pick = (a) => a[Math.floor(R() * a.length)];
    let set = pick(S.tunes); if (!o.solo && !S.dry && set.length < 3 && R() < 0.5) set = [...set, pick(set)];
    const human = S.stiff ? 0 : S.dry ? 0.006 : 0.011, never = S.never ?? -1, tr = S.tr || 0, off = this.theme === 'title' ? 0 : Math.floor(R() * S.lead.length);
    let T = 0.12, barNo = 0; const total = set.length;
    // Tempo is a property of the evening.
    const base = (30 / S.bpm) * (S.stiff ? 1 : 0.96 + R() * 0.08);
    set.forEach((name, si) => {
      const tune = TUNES[name], { notes, len } = parse(tune.a, tune.k), H = chords(tune.h), m = tune.m, bars = len / m, e8 = base / (tune.s || 1);
      const lead = S.lead[(si + off) % S.lead.length], line = LINES.has(lead), last = si === total - 1;
      // Clock: seconds at each eighth. Phrases breathe out in every fourth bar; the last bar of all nearly stops.
      const at = new Float64Array(len + 1); let t = T; 
      const intro = si === 0 && S.comp && !o.solo && !S.dry && S.perc !== 'war' ? m : 0; if (intro) t += m * e8;
      const start = t;
      for (let i = 0; i <= len; i++) { at[i] = t; const b = Math.floor(i / m), u = (i % m) / m, rub = S.rub || 0; let d = e8 * (1 + rub * (b % 4 === 3 ? 0.5 + u : b % 4 === 1 ? -0.35 : 0)); if (last && b >= bars - 1) d *= 1 + rub * 5 * u; t += d; }
      const when = (x) => { const i = Math.min(len, Math.floor(x)), f = x - i; let v = at[i] + (i < len ? (at[i + 1] - at[i]) * f : f * e8); if (S.lilt && (tune.j ? x % 3 === 1 : x % 2 === 1)) v += S.lilt * e8; return v + (R() - 0.5) * 2 * human; };
      const arc = 0.78 + 0.22 * Math.sin((Math.PI * (si + 0.5)) / total), oct = (S.oct || 0) + (lead === 'harp' && si > 0 && R() < 0.4 ? -12 : 0);

      // Melody
      let bowed = 0;
      notes.forEach((n, ni) => {
        const beat = n.t % m, phr = (n.t / m) % 4, strong = beat === 0 ? 0.12 : beat % 2 ? -0.1 : 0;
        let v = clamp((0.6 + strong + 0.1 * Math.sin((Math.PI * phr) / 4) + (S.stiff ? 0 : (R() - 0.5) * 0.14)) * arc, 0.15, 1), p = n.p + tr + oct;
        if (p % 12 === never) return;
        // Second time round, leave some of the small notes for the listener to fill in.
        if (!line && si > 0 && n.d <= 2 && beat !== 0 && ni < notes.length - 2 && R() < 0.12) return;
        const t0 = when(n.t), d = Math.max(0.08, when(n.t + n.d) - t0), g = S.grace ?? 0.13;
        const nx = notes[ni + 1], pv = notes[ni - 1];
        if (line) {
          const gap = nx ? nx.t > n.t + n.d : true, slur = S.dry ? (bowed = (bowed + 1) % 4) !== 0 && beat !== 0 && R() < 0.75 : pv && pv.t + pv.d === n.t && beat !== 0 && Math.abs(pv.p - n.p) <= 5;
          if (S.dry && n.d >= 2 && R() < 0.3 && t0 > 0.1) { const c = 0.045; this.add('l', t0, lead, p, c, v, 0); this.add('l', t0 + c, lead, p + 2, c, v, 1); this.add('l', t0 + 2 * c, lead, p, d - 2 * c, v, 1); }
          else if (S.dry && n.d === 3 && R() < 0.5) for (let k = 0; k < 3; k++) this.add('l', t0 + (d * k) / 3, lead, p, d / 3, v * (k ? 0.8 : 1), 0);
          else if (!S.dry && n.d >= 3 && pv && R() < g) { this.add('l', t0, lead, p + (R() < 0.7 ? 2 : -2), 0.07, v * 0.8, 1); this.add('l', t0 + 0.07, lead, p, d - 0.07, v, 1); }
          else this.add('l', t0, lead, p, d, v, slur ? 1 : 0);
          if (gap) this.add('r', t0 + d - 0.03, lead);
          if (S.organum) { this.add('l', t0 + 0.03, lead + '#2', p - (R() < 0.12 ? 7 : 5), d, v * S.organum, slur ? 1 : 0); if (gap) this.add('r', t0 + d, lead + '#2'); }
          if (S.echo) { const dl = m * e8 * 0.5; this.add('l', t0 + dl, lead + '#2', p, d, v * S.echo, slur ? 1 : 0); if (gap) this.add('r', t0 + d + dl, lead + '#2'); }
        } else {
          if (n.d >= 2 && R() < g && t0 > 0.1) this.add('n', t0 - 0.07, lead, p + (R() < 0.6 ? 2 : -1), 1, v * 0.4);
          this.add('n', t0, lead, p, d, v);
          if (n.d >= 4 && R() < 0.22 && !S.stiff) this.add('n', t0 + d * 0.5, lead, p + 12, d, v * 0.28);
          if (S.phase) this.add('n', start + (t0 - start) * S.phase[1], S.phase[0], p - 12, d, v * S.phase[2], 0.5);
        }
        // A plucked voice shadowing a sung one an octave down, now and then.
        if (line && !S.dry && !S.organum && S.lead.includes('harp') && beat === 0 && R() < 0.5) this.add('n', t0, 'harp', p - 12, d, v * 0.35);
      });
      if (o.solo) { T = t; return; }

      if (S.over && si > 0) for (const n of parse(TUNES[S.over[1]].a, TUNES[S.over[1]].k).notes) { this.add('l', when(n.t), S.over[0], n.p + tr - 12, n.d * e8, S.over[2] * arc, 0); this.add('r', when(n.t + n.d) - 0.1, S.over[0]); }

      // Accompaniment
      const hit = (x, p, v, d) => { while (p % 12 === never) p += 2; this.add('n', typeof x === 'number' && x >= 0 ? when(x) : start + x * e8, S.comp[0], p, d || 1, v * S.comp[2] * arc * (0.85 + R() * 0.3), -0.18); };
      const low = S.comp ? S.comp[3] : 45, voice = (c, k) => { let r = low + ((c.r + tr - low) % 12 + 12) % 12; return r + [0, 7, 12, 12 + c.third, 19][k]; };
      for (let b = intro ? -1 : 0; b < bars; b++) {
        const hs = H[Math.max(0, b) % H.length], ch = (x) => hs[Math.min(hs.length - 1, Math.floor((x / m) * hs.length))], b0 = b * m, fade = b < 0 ? 0.75 : 1;
        if (S.comp) switch (S.comp[1]) {
          case 'arp': for (let x = 0; x < m; x++) if (x === 0 || R() < (si === 0 ? 0.62 : 0.8)) hit(b0 + x, voice(ch(x), (ARP[m] || ARP[8])[x]), (x === 0 ? 1.1 : 0.75) * fade); break;
          case 'sparse': hit(b0, voice(ch(0), 0), fade); if (R() < 0.6) hit(b0 + m / 2, voice(ch(m / 2), 2), 0.75 * fade); if (R() < 0.35) hit(b0 + m - 2, voice(ch(m - 2), 3), 0.7 * fade); break;
          case 'roll': for (let k = 0; k < 4; k++) hit(b0 + k * 0.14, voice(ch(0), k), (1 - k * 0.08) * fade); if (hs.length === 1 && R() < 0.7) hit(b0 + m / 2, voice(ch(m / 2), 1), 0.7 * fade); break;
          case 'boom': { const P = m === 8 ? [[0, 0], [2, 9], [4, 1], [6, 9]] : tune.j ? [[0, 0], [2, 9], [3, 1], [5, 9]] : [[0, 0], [2, 9], [4, 9]]; for (const [x, k] of P) { if (k < 9) hit(b0 + x, voice(ch(x), k), 1.15 * fade); else if (R() < 0.92) { hit(b0 + x, voice(ch(x), 2), 0.65 * fade); hit(b0 + x + 0.05, voice(ch(x), 3), 0.6 * fade); } } break; }
          case 'alberti': for (let x = 0; x < m; x++) hit(b0 + x, voice(ch(x), [0, 4, 3, 4][x % 4]) , (x % 4 ? 0.7 : 1) * fade); break;
          case 'pulse': for (const x of [0, 3]) hit(b0 + x, voice(ch(x), x ? 1 : 0), fade); break;
          case 'poly': for (let x = 0; x < m; x += 1.5) if (R() < 0.85) hit(b0 + x, voice(ch(Math.floor(x)), [0, 2, 3, 1][(x / 1.5) | 0]), 0.85 * fade); if (R() < 0.5) hit(b0 + 3, voice(ch(3), 4), 0.6 * fade); break;
        }
        if (S.bass && b >= 0) this.add('n', when(b0), 'bass', voice(ch(0), 0) - (voice(ch(0), 0) > 47 ? 12 : 0), 2, S.bass * arc, 0);
        const on = b < 0 ? start - m * e8 : when(b0);
        if (S.perc && PERC[S.perc][m] && (si > 0 || S.perc === 'war' || S.perc === 'stomp')) for (const [x, n, v, p] of PERC[S.perc][m]) if (b >= 0 && R() < p) this.add('d', when(b0 + x), n, 0, 0.2, v * arc * (0.8 + R() * 0.3));
        if (S.toll && b >= 0 && barNo % S.toll[3] === 0) this.add('n', on, S.toll[0], S.toll[1] + tr, 4, S.toll[2] * (S.toll[3] === 1 ? 0.5 + 0.5 * Math.abs(Math.sin(barNo * 0.21)) : 1), 0.25);
        if (b >= 0) barNo++;
      }
      if (S.drone) for (let x = 0; x < len; x += m * 4) S.drone[1].forEach((p, k) => this.add('l', at[x] + k * 0.4, `${S.drone[0]}~${k}`, p + tr, m * 4 * e8 * 0.92, S.drone[2] * (0.8 + 0.4 * R()), 1));
      T = t + (last || S.dry || S.perc === 'war' ? 0 : m * e8 * (R() < 0.5 ? 0.5 : 1));
      if (last && !S.dry && S.perc !== 'war') { // set it down gently
        const c = H[H.length - 1][0], end = at[len] + 0.05; if (S.comp) [0, 1, 2, 4].forEach((k, j) => this.add('n', end + j * 0.09, S.comp[0], voice(c, k), 3, S.comp[2] * 0.8, -0.15));
        if (S.toll && S.toll[3] > 1) this.add('n', end + 0.4, S.toll[0], S.toll[1] + tr, 5, S.toll[2], 0.25);
        T = end + 3;
      }
      if (last) for (const l of new Set(this.ev.filter((e) => e.k === 'l').map((e) => e.i))) this.add('r', at[len] - 0.02 + (l.includes('~') ? 1.5 : 0), l);
    });
  }
  // For places with nobody in them: single notes, chosen by a slow walk, with room to hear each one end.
  wander() {
    const S = this.S, C = S.scatter, R = this.E.rand, end = lerp(C.len[0], C.len[1], R()); let t = 1.5, k = Math.floor(C.pool.length / 2);
    const motif = [76, 72, 74, 71, 69];
    while (t < end) {
      if (R() < 0.2) { const n = R() < 0.4 ? 5 : R() < 0.6 ? 4 : 3, i = C.inst[0], o = R() < 0.5 ? 0 : -12; for (let j = 0; j < n; j++) { this.add('n', t, i, motif[j] + o, 3, 0.42 - j * 0.03, 0.2 - j * 0.1); t += 1.15 + R() * 0.25; } t += 3; }
      else { k = clamp(k + Math.floor(R() * 5) - 2, 0, C.pool.length - 1); this.add('n', t, C.inst[R() < 0.7 ? 0 : 1], C.pool[k], 3, 0.25 + R() * 0.3, R() * 0.9 - 0.45); if (R() < 0.3) this.add('n', t + 0.18, C.inst[0], C.pool[clamp(k + 2, 0, C.pool.length - 1)], 3, 0.2, R() * 0.9 - 0.45); }
      t += lerp(C.gap[0], C.gap[1], R() * R());
    }
    if (S.toll) for (let x = 6 + R() * 6; x < end; x += S.toll[3] * (1.6 + R() * 1.6)) this.add('n', x, S.toll[0], S.toll[1], 8, S.toll[2] * (0.6 + R() * 0.4), 0);
    if (S.drone) S.drone[1].forEach((p, j) => { for (let x = j * 5; x < end - 6; x += 17 + R() * 8) { this.add('l', x, `${S.drone[0]}~${j}`, p, 11, S.drone[2] * (0.6 + R() * 0.6), 1); this.add('r', x + 11, `${S.drone[0]}~${j}`); } });
  }

  start(t) { this.t0 = t; }
  tick(now) {
    if (this.done) return; const E = this.E, S = this.S;
    if (this.t0 < 0) { if (this.ready() || now - this.asked > 5) this.start(now + 0.1); else return; }
    if (this.stopping) { if (now > this.stopAt) this.dispose(); return; }
    // After a hitch or a suspended tab, take up where we left off rather than hurrying to catch up.
    const e0 = this.ev[this.i]; if (e0 && this.t0 + e0.t < now - 0.2) this.t0 = now - e0.t + 0.05;
    while (this.i < this.ev.length) {
      const e = this.ev[this.i], t = this.t0 + e.t; if (t > now + AHEAD) break; this.i++;
      if (e.k === 'n') E.note(e.i, e.p, { when: t, gain: e.v * 1.3, pan: e.x * 0.9 + (e.p - 66) * 0.006, out: this.out, prio: e.v > 0.4 ? 2 : 1, cents: (S.flat && e.i === 'churchbell' ? S.flat : 0) });
      else if (e.k === 'd') E.drum(e.i, { when: t, gain: e.v, out: this.out, prio: 1, rate: 0.98 + E.rand() * 0.04 });
      else if (e.k === 'l') (this.lines[e.i] ||= this.line(e.i)).note(Math.max(t, now + 0.02), e.p, e.d, e.v, !!e.x);
      else this.lines[e.i]?.rest(t);
    }
    if (this.i >= this.ev.length && now > this.t0 + this.len + 4) this.dispose();
  }
  line(id) { const base = id.split(/[~#]/)[0], second = id.includes('#'), k = +(id.split('~')[1] || 0); return new Line(this.E, base, this.out, second ? { pan: this.S.echo ? 0.6 : 0.35 } : id.includes('~') ? { pan: k ? 0.3 : -0.3 } : {}); }
  stop(fade = 3) {
    if (this.stopping || this.done) return; this.stopping = true; const E = this.E, n = E.now; this.stopAt = n + fade + 0.1;
    if (this.t0 < 0) return this.dispose();
    const g = this.out.gain; g.cancelScheduledValues(n); g.setValueAtTime(g.value, n); g.linearRampToValueAtTime(0, n + fade);
  }
  dispose() {
    if (this.done) return; this.done = true; for (const k in this.lines) this.lines[k].free(0.1);
    for (const v of this.E.voices) if (v.cat === 'mus' && v.out === this.out) this.E.release(v, 0.05);
    this.out.disconnect(); this.send?.disconnect();
  }
}

export class Music {
  constructor(E) { this.E = E; this.theme = null; this.piece = null; this.old = []; this.at = 0; this.ended = {}; this.duckT = 0; }
  set(theme) {
    if (theme !== null && !SCORE[theme]) theme = null;
    if (theme === this.theme) return; const n = this.E.now, urgent = theme === 'danger';
    if (this.piece) { this.ended[this.theme] = n; this.piece.stop(urgent ? 1 : this.theme === 'danger' ? 2.5 : 4.5); this.old.push(this.piece); this.piece = null; }
    this.theme = theme; if (!theme) return;
    const S = SCORE[theme], w = S.wait || [3.5, 9], r = this.E.rand;
    this.at = n + lerp(w[0], w[1], r());
    // Walking back and forth over a border should not restart the band each time.
    if (!S.wait && this.ended[theme] !== undefined) this.at = Math.max(this.at, this.ended[theme] + S.rest[0] * 0.6);
  }
  tick() {
    const n = this.E.now; this.E.band = this.theme === 'tavern' && !!this.piece; // the fiddler in the corner sits in with the band
    for (let i = this.old.length - 1; i >= 0; i--) { this.old[i].tick(n); if (this.old[i].done) { this.old[i] = this.old[this.old.length - 1]; this.old.pop(); } }
    if (!this.theme) return;
    if (!this.piece) { if (n >= this.at) this.piece = new Piece(this.E, this.theme, this.E.duck); return; }
    this.piece.tick(n);
    if (this.piece.done) { const S = SCORE[this.theme]; this.piece = null; this.ended[this.theme] = n; this.at = n + lerp(S.rest[0], S.rest[1], this.E.rand()); }
  }
  // When a real bell speaks, the band waits for it.
  duck(sec, depth = 0.35) { const g = this.E.duck.gain, n = this.E.now; if (n + sec < this.duckT) return; this.duckT = n + sec; g.cancelScheduledValues(n); g.setTargetAtTime(depth, n, 0.12); g.setTargetAtTime(1, n + sec, 1.2); }
  stopAll() { this.piece?.dispose(); for (const p of this.old) p.dispose(); this.piece = null; this.old = []; this.theme = null; }
}
