// Debug render of the macro world for one or more seeds: node tools/macro-sheet.mjs 1920
import { Macro, MW, SEA, AMBER } from '../src/world/macro.js';
import { REGIONS } from '../src/world/regions.js';
import { Px, mix, shade, C } from '../src/art/px.js'; import { P } from '../src/art/palettes.js'; import { MATS } from '../src/art/ground.js'; import { savePng } from './png.mjs';
for (const s of process.argv.slice(2).map(Number)) {
  const m = new Macro(s), p = new Px(MW, MW); let land = 0;
  for (let k = 0; k < MW * MW; k++) { const e = m.elev[k], x = k % MW, y = (k / MW) | 0; let c; if (e < SEA) c = shade(P.water, Math.max(0, 3 - Math.floor((SEA - e) * 22))); else { land++; const R = REGIONS[m.region[k]]; c = (MATS[R.ground].fn(x * 7, y * 7, 0) | 0xff000000) >>> 0; if (MATS[R.ground].lip) c = MATS[R.ground].lip[3]; const sl = (e - (m.elev[k - MW - 1] || e)) * 14; c = sl > 0 ? mix(c, C('#ffffff'), Math.min(0.4, sl)) : mix(c, C('#1a1420'), Math.min(0.5, -sl)); if (m.lake[k]) c = P.water[3]; if (m.river[k]) c = mix(P.water[3], P.water[5], 0.3); if (m.road[k]) c = m.road[k] > 1 ? P.sand[5] : P.dirt[4]; } p.d[k] = c; }
  for (const t of m.towns) { p.rect(t.x - 1, t.y - 1, 2 + (t.size > 2 ? 1 : 0), 2 + (t.size > 2 ? 1 : 0), t.capital ? C('#ff4040') : C('#fff')); } p.frame(AMBER.x, AMBER.y, AMBER.w, AMBER.h, C('#ffd040'));
  const cnt = {}; for (const t of m.towns) cnt[REGIONS[t.region].id] = (cnt[REGIONS[t.region].id] || 0) + 1;
  console.log('seed', s, m.ms.toFixed(0) + 'ms', 'land', (land / MW / MW * 100).toFixed(1) + '%', 'towns', m.towns.length, 'road edges', m.roadEdges.size, JSON.stringify(cnt)); savePng(`.shots/macro-${s}.png`, p, 2);
}
