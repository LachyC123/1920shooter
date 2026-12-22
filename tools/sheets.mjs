// Contact sheets of generated art, for eyeballing: node tools/sheets.mjs [name] -> .shots/sheet-*.png
import { savePng, sheet } from './png.mjs';
import { C } from '../src/art/px.js';
import { P } from '../src/art/palettes.js';
const which = process.argv[2], scale = +(process.argv[3] || 3), bg = P.grass[3];
const S = {
  async bells() { const { GREATBELLS: G } = await import('../src/art/greatbells.js'); const out = []; for (const k in G) for (let i = 1; i <= G[k].n; i++) out.push(G[k].make(i)); return out; },
  async trees() {
    const t = await import('../src/art/trees.js');
    return [t.broadleaf(1), t.broadleaf(2, { size: 1.25, moss: 0.4 }), t.broadleaf(3, { size: 0.8, leaf: P.lime }), t.broadleaf(4, { leaf: P.oak, size: 0.75, spread: 1.05, tall: 0.8, fruit: P.madder }), t.broadleaf(5, { leaf: P.gold }), t.broadleaf(6, { leaf: P.russet }),
      t.conifer(1), t.conifer(2, { size: 1.2 }), t.conifer(3, { size: 0.75, snow: true }), t.birch(1), t.birch(2), t.willow(1), t.deadTree(1), t.lightningTree(1), t.ancient(1), t.stump(1), t.stump(2, { moss: true, axe: true }), t.fallenLog(1), t.sapling(1), t.bush(1), t.bush(2, { berry: P.madder }), t.bush(3, { size: 0.7, flower: P.blossom }), t.bush(5, { size: 1.3, leaf: P.deep })];
  },
  async ground() {
    const g = await import('../src/art/ground.js'); const { Px } = await import('../src/art/px.js'); const { fbm } = await import('../src/core/noise.js'); const { P } = await import('../src/art/palettes.js');
    const f = g.newFields();
    for (let y = -g.AP; y <= g.CH + g.AP; y++) for (let x = -g.AP; x <= g.CH + g.AP; x++) { const k = g.ci(x, y);
      f.H[k] = 0.5 + Math.max(0, (13 - y) * 0.16 + fbm(x * 0.08, y * 0.08, 3) * 1.6) * 0.8; const rx = 12 + Math.sin(y * 0.18) * 4; f.W[k] = Math.abs(x - rx) - 1.7; f.FY[k] = 1; f.R[k] = Math.min(Math.abs(y - 20 - Math.sin(x * 0.2) * 2) - 1.2, 9); f.RT[k] = x > 18 ? 2 : 1; const r2 = Math.abs(x - 24 - Math.sin(y * 0.3)) - 0.8; if (r2 < f.R[k]) { f.R[k] = r2; f.RT[k] = 1; }
      f.M[k] = x > 25 && y > 22 ? g.G.FOREST : x < 6 ? g.G.MEADOW : g.G.GRASS; f.D[k] = Math.max(Math.abs(x - 4) - 4, Math.abs(y - 28) - 3); f.DT[k] = g.G.SOIL; }
    for (let x = 17; x < 22; x++) f.wall[g.ti(x, 24)] = g.FACE.castle + 1; for (let y = 24; y < 30; y++) f.wall[g.ti(17, y)] = g.FACE.castle + 1;
    const t = performance.now(), r = g.paintChunk(f, 0, 0, 5); console.log('paint', (performance.now() - t).toFixed(1) + 'ms'); g.paintChunk(f, 1, 0, 5); const t2 = performance.now(); g.paintChunk(f, 1, 1, 5); console.log('paint warm', (performance.now() - t2).toFixed(1) + 'ms');
    const p = new Px(g.CPX, g.CPX); p.d.set(r.rgba); p.each((x, y, c) => { const a = c >>> 24; if (a === 200) { const d = c & 255; return P.water[Math.max(1, 5 - (d >> 4))]; } if (a === 201) return P.water[4 + (((c >> 8) & 255) > 128 ? 2 : 0)]; return (c | 0xff000000) >>> 0; });
    return [p];
  },
  async people() {
    const { drawPerson, drawSleeping, POSES } = await import('../src/art/people.js'); const { LOOKS } = await import('../src/data/looks.js'); const { Px } = await import('../src/art/px.js'); const out = [];
    for (const d of ['down', 'right', 'up']) { const p = new Px(32 * POSES.length, 40); POSES.forEach((q, i) => p.blit(drawPerson(LOOKS.player, d, q), i * 32, 0)); out.push(p); }
    for (const id of Object.keys(LOOKS)) out.push(drawPerson(LOOKS[id], 'down', 'idle0'), drawPerson(LOOKS[id], 'right', 'walk0')); out.push(drawPerson(LOOKS.hesper, 'up', 'idle0'), drawSleeping(LOOKS.bartle)); return out;
  },
  async houses() {
    const { house } = await import('../src/art/build.js');
    return [house({ seed: 1, w: 84, shutters: P.madder, box: P.blossom, chim: [0.78], ivy: 1 }), house({ seed: 2, w: 72, wall: 'stone', frame: 0, roofMat: 'slate', roof: 'front', doorX: 0.5, doorCol: P.mossc }),
      house({ seed: 3, w: 132, storeys: 2, roofMat: 'tile', wing: { side: 'left', w: 50 }, dormers: 2, doorX: 0.66, sign: 'tavern', chim: [0.95, { at: 0.6, pots: 2, w: 13 }], shutters: P.woad, doorCol: P.madder, moss: 0.35, depth: 52 }),
      house({ seed: 4, w: 66, wall: 'log', frame: 0, roofMat: 'shingle', chim: [0.2], moss: 0.5 }), house({ seed: 5, w: 90, wall: 'brick', upper: 'plaster', storeys: 2, roofMat: 'tile', roof: 'front', lattice: true, porch: true, frame: 2 }),
      house({ seed: 6, w: 78, roofMat: 'thatch', roofR: P.oldthatch, wallR: P.limewash, wall: 'plaster', frame: 0, moss: 0.6, sag: 3, shutters: P.teal, box: P.weld }), house({ seed: 7, w: 96, wall: 'weather', roofMat: 'slate', hip: 18, snow: 0.6, chim: [0.5], frame: 0 }), house({ seed: 8, w: 80, wall: 'stone', frame: 0, ruin: 0.42, moss: 0.8, boarded: true, roofMat: 'shingle', lantern: false })];
  },
};
for (const k of which && which !== 'all' ? [which] : Object.keys(S)) {
  const t0 = performance.now(), l = await S[k](); const ms = performance.now() - t0;
  savePng(`.shots/sheet-${k}.png`, sheet(l.map((s) => s.px || s), +(process.argv[4] || 480), 4), scale, bg);
  console.log(k, l.length, 'sprites', ms.toFixed(0) + 'ms');
}
