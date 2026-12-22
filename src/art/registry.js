import { FLORA } from './flora.js';
import { REGIONAL } from './regional.js';
import { EXTRAS } from './extras.js';
import { PROPS } from './props.js';
import { FURNITURE } from './furniture.js';
let LANDMARKS = {}; try { ({ LANDMARKS } = await import('./landmarks.js')); } catch { /* */ }
// One lookup for every painted thing in the world. Sprites are painted on first use and kept.
export const ART = { ...EXTRAS, ...REGIONAL, ...FLORA, ...FURNITURE, ...PROPS, ...LANDMARKS };
const cache = new Map();
export const hasArt = (n) => n in ART;
export function sprite(name, v = 0, season = 'summer') {
  const a = ART[name]; if (!a) return null; const i = (((v | 0) % a.n) + a.n) % a.n + 1, seasonal = name in FLORA || name in REGIONAL, k = name + '|' + i + (seasonal ? season : ''); let r = cache.get(k); if (!r) { r = a.make(i, season); r.name = name; cache.set(k, r); } return r;
}
