// Procedural names. Uses the writers' tables when present, with a small local fallback.
let NAMES = { first: ['Ada','Bram'], last: ['Oate','Pell'], place: { amberlow: { a: ['Much ','Far'], b: ['wick','ley'] } }, tavern: { a: ['Bent'], b: ['Spoon'] } }; try { ({ NAMES } = await import('../data/names.js')); } catch { /* tables arrive later */ }
import { Rng } from '../core/rng.js';
export function personName(seed) { const r = new Rng(seed); return r.pick(NAMES.first) + ' ' + r.pick(NAMES.last); }
export function placeName(region, seed) { const r = new Rng(seed), t = NAMES.place[region] || NAMES.place.amberlow; let n = r.pick(t.a) + r.pick(t.b); n = n[0].toUpperCase() + n.slice(1); return n; }
export function tavernName(seed) { const r = new Rng(seed); return 'The ' + r.pick(NAMES.tavern.a).replace(/^The /, '') + ' ' + r.pick(NAMES.tavern.b); }
