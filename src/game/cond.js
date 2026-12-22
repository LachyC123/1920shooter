import { hour, season, partOf, day } from './state.js';
import { count } from './state.js';
// Condition strings from the writing: "night & !letter1 | flag:tomb". & binds tighter than |.
const cache = new Map();
export function check(g, src) {
  if (!src) return true; let c = cache.get(src); if (!c) cache.set(src, (c = src.split('|').map((a) => a.split('&').map((t) => { t = t.trim(); const n = t[0] === '!'; return [n, n ? t.slice(1).trim() : t]; })))); return c.some((a) => a.every(([n, t]) => term(g, t) !== n));
}
function term(g, t) {
  const s = g.s, i = t.indexOf(':'); if (i > 0) { const k = t.slice(0, i), v = t.slice(i + 1); switch (k) { case 'met': return !!s.met[v]; case 'found': return !!s.found[v]; case 'has': return count(s, v) > 0; case 'flag': return !!s.flags[v]; case 'friend': return (s.friend[v] || 0) >= 3; case 'read': return !!s.read[v]; case 'quest': return !!s.quests[v]; case 'done': return s.quests[v] === 'done'; default: return false; } }
  const h = hour(s), w = g.weatherNow().kind; switch (t) { case 'morning': return partOf(h) === 'morning'; case 'day': return partOf(h) === 'day'; case 'dusk': return partOf(h) === 'dusk'; case 'night': return partOf(h) === 'night'; case 'rain': return w === 'rain' || w === 'storm'; case 'snow': return w === 'snow' || w === 'blizzard'; case 'fog': return w === 'fog'; case 'clear': return w === 'clear'; case 'spring': case 'summer': case 'autumn': case 'winter': return season(s) === t; case 'festival': return !!g.events && g.events.is('festival'); case 'hurt': return s.p.hp < s.p.hpMax * 0.45; case 'rich': return s.p.coins > 220; case 'bellrung': return s.flags.bellday === day(s); }
  const m = /^letter(\d)$/.exec(t); return m ? s.letters[m[1]] === 'done' : !!s.flags[t];
}
