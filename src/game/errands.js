import { errandsOf, townById, findSite, POOL } from '../world/errands.js';
import { LOOKING, AWAY, WHERE, PLACES_AT, TOWN_NOTICES, HAIL_NEWS, THANKS } from '../data/errands.js';
import { ITEMS } from '../data/items.js';
import { count, take, day, hour } from './state.js';
import { localGoods } from './gear.js';
import { hash2, hash2f, hashStr } from '../core/rng.js';
import { REGIONS } from '../world/regions.js';
import { pick } from './fx.js';
// Errands: asked for in one town, settled in another. s.errands[id] = { st, k, c, t, title, who, notes, pin, site, pay }.
// st 1: on the way out. 2: to go back and say so. 3: done. Everything else is worked out again from the seed.
const first = (n) => (/^Gaffer /.test(n) ? n : n.split(' ')[0]), PITCH = (id) => 0.8 + (hashStr(id) % 50) / 100;
const DIRS = ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'], cap = (s) => s[0].toUpperCase() + s.slice(1), ROOMS = { tavern: 'the inn', smithy: 'the smithy', shop: 'the shop', church: 'the church', bakery: 'the bakery', herbalist: "the herbalist's", workshop: 'the workshop', manor: 'the big house' };
export class Errands {
  constructor(g) { this.g = g; this.ask = new Map(); }
  get all() { return (this.g.s.errands ||= {}); }
  town(id) { return townById(this.g.gen, id); }
  spec(id) { const [t, i] = id.split('.').map(Number), T = this.town(t); return (T && errandsOf(this.g.gen, T).find((e) => e.i === i)) || null; }
  story(e) { return POOL[e.c].find((s) => s.k === e.k); }
  live() { return Object.entries(this.all).filter(([, q]) => q.st < 3).map(([id, q]) => [this.spec(id), q]).filter(([e]) => e); }
  way(x0, y0, x1, y1) { const dx = x1 - x0, dy = y1 - y0, d = Math.hypot(dx, dy), m = d / 110; return { dir: DIRS[Math.round((Math.atan2(dy, dx) / 6.2832) * 8 + 8) % 8], d, far: d < 60 ? 'no distance' : m < 1.6 ? 'about a mile' : `about ${['', '', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'][Math.round(m)] || Math.round(m / 5) * 5} miles` }; }
  name(t) { this.g.gen.town(t); return t.name; }
  ctx(e, q) { const g = this.g, T = this.town(e.town), c = g.gen.town(T).center, S = q && q.site, to = e.to && e.c === 'carry' ? g.gen.town(e.to).center : S ? [S.px, S.py] : c, w = this.way(c[0], c[1], to[0], to[1]), a = e.a.name, b = e.b ? e.b.name : ''; return { a, b, A: first(a), B: first(b), from: this.name(T), to: e.to ? this.name(e.to) : '', dir: w.dir, far: w.far, place: S ? PLACES_AT[S.kind] || 'the old place' : '', pick: (q && q.pick) || '', shed: pick(['barn', 'yard', 'lane', 'rain']) }; }
  fill(t, c) { return t.replace(/\{(\w+)\}/g, (m, k) => c[k] ?? m).replace(/^([a-z])/, (m) => m.toUpperCase()).replace(/((?:[^.][.?!]|^[.?!])["']? )([a-z])/g, (m, a, b) => a + b.toUpperCase()); }
  say(a, pages, ch, c) { return this.g.ui.say({ name: a.name, look: a.p.look, pages: pages.map((t) => this.fill(t, c)), choices: (ch || []).map((t) => ({ t: this.fill(t, c) })), pitch: PITCH(a.p.id) }); }
  arrived(t) { setTimeout(() => { if (this.g.people.peopled?.has(t.id)) for (const e of this.open(t)) if (e.c === 'fetch') this.look(e, this.story(e)); }, 1500); } // start looking before anybody asks
  // ---- what somebody has to say about it, if anything. True if that was the whole conversation.
  async talk(a) {
    const g = this.g, s = g.s, id = a.p.id; if (a.p.cast || a.p.town === undefined) return false;
    for (const [e, q] of this.live()) { const st = this.story(e), c = this.ctx(e, q);
      if (q.st === 1 && e.b && e.b.id === id) { if (st.self && s.t - q.t < 540) { await this.say(a, [st.early], [], c); return true; } return await this.arrive(a, e, q, st, c); }
      if (e.a.id === id && q.st === 2) return await this.back(a, e, q, st, c);
      if (e.a.id === id && e.c === 'bring' && count(s, st.id) >= st.n) { const i = await this.say(a, [st.hail], [`Here: ${st.n > 1 ? st.n + ' x ' : ''}${ITEMS[st.id].name.toLowerCase()}`, 'Not yet'], c); if (i === 0) { take(s, st.id, st.n); g.sfx('ui_ok'); return await this.back(a, e, q, st, c); } return true; }
    }
    const T = this.town(a.p.town), e = T && errandsOf(g.gen, T).find((q) => q.a.id === id && !this.all[q.id]); if (!e || s.notes['no:' + e.id] === day(s)) return false; const st = this.story(e); await this.offer(a, e, st); return true;
  }
  async offer(a, e, st) {
    const g = this.g, s = g.s; if (e.c === 'fetch') this.look(e, st); const i = await this.say(a, [st.hail], ['What is it?', 'Another time'], this.ctx(e)); if (i !== 0) { s.notes['no:' + e.id] = day(s); return; } let site = null; if (e.c === 'fetch') { const slow = setTimeout(() => g.toast('They think about how to put it.', { kind: 'note' }), 500); site = await this.look(e, st); clearTimeout(slow); if (!site) { s.notes['no:' + e.id] = day(s); g.toast('They think about it, and decide it was a dream.', { kind: 'note' }); return; } }
    const q = { st: 1, k: e.k, c: e.c, t: Math.round(s.t), title: st.title, notes: [], site }, c = this.ctx(e, q), y = await this.say(a, st.give, [e.c === 'bring' ? "I'll see what I can find" : "I'll take it on", 'Not today'], c); if (y !== 0) { s.notes['no:' + e.id] = day(s); return; }
    q.who = e.a.name; q.at = c.from; q.notes.push(this.fill(st.note, c)); this.all[e.id] = q; g.sfx('quill'); g.toast(`${st.title}: in the journal`, { kind: 'quest' }); if (e.c === 'fetch') g.extras();
    if (e.c === 'bring' && count(s, st.id) >= st.n) { const k = await this.say(a, ["Is that... have you GOT some? On you? Now?"], [`Here: ${st.n > 1 ? st.n + ' x ' : ''}${ITEMS[st.id].name.toLowerCase()}`, 'I need it'], c); if (k === 0) { take(s, st.id, st.n); await this.back(a, e, q, st, c); } }
  }
  async arrive(a, e, q, st, c) {
    const g = this.g, s = g.s, ch = st.ask || [], i = await this.say(a, st.take, ch.map((o) => o.t), c); if (ch.length && i < 0) return true; const o = ch[i]; if (o) { q.pick = o.k; Object.assign(c, { pick: o.k }); await this.say(a, o.p, [], c); if (o.coins) s.p.coins += o.coins; } const n = o ? o.note : st.note2; if (n) q.notes.push(this.fill(n, c)); if (st.moves) this.move(e.b.id, e.a.id, e.to.id, e.town);
    if (st.self) { this.finish(a, e, q, st); return true; } q.st = 2; g.sfx('quill'); g.toast(`${st.title}: a line in the journal`, { kind: 'quest' }); if (e.c === 'carry') g.xp('wayfaring', 14); return true;
  }
  async back(a, e, q, st, c) { const L = st.backs ? st.backs[q.pick] || Object.values(st.backs)[0] : st.back; await this.say(a, L, [], c); this.finish(a, e, q, st); return true; }
  finish(a, e, q, st) {
    const g = this.g, s = g.s; q.st = 3; q.done = Math.round(s.t); const d = e.c === 'carry' ? this.way(this.town(e.town).x * 32, this.town(e.town).y * 32, e.to.x * 32, e.to.y * 32).d / 32 : 0, pay = Math.round(({ carry: 24 + d * 1.7, fetch: q.site && q.site.z ? 58 : 44, local: 14, bring: (ITEMS[st.id]?.value || 4) * (st.n || 1) * 1.6 + 16 }[e.c] || 20) * (st.pay || 1)); s.p.coins += pay; g.sfx('coin'); g.toast(`${pay} pennies`, { icon: 'penny', kind: 'item' });
    const R = REGIONS[this.town(e.town).region].id, L = localGoods(R).filter((i) => ITEMS[i]); if (st.gift && ITEMS[st.gift]) g.give(st.gift); else if (L.length && hash2f(e.town, e.i, 77) < 0.6) g.give(L[hash2(e.town, e.i, 78) % L.length]); g.xp('wayfaring', e.c === 'local' ? 14 : 34); if (st.xp) g.xp(st.xp, 30); const n = (s.stats.errands = (s.stats.errands || 0) + 1); s.p.stMax += 1; g.toast(`${st.title}: settled`, { kind: 'quest' }); g.sfx('levelup'); g.log(`${st.title}: settled, in ${this.name(this.town(e.town))}.`); for (const [k, t, l] of THANKS) if (k === n) { setTimeout(() => g.ui.stamp(t, n === 1 ? 'one errand run' : `${n} errands run`, true), 900); g.log(l); s.p.hpMax += 5; s.p.stMax += 5; } g.save();
  }
  // ---- people who go and live somewhere else because of something you said
  move(id, by, from, to) { const s = this.g.s; (s.moved ||= {})[id] = { by, from, to }; this.g.people.moveIn(id); }
  // ---- lost things. The looking is done off the main thread where there is one.
  look(e, st) { const k = e.id; if (!this.ask.has(k)) this.ask.set(k, this.g.world.site(e.town, st.on, 7 + e.i).then((q) => q || findSite(this.g.gen, e.town, st.on === 'cave' ? 'wild' : 'cave', 7 + e.i))); return this.ask.get(k); }
  things() { return this.live().filter(([e, q]) => q.site && (q.st === 1 || q.left)).concat(Object.entries(this.all).filter(([, q]) => q.st === 3 && q.left).map(([id, q]) => [this.spec(id), q]).filter(([e]) => e)).map(([e, q]) => { const st = this.story(e); return { z: q.site.z, s: st.s, v: st.v || 0, x: q.site.x, y: q.site.y, id: 'er:' + e.id, use: 'errand', data: { e: e.id, do: st.do, left: q.left } }; }); }
  async find(o) {
    const g = this.g, id = o.data.e, q = this.all[id], e = this.spec(id); if (!q || !e) return; const st = this.story(e), c = this.ctx(e, q); if (q.st !== 1) { g.toast('It is where it was. It is still looking.', { kind: 'note' }); return; } g.sfx(st.do === 'Dig' ? 'dig' : 'chest_open', o); await g.player.work?.(0.5); let ch = null; if (st.choose) { const i = await g.ui.say({ name: '', pages: [this.fill(st.found, c)], choices: st.choose.map((w) => ({ t: w.t })) }); if (i < 0) return; ch = st.choose[i]; } else await g.ui.say({ name: '', pages: [this.fill(st.found, c)], choices: [] });
    q.st = 2; if (ch) { q.pick = ch.k; q.notes.push(ch.note); q.left = ch.k === 'left' || ch.k === 'open' ? 1 : 0; } else q.notes.push(`Found it. Now to get it home to ${c.from}.`); if (!q.left) g.world.removeObj(o); else o.data.left = 1; g.sfx('discover'); g.toast(`${st.title}: a line in the journal`, { kind: 'quest' }); g.xp('wayfaring', 16);
  }
  // ---- asking the way
  spot(p) { const g = this.g, t = g.people.target(p, hour(g.s)), T = this.town(p.town), c = g.gen.town(T).center; if (t.act === 'sleep') return null; if (t.b) return ROOMS[t.b.kind] || (t.b.kind === 'home' ? 'at home' : WHERE[p.job] || 'at home'); return Math.hypot(t.x / 16 - c[0], t.y / 16 - c[1]) < 9 ? 'by the green' : 'out at the edge of the houses'; }
  asks(a) { // extra things you can say to somebody who lives here
    const g = this.g, out = [], T = a.p.town; if (a.p.cast || T === undefined) return out; for (const [e, q] of this.live()) { const w = q.st === 1 && e.b && !this.story(e).self ? e.b : q.st === 2 ? e.a : null; if (!w || w.id === a.p.id) continue; const p = g.people.all.get(w.id); if (!p || p.town !== T || out.length > 2) continue; out.push({ t: `I'm looking for ${w.name}`, f: () => this.direct(a, p) }); }
    const e = errandsOf(g.gen, this.town(T)).find((q) => q.a.id === a.p.id && !this.all[q.id]); if (e) out.push({ t: 'What was it you wanted?', f: () => this.offer(a, e, this.story(e)) }); return out;
  }
  direct(a, p) { const g = this.g, t = g.people.target(p, hour(g.s)), pl = g.playerPosAbs(), x = p.a && !g.world.room ? p.a.x : t.x, y = p.a && !g.world.room ? p.a.y : t.y, w = this.way(pl.x / 16, pl.y / 16, x / 16, y / 16), sp = this.spot(p), here = g.world.room && p.a, n = hashStr(a.p.id + p.id); return this.say(a, [here ? "{b}? Turn round. That's them." : (sp ? LOOKING[n % LOOKING.length] : AWAY[n % AWAY.length])], [], { b: p.name, B: first(p.name), spot: sp, way: w.d < 5 ? 'just there, a step ' + w.dir : `${w.dir}, ${w.d < 14 ? 'a few doors' : w.d < 30 ? 'a minute\'s walk' : 'the far side'}` }); }
  // ---- the board, and gossip
  open(T) { return errandsOf(this.g.gen, T).filter((e) => !this.all[e.id]); }
  board(id) { const g = this.g, T = this.town(+id.split(':')[1]); if (!T) return null; const near = errandsOf(g.gen, T).find((e) => e.c === 'carry'), c = { town: this.name(T), near: near ? this.name(near.to) : 'the next place' }, d = day(g.s), out = this.open(T).map((e) => { const p = g.people.all.get(e.a.id); return this.fill(`CARRIER WANTED. ${{ carry: 'Going to {to}, for choice.', fetch: 'Something lost.', local: 'It is not far.', bring: `Would like: ${(ITEMS[this.story(e).id] || {}).name || 'things'}.` }[e.c]} Ask for {a}, {spot}.`, { ...this.ctx(e), spot: (p && this.spot(p)) || 'at home' }); }); for (let k = 0; k < 4; k++) out.push(this.fill(TOWN_NOTICES[(T.id * 5 + (d >> 1) + k * 7) % TOWN_NOTICES.length], c)); return [...new Set(out)]; }
  gossip(a) { const T = a.p.town !== undefined && !a.p.cast && this.town(a.p.town), L = T ? this.open(T).filter((e) => e.a.id !== a.p.id) : []; if (!L.length || Math.random() < 0.35) return null; const e = pick(L), p = this.g.people.all.get(e.a.id); return this.fill(pick(HAIL_NEWS), { a: e.a.name, spot: (p && this.spot(p)) || 'home' }); }
  pins() { const g = this.g, out = []; for (const [e, q] of this.live()) { let x, y, z = 0, t = q.title; if (q.st === 2) { const c = g.gen.town(this.town(e.town)).center; [x, y] = c; t += `: ${e.a.name}`; } else if (e.c === 'carry') { [x, y] = g.gen.town(e.to).center; t += `: ${e.b.name}, ${this.name(e.to)}`; } else if (q.site) { x = q.site.px; y = q.site.py; } else continue; out.push({ id: 'errand:' + e.id, z, x: Math.round(x), y: Math.round(y), title: t, kind: 'heard', minor: 1, heard: 1 }); } return out; }
}
