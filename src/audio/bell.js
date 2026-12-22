// The bell. Everything else in this folder is scenery.
//
// A cast bell is not a harmonic instrument. Its named partials, relative to the prime, are
//   hum 1/2 - prime 1 - tierce 6/5 (that minor third is why bells sound like news) - quint 3/2 - nominal 2
// then a long ladder of rim modes (superquint 3, octave nominal ~4.1, 5.3, 6.6 ...). The pitch you *name* is mostly
// an illusion built by your ear from nominal, superquint and octave nominal; these flash first and die first, so
// a note begins as a bright strike, settles into prime and tierce, and ends as hum. That order is the whole beauty.
// No bell is perfectly round, so each mode is really a pair a fraction of a hertz apart: the slow beating is the
// bell 'turning'. The pair is given a different phase in each ear, which makes it turn in space.

import { Rng, hash2 } from '../core/rng.js';
import { TAU, mtof, clamp, lerp, noise, modal, Svf, loudness, peak } from './dsp.js';

//          ratio  amp   decay  split(Hz)
const NAMED = [
  [0.5, 0.62, 1.0, 0.22],     // hum
  [1.0, 0.74, 0.6, 0.38],     // prime
  [1.195, 0.8, 0.7, 0.55],    // tierce, a shade under just
  [1.502, 0.24, 0.3, 0.8],    // quint
  [2.0, 1.0, 0.4, 0.7],       // nominal
  [2.514, 0.2, 0.2, 1.4],     // deciem
  [2.662, 0.2, 0.17, 1.7],    // undeciem
  [3.008, 0.78, 0.25, 0.9],   // superquint
  [4.075, 0.56, 0.17, 1.2],   // octave nominal
];
const RIM = [5.29, 6.63, 8.08, 9.65, 11.33, 13.12, 15.0, 16.98, 19.04, 21.2, 23.4, 25.8];
// A handbell is tuned like a flute, not a church: its own note, and a twelfth above it.
const HAND = [0.0, 1.35, 0.1, 0.04, 0.16, 0.05, 0.05, 0.42, 0.1];

export const SIZES = { hand: 0, shop: 0.12, ship: 0.32, parish: 0.58, church: 0.62, abbey: 0.75, great: 0.88, low: 1 };
export function bellSize(size, note) {
  if (typeof size === 'string') return SIZES[size] ?? 0.6;
  if (typeof size === 'number' && size === size) return clamp(size, 0, 1);
  return clamp((86 - note) / 50, 0, 0.95); // low notes come from big bells
}
export const bellDecay = (size) => 1.5 * Math.pow(20 / 1.5, size); // T60 of the hum: 1.5 s to 20 s
export const bellRate = (note, size) => (mtof(note) * (size < 0.3 ? 12 : 16) > 10500 || size < 0.3 ? 44100 : 24000);

// Returns { l, r, sr, T }. Deterministic per (note, size, crack): every bell in the world has its own face.
export function renderBell(note, size, crack = 0, opt = {}) {
  const f0 = mtof(note), T = (opt.T || bellDecay(size)) * lerp(1, 0.26, Math.sqrt(crack)), sr = opt.sr || bellRate(note, size);
  const R = new Rng(hash2(Math.round(note * 100), Math.round(size * 40), 1500 + Math.round(crack * 20)));
  const hand = clamp(1 - size / 0.3, 0, 1), n = Math.ceil(sr * Math.min(21.5, T * 1.02 + 0.05));
  const l = new Float32Array(n), r = new Float32Array(n);
  const contact = lerp(0.00005, 0.0004, size) * Math.sqrt(clamp(220 / f0, 0.4, 2)); // seconds the clapper touches the rim

  const part = (f, amp, dec, split) => {
    amp *= Math.exp(-Math.pow(f * contact, 2) * 2.2);
    if (f > sr * 0.44 || f < 18 || amp < 0.002) return;
    split = split * lerp(1.5, 0.75, size) * (0.75 + 0.5 * R.f()) + crack * (1.5 + 9 * R.f()) * (f > f0 * 0.7 ? 1 : 0.5);
    const bal = lerp(0.38 + 0.3 * R.f(), 0.95, crack), turn = (0.5 + 1.1 * R.f()) * (R.f() < 0.5 ? -1 : 1);
    if (crack) f *= 1 - crack * 0.02 * R.f();
    voice(f - split / 2, amp / (1 + bal), dec * T, 0, 0);
    voice(f + split / 2, (amp * bal) / (1 + bal), dec * T * 0.94, R.f() * 0.9, turn);
  };
  // One decaying phasor, written to both ears; `turn` rotates its phase in the right one.
  function voice(f, amp, dec, ph, turn) {
    const k = Math.exp(-6.9078 / (dec * sr)), w = (TAU * f) / sr, cr = Math.cos(w) * k, ci = Math.sin(w) * k;
    const len = Math.min(n, Math.ceil(dec * sr * (1 + Math.log10(Math.max(1e-3, amp)) / 3) * 1.12));
    const ct = Math.cos(turn), st = Math.sin(turn);
    let x = Math.cos(ph) * amp, y = Math.sin(ph) * amp;
    for (let i = 0; i < len; i++) { l[i] += y; r[i] += y * ct + x * st; const nx = x * cr - y * ci; y = x * ci + y * cr; x = nx; }
  }

  for (let i = 0; i < NAMED.length; i++) {
    const [q, a, d, s] = NAMED[i], amp = lerp(a, HAND[i], hand) * (0.88 + 0.24 * R.f());
    // Large bells carry longer, darker hums; in small ones everything is over together.
    const dec = lerp(Math.pow(d, lerp(0.72, 0.88, size)), i === 1 ? 1 : i === 7 ? 0.45 : d * 0.7, hand);
    const cents = i < 2 ? 0 : (R.f() - 0.5) * (i === 2 ? 14 : 7);
    part(f0 * q * Math.pow(2, cents / 1200), amp, dec, s);
  }
  for (let i = 0; i < RIM.length; i++) part(f0 * RIM[i] * (1 + (R.f() - 0.5) * 0.008), 0.46 * Math.pow(lerp(0.78, 0.86, size), i) * lerp(1, 0.28, hand), 0.125 * Math.pow(0.78, i), 1.6 + i * 0.4);
  // Unnamed modes: the clang of a big casting, a tight inharmonic cloud gone in half a second.
  const clang = Math.round(lerp(3, 16, size));
  for (let i = 0; i < clang; i++) part(f0 * (3.3 + 11 * R.f()), (0.05 + 0.13 * R.f()) * lerp(0.5, 1, size), 0.025 + 0.06 * R.f(), 3);

  // The clapper itself: iron on bronze, there and gone. Rendered mono, a touch of width afterwards.
  const m = new Float32Array(Math.ceil(sr * 0.2)), q = lerp(0.35, 1, size), z = lerp(1.5, 0.8, size);
  noise(m, sr, R, { dur: 0.03 * q + 0.006, d: 0.02 * q + 0.004, a: 0.0003, type: 'bp', f: [0, 4200 * z, 1, 1700 * z], q: 0.9, vol: lerp(0.32, 0.6, size) });
  modal(m, sr, { modes: [[1730 * z, 0.05 * q, 0.16], [2890 * z, 0.035 * q, 0.13], [4610 * z, 0.02, 0.1]], vol: lerp(0.6, 1, size) });
  if (size > 0.4) noise(m, sr, R, { dur: 0.1, d: 0.07, a: 0.002, type: 'lp', f: 170, q: 0.8, vol: size * 0.9 });
  for (let i = 0; i < m.length; i++) { l[i] += m[i]; r[i] += m[i > 5 ? i - 5 : i] * 0.92; }

  if (crack > 0.02) {
    // The lips of the crack slap together once a cycle for as long as the bell swings hard enough to close them.
    const H = new Svf().set(1500 + 900 * R.f(), 1.4, sr); let e = 0, z0 = 0, amp = 0;
    const rel = Math.exp(-1 / (0.0016 * sr)), ar = Math.exp(-1 / (0.03 * sr));
    for (let i = 0; i < n; i++) {
      const x = l[i]; amp = Math.max(Math.abs(x), amp * ar);
      if (z0 < 0 && x >= 0 && amp > 0.12) e = Math.min(1, (amp - 0.12) * 1.3);
      z0 = x; e *= rel; H.run((R.f() * 2 - 1) * e);
      const b = H.bp * crack * 1.5, c = Math.tanh(x * 2.5) * crack * 0.22;
      l[i] = x * (1 - crack * 0.3) + b + c; r[i] = r[i] * (1 - crack * 0.3) + b * 0.8 + c;
    }
  }
  // Attack: half a millisecond for a handbell, two for something you could stand up in.
  const at = Math.ceil(sr * lerp(0.0004, 0.002, size));
  for (let i = 0; i < at; i++) { const u = i / at; l[i] *= u; r[i] *= u; }
  const tail = Math.min(n >> 2, Math.ceil(sr * 0.6));
  for (let i = 0; i < tail; i++) { const u = i / tail; l[n - 1 - i] *= u; r[n - 1 - i] *= u; }
  const g = Math.min(0.24 / Math.max(1e-5, loudness(l, sr, 0.12)), 0.95 / Math.max(peak(l), peak(r)));
  for (let i = 0; i < n; i++) { l[i] *= g; r[i] *= g; }
  return { l, r, sr, T };
}

// Mix a small mono bell into another buffer (jingles, music box lids, the letter chime).
export function bellInto(b, sr, t, note, vol, T = 2.2, size = 0.12) {
  const B = renderBell(note, size, 0, { sr, T }), i0 = Math.floor(t * sr), n = Math.min(B.l.length, b.length - i0);
  for (let i = 0; i < n; i++) b[i0 + i] += (B.l[i] + B.r[i]) * 0.5 * vol * 3;
}
