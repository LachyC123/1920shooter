// Contact sheet of item icons on the dark slot background, plus consistency checks on the item data.
//   node tools/sheet-items.mjs [kind|id-prefix|all] [scale]   -> .shots/sheet-items-<name>.png
//   node tools/sheet-items.mjs check                          -> ids, icons, uniqueness, recipes, loot
import { savePng } from './png.mjs';
import { Px, C } from '../src/art/px.js';
import { ITEMS, ITEM_IDS, FX, REGIONS } from '../src/data/items.js';
import { itemIcon, rarityFrame } from '../src/art/items.js';
const which = process.argv[2] || 'all', scale = +(process.argv[3] || 4), cols = +(process.argv[4] || 20);
if (which !== 'check') {
  const ids = which === 'all' ? ITEM_IDS : ITEM_IDS.filter((id) => ITEMS[id].kind === which || which.split(',').includes(ITEMS[id].kind) || id.startsWith(which));
  const cell = 20, rows = Math.ceil(ids.length / cols), s = new Px(cols * cell + 2, rows * cell + 2); s.d.fill(C('#17131d'));
  ids.forEach((id, i) => { const x = (i % cols) * cell + 2, y = ((i / cols) | 0) * cell + 2; s.blit(rarityFrame(ITEMS[id].tier), x, y); s.blit(itemIcon(id), x + 1, y + 1); });
  const out = `.shots/sheet-items-${which.replace(/,/g, '-')}.png`; savePng(out, s, scale, C('#17131d'));
  for (let r = 0; r < rows; r++) console.log(r + 1, ids.slice(r * cols, r * cols + cols).join(' '));
}
else {
  const { RECIPES } = await import('../src/data/recipes.js'); const { LOOT, SHOPS } = await import('../src/data/loot.js'); const { CREATURE_DATA = {} } = await import('../src/data/creatures.js').catch(() => ({}));
  let bad = 0; const err = (...a) => { bad++; console.log('  !', ...a); }, kinds = {}, has = (id, where) => ITEMS[id] || err(where, 'refers to missing item', id);
  const REQ = { weapon: ['dmg', 'reach', 'speed', 'slot', 'style'], armour: ['slot', 'def', 'warm'], trinket: ['slot', 'fx'], tool: ['tool', 'power'], food: ['heal', 'stamina'], potion: ['fx'], fish: ['size', 'where', 'when', 'rarity'], insect: ['where', 'when'], plant: ['where'], seed: ['crop'], map: ['shows'], key: ['opens'], artefact: ['era'], coin: ['worth'], furniture: ['place'] };
  const seen = new Map(), names = new Map(), sig = [];
  for (const id of ITEM_IDS) {
    const q = ITEMS[id]; kinds[q.kind] = (kinds[q.kind] || 0) + 1;
    if (!/^[a-z][a-z0-9_]*$/.test(id)) err('odd id', id);
    for (const k of ['name', 'kind', 'tier', 'value', 'stack', 'desc', ...(REQ[q.kind] || [])]) if (q[k] === undefined || q[k] === '' || Number.isNaN(q[k])) err(id, 'has no', k);
    if (names.has(q.name)) err('same name', id, names.get(q.name)); names.set(q.name, id);
    for (const k of Object.keys(q.fx || {})) if (!FX[k]) err(id, 'unknown fx', k);
    if (q.region && !REGIONS.includes(q.region)) err(id, 'unknown region', q.region);
    if (/[\u2013\u2014]|  /.test(q.desc)) err(id, 'dash or double space in description');
    const px = itemIcon(id); if (px.w !== 16 || px.h !== 16) err(id, 'icon size'); let n = 0; for (const c of px.d) if (c) n++; if (n < 40) err(id, 'icon nearly empty', n);
    const h = Buffer.from(px.d.buffer).toString('latin1'); if (seen.has(h)) err('same icon', id, seen.get(h)); seen.set(h, id); sig.push([id, px]);
  }
  // near twins: mean colour distance over the whole 16x16
  const near = []; for (let i = 0; i < sig.length; i++) for (let j = i + 1; j < sig.length; j++) { const a = sig[i][1].d, b = sig[j][1].d; let s = 0; for (let k = 0; k < 256; k++) { if (a[k] === b[k]) continue; if (!a[k] || !b[k]) { s += 200; continue; } s += Math.abs((a[k] & 255) - (b[k] & 255)) + Math.abs(((a[k] >> 8) & 255) - ((b[k] >> 8) & 255)) + Math.abs(((a[k] >> 16) & 255) - ((b[k] >> 16) & 255)); } near.push([s / 256, sig[i][0], sig[j][0]]); }
  near.sort((a, b) => a[0] - b[0]); console.log('closest icons:', near.slice(0, 14).map((q) => `${q[1]}~${q[2]} ${q[0].toFixed(1)}`).join(', '));
  const rid = new Set(), used = new Set(), made = new Set(); let unknown = 0;
  for (const q of RECIPES) { if (rid.has(q.id)) err('recipe twice', q.id); rid.add(q.id); has(q.out[0], 'recipe ' + q.id); made.add(q.out[0]); for (const [id, n] of q.in) { has(id, 'recipe ' + q.id); used.add(id); if (!(n > 0)) err(q.id, 'bad count'); }
    const vi = q.in.reduce((s, [id, n]) => s + (ITEMS[id]?.value || 0) * n, 0), vo = (ITEMS[q.out[0]]?.value || 0) * q.out[1]; if (q.group !== 'fillet' && (vo < vi * 0.8 || vo > vi * 4 + 4)) console.log('  value?', q.id, 'in', vi, 'out', vo);
    if (!q.known) { unknown++; if (ITEMS['page_' + q.id]?.teaches !== q.id) err('no page for', q.id); } }
  for (const id of ITEM_IDS) if (ITEMS[id].teaches && !rid.has(ITEMS[id].teaches)) err(id, 'teaches nothing');
  const found = new Set(made);
  for (const [k, q] of Object.entries(LOOT)) { for (const e of q.items) { has(e[0], 'loot ' + k); found.add(e[0]); if (!(e[1] > 0 && e[2] > 0 && e[3] >= e[2])) err(k, 'bad line', e.join(':')); } for (const e of q.rare) { has(e[0], 'loot ' + k); found.add(e[0]); if (!(e[1] > 0 && e[1] <= 1)) err(k, 'bad chance', e.join(':')); } if (!q.items.length && q.rolls[1] > 0) err(k, 'rolls on nothing'); }
  for (const [k, q] of Object.entries(SHOPS)) { const n = q.sells.length; if (n < 12 || n > 20) err('shop', k, 'sells', n); if (new Set(q.sells.map((e) => e[0])).size !== n) err('shop', k, 'lists something twice'); for (const e of q.sells) { has(e[0], 'shop ' + k); found.add(e[0]); if (!(e[1] > 0)) err('shop', k, 'bad stock', e[0]); } for (const b of q.buys) if (!kinds[b]) err('shop', k, 'buys unknown kind', b); }
  for (const [k, c] of Object.entries(CREATURE_DATA)) for (const d of c.drops || []) { has(d[0], 'creature ' + k); found.add(d[0]); }
  const TABLES = 'home office bakery bandit barrel basket belfry belfry_hidden camp candles captain castle castle_child castle_kitchen cellar chest_common chest_good chest_pirate chest_wick chest_carillon chest_rare church church_box cloth clothes crate crypt dead_letters dig dig_carillon dig_common dig_wick evidence farm fish herbs hesper_keepsakes hive hollow_tree home_common home_fine home_poor hunter ida_egg_money inn_room kitchen letters lost_property maudlin_savings mill mine mine_safe mushrooms nest nether nether_home nursery_hidden offering ore orla_letters pip_treasure pot priory priory_hidden reeve_box reeve_hidden sack sea ship ship_hidden shop shop_fish smithy string sunk_key tavern tib_secret toll_box tools toys urn watch well forage_forest forage_meadow forage_water forage_cave cupboard drawer bedroom desk wardrobe bookshelf corpse loose_board shop_general shop_smith shop_herbs shop_nether shop_tavern'.split(' ');
  for (const k of TABLES) if (!LOOT[k]) err('missing loot table', k);
  for (const k of 'tavern post smithy bakery shop herbalist nether_inn nether_shop workshop_wood workshop_metal workshop_clay workshop_cloth shop_general shop_fish shop_nether'.split(' ')) if (!SHOPS[k]) err('missing shop', k);
  for (let t = 0; t < 6; t++) { const f = rarityFrame(t); if (f.w !== 18 || f.h !== 18) err('frame size', t); }
  for (const kind of ['', 'key', 'letter', 'fish', 'plant', 'insect', 'furniture']) console.log('no source yet' + (kind ? ` (${kind})` : '') + ':', ITEM_IDS.filter((id) => !found.has(id) && !ITEMS[id].region && (kind ? ITEMS[id].kind === kind : !['key', 'letter', 'fish', 'plant', 'insect', 'furniture'].includes(ITEMS[id].kind))).join(' ') || 'none');
  console.log(ITEM_IDS.length, 'items', JSON.stringify(kinds)); console.log(RECIPES.length, 'recipes,', unknown, 'learned from pages;', Object.keys(LOOT).length, 'loot tables,', Object.keys(SHOPS).length, 'shops'); console.log(bad ? bad + ' PROBLEMS' : 'all consistent'); process.exitCode = bad ? 1 : 0;
}
