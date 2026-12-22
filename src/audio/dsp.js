// Pure DSP toolkit. Nothing here touches WebAudio: every function writes into a Float32Array, so any
// sound can be rendered and measured in plain Node. All times are seconds, all frequencies Hz.
//
// Why render to buffers at all? A bell wants thirty partials that each beat and die at their own pace.
// As live oscillators that is thirty voices a note; as a buffer it is one, and it costs a few milliseconds once.

export const TAU = Math.PI * 2;
export const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const seconds = (sr, s) => new Float32Array(Math.max(8, Math.ceil(sr * s)));

// Percussive envelope: raised-cosine attack, exponential fall reaching -60 dB after `d`.
const K60 = 6.9078;
export const perc = (t, a, d) => (t < 0 ? 0 : t < a ? 0.5 - 0.5 * Math.cos((Math.PI * t) / a) : Math.exp((-K60 * (t - a)) / d));
// Sustained envelope over [0, dur] with soft shoulders.
export const swell = (t, dur, a, r) => (t <= 0 || t >= dur ? 0
  : Math.min(1, t < a ? 0.5 - 0.5 * Math.cos((Math.PI * t) / a) : 1, t > dur - r ? 0.5 - 0.5 * Math.cos((Math.PI * (dur - t)) / r) : 1));
// Curve through [t0,v0, t1,v1, ...], eased between points: throats and hands do not move in straight lines.
export function curve(p, t) {
  if (t <= p[0]) return p[1];
  for (let i = 2; i < p.length; i += 2) if (t < p[i]) { const u = (t - p[i - 2]) / (p[i] - p[i - 2]); return p[i - 1] + (p[i + 1] - p[i - 1]) * u * u * (3 - 2 * u); }
  return p[p.length - 1];
}
const val = (v, u) => (typeof v === 'number' ? v : typeof v === 'function' ? v(u) : curve(v, u));

// Topology-preserving state variable filter: stable under fast cutoff sweeps.
export class Svf {
  constructor() { this.a = 0; this.b = 0; this.g = 0; this.k = 1; this.lp = 0; this.bp = 0; this.hp = 0; }
  set(f, q, sr) { this.g = Math.tan(Math.PI * clamp(f, 10, sr * 0.46) / sr); this.k = 1 / q; this.d = 1 / (1 + this.g * (this.g + this.k)); return this; }
  run(x) {
    const hp = (x - (this.g + this.k) * this.a - this.b) * this.d;
    const v1 = this.g * hp, bp = v1 + this.a; this.a = bp + v1;
    const v2 = this.g * bp, lp = v2 + this.b; this.b = lp + v2;
    this.hp = hp; this.bp = bp * this.k; this.lp = lp;
    return lp;
  }
}

// A decaying or shaped tone. f: number, breakpoints over 0..1 of dur, or function of 0..1.
// h: harmonic amplitudes; am: [rate, depth]; vib: [rate, depth in semitones].
export function tone(b, sr, o) {
  const t0 = o.t || 0, dur = o.dur, a = o.a ?? 0.002, d = o.d ?? dur, vol = o.vol ?? 1, h = o.h;
  const i0 = Math.max(0, Math.floor(t0 * sr)), n = Math.min(b.length - i0, Math.floor(dur * sr));
  let ph = o.ph || 0;
  const vr = o.vib ? o.vib[0] : 0, vd = o.vib ? o.vib[1] / 12 : 0;
  let f = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sr, u = i / n;
    if ((i & 15) === 0) { f = val(o.f, u); if (vr) f *= Math.pow(2, vd * Math.sin(TAU * vr * t)); }
    ph += f / sr; if (ph > 1) ph -= Math.floor(ph);
    let s = Math.sin(TAU * ph);
    if (h) for (let k = 0; k < h.length; k++) if (h[k] && f * (k + 2) < sr * 0.45) s += h[k] * Math.sin(TAU * ph * (k + 2));
    let e = o.env ? val(o.env, u) : o.r ? swell(t, dur, a, o.r) : perc(t, a, d);
    if (!o.env && !o.r && i > n - 64) e *= (n - i) / 64;
    if (o.am) e *= 1 - o.am[1] * (0.5 + 0.5 * Math.cos(TAU * o.am[0] * t));
    b[i0 + i] += s * e * vol;
  }
}

// Filtered noise. type lp|bp|hp, f may sweep, tint 0 white .. 1 pinkish.
export function noise(b, sr, R, o) {
  const i0 = Math.max(0, Math.floor((o.t || 0) * sr)), n = Math.min(b.length - i0, Math.floor(o.dur * sr));
  const a = o.a ?? 0.002, d = o.d ?? o.dur, q = o.q ?? 0.8, vol = o.vol ?? 1, type = o.type || 'lp', tint = o.tint || 0;
  const F = new Svf(); let p = 0;
  for (let i = 0; i < n; i++) {
    const u = i / n, t = i / sr;
    if ((i & 15) === 0) F.set(val(o.f, u), q, sr);
    let w = R.f() * 2 - 1;
    if (tint) { p = p * 0.92 + w * 0.39; w = lerp(w, p, tint); }
    F.run(w);
    let e = o.env ? val(o.env, u) : o.r ? swell(t, o.dur, a, o.r) : perc(t, a, d);
    if (!o.env && !o.r && i > n - 64) e *= (n - i) / 64;
    if (o.am) e *= 1 - o.am[1] * (0.5 + 0.5 * Math.cos(TAU * o.am[0] * t));
    b[i0 + i] += (type === 'bp' ? F.bp : type === 'hp' ? F.hp : F.lp) * e * vol;
  }
}

// Struck object: modes are [freq, T60, amp]. `soft` is the mallet contact time; soft mallets starve high modes.
export function modal(b, sr, o) {
  const i0 = Math.floor((o.t || 0) * sr), vol = o.vol ?? 1, soft = o.soft ?? 0.0002, a = Math.max(1, Math.floor((o.a ?? 0.0006) * sr));
  if (i0 < 0) return;
  for (const [f, T, amp] of o.modes) {
    if (f > sr * 0.45) continue;
    const g = amp * vol * Math.exp(-Math.pow(f * soft, 2) * 6);
    const n = Math.min(b.length - i0, Math.floor(T * 1.15 * sr));
    const r = Math.exp(-K60 / (T * sr)), c = 2 * r * Math.cos((TAU * f) / sr), r2 = r * r;
    // y[n] = r^n sin(wn): starts at zero, so there is no click to hide.
    let y1 = 0, y2 = (-Math.sin((TAU * f) / sr) / r) * g;
    for (let i = 1; i < n; i++) {
      const y = c * y1 - r2 * y2; y2 = y1; y1 = y;
      b[i0 + i] += i < a ? (y * i) / a : y;
    }
  }
}
// Convenience: scatter a mode set by a few percent so two pots never break alike.
export const scatter = (R, modes, amt = 0.06, amp = 0.3) => modes.map(([f, T, a]) => [f * (1 + (R.f() * 2 - 1) * amt), T * (0.8 + 0.4 * R.f()), a * (1 - amp * R.f())]);

// A spray of tiny impacts: gravel, crackle, dry leaves, shards. dens(u) shapes how many land when.
export function grains(b, sr, R, o) {
  const t0 = o.t || 0, vol = o.vol ?? 1;
  for (let k = 0; k < o.n; k++) {
    let u = R.f(); if (o.bias) u = Math.pow(u, o.bias);
    const f = o.f0 * Math.pow(o.f1 / o.f0, R.f()), d = lerp(o.d0 ?? 0.003, o.d1 ?? 0.012, R.f());
    const v = vol * (0.25 + 0.75 * R.f() * R.f()) * (o.fade ? 1 - u * o.fade : 1), t = t0 + u * o.dur;
    if (o.tonal) modal(b, sr, { t, vol: v, modes: [[f, d * 3, 1], [f * (1.4 + R.f()), d * 2, 0.5]] });
    else noise(b, sr, R, { t, dur: d * 1.6, d, a: 0.0004, type: 'bp', q: o.q ?? 1.6, f, vol: v * 1.8 });
  }
}

// Water: each bubble is a sine that rises as it shrinks (Minnaert). The whole sound of a stream is these.
export function bubbles(b, sr, R, o) {
  for (let k = 0; k < o.n; k++) {
    let u = R.f(); if (o.bias) u = Math.pow(u, o.bias);
    const f = o.f0 * Math.pow(o.f1 / o.f0, R.f()), d = clamp(22 / f, 0.012, 0.09) * (0.7 + R.f() * 0.8);
    const up = 1 + R.f() * (o.rise ?? 0.6);
    tone(b, sr, { t: (o.t || 0) + u * o.dur, dur: d, d: d * 0.9, a: 0.0015, f: [0, f, 1, f * up], vol: (o.vol ?? 1) * (0.2 + 0.8 * R.f() * R.f()) });
  }
}

// Karplus-Strong string with a box. bright 0..1, pos = plucking point, T = T60 of the fundamental.
export function pluck(b, sr, R, o) {
  const f = o.f, i0 = Math.floor((o.t || 0) * sr), T = o.T ?? 2.5, bright = o.bright ?? 0.5, vol = o.vol ?? 1;
  const damp = clamp(0.5 - 0.42 * bright, 0.04, 0.5);
  const period = sr / f - damp, N = Math.floor(period - 0.2), fr = period - N, C = (1 - fr) / (1 + fr);
  if (N < 4) return;
  const line = new Float32Array(N), ex = new Float32Array(N);
  // Excitation: filtered noise plus a pick impulse, comb-notched by where the finger is.
  const cut = clamp((o.tone ?? 2600) * (0.5 + bright) + f * 1.5, 300, sr * 0.42), k = 1 - Math.exp((-TAU * cut) / sr);
  let l1 = 0, l2 = 0, mean = 0;
  for (let i = 0; i < N; i++) { l1 += k * ((R.f() * 2 - 1) * 0.7 + (i < N * 0.5 ? 0.6 : -0.6) - l1); l2 += k * (l1 - l2); ex[i] = l2; mean += l2; }
  mean /= N; let pk = 1e-6;
  const P = Math.max(1, Math.floor(N * (o.pos ?? 0.23)));
  for (let i = 0; i < N; i++) { line[i] = ex[i] - ex[(i + P) % N]; pk = Math.max(pk, Math.abs(line[i])); }
  const gainIn = vol / pk, g = Math.pow(10, (-3 / T) / f);
  for (let i = 0; i < N; i++) line[i] *= gainIn;
  const n = Math.min(b.length - i0, Math.floor(T * 1.1 * sr)), a = Math.floor(0.0012 * sr);
  let idx = 0, prev = 0, apx = 0, apy = 0;
  // Gentle glide: a hard-plucked string starts a hair sharp. Done by the caller through playbackRate if wanted.
  for (let i = 0; i < n; i++) {
    const x = line[idx], s = g * ((1 - damp) * x + damp * prev); prev = x;
    const y = C * s + apx - C * apy; apx = s; apy = y;
    line[idx] = y; if (++idx === N) idx = 0;
    b[i0 + i] += (i < a ? (x * i) / a : x) * (i > n - 400 ? (n - i) / 400 : 1);
  }
}
// Resonant body: sums band-passed copies of the signal back in. res = [[f, q, amt], ...]
export function body(b, sr, res, dry = 1) {
  const F = res.map(([f, q]) => new Svf().set(f, q, sr));
  for (let i = 0; i < b.length; i++) { const x = b[i]; let y = x * dry; for (let k = 0; k < F.length; k++) { F[k].run(x); y += F[k].bp * res[k][2]; } b[i] = y; }
}

// Source-filter throat for anything with lungs. f0 in Hz (curve ok), formants [[freq curve, q, amp], ...],
// breath mixes noise into the glottis, rough adds period-to-period jitter, am = flutter.
export function throat(b, sr, R, o) {
  const i0 = Math.floor((o.t || 0) * sr), n = Math.min(b.length - i0, Math.floor(o.dur * sr)), vol = o.vol ?? 1;
  const F = o.formants.map(() => new Svf()), breath = o.breath ?? 0.1, rough = o.rough ?? 0.02, open = o.open ?? 0.6;
  let ph = 0, jit = 1, shim = 1, f0 = 100, tilt = 0;
  const tk = 1 - Math.exp((-TAU * (o.tilt ?? 2400)) / sr);
  for (let i = 0; i < n; i++) {
    const u = i / n, t = i / sr;
    if ((i & 15) === 0) {
      f0 = val(o.f, u); if (o.vib) f0 *= Math.pow(2, (o.vib[1] / 12) * Math.sin(TAU * o.vib[0] * t) * Math.min(1, u * 4));
      for (let k = 0; k < F.length; k++) F[k].set(val(o.formants[k][0], u), o.formants[k][1], sr);
    }
    ph += (f0 * jit) / sr;
    if (ph >= 1) { ph -= 1; jit = 1 + (R.f() * 2 - 1) * rough; shim = 1 - R.f() * rough * 2.5; }
    // Rosenberg-ish pulse, differentiated by construction.
    const g = ph < open ? Math.sin((Math.PI * ph) / open) * (1 - 1.7 * ph / open) : -0.25 * Math.exp(-(ph - open) * 14);
    let x = g * shim * (1 - breath) + (R.f() * 2 - 1) * breath * (0.35 + 0.65 * (ph < open ? 1 : 0.3));
    tilt += tk * (x - tilt); x = tilt;
    let y = 0; for (let k = 0; k < F.length; k++) { F[k].run(x); y += F[k].bp * o.formants[k][2]; }
    let e = o.env ? val(o.env, u) : swell(t, o.dur, o.a ?? 0.02, o.r ?? 0.05);
    if (o.am) e *= 1 - o.am[1] * (0.5 + 0.5 * Math.cos(TAU * o.am[0] * t));
    b[i0 + i] += y * e * vol;
  }
}

// Stick-slip: a dry hinge, a mast, a laden rope. Rate wanders; each slip kicks the wood.
export function creak(b, sr, R, o) {
  const T0 = o.t || 0; let t = T0; const end = t + o.dur, modes = o.modes || [[310, 0.05, 1], [640, 0.035, 0.8], [1130, 0.02, 0.6], [1900, 0.012, 0.35]];
  while (t < end) {
    const u = (t - T0) / o.dur, rate = val(o.rate, u), e = Math.sin(Math.PI * clamp(u, 0, 1)) ** 0.6;
    const bend = 1 + (rate - 60) * 0.0012;
    modal(b, sr, { t, vol: (o.vol ?? 1) * e * (0.55 + 0.45 * R.f()), modes: modes.map(([f, d, a]) => [f * bend, d, a]) });
    t += (1 / rate) * (0.86 + 0.28 * R.f());
  }
}

export function gain(b, g) { for (let i = 0; i < b.length; i++) b[i] *= g; return b; }
export function peak(b) { let m = 0; for (let i = 0; i < b.length; i++) { const v = Math.abs(b[i]); if (v > m) m = v; } return m; }
export function lowpass(b, sr, f, q = 0.707) { const F = new Svf().set(f, q, sr); for (let i = 0; i < b.length; i++) b[i] = F.run(b[i]); return b; }
export function highpass(b, sr, f, q = 0.707) { const F = new Svf().set(f, q, sr); for (let i = 0; i < b.length; i++) { F.run(b[i]); b[i] = F.hp; } return b; }
export function drive(b, k) { const m = 1 / Math.tanh(k); for (let i = 0; i < b.length; i++) b[i] = Math.tanh(b[i] * k) * m; return b; }
export function fadeEnds(b, sr, a = 0.0004, r = 0.008) {
  const na = Math.min(b.length, Math.floor(a * sr)), nr = Math.min(b.length, Math.floor(r * sr));
  for (let i = 0; i < na; i++) b[i] *= i / na;
  for (let i = 0; i < nr; i++) b[b.length - 1 - i] *= i / nr;
  return b;
}

// Perceived-ish loudness: loudest 60 ms after a cheap ear curve (weak lows, a lift around 3 kHz).
export function loudness(b, sr, win = 0.06) {
  const H = new Svf().set(130, 0.6, sr), P = new Svf().set(3000, 0.7, sr), n = Math.max(32, Math.floor(win * sr)), hop = n >> 1;
  let best = 0, acc = 0, prev = 0, c = 0;
  for (let i = 0; i < b.length; i++) {
    H.run(b[i]); P.run(H.hp); const y = H.hp + 0.6 * P.bp; acc += y * y;
    if (++c === hop) { if (acc + prev > best) best = acc + prev; prev = acc; acc = 0; c = 0; }
  }
  if (acc + prev > best) best = acc + prev;
  return Math.sqrt(best / n);
}
// Scale so that the sound sits at a given loudness without ever peaking past `max`.
export function level(b, sr, target, max = 0.98) {
  const L = loudness(b, sr), p = peak(b);
  if (!(p > 1e-7) || !(L > 1e-7)) return b;
  return gain(b, Math.min(target / L, max / p));
}

// Fold the tail of a buffer over its head so it loops without a seam. Returns a shorter buffer.
export function loopify(b, sr, xf = 0.5) {
  const x = Math.floor(xf * sr), n = b.length - x, out = new Float32Array(n);
  out.set(b.subarray(0, n));
  for (let i = 0; i < x; i++) { const u = i / x; out[i] = b[i] * Math.sqrt(u) + b[n + i] * Math.sqrt(1 - u); }
  return out;
}
export const rms = (b) => { let s = 0; for (let i = 0; i < b.length; i++) s += b[i] * b[i]; return Math.sqrt(s / b.length); };
export const toRms = (b, r) => gain(b, r / Math.max(1e-7, rms(b)));
