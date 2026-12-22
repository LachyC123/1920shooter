// Contact sheets for props and landmarks.
//   node tools/sheet-props.mjs props|landmarks [scale] [width] [name,name,...]  -> .shots/sheet-<kind>[-first].png
//   node tools/sheet-props.mjs check                                            -> validates every entry, prints timings
import { savePng, sheet } from './png.mjs';
import { P } from '../src/art/palettes.js';
import { Px } from '../src/art/px.js';
const [, , kind = 'props', scale = '3', width = '480', names = '', opt = ''] = process.argv, OUT = process.env.SHOTS || '.shots';
const load = async (k) => (k === 'landmarks' ? (await import('../src/art/landmarks.js')).LANDMARKS : (await import('../src/art/props.js')).PROPS);
if (kind === 'check') {
  let bad = 0; const err = (m) => { bad++; console.log('BAD', m); };
  const hashPx = (p) => { let a = 2166136261; for (const c of p.d) a = Math.imul(a ^ c, 16777619); return a >>> 0; };
  for (const k of ['props', 'landmarks']) {
    let cat; try { cat = await load(k); } catch (e) { console.log(k, 'not loadable:', e.message); continue; }
    let total = 0, count = 0; const slow = [];
    for (const [n, e] of Object.entries(cat)) { const seen = new Set();
      for (let pass = 0; pass < 2; pass++) for (let s = 1; s <= e.n; s++) {
        let r; const t = performance.now(); try { r = e.make(s); } catch (x) { err(`${n}#${s} threw ${x.stack.split('\n').slice(0, 3).join(' | ')}`); continue; } const ms = performance.now() - t;
        if (pass) { total += ms; count++; if (ms > (k === 'props' ? 3 : 15)) slow.push(`${n}#${s} ${ms.toFixed(1)}`); }
        if (!(r.px instanceof Px)) err(`${n}#${s} no px`); if (!Number.isInteger(r.ax) || !Number.isInteger(r.ay)) err(`${n}#${s} anchor not integer ${r.ax},${r.ay}`);
        if (r.ax < 0 || r.ay < 0 || r.ax >= r.px.w || r.ay >= r.px.h) err(`${n}#${s} anchor outside`);
        const b = r.px.bounds(); if (!b) { err(`${n}#${s} empty`); continue; } if (Math.abs(b.y + b.h - 1 - r.ay) > 9 && !e.hang) err(`${n}#${s} anchor ${r.ay} far from foot of art ${b.y + b.h - 1}`);
        if (b.x === 0 || b.y === 0 || b.x + b.w === r.px.w || b.y + b.h === r.px.h) if (!/_h$|_v$|aqueduct|rope_down|mine_support/.test(n)) err(`${n}#${s} art touches buffer edge ${JSON.stringify(b)} of ${r.px.w}x${r.px.h}`);
        if (r.frames) { if (r.frames[0] !== r.px) err(`${n}#${s} frames[0]!=px`); for (const f of r.frames) if (f.w !== r.px.w || f.h !== r.px.h) err(`${n}#${s} frame size`); if (!r.fps) err(`${n}#${s} no fps`); }
        for (const l of r.lights || []) if (l.some((v, i) => i < 3 && !Number.isFinite(v))) err(`${n}#${s} light`); if (r.foot && !(Array.isArray(r.foot) && r.foot.flat().every(Number.isFinite))) err(`${n}#${s} foot`);
        const semi = r.px.d.find((c) => c && ![251, 252, 253, 255].includes(c >>> 24)); if (semi) err(`${n}#${s} odd alpha ${semi >>> 24}`);
        const key = `${s}:${(r.frames || [r.px]).map(hashPx)}`; if (!pass) { if ([...seen].some((q) => q.split(':')[1] === key.split(':')[1])) err(`${n}#${s} duplicates another variant`); seen.add(key); } else if (!seen.has(key)) err(`${n}#${s} not deterministic`);
      } }
    console.log(k, Object.keys(cat).length, 'names', count, 'sprites avg', (total / count).toFixed(2) + 'ms', slow.length ? 'slow: ' + slow.join(', ') : '');
  }
  console.log(bad ? bad + ' problems' : 'all good'); process.exit(bad ? 1 : 0);
}
const cat = await load(kind), want = names ? names.split(',') : Object.keys(cat), list = [];
for (const n of want) { if (!cat[n]) { console.log('missing', n); continue; } for (let s = 1; s <= (opt === '1' ? 1 : cat[n].n); s++) { const r = cat[n].make(s); if (opt === 'f' && r.frames) list.push(...r.frames); else list.push(r.px); } }
const f = `${OUT}/sheet-${kind}${names ? '-' + want[0] : ''}.png`; savePng(f, sheet(list, +width, 5), +scale, opt === 'd' ? P.ink[2] : P.grass[3]); console.log(f, list.length);
