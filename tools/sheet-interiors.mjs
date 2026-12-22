// Interiors workbench.
//   node tools/sheet-interiors.mjs furniture [filter,filter] [scale]        contact sheet  -> .shots/sheet-furniture.png
//   node tools/sheet-interiors.mjs rooms <kind[:seed[:owner | <wealth><style>]],...|all> [scale] [walk]  composed rooms -> .shots/sheet-rooms.png
//   node tools/sheet-interiors.mjs validate [seeds]                         reachability, overlaps, data sanity
//   node tools/sheet-interiors.mjs feet                                     refresh the FOOT table in src/world/interiors.js
import { readFileSync, writeFileSync } from 'node:fs';
import { savePng, sheet } from './png.mjs';
import { Px, mix, C } from '../src/art/px.js';
import { P } from '../src/art/palettes.js';
import { FURNITURE } from '../src/art/furniture.js';
const [mode = 'furniture', arg = '', sc = '3', extra = ''] = process.argv.slice(2), scale = +sc || 3;
const memo = new Map(), rec = (s, v) => { const k = s + v; if (!memo.has(k)) memo.set(k, FURNITURE[s].make(v)); return memo.get(k); };

export async function renderRoom(r, walk = false) {
  const g = await import('../src/art/ground.js'), f = g.newFields(), T = g.TS; f.wall.fill(r.wall[0]);
  for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) { f.wall[g.ti(x + 1, y + 1)] = r.wall[y * r.w + x]; f.floor[g.ti(x + 1, y + 1)] = r.floor[y * r.w + x]; }
  const p = new Px(g.CPX, g.CPX); p.d.set(g.paintChunk(f, 0, 0, 5).rgba); const o0 = r.objs.map((o) => ({ ...o, r: rec(o.s, o.v) }));
  const blit = (o) => { const b = o.r.px; p.blit(b, o.x + T - (o.flip ? b.w - 1 - o.r.ax : o.r.ax), o.y + T - o.r.ay, !!o.flip); };
  o0.filter((o) => o.r.flat).forEach(blit); o0.filter((o) => !o.r.flat).sort((a, b) => a.y - b.y).forEach(blit);
  if (walk) { const { reach } = await import('../src/world/interiors.js'), q = reach(r); for (let j = 0; j < q.H; j++) for (let i = 0; i < q.W; i++) if (q.free[j * q.W + i]) { const c = q.seen[j * q.W + i] ? C('#40ff80') : C('#ff3040'); for (const [a, b] of [[3, 6], [4, 6], [3, 7], [4, 7]]) p.set(i * 8 + a + T, j * 8 + b + T, c); } const m = (s, c) => { p.rect(s[0] + T - 2, s[1] + T - 2, 4, 4, c); }; m(r.spots.enter, C('#ffffff')); for (const [k, c] of [['bed', '#ff80ff'], ['seat', '#80a0ff'], ['work', '#ffff40'], ['hearth', '#ff8020'], ['idle', '#40ffff']]) r.spots[k].forEach((s) => m(s, C(c))); r.doors.forEach((d) => p.frame(d.x * T + T, d.y * T + T, T, T, C('#ffffff'))); }
  return p.crop(T, T, r.w * T, r.h * T);
}
if (mode === 'furniture') {
  const names = Object.keys(FURNITURE).filter((n) => !arg || arg === 'all' || arg.split(',').some((a) => n.startsWith(a))), out = []; let worst = 0, wn = '';
  for (const n of names) for (let v = 1; v <= FURNITURE[n].n; v++) { const t = performance.now(), r = FURNITURE[n].make(v), ms = performance.now() - t; if (ms > worst) { worst = ms; wn = n; } const b = r.px.bounds(); out.push(r.px.crop(0, b.y, r.px.w, b.h)); }
  savePng('.shots/sheet-furniture.png', sheet(out, 480, 5), scale, P.timber[3]); console.log(names.length, 'names', out.length, 'sprites; slowest', wn, worst.toFixed(1) + 'ms');
}
if (mode === 'feet') { // measure every record once and write the table back
  const t = Object.entries(FURNITURE).map(([n, d]) => { const f = []; for (let v = 1; v <= d.n; v++) f.push(rec(n, v).foot || null); const same = f.every((x) => JSON.stringify(x) === JSON.stringify(f[0])); return same ? (f[0] ? `${n}: [${f[0]}]` : null) : `${n}: [${f.map((x) => (x ? `[${x}]` : '[0, 0]')).join(', ')}]`; }).filter(Boolean);
  const file = 'src/world/interiors.js', s = readFileSync(file, 'utf8'); writeFileSync(file, s.replace(/export const FOOT = \{[^;]*\};/, `export const FOOT = { ${t.join(', ')} };`)); console.log(t.length, 'footprints');
}
if (mode === 'rooms') {
  const { makeInterior, INTERIORS } = await import('../src/world/interiors.js'), list = arg === 'all' ? Object.keys(INTERIORS) : arg.split(','), out = [];
  for (const q of list) { const [k, seed = 1, owner] = q.split(':'), r = makeInterior(k, +seed, /^\d/.test(owner || '') ? { wealth: +owner[0], style: owner.slice(1) || undefined } : owner ? { owner } : {}); out.push(await renderRoom(r, extra === 'walk')); const { reach } = await import('../src/world/interiors.js'), z = reach(r); console.log(k, r.title, `${r.w}x${r.h}`, r.objs.length + ' objs', z.bad.length ? 'BAD ' + z.bad.join('; ') : 'ok', z.lost ? 'lost ' + z.lost : ''); }
  savePng('.shots/sheet-rooms.png', sheet(out, Math.max(...out.map((o) => o.w), 800) + 24, 8), scale, P.ink[0]);
}
if (mode === 'validate') {
  const { makeInterior, INTERIORS, reach, FOOT } = await import('../src/world/interiors.js'), seeds = +(arg || 40), g = await import('../src/art/ground.js'); let rooms = 0; const err = new Map(), add = (k, m, s) => { const q = k + ': ' + m; err.set(q, [...(err.get(q) || []), s]); };
  const USES = new Set(['chest', 'search', 'read', 'examine', 'sit', 'sleep', 'light', 'hearth', 'cook', 'craft', 'play', 'bell', 'lever', 'shop', 'pet', 'loose', 'false', 'stairs', 'plinth', 'water', 'board']), used = new Set();
  const feet = (o) => { const f = FOOT[o.s]; return f ? (typeof f[0] === 'number' ? f : f[o.v - 1]) : null; };
  for (const [n, d] of Object.entries(FURNITURE)) for (let v = 1; v <= d.n; v++) { const a = JSON.stringify(rec(n, v).foot || null), b = JSON.stringify(feet({ s: n, v }) || null); if (a !== b && !(a === 'null' && b === '[0,0]')) add('FOOT', `${n} v${v} is ${b}, art says ${a}`, 0); }
  const jobs = []; for (const k of Object.keys(INTERIORS)) for (let s = 1; s <= seeds; s++) { jobs.push([k, s, {}]); if (k === 'home' || k === 'workshop') for (const wealth of [0, 1, 2, 3]) for (const style of ['timber', 'stone', 'lime']) jobs.push([k, s, { wealth, style }]); if (k === 'sunk') for (const owner of ['orla', 'tam', 'marl']) jobs.push([k, s, { owner }]); }
  for (const [k, s, o] of jobs) { const r = makeInterior(k, s, o), q = reach(r); rooms++; const flatJson = (z) => JSON.stringify({ ...z, wall: [...z.wall], floor: [...z.floor] }); if (flatJson(r) !== flatJson(makeInterior(k, s, o))) add(k, 'not deterministic', s);
    if (r.w > 30 || r.h > 30) add(k, `too big ${r.w}x${r.h}`, s); q.bad.forEach((b) => add(k, b, s)); if (q.lost > 6) add(k, `${q.lost} free cells cut off`, s); if (!r.doors.length) add(k, 'no doors', s);
    for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) { const i = y * r.w + x; if (!r.wall[i] && !r.floor[i]) add(k, 'hole in floor', s); if ((x === 0 || y === 0 || x === r.w - 1 || y === r.h - 1) && !r.wall[i] && !r.doors.some((d) => d.x === x && d.y === y)) add(k, `ring open at ${x},${y}`, s); }
    const B = []; for (const o of r.objs) { used.add(o.s); if (!FURNITURE[o.s]) { add(k, 'unknown sprite ' + o.s, s); continue; } if (!(o.v >= 1 && o.v <= FURNITURE[o.s].n)) add(k, `${o.s} has no v${o.v}`, s); if (o.use && !USES.has(o.use)) add(k, 'unknown use ' + o.use, s); if (o.x < 0 || o.y < 0 || o.x > r.w * 16 || o.y > r.h * 16 + 4) add(k, `${o.s} outside the room`, s); if (!Number.isInteger(o.x) || !Number.isInteger(o.y)) add(k, `${o.s} off the pixel grid`, s);
      const f = feet(o); if (f && f[0]) { const b = { o, x0: o.x - f[0] / 2, x1: o.x + f[0] / 2, y0: o.y - f[1], y1: o.y }; for (const c of B) { const ox = Math.min(b.x1, c.x1) - Math.max(b.x0, c.x0), oy = Math.min(b.y1, c.y1) - Math.max(b.y0, c.y0); if (ox > 3 && oy > 3) add(k, `${o.s} overlaps ${c.o.s} at ${(o.x / 16).toFixed(1)},${(o.y / 16).toFixed(1)} by ${ox}x${oy}`, s); } B.push(b);
        for (const [px, py] of [[b.x0 + 3, b.y1 - 2], [b.x1 - 3, b.y1 - 2], [b.x0 + 3, b.y0 + 4], [b.x1 - 3, b.y0 + 4]]) { const t = Math.floor(py / 16) * r.w + Math.floor(px / 16); if (r.wall[t]) add(k, `${o.s} inside a wall at ${(o.x / 16).toFixed(1)},${(o.y / 16).toFixed(1)}`, s); } } } }
  for (const [m, s] of err) console.log('  ' + m, s.length > 1 ? `(x${s.length}, first seed ${s[0]})` : ''); const un = Object.keys(FURNITURE).filter((n) => !used.has(n)); console.log(rooms, 'rooms,', Object.keys(INTERIORS).length, 'kinds,', err.size, 'distinct problems;', un.length ? 'never placed: ' + un.join(' ') : 'every sprite is placed somewhere'); process.exitCode = err.size ? 1 : 0;
}
