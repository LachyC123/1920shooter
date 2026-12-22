// The struck and plucked half of the band, rendered to buffers and repitched across a few semitones.
// Bowed, blown and sung lines are live oscillators (see lines in music.js) because they must slide.

import { mtof, seconds, pluck, body, modal, noise, tone, grains, level, fadeEnds, lerp, drive, highpass, creak } from './dsp.js';
import { bellInto } from './bell.js';

const box = [[112, 6, 0.25], [221, 5, 0.3], [430, 3.5, 0.16]];
// step: semitones between samples. render(b, sr, R, f, midi)
export const INSTR = {
  // Gut-strung lap harp: warm, slow to fade. The voice of Amberlow.
  harp: { step: 3, dur: 3.4, lvl: 0.1, render(b, sr, R, f) { pluck(b, sr, R, { f, T: Math.min(3.2, 520 / f + 1.5), bright: 0.42, pos: 0.31, tone: 1500 }); noise(b, sr, R, { dur: 0.02, d: 0.012, type: 'lp', f: 900, vol: 0.12 }); body(b, sr, box); } },
  // Wire-strung lute: closer, woodier, a nail on the string.
  lute: { step: 3, dur: 2, lvl: 0.1, render(b, sr, R, f) { pluck(b, sr, R, { f, T: Math.min(1.9, 260 / f + 0.8), bright: 0.62, pos: 0.16, tone: 2600 }); pluck(b, sr, R, { f: f * 1.0022, T: Math.min(1.7, 240 / f + 0.7), bright: 0.5, pos: 0.18, tone: 2200, vol: 0.6 }); body(b, sr, [[180, 5, 0.3], [330, 4, 0.25], [610, 3, 0.12]]); } },
  // Hammered dulcimer: paired courses a few cents apart, struck with little spoons.
  dulcimer: { step: 3, dur: 2.8, lvl: 0.095, render(b, sr, R, f) { for (const c of [0.9988, 1.0013]) pluck(b, sr, R, { f: f * c, T: Math.min(2.7, 420 / f + 1.1), bright: 0.8, pos: 0.12, tone: 3400, vol: 0.7 }); modal(b, sr, { modes: [[820, 0.03, 0.12], [1460, 0.02, 0.08]] }); body(b, sr, [[240, 4, 0.2]]); } },
  oud: { step: 3, dur: 1.7, lvl: 0.11, render(b, sr, R, f) { pluck(b, sr, R, { f, T: Math.min(1.6, 200 / f + 0.6), bright: 0.36, pos: 0.12, tone: 1900 }); pluck(b, sr, R, { f: f * 0.998, T: Math.min(1.5, 180 / f + 0.55), bright: 0.3, pos: 0.13, vol: 0.7, tone: 1500 }); noise(b, sr, R, { dur: 0.012, d: 0.008, type: 'bp', f: 1900, vol: 0.2 }); body(b, sr, [[105, 5, 0.4], [210, 5, 0.35], [390, 3, 0.2]]); } },
  bass: { step: 4, dur: 2.4, lvl: 0.12, render(b, sr, R, f) { pluck(b, sr, R, { f, T: 2.2, bright: 0.2, pos: 0.36, tone: 700 }); body(b, sr, [[90, 4, 0.4], [180, 4, 0.2]]); } },
  // Music box: a steel comb. Tine modes 1 : 6.27, a click from the pin, a wooden lid under it.
  musicbox: { step: 4, dur: 2.2, lvl: 0.075, render(b, sr, R, f) { modal(b, sr, { modes: [[f, 2, 1], [f * 1.0016, 1.8, 0.4], [f * 2.0, 0.6, 0.07], [f * 6.27, 0.13, 0.13], [f * 17.5, 0.03, 0.05]], a: 0.0015 }); modal(b, sr, { modes: [[2300, 0.012, 0.09], [430, 0.05, 0.08]] }); } },
  glass: { step: 4, dur: 3.6, lvl: 0.06, render(b, sr, R, f) { modal(b, sr, { modes: [[f, 3.4, 1], [f * 1.003, 3, 0.5], [f * 2.32, 1.1, 0.16], [f * 4.25, 0.5, 0.07], [f * 6.63, 0.2, 0.03]], a: 0.012 }); } },
  marimba: { step: 4, dur: 1.2, lvl: 0.1, render(b, sr, R, f) { modal(b, sr, { modes: [[f, Math.min(1.1, 180 / f + 0.35), 1], [f * 3.98, 0.16, 0.2], [f * 9.3, 0.05, 0.08]], a: 0.002 }); noise(b, sr, R, { dur: 0.02, d: 0.014, type: 'lp', f: 1300, vol: 0.2 }); } },
  kalimba: { step: 4, dur: 1.8, lvl: 0.09, render(b, sr, R, f) { modal(b, sr, { modes: [[f, 1.6, 1], [f * 1.0021, 1.4, 0.35], [f * 5.4, 0.12, 0.16], [f * 8.9, 0.05, 0.07]], a: 0.001 }); noise(b, sr, R, { dur: 0.016, d: 0.01, type: 'bp', f: 1500, vol: 0.18 }); body(b, sr, [[260, 5, 0.25]]); } },
  handbell: { step: 4, dur: 2.6, lvl: 0.07, render(b, sr, R, f, m) { bellInto(b, sr, 0, m, 0.6, 2.4, 0.1); } },
  churchbell: { step: 5, dur: 6, lvl: 0.1, render(b, sr, R, f, m) { bellInto(b, sr, 0, m, 0.6, 6.5, 0.7); } },
  // The Low Bell heard through a great deal of earth.
  underbell: { step: 6, dur: 9, lvl: 0.1, render(b, sr, R, f, m) { bellInto(b, sr, 0, m, 0.6, 12, 1); for (let i = 0, y = 0, k = 0.09; i < b.length; i++) { y += k * (b[i] - y); b[i] = y * Math.min(1, i / (sr * 0.05)); } } },
};
// Unpitched. n = variants.
export const DRUMS = {
  frame: { n: 3, dur: 0.7, lvl: 0.13, render(b, sr, R) { tone(b, sr, { dur: 0.6, d: 0.42, a: 0.002, f: [0, 128, 0.12, 88, 1, 80], vol: 1 }); modal(b, sr, { modes: [[172, 0.2, 0.3], [255, 0.12, 0.18]] }); noise(b, sr, R, { dur: 0.05, d: 0.03, type: 'lp', f: 1500, vol: 0.3 }); } },
  frameHi: { n: 3, dur: 0.3, lvl: 0.07, render(b, sr, R) { modal(b, sr, { modes: [[330, 0.12, 0.7], [560, 0.08, 0.4], [870, 0.05, 0.25]] }); noise(b, sr, R, { dur: 0.05, d: 0.03, type: 'bp', f: 2300, vol: 0.5 }); } },
  deep: { n: 2, dur: 1.4, lvl: 0.16, render(b, sr, R) { tone(b, sr, { dur: 1.3, d: 1, a: 0.004, f: [0, 74, 0.1, 50, 1, 44], h: [0.35, 0.12], vol: 1 }); noise(b, sr, R, { dur: 0.09, d: 0.06, type: 'lp', f: 420, vol: 0.6 }); drive(b, 1.6); } },
  shaker: { n: 4, dur: 0.12, lvl: 0.028, render(b, sr, R) { noise(b, sr, R, { dur: 0.1, d: 0.06, a: 0.012, type: 'bp', f: 5200, q: 0.9, vol: 1 }); } },
  stomp: { n: 3, dur: 0.25, lvl: 0.07, render(b, sr, R) { modal(b, sr, { modes: [[92, 0.13, 1], [185, 0.07, 0.6], [410, 0.04, 0.3]] }); noise(b, sr, R, { dur: 0.04, d: 0.03, type: 'lp', f: 900, vol: 0.5 }); } },
  clack: { n: 3, dur: 0.12, lvl: 0.045, render(b, sr, R) { modal(b, sr, { modes: [[1240, 0.05, 1], [2110, 0.03, 0.6], [3350, 0.02, 0.3]] }); } },
};
export function renderNote(name, midi, sr, R) {
  const I = INSTR[name], b = seconds(sr, I.dur);
  I.render(b, sr, R, mtof(midi), midi); highpass(b, sr, 40);
  return level(fadeEnds(b, sr, 0.0002, 0.05), sr, I.lvl * 1.0, 0.8);
}
export function renderDrum(name, sr, R) {
  const I = DRUMS[name], b = seconds(sr, I.dur); I.render(b, sr, R);
  return level(fadeEnds(b, sr, 0.0002, 0.03), sr, I.lvl, 0.9);
}

// Impulse responses. Noise whose top end dies before its bottom, plus the reflections that tell you what the walls are.
export const SPACES = {
  out:      { T: 1.1, hf: 2600, wet: 0.16, pre: 0.02, sparse: 0.9, taps: [[0.11, 0.2], [0.27, 0.16], [0.46, 0.09]] },
  forest:   { T: 1.4, hf: 2000, wet: 0.2, pre: 0.012, sparse: 0.6, taps: [[0.05, 0.2], [0.085, 0.18], [0.14, 0.13]] },
  interior: { T: 0.42, hf: 3600, wet: 0.24, pre: 0.003, sparse: 0, taps: [[0.007, 0.5], [0.012, 0.4], [0.019, 0.35]] },
  cellar:   { T: 0.85, hf: 1700, wet: 0.32, pre: 0.004, sparse: 0, taps: [[0.009, 0.5], [0.017, 0.45], [0.026, 0.4]] },
  church:   { T: 4.4, hf: 3000, wet: 0.42, pre: 0.022, sparse: 0, taps: [[0.031, 0.25], [0.052, 0.22], [0.083, 0.16]] },
  nether:   { T: 1.9, hf: 1900, wet: 0.3, pre: 0.012, sparse: 0.2, taps: [[0.034, 0.3], [0.071, 0.2]] },
  cave:     { T: 3.2, hf: 1900, wet: 0.46, pre: 0.02, sparse: 0.2, taps: [[0.09, 0.4], [0.19, 0.3], [0.33, 0.22], [0.52, 0.12]] },
  deep:     { T: 6.8, hf: 1100, wet: 0.55, pre: 0.045, sparse: 0.1, taps: [[0.24, 0.3], [0.55, 0.24], [0.98, 0.15], [1.6, 0.08]] },
  hall:     { T: 2.6, hf: 3400, wet: 1, pre: 0.018, sparse: 0, taps: [[0.023, 0.2], [0.041, 0.16]] },
};
export function renderSpace(name, sr, R) {
  const S = SPACES[name], n = Math.ceil(sr * Math.min(7, S.T + S.pre + 0.1)), out = [new Float32Array(n), new Float32Array(n)];
  const p = Math.floor(S.pre * sr), rise = 0.12 * S.T * sr * (S.T > 2 ? 0.5 : 0.1);
  for (let c = 0; c < 2; c++) {
    const b = out[c]; let y = 0, y2 = 0, k = 0, e = 0, den = 1;
    for (let i = p; i < n; i++) {
      if (((i - p) & 63) === 0) {
        const t = (i - p) / sr, u = t / S.T;
        k = 1 - Math.exp((-6.283 * S.hf * Math.pow(0.12, u)) / sr); e = Math.exp(-6.9078 * u) * (1 - Math.exp(-(i - p) / (rise + 1)));
        den = S.sparse ? lerp(1 - S.sparse, 1, Math.min(1, u * 1.5)) : 1; // outdoors the early field is a few trees, not a wall
      }
      const w = den < 1 && R.f() > den * den ? 0 : R.f() * 2 - 1;
      y += k * (w / Math.sqrt(k) - y); y2 += 0.02 * (y - y2);
      b[i] = (y - y2) * e / den ** 0.5;
    }
    let en = 0; for (let i = 0; i < n; i++) en += b[i] * b[i];
    const g = 0.8 / Math.sqrt(en); for (let i = 0; i < n; i++) b[i] *= g;
    for (const [t, a] of S.taps) { // each tap a small smear, slightly different in each ear
      const i0 = Math.floor((t * (1 + (c ? 0.045 : 0) + R.f() * 0.01)) * sr), m = Math.floor(sr * 0.0025); let z = 0;
      const kk = 1 - Math.exp((-6.283 * S.hf) / sr);
      for (let i = 0; i < m && i0 + i < n; i++) { z += kk * ((R.f() * 2 - 1) - z); b[i0 + i] += z * a * 0.35 * (1 - i / m); }
    }
  }
  return out;
}
export { creak, grains };
