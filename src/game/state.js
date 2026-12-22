import { GEN_VERSION } from '../world/chunkgen.js';
import { ITEMS } from '../data/items.js';
import { host } from '../engine/host.js';
// Everything that is remembered lives in one plain object, so it can be saved, migrated and inspected.
export const SAVE_V = 1;
export const SKILLS = { // progress comes only from doing the thing
  wayfaring: { name: 'Wayfaring', t: 'Walking, finding, and not falling off.' }, swordplay: { name: 'Swordplay', t: 'Hitting what is in front of you.' }, archery: { name: 'Archery', t: 'Hitting what is not.' }, woodcraft: { name: 'Woodcraft', t: 'Axes, and what they are for.' }, mining: { name: 'Mining', t: 'Picks, and knowing when to stop.' }, foraging: { name: 'Foraging', t: 'Reading a hedge.' }, fishing: { name: 'Fishing', t: 'Patience with a string on it.' },
  cooking: { name: 'Cooking', t: 'Making it worth carrying.' }, smithing: { name: 'Smithing', t: 'Heat, then hammer, then regret.' }, crafting: { name: 'Crafting', t: 'Bench work.' }, alchemy: { name: 'Alchemy', t: 'Cooking, but nobody asks for seconds.' }, scholarship: { name: 'Scholarship', t: 'Dead hands, dead languages.' }, husbandry: { name: 'Husbandry', t: 'Growing things and being trusted by them.' }, bellcraft: { name: 'Bellcraft', t: 'Knowing what a note is holding up.' },
};
export const xpFor = (l) => Math.round(40 * Math.pow(l, 1.7)); // xp needed to go from level l to l + 1
export function newState(seed = 1920) {
  return {
    v: SAVE_V, gen: GEN_VERSION, seed, t: 16 * 60 + 40, played: 0, startSeason: 0, // minutes since midnight of day 0; the first evening
    p: { z: 0, x: 0, y: 0, dir: 0, hp: 100, hpMax: 100, st: 100, stMax: 100, coins: 14, inv: [], equip: { hand: null, head: null, body: null, legs: null, feet: null, hands: null, back: null, charm: null }, hot: [null, null, null, null], skills: Object.fromEntries(Object.keys(SKILLS).map((k) => [k, { l: 1, xp: 0 }])), room: null, buffs: [], lantern: false, bed: null },
    flags: {}, letters: {}, met: {}, friend: {}, found: {}, regions: {}, quests: {}, read: {}, recipes: {}, log: [], rumours: [], markers: [], museum: {}, beasts: {}, fish: {}, items: {}, obj: {}, crops: {}, rivals: {}, events: {}, notes: {}, stats: { steps: 0, kills: 0, dug: 0, bells: 0, chests: 0, slept: 0, falls: 0 }, fog: { 0: {}, 1: {}, 2: {}, 3: {} },
  };
}
export const BAG = 48; // satchel slots
export function count(s, id) { let n = 0; for (const e of s.p.inv) if (e.id === id) n += e.n; return n; }
export function give(s, id, n = 1) { // returns how many did not fit
  const it = ITEMS[id]; if (!it) return n; if (it.kind === 'coin' && id === 'penny') { s.p.coins += n; return 0; } const max = it.stack || 1; s.items[id] = 1;
  for (const e of s.p.inv) if (e.id === id && e.n < max) { const k = Math.min(n, max - e.n); e.n += k; n -= k; if (!n) return 0; }
  while (n > 0 && s.p.inv.length < BAG) { const k = Math.min(n, max); s.p.inv.push({ id, n: k }); n -= k; } return n;
}
export function take(s, id, n = 1) { if (count(s, id) < n) return false; for (let i = s.p.inv.length - 1; i >= 0 && n > 0; i--) { const e = s.p.inv[i]; if (e.id !== id) continue; const k = Math.min(n, e.n); e.n -= k; n -= k; if (!e.n) { s.p.inv.splice(i, 1); for (const q in s.p.equip) if (s.p.equip[q] === id && !count(s, id)) s.p.equip[q] = null; } } return true; }
export const tool = (s, kind) => { let b = null; for (const e of s.p.inv) { const it = ITEMS[e.id]; if (it.tool === kind && (!b || (it.power || 1) > (b.power || 1))) b = { ...it, id: e.id }; } return b; }; // best tool of a kind carried
export const lvl = (s, k) => s.p.skills[k].l;
export function armour(s) { let d = 0, warm = 0; for (const k in s.p.equip) { const it = s.p.equip[k] && ITEMS[s.p.equip[k]]; if (it) { d += it.def || 0; warm += it.warm || 0; } } return { def: d, warm }; }

// ---- calendar: 24 real minutes to a day, 7 days to a season
export const SEASONS = ['spring', 'summer', 'autumn', 'winter'], SDAYS = 7;
export const day = (s) => Math.floor(s.t / 1440), hour = (s) => (s.t / 60) % 24, seasonIx = (s) => (Math.floor(day(s) / SDAYS) + 1) % 4, season = (s) => SEASONS[seasonIx(s)], dayOfSeason = (s) => (day(s) % SDAYS) + 1;
export const partOf = (h) => (h < 5 ? 'night' : h < 11 ? 'morning' : h < 17 ? 'day' : h < 20.5 ? 'dusk' : 'night');

// ---- storage
const KEY = 'lowbell.save.'; const packFog = (f) => Object.fromEntries(Object.entries(f).map(([z, m]) => [z, Object.entries(m).map(([k, v]) => (+k).toString(36) + v.toString(16)).join(' ')]));
const unpackFog = (f) => Object.fromEntries(Object.entries(f).map(([z, t]) => [z, typeof t === 'string' ? Object.fromEntries(t.split(' ').filter(Boolean).map((q) => [parseInt(q.slice(0, -1), 36), parseInt(q.slice(-1), 16)])) : t]));
export function serialise(s) { return JSON.stringify({ ...s, fog: packFog(s.fog) }); }
export function deserialise(txt) { const o = JSON.parse(txt); if (!o || !o.v) throw new Error('not a LOWBELL save'); const base = newState(o.seed), s = { ...base, ...o, p: { ...base.p, ...o.p, equip: { ...base.p.equip, ...o.p.equip }, skills: { ...base.p.skills, ...o.p.skills } }, stats: { ...base.stats, ...o.stats }, fog: { ...base.fog, ...unpackFog(o.fog || {}) } }; return migrate(s); }
function migrate(s) { if (s.gen !== GEN_VERSION) { s.obj = Object.fromEntries(Object.entries(s.obj).filter(([k]) => !/^\d:/.test(k))); s.p.unstick = true; s.gen = GEN_VERSION; } /* object positions move when generation changes: keep story, inventory and maps, forget only positional debris */ s.p.inv = s.p.inv.filter((e) => ITEMS[e.id]); s.v = SAVE_V; return s; }
const mem = {}, get = (k) => { try { return localStorage.getItem(k) ?? mem[k] ?? null; } catch { return mem[k] ?? null; } }, set = (k, v) => { mem[k] = v; try { localStorage.setItem(k, v); return true; } catch { return !!host.db; } }; // with nowhere to write, it is at least kept until the page shuts
const put = (slot, txt, at) => { set('lowbell.at.' + slot, String(at)); return set(KEY + slot, txt); };
export const store = {
  connect(pulled) { return host.connect({ read: (i) => get(KEY + i), write: put, at: (i) => +get('lowbell.at.' + i) || 0, pulled }); },
  save(slot, s) { const t = serialise(s), at = Date.now(), ok = put(slot, t, at); host.put(slot, t, at); return ok; }, load(slot) { try { const t = get(KEY + slot); return t ? deserialise(t) : null; } catch { return null; } },
  info(slot) { try { const t = get(KEY + slot); if (!t) return null; const o = JSON.parse(t); return { day: Math.floor(o.t / 1440) + 1, played: o.played, letters: Object.values(o.letters).filter((v) => v === 'done').length, found: Object.keys(o.found).length, coins: o.p.coins }; } catch { return null; } }, drop(slot) { delete mem[KEY + slot]; delete mem['lowbell.at.' + slot]; try { localStorage.removeItem(KEY + slot); localStorage.removeItem('lowbell.at.' + slot); } catch { /* storage may be blocked */ } host.drop(slot); },
  settings() { try { return JSON.parse(localStorage.getItem('lowbell.settings')) || {}; } catch { return {}; } }, saveSettings(o) { try { localStorage.setItem('lowbell.settings', JSON.stringify(o)); } catch { /* */ } },
};
