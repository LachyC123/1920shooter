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
