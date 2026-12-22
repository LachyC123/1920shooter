// Procedural names, from the writers' tables.
import { NAMES } from '../data/names.js';
import { Rng } from '../core/rng.js';
export function personName(seed) { const r = new Rng(seed); return r.pick(NAMES.first) + ' ' + r.pick(NAMES.last); }
export function placeName(region, seed) { const r = new Rng(seed), t = NAMES.place[region] || NAMES.place.amberlow; let n = r.pick(t.a) + r.pick(t.b); n = n[0].toUpperCase() + n.slice(1); return n; }
export function tavernName(seed) { const r = new Rng(seed); return 'The ' + r.pick(NAMES.tavern.a).replace(/^The /, '') + ' ' + r.pick(NAMES.tavern.b); }
