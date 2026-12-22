// Contact sheets, mock scenes and checks for flora.js and regional.js.
//   node tools/sheet-flora.mjs <group> [scale] [season] [width]   -> .shots/flora-<group>.png
//   groups: small shrubs trees geo under regional seasons field meadow edge cave check all, or a comma list of names
import { savePng, sheet } from './png.mjs';
import { Px } from '../src/art/px.js';
import { P } from '../src/art/palettes.js';
import { FLORA } from '../src/art/flora.js';
import { REGIONAL } from '../src/art/regional.js';
const ALL = { ...FLORA, ...REGIONAL };
const which = process.argv[2] || 'all', scale = +(process.argv[3] || 3), season = process.argv[4] || 'summer', width = +(process.argv[5] || 480);
const all = (names, s = season) => names.flatMap((k) => { if (!ALL[k]) { console.log('missing', k); return []; } return Array.from({ length: ALL[k].n }, (_, i) => ALL[k].make(i + 1, s).px); });
const save = (name, list, w = width, bg = P.grass[3]) => { savePng(`.shots/flora-${name}.png`, sheet(list, w, 5), scale, bg); console.log(name, list.length); };
const keys = Object.keys(FLORA), upto = (a, b) => keys.slice(keys.indexOf(a), b ? keys.indexOf(b) : undefined);
const GROUPS = {
  small: () => upto('grass_tuft', 'brambles').concat(upto('yarrow_plant', 'leaves_fallen')), shrubs: () => upto('brambles', 'yarrow_plant').concat(upto('leaves_fallen', 'oak'), upto('bush', 'pebbles')),
  trees: () => upto('oak', 'bush'), geo: () => upto('pebbles', 'glowcap'), under: () => upto('glowcap'), regional: () => Object.keys(REGIONAL),
};
// Composite records the way the game does: flat things first, then everything by anchor y.
export function compose(w, h, items, bg = P.grass[3], ground) {
  const s = new Px(w, h); s.d.fill(bg); if (ground) ground(s);
  const l = items.map(([n, k, x, y]) => [ALL[n].make(((k - 1) % ALL[n].n) + 1, season), x, y]);
  for (const [r, x, y] of l.sort((a, b) => (b[0].flat ? 1 : 0) - (a[0].flat ? 1 : 0) || a[2] - b[2])) {
    if (r.foot) for (let j = -3; j <= 3; j++) for (let i = -r.foot[0] * 0.62; i <= r.foot[0] * 0.72; i++) if ((i / (r.foot[0] * 0.7)) ** 2 + (j / 3.4) ** 2 < 1) { const c = s.get((x + i + 2) | 0, y + j); if (c) s.set(x + i + 2, y + j, c === bg ? (bg === P.grass[3] ? P.grass[1] : bg === P.rock[1] ? P.rock[0] : P.snow[2]) : c); }
    s.blit(r.px, x - r.ax, y - r.ay);
  }
  return s;
}
const SCENES = {
  field() {
    const it = []; for (let y = 0; y < 5; y++) for (let x = 0; x < 12; x++) it.push(['wheat', 1 + ((x * 7 + y * 5 + (x * y) % 3) % 4), 16 + x * 9 + (y & 1) * 4, 36 + y * 9]);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 10; x++) it.push(['barley', 1 + ((x * 3 + y) % 4), 150 + x * 9 + (y & 1) * 4, 36 + y * 9]);
    for (let x = 0; x < 12; x++) for (let y = 0; y < 3; y++) { it.push(['wheat_young', 1 + ((x + y * 2) % 3), 16 + x * 9, 106 + y * 9]); it.push(['wheat_cut', 1 + ((x + y * 2) % 3), 150 + x * 9, 106 + y * 9]); }
    for (let i = 0; i < 6; i++) it.push(['poppy', i + 1, 18 + i * 19, 84 + (i % 2) * 4], ['cornflower', i + 1, 152 + i * 16, 74 + (i % 3) * 3]);
    return compose(260, 136, it);
  },
  edge() { // the margin of the Hushwood
    const it = [['oak', 1, 60, 92], ['oak', 3, 150, 84], ['birch', 1, 212, 96], ['oak_young', 2, 106, 104], ['pine', 1, 20, 76], ['pine', 2, 262, 82], ['spruce_small', 1, 292, 104], ['hawthorn', 1, 300, 80], ['ash_tree', 1, 100, 66], ['lime', 2, 196, 62], ['log', 1, 176, 122], ['stump', 2, 236, 124], ['boulder', 2, 40, 126], ['rock_small', 2, 72, 132], ['bush', 1, 124, 118], ['bush', 2, 278, 128], ['bush_berry', 1, 14, 112], ['brambles', 1, 214, 142], ['mushroom_red', 1, 92, 122], ['toadstool_cluster', 1, 248, 132], ['leaves_fallen', 5, 130, 132], ['foxglove', 1, 84, 140], ['foxglove', 3, 158, 138], ['bellflower', 2, 262, 150]];
    let q = 7; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 26; i++) it.push([['fern', 'bracken', 'fern', 'nettle', 'grass_tall', 'fern'][i % 6], 1 + i, 8 + rnd() * 300 | 0, 98 + rnd() * 50 | 0]); for (let i = 0; i < 70; i++) it.push([['grass_tuft', 'grass_tuft', 'grass_tall', 'grass_tuft', 'daisy', 'buttercup', 'grass_tall'][i % 7], 1 + i, 6 + rnd() * 306 | 0, 118 + rnd() * 66 | 0]);
    return compose(318, 190, it, season === 'winter' ? P.snow[4] : P.grass[3]);
  },
  meadow() {
    const it = [['oak_ancient', 1, 86, 128], ['apple', 1, 214, 80], ['apple', 2, 268, 96], ['pear', 1, 306, 82], ['willow', 1, 330, 150], ['rock_mid', 2, 180, 136], ['thistle', 1, 150, 128], ['cattail', 1, 292, 158], ['reeds', 1, 306, 166], ['reeds', 2, 280, 166]]; let q = 99; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647, F = ['grass_tall', 'grass_tuft', 'poppy', 'grass_tall', 'daisy', 'cornflower', 'grass_tuft', 'grass_tall', 'buttercup', 'clover_patch', 'lavender', 'yarrow_plant'];
    for (let i = 0; i < 150; i++) it.push([F[i % F.length], 1 + i, 8 + rnd() * 350 | 0, 100 + rnd() * 92 | 0]); return compose(366, 200, it);
  },
  cave() { const it = [['fungus_tree', 2, 60, 110], ['fungus_tree', 1, 214, 104], ['glowcap_tall', 1, 116, 120], ['stalagmite', 2, 150, 92], ['crystal_blue', 1, 176, 128], ['crystal_green', 2, 24, 128], ['glowcap', 1, 92, 132], ['glowcap', 3, 200, 134], ['ore_copper', 1, 138, 134], ['ore_bellmetal', 2, 250, 132], ['bone_pile', 1, 236, 146], ['cave_moss', 2, 110, 142], ['cave_moss', 4, 60, 140], ['puffstool', 1, 160, 144], ['cave_grass', 1, 80, 146], ['cave_grass', 3, 180, 148], ['pebbles', 3, 130, 150], ['geode', 1, 268, 112]]; return compose(290, 156, it, P.rock[1]); },
};
function check() {
  let bad = 0; const fail = (...a) => { bad++; console.log('FAIL', ...a); }, slow = [], S = ['spring', 'summer', 'autumn', 'winter'], big = new Set([...upto('oak', 'stump'), 'fungus_tree']);
  for (const s of S) for (const k in ALL) for (let i = 1; i <= ALL[k].n; i++) ALL[k].make(i, s); // warm the JIT as the boot bake would
  for (const k in ALL) for (const s of S) {
    const seen = new Map(); let t = 0;
    for (let i = 1; i <= ALL[k].n; i++) {
      const t0 = performance.now(), r = ALL[k].make(i, s); t += performance.now() - t0; const again = ALL[k].make(i, s), h = Buffer.from(r.px.d.buffer).toString('base64');
      if (h !== Buffer.from(again.px.d.buffer).toString('base64')) fail(k, i, s, 'not deterministic'); if (seen.has(h)) fail(k, i, s, 'same as', seen.get(h)); seen.set(h, i);
      if (!(Number.isInteger(r.ax) && Number.isInteger(r.ay) && r.ax >= 0 && r.ay >= 0 && r.ax < r.px.w && r.ay < r.px.h)) fail(k, i, s, 'anchor', r.ax, r.ay, r.px.w, r.px.h);
      if (r.foot && (r.foot.length !== 2 || r.foot.some((v) => !Number.isInteger(v) || v < 3))) fail(k, i, s, 'foot', r.foot); if (r.frames && (r.frames[0] !== r.px || r.frames.some((f) => f.w !== r.px.w || f.h !== r.px.h))) fail(k, i, s, 'frames');
      let n = 0; const al = new Set(); for (const c of r.px.d) if (c) { n++; al.add(c >>> 24); } if (n < 12) fail(k, i, s, 'nearly empty', n); for (const a of al) if (a !== 255 && a !== 252 && a !== 251) fail(k, i, s, 'alpha', a);
      const b = r.px.bounds(); if (r.ay - (b.y + b.h - 1) > 8 && k !== 'stalactite_drip') fail(k, i, s, 'floats', r.ay, b);
    }
    slow.push([t / ALL[k].n, k, s]);
  }
  slow.sort((a, b) => b[0] - a[0]); const small = slow.filter(([, k]) => FLORA[k] && GROUPS.small().includes(k));
  console.log(Object.keys(FLORA).length, 'flora,', Object.keys(REGIONAL).length, 'regional,', Object.values(ALL).reduce((a, e) => a + e.n, 0), 'variants,', bad, 'failures');
  console.log('slowest ms:', slow.slice(0, 8).map(([t, k, s]) => `${k}/${s} ${t.toFixed(1)}`).join(', ')); console.log('slowest small:', small.slice(0, 5).map(([t, k, s]) => `${k}/${s} ${t.toFixed(2)}`).join(', '), 'mean', (small.reduce((a, b) => a + b[0], 0) / small.length).toFixed(2));
  const t0 = performance.now(); for (const k in ALL) for (let i = 1; i <= ALL[k].n; i++) ALL[k].make(i, season); console.log('bake one season', (performance.now() - t0).toFixed(0) + 'ms');
}
const run = (g) => { if (g === 'check') check(); else if (SCENES[g]) save(g, [SCENES[g]()], 380); else if (g === 'seasons') save(g, ['spring', 'summer', 'autumn', 'winter'].flatMap((s) => ['oak', 'apple', 'birch', 'fern', 'grass_tall', 'heather', 'hawthorn', 'bush'].map((k) => ALL[k].make(1, s).px)), 400); else if (GROUPS[g]) save(g, all(GROUPS[g]())); else save('pick', all(g.split(',')), +(process.argv[5] || 400)); };
if (which === 'all') { for (const g of [...Object.keys(GROUPS), 'seasons', ...Object.keys(SCENES), 'check']) run(g); } else run(which);
