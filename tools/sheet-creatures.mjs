// Contact sheets of animation strips: node tools/sheet-creatures.mjs [name,name|group|all|check] [scale] [variant]
//   one row per animation and view; writes .shots/creatures-<name>.png. `check` verifies the contract.
import { savePng } from './png.mjs';
import { Px } from '../src/art/px.js';
import { P } from '../src/art/palettes.js';
import { CREATURES } from '../src/art/creatures.js';
const [, , which = 'check', sc = '4', variant] = process.argv;

export function strip(names, v, maxW = 400) {
  const cells = [];
  for (const n of names) for (const s of v ? [v] : Array.from({ length: CREATURES[n].n || 1 }, (_, i) => i + 1)) {
    const c = CREATURES[n].make(s), rows = [];
    for (const [a, an] of Object.entries(c.anims)) for (const view of ['side', 'down', 'up']) if (an[view]) rows.push(an[view]);
    for (const r of rows) cells.push({ r, w: r.length * (c.w + 2) + 6, h: c.h + 2 });
    cells.push(null);
  }
  let x = 2, y = 2, rh = 0; const pos = [];
  for (const c of cells) { if (!c) { x = 2; y += rh ? rh + 3 : 0; rh = 0; continue; } if (x + c.w > maxW) { x = 2; y += rh; rh = 0; } pos.push([c, x, y]); x += c.w; rh = Math.max(rh, c.h); }
  const out = new Px(maxW, y + rh + 2);
  for (const [c, cx, cy] of pos) c.r.forEach((f, i) => out.blit(f, cx + i * (f.w + 2), cy));
  return out;
}
const names = which === 'all' || which === 'check' ? Object.keys(CREATURES) : which.split(',');
if (which !== 'check') {
  const label = names.length > 3 ? (which === 'all' ? 'all' : names[0] + '-etc') : names.join('-');
  savePng(`.shots/creatures-${label}.png`, strip(names, +variant || 0, Math.round(1500 / +sc)), +sc, P.grass[3]);
  console.log(`.shots/creatures-${label}.png`);
}
else {
  const { CREATURE_DATA } = await import('../src/data/creatures.js').catch((e) => (console.log('data module:', e.message), { CREATURE_DATA: null }));
  const bad = [], clip = [], same = (a, b) => a.w === b.w && a.h === b.h && a.d.every((v, i) => v === b.d[i]);
  let frames = 0, px = 0, slow = ['', 0]; const t0 = performance.now(), rows = [];
  for (const n of names) for (let v = 1; v <= (CREATURES[n].n || 1); v++) {
    const t = performance.now(), c = CREATURES[n].make(v), ms = performance.now() - t, c2 = CREATURES[n].make(v), id = `${n}:${v}`; if (ms > slow[1]) slow = [id, ms];
    if (!(c.ax >= 0 && c.ax < c.w && c.ay >= 0 && c.ay < c.h)) bad.push(`${id} anchor out of bounds`);
    for (const need of ['idle', 'walk']) if (!c.anims[need]) bad.push(`${id} lacks ${need}`);
    for (const [a, an] of Object.entries(c.anims)) { if (!(an.fps > 0)) bad.push(`${id}.${a} fps`); if (!an.side?.length) bad.push(`${id}.${a} has no side view`); if (an.hit !== undefined && !(an.hit < an.side.length)) bad.push(`${id}.${a} hit frame`);
      for (const view of ['side', 'down', 'up']) (an[view] || []).forEach((f, i) => { frames++; px += f.w * f.h;
        if (f.w !== c.w || f.h !== c.h) bad.push(`${id}.${a}.${view}[${i}] is ${f.w}x${f.h}, expected ${c.w}x${c.h}`);
        if (!same(f, c2.anims[a][view][i])) bad.push(`${id}.${a}.${view}[${i}] not deterministic`);
        const b = f.bounds(); if (!b) return bad.push(`${id}.${a}.${view}[${i}] empty`); if (b.x === 0 || b.y === 0 || b.x + b.w === f.w || b.y + b.h === f.h) clip.push(`${id}.${a}.${view}[${i}] ${b.x === 0 ? 'L' : ''}${b.y === 0 ? 'T' : ''}${b.x + b.w === f.w ? 'R' : ''}${b.y + b.h === f.h ? 'B' : ''}`); }); }
    if (v > 1 && same(c.anims.idle.side[0], CREATURES[n].make(1).anims.idle.side[0])) bad.push(`${id} identical to variant 1`);
    if (CREATURE_DATA?.[n]?.kind === 'enemy' && v === 1) for (const a of ['idle', 'walk', 'attack']) for (const w of ['down', 'up']) if (!c.anims[a]?.[w]) bad.push(`${n}.${a} needs a ${w} view`);
    if (v === 1) rows.push(`${n} ${c.w}x${c.h} n=${CREATURES[n].n || 1} ${Object.keys(c.anims).join(' ')}`);
  }
  if (CREATURE_DATA) {
    const items = new Set(); for (const n of names) if (!CREATURE_DATA[n]) bad.push(`no data for ${n}`);
    for (const [n, d] of Object.entries(CREATURE_DATA)) { if (!CREATURES[n]) bad.push(`no sprite for ${n}`); for (const k of ['name', 'kind', 'hp', 'speed', 'run', 'sight', 'box', 'habitat', 'active', 'temper', 'group', 'flees', 'hunts', 'drops', 'sound', 'journal']) if (d[k] === undefined) bad.push(`${n} data lacks ${k}`); if (d.dmg > 0 && !d.attack) bad.push(`${n} does damage without an attack`); if (d.attack && !CREATURES[n]?.make(1).anims.attack) bad.push(`${n} has attack data but no attack animation`); for (const q of [...d.flees, ...d.hunts]) if (!CREATURE_DATA[q] && !['player', 'folk', 'bell', 'light', 'water'].includes(q)) bad.push(`${n} refers to unknown ${q}`); d.drops.forEach((q) => items.add(q[0])); if ((d.journal.match(/[.!?](\s|$)/g) || []).length !== 2) bad.push(`${n} journal is not two sentences`); }
    const { ITEMS } = await import('../src/data/items.js').catch(() => ({})); if (ITEMS) for (const q of items) if (!ITEMS[q]) bad.push(`no item called ${q}`);
    const { SFX } = await import('../src/audio/sfxdefs.js').catch(() => ({})); if (SFX) for (const [n, d] of Object.entries(CREATURE_DATA)) if (d.sound && !SFX[d.sound]) bad.push(`${n}: no sound called ${d.sound}`);
    console.log('drop items:', [...items].sort().join(' '));
  }
  if (process.argv.includes('-v')) console.log(rows.join('\n'));
  console.log(`${names.length} creatures, ${frames} frames, ${(px / 1e6).toFixed(2)}M px, ${((performance.now() - t0) / 2).toFixed(0)}ms for one bake; slowest ${slow[0]} ${slow[1].toFixed(0)}ms`);
  if (clip.length) console.log('touching the buffer edge:\n  ' + clip.join('\n  ')); console.log(bad.length ? 'PROBLEMS\n  ' + bad.join('\n  ') : 'all good'); process.exitCode = bad.length ? 1 : 0;
}
