// What can be made, where, and out of what. Pure data.
//   { id, st, out: [itemId, n], in: [[itemId, n], ...], skill, lvl, xp, known, group? }
// st: hand (anywhere), fire (campfire, hearth, stove), oven, anvil (forge and anvil), bench, alchemy (Tansy's table), loom.
// known: false means the recipe is learned from the book item 'page_<id>' (its `teaches` field).
// group: 'fillet' marks the many small "clean this fish" recipes so that menus can fold them together.
import { ITEMS } from './items.js';
export const STATIONS = { hand: 'By hand', fire: 'Fire', oven: 'Oven', anvil: 'Forge and anvil', bench: 'Workbench', alchemy: "Herbalist's table", loom: 'Loom' };
export const SKILLS = ['crafting', 'cooking', 'smithing', 'herbalism'];
export const RECIPES = [];
const need = (s) => s.split(' ').map((q) => { const [id, n] = q.split(':'); return [id, +(n || 1)]; });
const r = (st, skill) => (out, ins, lvl = 1, o = {}) => { const [[item, n]] = need(out); RECIPES.push({ id: item, st, out: [item, n], in: need(ins), skill, lvl, xp: 4 + lvl * 4, known: true, ...o }); };
const page = { known: false };

const hand = r('hand', 'crafting'), bench = r('bench', 'crafting'), loom = r('loom', 'crafting'), forge = r('anvil', 'smithing');
const fire = r('fire', 'cooking'), oven = r('oven', 'cooking'), larder = r('hand', 'cooking'), still = r('alchemy', 'herbalism'), kiln = r('fire', 'crafting');

// ---- by hand
hand('stick:4', 'log');
hand('walking_stick', 'stick:3');
hand('arrow:10', 'stick:2 flint feather:3');
hand('hazel_rod', 'stick:2 thread nails');
hand('straw_hat', 'straw:4');
hand('button:6', 'bone');
hand('flint_and_steel', 'flint nails:2');
hand('butterfly_net', 'stick:2 linen');
hand('cudgel', 'log strap');
hand('bait:4', 'raw_meat');

// ---- fire that isn't cooking
kiln('charcoal:3', 'log:2');
kiln('candle:3', 'tallow_lump:2 thread');
kiln('brick:4', 'clay:4 straw');
kiln('glass:2', 'flint:4 charcoal:2', 2);
kiln('pitch:3', 'resin:3 charcoal', 2);
kiln('tallow_lump:2', 'lard:3');

// ---- carpentry, leather and small work
bench('plank:3', 'log:2');
bench('leather:2', 'deer_hide:2 log salt', 2);
bench('strap:3', 'leather');
bench('paper:4', 'flax:3 glue', 2);
bench('waterskin', 'leather thread');
bench('clogs', 'log strap');
bench('work_gloves', 'leather thread');
bench('leather_jerkin', 'leather:4 thread:2 iron_ingot', 3);
bench('leather_leggings', 'leather:3 thread:2', 3);
bench('hobnail_boots', 'leather:3 nails:4 thread', 4);
bench('pack_frame', 'plank:4 strap:5 rope', 3);
bench('ash_bow', 'log:2 thread:2 strap', 2);
bench('cane_rod', 'reeds:12 glue:2 thread:3 wire', 4);
bench('reading_glass', 'glass copper_ingot stick', 3);
bench('fiddle', 'plank:4 glue:2 thread:2 resin wire', 6);
bench('quill_cloak', 'straw_quill:12 leather:4 thread:4', 6, page);
bench('felt_slippers', 'wool:5 thread:2 spider_silk:3', 3, page);
bench('milking_stool', 'plank:2');
bench('oak_chair', 'plank:4 nails:2');
bench('pine_table', 'plank:6 nails:3');
bench('bookcase', 'plank:9 nails:5', 3);
bench('blanket_chest', 'plank:7 nails:4 iron_ingot', 3);
bench('corner_cupboard', 'plank:7 nails:5', 3);
bench('writing_desk', 'plank:10 nails:6 glue', 4);
bench('feather_bed', 'plank:6 linen:2 feather:20', 4);
bench('coat_rack', 'plank antler:2 nails:2', 2);
bench('birdcage', 'reeds:12 wire:2', 3);
bench('museum_case', 'glass:4 plank:4 glue:2', 4);
bench('candle_stand', 'nails:4 candle:2', 1);
bench('potted_fern', 'clay:3 cellar_fern');
bench('mushroom_lamp', 'clay:3 lamp_cap:3 sill_moss:2', 3);

// ---- spinning, weaving, sewing
loom('thread:3', 'flax:3');
loom('yarn:2', 'wool:2');
loom('homespun', 'yarn:2');
loom('linen', 'thread:3');
loom('rope', 'flax:5');
loom('wool_hood', 'homespun thread');
loom('wool_breeches', 'homespun thread button');
loom('mittens', 'yarn:3 rabbit_fur:2');
loom('quilted_jack', 'linen:3 wool:2 thread:2', 2);
loom('wool_cloak', 'homespun:3 woad_leaf:2 weld_sprig:2 thread', 3);
loom('oilskin_cape', 'linen:2 lamp_oil:2 pitch', 3);
loom('winter_coat', 'homespun:5 wolf_pelt:3 button:6 thread:3', 5);
loom('casting_net', 'thread:12 rope nails:2', 4);
loom('rag_rug', 'homespun', 1);

// ---- forge: ore to ingot
forge('copper_ingot', 'copper_ore:2 charcoal');
forge('tin_ingot', 'tin_ore:2 charcoal');
forge('bronze_ingot:3', 'copper_ingot:4 tin_ingot charcoal:2', 2);
forge('iron_ingot', 'iron_ore:2 coal', 2);
forge('silver_ingot', 'silver_ore:3 coal', 4);
forge('gold_ingot', 'gold_ore:3 coal:2', 5);
forge('steel_ingot', 'iron_ingot:2 charcoal:4', 5, page);
forge('bellmetal_ingot', 'bellmetal_scrap:2 copper_ingot:3 tin_ingot charcoal:3', 7, page);
// ---- forge: parts, tools, arms
forge('nails:8', 'iron_ingot', 1);
forge('wire:2', 'copper_ingot', 2);
forge('gear:2', 'bronze_ingot', 4);
forge('spring:4', 'steel_ingot', 5);
forge('hatchet', 'iron_ingot stick', 1);
forge('sickle', 'iron_ingot stick', 1);
forge('hoe', 'iron_ingot stick:2', 1);
forge('spade', 'iron_ingot stick:2', 1);
forge('smith_hammer', 'iron_ingot stick:2', 1);
forge('billy_can', 'tin_ingot', 1);
forge('tin_lantern', 'tin_ingot glass candle', 2);
forge('cooking_pot', 'iron_ingot:2', 2);
forge('felling_axe', 'iron_ingot:2 plank strap', 3);
forge('iron_pick', 'iron_ingot:2 plank strap', 3);
forge('bronze_hoe', 'hoe bronze_ingot', 4);
forge('brass_lantern', 'bronze_ingot:1 glass:4 lamp_oil', 5);
forge('climbing_irons', 'iron_ingot:3 strap:4', 5);
forge('grappling_hook', 'iron_ingot:4 rope wire', 5, page);
forge('handbell', 'bronze_ingot stick wire', 5, page);
forge('bell_button', 'bellmetal_scrap thread', 5, page);
forge('hunting_knife', 'iron_ingot antler strap', 2);
forge('billhook', 'iron_ingot stick:2 strap', 2);
forge('boar_spear', 'iron_ingot:2 stick:3 strap', 3);
forge('iron_sword', 'iron_ingot:3 strap', 4);
forge('kettle_helm', 'iron_ingot:2 strap:2', 4);
forge('iron_gauntlets', 'iron_ingot:3 leather:2 wire:2', 5);
forge('mail_chausses', 'iron_ingot:4 wire:4 strap:2', 6);
forge('mail_shirt', 'iron_ingot:6 wire:5 leather', 6);
forge('bell_guard_helm', 'wight_plate:5 steel_ingot strap:2', 8);
forge('bell_guard_greaves', 'wight_plate:5 steel_ingot strap:3', 8);
forge('bell_guard_cuirass', 'wight_plate:8 steel_ingot:2 strap:4', 9);
forge('clapper_maul', 'bellmetal_ingot plank strap:2', 8, page);
forge('iron_stove', 'iron_ingot:4 brick:4', 5);

// ---- the hearth
fire('roast_meat', 'raw_meat potherbs');
fire('grilled_fish', 'fish_fillet stick');
fire('baked_potato:2', 'potato:2 butter');
fire('boiled_egg:2', 'egg:2');
fire('porridge:2', 'oats:3 milk');
fire('hot_milk:2', 'milk:2 honey', 1);
fire('tea:2', 'water_mint:2');
fire('nettle_soup:2', 'nettle:4 potato onion');
fire('mushroom_stew:2', 'field_mushroom:4 onion milk butter');
fire('pottage:2', 'barley:2 turnip carrot leek bone');
fire('bone_broth', 'bone:3 onion potherbs');
fire('omelette', 'egg:2 field_mushroom:2 butter');
fire('dumplings:3', 'flour:2 lard:2 potherbs', 2);
fire('jugged_rabbit', 'rabbit_meat:2 onion carrot blackberries:3', 2);
fire('trout_in_oatmeal', 'brown_trout oats:2 butter', 2);
fire('smoked_eel:2', 'river_eel:2 log salt', 2);
fire('jam:2', 'blackberries:6 sugar', 2);
fire('cinder_stew', 'ember_pepper raw_meat onion', 4);
fire('crab_bisque', 'crab_shell:2 milk leek butter', 4, page);
fire('lard:3', 'raw_meat');
// ---- the oven
oven('bread:4', 'flour:2 barm salt');
oven('oatcake:4', 'oats:4 lard');
oven('fish_pie', 'fish_fillet:3 flour butter leek', 3);
oven('apple_pie', 'apple:4 flour butter sugar', 2);
oven('jam_tart:3', 'jam flour butter');
oven('seed_cake:2', 'flour:2 egg:2 butter caraway:2 sugar', 2);
oven('carrier_ration:2', 'oats:3 lard:2 raw_meat', 1);
oven('ships_biscuit:3', 'flour:2 salt');
oven('funeral_biscuit:4', 'flour:2 honey caraway');
oven('venison_pie', 'venison flour:2 lard:2 potherbs egg', 5, page);
oven('pasty:2', 'raw_meat potato onion flour:2 jam', 3, page);
oven('underpie:2', 'lamp_cap:2 field_mushroom:3 turnip:2 flour:2 lard', 4, page);
oven('honey_cake:2', 'honey:2 flour:2 egg:2 butter', 3, page);
// ---- the larder
larder('flour:2', 'wheat:3');
larder('butter:2', 'milk:3 salt');
larder('cheese:2', 'milk:5 salt', 2);
larder('ploughmans', 'bread cheese onion');
larder('pickled_onions:2', 'onion:4 vinegar:2');
larder('malt:2', 'barley:3');
larder('ale:3', 'malt:2 hops barm', 2);
larder('cider:3', 'apple:8 barm', 2);
larder('vinegar:2', 'cider');
larder('elderflower_cordial:3', 'elderflower:5 sugar', 1);
larder('mead', 'honey:4 barm meadowsweet:3 lamp_cap', 6, page);

// ---- the herbalist's table
still('woundwort_tonic', 'woundwort:2 yarrow_sprig honey');
still('double_tonic', 'woundwort_tonic:2 comfrey:2', 4);
still('barkskin_salve', 'comfrey:2 resin:2 beeswax', 3);
still('adder_cure', 'snake_skin wild_garlic:2 vinegar', 2);
still('warming_cordial', 'rosehips:4 honey cider', 2);
still('ringers_linctus', 'honey:2 elderflower:2 water_mint:2', 2);
still('fox_tincture', 'foxglove:2 water_mint:3 nettle:4', 3, page);
still('hush_draught', 'hush_ear bluebell:3 sill_moss:2', 5, page);
still('lamp_drops', 'lamp_cap:2 moth_dust', 4, page);
still('mossbreath', 'sill_moss:4 watercress:3 honey', 4, page);
still('loud_syrup', 'field_cricket:4 honey:2 bell_button', 5, { ...page, out: ['loud_syrup', 4] });
still('damps_remedy', 'puffball:3 cellar_fern:3 ink_cap:2 mistletoe', 7, page);
still('magpie_water', 'feather:3 quartz mistletoe:2', 6, page);
still('blasting_powder', 'charcoal:4 sulphur:2 salt', 6, page);
still('ink', 'ink_cap:2');
still('glue:2', 'bone:3 crab_shell', 1);
still('madder_dye', 'madder_root:3');
still('woad_dye', 'woad_leaf:3');
still('weld_dye', 'weld_sprig:3');
still('lamp_oil:2', 'flax_seed:4');
still('potherbs:3', 'wild_garlic water_mint nettle');

// ---- cleaning fish: a fillet or more from anything worth eating, by size
for (const f of Object.values(ITEMS)) if (f.kind === 'fish' && f.tier < 3 && f.id !== 'minnow') {
  const n = Math.max(1, Math.min(6, Math.round(f.size[1] / 26)));
  RECIPES.push({ id: 'fillet_' + f.id, st: 'hand', out: ['fish_fillet', n], in: [[f.id, 1]], skill: 'cooking', lvl: 1, xp: 2, known: true, group: 'fillet' });
}
export const RECIPE_BY_ID = Object.fromEntries(RECIPES.map((q) => [q.id, q]));
