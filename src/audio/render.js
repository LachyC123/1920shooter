// One entry point for every rendered asset, shared by the main thread and the worker.
import { Rng, hashStr } from '../core/rng.js';
import { seconds, level, fadeEnds, highpass, loopify, toRms } from './dsp.js';
import { SFX } from './sfxdefs.js';
import { FAUNA, LOOPS } from './fauna.js';
import { INSTR, DRUMS, SPACES, renderNote, renderDrum, renderSpace } from './instruments.js';
import { renderBell } from './bell.js';

const BEDS = { wind: 1, leaves: 1, rain: 1, roof: 1, crickets: 1, cicadas: 1, sea: 1, murmur: 1, rumble: 1 };
const FX_RATE = 32000;

// Cut the silence off the end: most of a buffer's memory is the part nobody hears.
function trim(b, sr) {
  let pk = 0; for (let i = 0; i < b.length; i++) { const v = Math.abs(b[i]); if (v > pk) pk = v; }
  let n = b.length; const floor = pk * 0.0012; while (n > 64 && Math.abs(b[n - 1]) < floor) n--;
  return fadeEnds(b.slice(0, Math.min(b.length, n + Math.floor(sr * 0.01))), sr, 0.0002, 0.012);
}

// kind: sfx | fauna | loop | note | drum | space | bell. Returns { ch: Float32Array[], sr }.
export function renderAsset(kind, name, v, seed, rate) {
  const R = new Rng(hashStr(`${kind}/${name}/${v}`, seed));
  if (kind === 'sfx' || kind === 'fauna') {
    const d = (kind === 'sfx' ? SFX : FAUNA)[name], b = seconds(FX_RATE, d.dur);
    d.render(b, FX_RATE, R, v); highpass(b, FX_RATE, 28);
    return { ch: [trim(level(b, FX_RATE, d.lvl), FX_RATE)], sr: FX_RATE };
  }
  if (kind === 'loop') {
    const d = LOOPS[name]; let b = seconds(d.sr, d.dur);
    d.render(b, d.sr, R); highpass(b, d.sr, 28); b = toRms(loopify(b, d.sr, d.xf), d.rms);
    let pk = 0; for (let i = 0; i < b.length; i++) pk = Math.max(pk, Math.abs(b[i]));
    if (pk > 0.98) for (let i = 0; i < b.length; i++) b[i] *= 0.98 / pk;
    if (!BEDS[name]) return { ch: [b], sr: d.sr };
    // Second ear: the same loop, half a turn later. Decorrelated for free.
    const r = new Float32Array(b.length), h = b.length >> 1; r.set(b.subarray(h)); r.set(b.subarray(0, h), b.length - h);
    return { ch: [b, r], sr: d.sr };
  }
  if (kind === 'note') { const sr = v > 67 ? 44100 : 32000; return { ch: [trim(renderNote(name, v, sr, R), sr)], sr }; }
  if (kind === 'drum') return { ch: [trim(renderDrum(name, FX_RATE, R), FX_RATE)], sr: FX_RATE };
  if (kind === 'space') return { ch: renderSpace(name, rate, R), sr: rate };
  if (kind === 'bell') { const [n, s, c] = name.split(',').map(Number), B = renderBell(n, s, c); return { ch: [B.l, B.r], sr: B.sr }; }
  throw new Error(`audio: no asset kind ${kind}`);
}
export const variants = (kind, name) => (kind === 'sfx' ? SFX : kind === 'fauna' ? FAUNA : DRUMS)[name]?.n || 1;
export const noteStep = (inst, midi) => { const s = INSTR[inst].step; return Math.round(midi / s) * s; };
export { SFX, FAUNA, LOOPS, INSTR, DRUMS, SPACES };
