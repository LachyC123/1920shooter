import { G, FACE, FACE_ID, WALLH } from '../art/ground.js';
import { Rng, hashStr } from '../core/rng.js';

// Authored rooms. makeInterior(kind, seed, opts) -> plain data (see the return at the end of Room.done).
//
// Geometry: 16px tiles. A wall tile shows its top; its south face hangs over the next two rows (WALLH px), so the usable floor
// starts three rows below a back wall. Rooms outside the ring are solid wall, which paints as darkness.
// Anchors are bottom-centre px. Spots are px: `seat` and `bed` spots are ON the furniture (sort just in front of or behind it),
// so walk to the nearest free cell and snap; `work`, `hearth`, `idle` and `enter` are always standable.
// Doors: { x, y, to, label, dir, at } - tile to step on (or in front of), the way you must be heading, and where you arrive in px
// when you come back through it. Interior-to-interior links are symmetrical by kind name.
// `data.loot` names a table: home_poor/_common/_fine, tavern, kitchen, cellar, letters, dead_letters, smithy, ore, bakery, shop, church, mill, herbs, mushrooms, tools,
// evidence, dig, fish, sea, farm, hunter, castle, castle_kitchen, castle_child, crypt, urn, priory, nether, candles, mine, bandit, watch, clothes, cloth, toys, string,
// lost_property, inn_room, and one-off hoards (tib_secret, orla_letters, hesper_keepsakes, church_box, captain, reeve_box, toll_box, mine_safe, belfry, and the `loose` ones: *_hidden,
// pip_treasure, maudlin_savings, ida_egg_money, sunk_key). Unknown names should fall back to home_common. `data.t`, where present, is always safe to show as the text.
// opts: { wealth 0..3, style 'timber'|'stone'|'lime', owner (cast id), title, to (where the main exit leads, default 'out') }

const T = 16;
// Solid depth of everything that stands against a wall, or that the reachability check must know about: name -> [w, h] or per variant.
export const FOOT = { bed_single: [19,22], bed_double: [30,22], bed_straw: [20,18], cradle: [16,8], table_small: [28,14], table_long: [56,15], table_round: [24,12], side_table: [16,9], chair: [10,6], chair_fine: [10,6], chair_poor: [10,6], stool: [9,5], bench_in: [30,7], settle: [34,13], armchair: [20,11], bar_counter: [32,14], bar_back: [46,9], cask_rack: [44,11], fireplace: [44,12], fireplace_cold: [44,12], stove: [22,12], oven_bread: [48,14], cauldron: [20,10], forge: [46,18], bellows: [26,9], anvil: [18,9], quench_tub: [18,9], workbench: [46,15], loom: [44,14], spinning_wheel: [22,8], cupboard: [26,9], dresser_plates: [38,11], wardrobe: [30,10], bookshelf: [32,9], bookshelf_false: [32,9], desk: [36,14], sorting_rack: [46,9], shop_counter: [52,13], shop_shelf: [36,9], chest: [20,9], chest_open: [20,9], crate_in: [[18,9], [18,9], [18,9], [24,9]], washstand: [18,9], tub: [30,13], clock: [15,8], chandelier_floor: [8,5], brazier: [16,8], undertenant_lamp: [[8,5], [8,5], [0, 0], [0, 0]], ladder_up: [16,5], stairs_up: [36,26], stairs_down_in: [34,26], ceiling_prop: [8,5], cat_sleeping: [12,5], dog_basket: [22,8], birdcage: [9,5], toybox: [24,9], fiddle: [[10,4], [0, 0]], lute: [[9,4], [0, 0]], harmonium: [36,12], globe: [12,6], telescope: [16,6], plant_pot: [12,6], drying_rack: [36,6], fish_table: [38,14], woodstack_in: [[32,9], [24,9], [40,9]], sacks_flour: [[26,10], [26,10], [15,9], [26,10]], barrel_in: [15,8], bucket: [10,5], hay_pile: [[40,14], [28,11], [18,7]], stall_rail: [32,5], trough: [34,9], farm_tools: [22,4], plough: [36,8], hammock: [34,8], millstone: [44,18], hopper: [30,5], chute: [16,8], altar: [50,14], pew: [50,10], lectern: [12,6], font: [18,9], bell_great: [48,10], confession: [40,12], coffin: [40,11], sarcophagus: [48,18], urn: [13,6], pillar: [18,9], throne: [28,14], armour_stand: [13,6], cell_bars: [[32,5], [32,5], [0, 0]], museum_plinth: [20,9], museum_case: [30,10], dig_crate: [26,10], mushroom_tray: [34,11], chimney_stack: [34,14], notched_post: [7,4], rubble_in: [26,9], ore_cart: [26,9], tent_pole: [6,4] };

class Room {
  constructor(kind, seed, o) { this.kind = kind; this.seed = seed; this.o = o; this.rng = new Rng(hashStr(kind, seed)); this.objs = []; this.doors = []; this.spots = { enter: null, bed: [], work: [], seat: [], hearth: [], idle: [] }; this.dark = false; this.amb = 'room'; this.title = kind; this.loot = 'home'; this.back = 'out'; }
  // ---- structure. '#' main wall, '.' main floor, ' ' darkness, '+' way out (in the bottom wall). `key` maps other characters to a floor name or { w: face }.
  plan(face, floor, txt, key = {}) {
    const rows = txt.replace(/^\n+/, '').replace(/\n\s*$/, '').split('\n').map((r) => r.replace(/\s+$/, '')), w = Math.max(...rows.map((r) => r.length)), h = rows.length;
    this.w = w; this.h = h; this.wall = new Uint8Array(w * h); this.floor = new Uint8Array(w * h); this.face = face; const outs = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = rows[y][x] || ' ', k = key[c], i = y * w + x; if (c === '#' || c === ' ') this.wall[i] = FACE[face] + 1; else if (k && k.w) this.wall[i] = FACE[k.w] + 1; else this.floor[i] = G[k || floor]; if (c === '+') outs.push(x); }
    if (outs.length) { const cx = ((outs[0] + outs[outs.length - 1] + 1) / 2) * T, y = h - 1; this.spots.enter = [Math.round(cx), y * T - 5]; outs.forEach((x, i) => this.doors.push({ x, y, to: this.o.to || this.back, label: i ? '' : 'Out', dir: 0, at: [Math.round(cx), y * T - 5] })); this.put('doormat', (outs[0] + outs[outs.length - 1] + 1) / 2, h - 0.25, this.rng.int(1, 3)); }
    return this;
  }
  wfoot(x, row) { const f = this.wall[row * this.w + Math.max(0, Math.min(this.w - 1, Math.floor(x)))]; return (row + 1) * T + (f ? WALLH[FACE_ID[f - 1]] : 34); } // px row where the wall meets the floor
  // ---- placing. x, y in tiles (fractions welcome). `e` = { use, data, flip, ... } or a string shorthand for an examine line
  put(s, x, y, v = 1, e) { return this.px_(s, Math.round(x * T), Math.round(y * T), v, e); }
  px_(s, x, y, v, e) { const o = { s, v, x, y }, u = typeof e === 'string' ? ex(e) : e || AUTO[s]?.(v, this); if (e && e.opt) o.opt = true; if (u && u.use) { o.use = u.use; o.data = u.data || {}; } if (u && u.flip) o.flip = true; this.objs.push(o); return o; }
  hang(s, x, row, v = 1, e) { return this.px_(s, Math.round(x * T), this.wfoot(x, row), v, e); } // on the face below wall row
  stand(s, x, row, v = 1, e, gap = 0) { return this.px_(s, Math.round(x * T), this.wfoot(x, row) + depth(s, v) + gap, v, e); } // back edge against that wall
  on(s, base, dx = 0, v = 1, e, dy = 2) { return this.px_(s, base.x + dx, base.y + dy, v, e); } // table-top thing on a table
  maybe(p, s, x, y, v, e) { if (this.rng.chance(p)) { const o = this.put(s, x, y, v, e); o.opt = true; return o; } } // optional clutter: dropped again if it blocks anything
  chair(x, y, dir, s = 'chair', e) { const o = this.put(s, x, y, s === 'stool' ? this.rng.int(1, 2) : dir + 1, e); this.spots.seat.push([o.x, o.y + (dir === 1 ? -1 : 1), dir]); return o; }
  sit(o, dir = 0, dx = 0) { this.spots.seat.push([o.x + dx, o.y + (dir === 1 ? -1 : 1), dir]); return o; }
  bed(s, x, row, v, e) { const o = this.stand(s, x, row, v, e); this.spots.bed.push([o.x, o.y + 1, 0]); return o; }
  bedAt(s, x, y, v, e) { const o = this.put(s, x, y, v, e); this.spots.bed.push([o.x, o.y + 1, 0]); return o; }
  spot(k, x, y, dir = 0) { this.spots[k].push([Math.round(x * T), Math.round(y * T), dir]); }
  door(x, y, to, label, dir = 1) { this.doors.push({ x, y, to, label, dir, at: [x * T + 8, y * T + (dir === 1 ? 14 : 8)] }); }
  // a door drawn in a back wall, plus the tile in front of it
  wallDoor(x, row, to, label, v = 1) { this.hang('door_in', x + 0.5, row, v); this.door(x, Math.floor(this.wfoot(x, row) / T), to, label, 1); }
  // a stair or ladder; you use it from in front
  stairs(s, x, y, v, to, label, e) { const o = this.put(s, x, y, v, { use: 'stairs', data: { to, label } }); this.door(Math.floor(x), Math.floor((o.y + 3) / T), to, label, 1); return o; }
  stairsW(s, x, row, v, to, label) { return this.stairs(s, x, (this.wfoot(x, row) + depth(s, v)) / T, v, to, label); }
  loose(x, y, loot, v = 1) { const o = this.put('loose_board', x, y, v, { use: 'loose', data: { loot } }); if (v < 3) o.y = Math.round(o.y / 6) * 6; return o; }
  // ---- small groups that keep their spacing right
  dine(x, y, s, v, sides = 'lr', c = 'chair', e) { // chairs drawn up to a table: l r t b
    const o = this.put(s, x, y, v, e), W = { table_small: 14, table_round: 13, table_long: 28 }[s] / T, L = s === 'table_long'; for (const k of sides) { if (k === 'l') this.chair(x - W - 0.48, y - 0.12, 3, c); if (k === 'r') this.chair(x + W + 0.48, y - 0.12, 2, c); if (k === 't') this.chair(x - (L ? 0.9 : 0), y - 0.98, 0, c); if (k === 'T') this.chair(x + 0.9, y - 0.98, 0, c); if (k === 'b') this.chair(x - (L ? 0.9 : 0), y + 0.62, 1, c); if (k === 'B') this.chair(x + 0.9, y + 0.62, 1, c); } return o; }
  hearth(x, row, v, cold = false, e) { const o = this.stand(cold ? 'fireplace_cold' : 'fireplace', x, row, v, e); this.spots.hearth.push([o.x, o.y + 12, 1]); return o; }
  pick(a) { return this.rng.pick(a); }
  mirror() { // the same house, the other way round
    const W = this.w * T, { w, h } = this; for (const g of [this.wall, this.floor]) for (let y = 0; y < h; y++) g.subarray(y * w, y * w + w).reverse();
    for (const o of this.objs) { o.x = W - o.x; if (/^chair(_|$)/.test(o.s) && o.v > 2) o.v = 7 - o.v; } for (const k of ['bed', 'work', 'seat', 'hearth', 'idle']) for (const s of this.spots[k]) { s[0] = W - s[0]; if (s[2] > 1) s[2] = 5 - s[2]; }
    if (this.spots.enter) this.spots.enter[0] = W - this.spots.enter[0]; for (const d of this.doors) { d.x = w - 1 - d.x; d.at[0] = W - d.at[0]; if (d.dir > 1) d.dir = 5 - d.dir; } }
  done() {
    if (this.flippable && this.rng.chance(0.5)) this.mirror();
    if (this.o.title) this.title = this.o.title; if (!this.spots.enter) { const d = this.doors[0]; this.spots.enter = [d.at[0], d.at[1]]; }
    const r = { kind: this.kind, w: this.w, h: this.h, wall: this.wall, floor: this.floor, objs: this.objs, spots: this.spots, doors: this.doors, dark: this.dark, amb: this.amb, title: this.title };
    if (r.objs.some((o) => o.opt)) while (reach(r).bad.length) { const k = r.objs.findIndex((o) => o.opt); if (k < 0) break; r.objs.splice(k, 1); } // clutter never blocks a way through
    for (const o of r.objs) delete o.opt; return r;
  }
}
const depth = (s, v) => { const f = FOOT[s]; return f ? (typeof f[0] === 'number' ? f[1] : f[(v - 1) % f.length][1]) : 0; };
const footOf = (s, v) => { const f = FOOT[s]; return f ? (typeof f[0] === 'number' ? f : f[(v - 1) % f.length]) : null; };

// ---- shorthand for interactions
const ex = (t) => ({ use: 'examine', data: { t } });
const search = (loot, t) => ({ use: 'search', data: t ? { loot, t } : { loot } });
const read = (id, t) => ({ use: 'read', data: { id, t } });
const craft = (st) => ({ use: 'craft', data: { st } });
const BOOKS = ['A Short History of Long Drops. The last chapter is missing, presumably further down.', 'Husbandry for Sloping Ground, ninth edition. The first eight are the same book, lower.', 'The Reeve\'s Almanack. Someone has corrected the height of every hill in pencil.', 'Bells of the Crowned Parishes, with rubbings. One page has been rubbed right through.', 'Sermons for Low Ceilings. Short ones.', 'Manners Below Stairs, and Below Those. Heavily thumbed.', 'On Damp. Volume two is damp.', 'What the Quiet War Cost, in Pounds and Ounces of Bronze.', 'A Child\'s Book of Doors. In the last picture only the lintel shows.', 'Pellow\'s Apples, with coloured plates. The Lull Russet has been cut out.', 'Letters to a Young Surveyor. Unsent, by the look of it.', 'Two Hundred Knots. A bookmark at one hundred and twelve, tied.', 'The Carillon Reconsidered, by I. Quarrie. The author has annotated it with "no".', 'Ghost Stories for the Sensible. The ghosts are all draughts.', 'Household Accounts, Being Mostly Candles.', 'A Dictionary of the Undertenants\' Speech. It has forty words for upstairs.'];
const shelf = (_, r) => ({ use: 'read', data: { id: 'shelf', t: r.pick(BOOKS) } });
const seat = () => ({ use: 'sit' }), light = () => ({ use: 'light' }), sleep = () => ({ use: 'sleep' }), hunt = (_, r) => search(r.loot);
// What furniture does if a room does not say otherwise
const AUTO = {
  bed_single: sleep, bed_double: sleep, bed_straw: sleep, hammock: sleep, bedroll: sleep, chair: seat, chair_fine: seat, chair_poor: seat, stool: seat, bench_in: seat, settle: seat, armchair: seat, pew: seat, throne: seat,
  fireplace: () => ({ use: 'hearth' }), brazier: () => ({ use: 'hearth' }), stove: () => ({ use: 'cook' }), cauldron: () => ({ use: 'cook' }), oven_bread: () => craft('oven'), anvil: () => craft('anvil'), workbench: () => craft('bench'), loom: () => craft('loom'), alembic: () => craft('alchemy'),
  candle_table: light, candlestick: light, wall_lamp: light, chandelier_floor: light, undertenant_lamp: light, bookshelf: shelf, cupboard: hunt, wardrobe: (_, r) => search('clothes'), dresser_plates: hunt, crate_in: hunt, chest: (_, r) => ({ use: 'chest', data: { loot: r.loot } }), chest_open: hunt, desk: () => search('desk'), toybox: () => search('toys'), urn: () => search('urn'),
  cat_sleeping: () => ({ use: 'pet' }), dog_basket: (v) => (v === 1 ? { use: 'pet' } : null), fiddle: () => ({ use: 'play', data: { i: 'fiddle' } }), lute: () => ({ use: 'play', data: { i: 'lute' } }), harmonium: () => ({ use: 'play', data: { i: 'harmonium' } }), bell_rope: () => ({ use: 'bell' }), notice_board: () => ({ use: 'board' }),
  washstand: () => ({ use: 'water' }), quench_tub: () => ({ use: 'water' }), font: () => ({ use: 'water' }), barrel_in: (v) => (v === 4 ? { use: 'water' } : null), museum_plinth: () => ({ use: 'plinth' }), museum_case: () => ({ use: 'plinth' }),
  mirror: (v) => ex(v === 2 ? 'Cracked from the frame inward. It still has an opinion.' : 'You look like someone who has been walking.'),
};

// ---- reachability: an 8 by 6 px walker on an 8px lattice. Also used by the validator.
export function reach(r) {
  const W = r.w * 2, H = r.h * 2, wl = r.wall, solid = []; for (const o of r.objs) { const f = footOf(o.s, o.v); if (f) solid.push([o.x - f[0] / 2 + 1, o.y - f[1] + 1, o.x + f[0] / 2 - 1, o.y]); }
  const faceTo = new Int16Array(r.w * r.h).fill(-1); // px row down to which a wall face covers this column, per tile
  for (let x = 0; x < r.w; x++) for (let y = 0; y < r.h; y++) if (wl[y * r.w + x]) { const e = (y + 1) * T + WALLH[FACE_ID[wl[y * r.w + x] - 1]]; for (let k = y + 1; k < Math.min(r.h, y + 4); k++) { if (wl[k * r.w + x]) break; faceTo[k * r.w + x] = Math.max(faceTo[k * r.w + x], e); } }
  const blocked = (x, y) => { if (x < 0 || y < 0 || x >= r.w * T || y >= r.h * T) return true; const i = (y >> 4) * r.w + (x >> 4); return wl[i] || y < faceTo[i]; };
  const free = new Uint8Array(W * H), seen = new Uint8Array(W * H); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x0 = i * 8, x1 = x0 + 8, y0 = j * 8 + 1, y1 = y0 + 6; if (blocked(x0, y0) || blocked(x1 - 1, y0) || blocked(x0, y1 - 1) || blocked(x1 - 1, y1 - 1)) continue; if (solid.some((s) => x0 < s[2] && x1 > s[0] && y0 < s[3] && y1 > s[1])) continue; free[j * W + i] = 1; }
  const st = []; let best = -1, bd = 1e9; const [ex_, ey] = r.spots.enter; for (let k = 0; k < W * H; k++) if (free[k]) { const d = Math.hypot((k % W) * 8 + 4 - ex_, ((k / W) | 0) * 8 + 7 - ey); if (d < bd) { bd = d; best = k; } } if (bd < 16) { st.push(best); seen[best] = 1; }
  while (st.length) { const k = st.pop(), x = k % W; for (const n of [x ? k - 1 : -1, x < W - 1 ? k + 1 : -1, k - W, k + W]) if (n >= 0 && n < W * H && free[n] && !seen[n]) { seen[n] = 1; st.push(n); } }
  const near = (x, y) => { let d = 1e9; for (let j = Math.max(0, (y >> 3) - 4); j < Math.min(H, (y >> 3) + 5); j++) for (let i = Math.max(0, (x >> 3) - 4); i < Math.min(W, (x >> 3) + 5); i++) if (seen[j * W + i]) d = Math.min(d, Math.hypot(i * 8 + 4 - x, j * 8 + 7 - y)); return d; };
  const bad = [], chk = (what, x, y, lim = 20) => { const d = near(x, y); if (d > lim) bad.push(`${what} @${(x / T).toFixed(1)},${(y / T).toFixed(1)}`); };
  for (const d of r.doors) chk('door ' + d.to, d.x * T + 8, d.y * T + 8); for (const k of ['bed', 'work', 'seat', 'hearth', 'idle']) for (const s of r.spots[k]) chk('spot ' + k, s[0], s[1], k === 'bed' || k === 'seat' ? 20 : 9); for (const o of r.objs) if (o.use) chk('use ' + o.s, o.x, o.y);
  let lost = 0; for (let k = 0; k < W * H; k++) if (free[k] && !seen[k]) lost++; return { bad, free, seen, lost, W, H };
}

const K = {};
export const INTERIORS = K;
export function makeInterior(kind, seed = 1, opts = {}) { const f = K[kind] || K.home, r = new Room(kind, seed, opts); f(r, opts); return r.done(); }

// bedside table, with something on it
const bedside = (r, x, row, v = 1, item = 'candle_table', iv = 1, e) => { const o = r.stand('side_table', x, row, v); if (item) r.on(item, o, 0, iv, e); return o; };

// ================================================================== MUCH TOLLING: The Sunk Chimney
K.tavern = (r) => { // the taproom is an attic. The stack coming up through the floor belongs to the inn underneath, and is warm
  r.title = 'The Sunk Chimney'; r.amb = 'tavern'; r.loot = 'tavern';
  r.plan('plasterI', 'PLANK', `
##########################
#................#,,,,,,,#
#................#,,,,,,,#
#................#,,,,,,,#
#................,,,,,,,,#
#................,,,,,,,,#
#................,,,,,,,,#
#................,,,,,,,,#
#................#,,,,,,,#
#................#########
#........................#
#........................#
#........................#
#........................#
#................#.......#
#................#.......#
#................#.......#
#................#.......#
########+#################`, { ',': 'FLAG' });
  // hearth end
  r.put('rug', 4, 6.9, 1); r.hearth(4, 0, 1); r.chair(3.1, 6.3, 1); r.chair(4.9, 6.3, 1); r.sit(r.stand('settle', 7.3, 0, 1)); r.hang('wall_lamp', 1.6, 0, 1, {}); r.stand('barrel_in', 1.6, 0, 2); r.put('cat_sleeping', 5.9, 5.1, 2); r.hang('painting', 9.15, 0, 5, 'A young woman with a blue brooch. Maudlin says she came with the building.');
  // bar
  r.stand('bar_back', 11.2, 0, 1, search('tavern', 'Bottles, in order of regret.')); r.stand('bar_back', 14.1, 0, 2); r.hang('wall_lamp', 16.2, 0, 1);
  for (const [x, v, e] of [[10, 1, null], [12, 2, { use: 'shop', data: { id: 'tavern' } }], [14, 3, read('tavern_slate', 'The slate. S. Fenwick owes eleven and four. Somebody has chalked "a song" beside it, and somebody else has chalked "no".')]]) r.put('bar_counter', x, 6.9, v, e || {}); r.put('barrel_in', 8.55, 6.6, 1); r.put('bar_flap', 15.6, 6.9, 1, 'The flap. It is up when Maudlin is in a good mood and down when she is counting.');
  r.spot('work', 11.8, 5.2, 0); r.spot('work', 14.4, 5.2, 0); r.stairs('trapdoor', 9.9, 5.35, 1, 'tavern_cellar', 'Down to the cellar'); for (const x of [10.2, 11.8, 13.4]) r.chair(x, 7.75, 1, 'stool');
  // the old stack, and tables round it
  r.put('chimney_stack', 8.2, 12, 1, 'The chimney of the inn below. It was here first. The little iron door is for sweeping, and for listening.'); r.put('woodstack_in', 6.2, 11.9, 2); r.put('ceiling_prop', 15.6, 9.7, 1);
  const a = r.dine(3.4, 10.6, 'table_round', r.pick([2, 5]), 'lrt'); r.dine(12.6, 10.9, 'table_small', 4, 'lrb'); r.dine(12.6, 15.8, 'table_long', 3, 'tTbB'); const b = r.dine(5.6, 15.6, 'table_round', 4, 'lr'); r.on('candle_table', a, 2, 1); r.on('candle_table', b, 6, 1);
  // performer's corner
  r.put('rug', 2.4, 17.6, 4); r.chair(2.7, 16.9, 3, 'stool'); r.put('fiddle', 1.6, 15.7, 1); r.put('chandelier_floor', 1.7, 14, 1); r.put('bucket', 4, 17.6, 2, 'Sill\'s hat was stolen, so he uses a bucket. It contains a button and a turnip.'); r.spot('idle', 2.4, 17.6, 3);
  // snug: one table is always laid
  r.stairsW('stairs_up', 23.7, 9, 1, 'tavern_up', 'Up to the rooms'); r.stand('clock', 17.6, 9, 1, 'Ten minutes fast, so that people will go home.'); r.sit(r.stand('settle', 19.3, 9, 2)); r.hang('window_in', 21.4, 9, 1); r.put('rug', 20.4, 17, 2);
  r.on('mugs', r.put('table_small', 20.4, 16, 1), 0, 1, ex('One full, one empty. The full one has been full since the spring fair. Maudlin changes it on Fridays.')); r.chair(20.4, 16.7, 1); r.chair(19, 15.9, 3); r.maybe(0.8, 'plant_pot', 24.4, 17.8, r.rng.int(1, 5)); r.put('barrel_in', 18.6, 17.7, 1);
  // by the door
  r.put('boots_wet', 9.8, 17.5, r.rng.int(1, 3)); r.maybe(0.7, 'broom', 7, 17.8, 1); r.maybe(0.5, 'crate_in', 15.9, 17.8, 4);
  // kitchen
  r.hearth(21.35, 0, 3, false, { use: 'cook' }); r.stand('cupboard', 18.95, 0, 2, search('kitchen')); r.wallDoor(23, 0, 'out', 'The yard', 1); r.on('kettle', r.put('table_long', 21.2, 7.2, 4, search('kitchen', 'Tonight\'s pie, and the parts of it that did not make the grade.')), 12, 1); r.spot('work', 21, 5.6, 0); r.put('barrel_in', 18.7, 8.8, 4); r.put('sacks_flour', 23.8, 8.8, 1); r.put('crate_in', 20.2, 8.9, 2); r.maybe(0.7, 'bucket', 21.6, 8.8, 1);
  r.spot('idle', 9.6, 9, 1); r.spot('idle', 16.4, 13, 2); r.spot('idle', 6.4, 8.6, 0); };

K.tavern_up = (r) => { // corridor, four rooms to let and Maudlin's own
  r.title = 'Upstairs at the Sunk Chimney'; r.amb = 'inn_upstairs'; r.back = 'tavern'; r.loot = 'home_common';
  r.plan('plasterI', 'PLANK', `
############################
#........#........#........#
#........#........#........#
#........#........#........#
#........#........#........#
#........#........#........#
#........#........#........#
#........#........#........#
####.########.########.#####
#..........................#
#..........................#
#..........................#
#..........................#
#..........................#
####.############.##########
#...........#..............#
#...........#..............#
#...........#..............#
#...........#..............#
#...........#..............#
#...........#..............#
############################`);
  for (const [x, w] of [[4.5, 8], [13.5, 8], [22.5, 8], [4.5, 14], [17.5, 14]]) r.hang('doorway', x, w, x === 22.5 ? 4 : 1, {});
  r.stairs('stairs_down_in', 25.6, 12.85, 1, 'tavern', 'Down to the taproom'); r.put('rug', 13.4, 13.5, 5); r.put('rug', 7.2, 13.5, 5); r.hang('painting', 9, 8, 6, 'The same woman as downstairs, some years on. The view out of her window has more bank in it.'); r.hang('wall_lamp', 11, 8, 1); r.hang('wall_lamp', 18.2, 8, 1); r.hang('window_in', 1.9, 8, 2); r.stand('side_table', 16, 8, 3); r.put('boots_wet', 14.9, 12, 2, 'Left out to be cleaned. They have been cleaned. Nobody has come to fetch them.'); r.spot('idle', 10, 13, 0);
  // Room one: plain, clean, yours if you pay
  r.bed('bed_single', 2, 0, 1); bedside(r, 3.5, 0, 1); r.hang('window_in', 5.6, 0, 1); r.stand('washstand', 7.7, 0, 1); r.put('rug', 4.6, 6.8, 4); r.put('chest', 1.9, 7.7, 1, { use: 'chest', data: { loot: 'inn_room' } }); r.chair(8, 6.6, 2);
  // Room two: Dr Quarrie has been here since the winter, and so has the ground
  r.bed('bed_single', 11, 0, 4); r.hang('map_wall', 13.2, 0, 3, 'Much Tolling, drawn five times on one sheet, one under another. The lowest has the best roads.'); r.stand('bookshelf', 16.4, 0, 3, read('quarrie_notes', 'Shelf two is labelled NOT TO BE DUSTED. It is a skull, a pot and a small bell, in that order of importance.')); r.put('dig_crate', 12.8, 5.9, 1, search('dig', 'Trench four. Every sherd is numbered. Number nineteen is a biscuit.')); r.put('dig_crate', 11.3, 7.9, 3, search('dig')); const dq = r.put('desk', 16.5, 6.6, 4, read('quarrie_journal', '"Day 61. Found the ceiling of the thing I thought was the floor. Must buy longer rope."')); r.on('candle_table', dq, 14, 1); r.chair(16.4, 7.25, 1); r.put('litter_floor', 14, 7.1, 2); r.put('litter_floor', 15, 7.6, 9); r.put('urn', 12.5, 4.1, 3); r.put('urn', 14.7, 4.2, 5); r.put('urn', 17.4, 5, 1); r.put('dig_crate', 10.9, 5.7, 2, search('dig')); r.spot('work', 14.9, 6.9, 3);
  // Room three: the bed has been dragged across a door
  r.hang('door_in', 23.4, 0, 1); r.bed('bed_single', 23.4, 0, 6, { use: 'sleep', data: { t: 'The bed has been dragged in front of a door. On the other side of the door is the outside wall, and then air.' } }); r.stand('wardrobe', 20.2, 0, 1); r.hang('window_in', 25.7, 0, 5); r.put('candle_table', 21.6, 5, 2, 'Burnt to the dish, in one night.'); r.put('chair', 25.6, 5.9, 3, 'A chair, wedged against nothing. It has scratched the floor.'); r.put('litter_floor', 21.8, 7.4, 2); r.spot('idle', 22, 6.6, 1);
  // Room four: a double, for couples and for the constable when it rains
  r.bed('bed_double', 2.6, 14, 2); r.hang('window_in', 6.7, 14, 3); r.sit(r.put('armchair', 8.2, 17.8, 1)); r.stand('washstand', 10.9, 14, 2); r.put('rug', 6.2, 20, 3); r.put('chest', 11, 20.6, 2, { use: 'chest', data: { loot: 'inn_room' } }); r.put('table_small', 2.4, 20.6, 5);
  // Maudlin's own room: larger than the others and full of what guests left behind
  r.bed('bed_double', 25.1, 14, 5, { use: 'sleep', data: { owner: 'maudlin' } }); r.hang('painting', 23.1, 14, 1); r.stand('dresser_plates', 21.2, 14, 1); r.stand('wardrobe', 19.4 - 0.35, 14, 2); r.hang('window_in', 14.4, 14, 2); r.put('rug', 21, 19.4, 2); const md = r.put('desk', 14.9, 18.6, 3, read('maudlin_ledger', 'Rooms let, rooms owed, and a third column headed "Left behind": one boot, one flute case (flute absent), one baby (collected).')); r.chair(14.9, 19.25, 1); r.on('candle_table', md, 14, 1); r.put('crate_in', 13.8, 20.8, 1, search('lost_property', 'Lost property. Seven left gloves.')); r.put('birdcage', 26.2, 20.6, 1, 'A canary called Last Orders.'); r.sit(r.put('armchair', 23.4, 20.7, 2)); r.loose(18.6, 20.6, 'maudlin_savings'); r.spot('work', 16.7, 18.8, 2); };

K.tavern_cellar = (r) => { // the cellar floor is a street. The back wall is the front of an inn that sank
  r.title = 'Cellar of the Sunk Chimney'; r.amb = 'cellar'; r.dark = true; r.back = 'tavern'; r.loot = 'cellar';
  r.plan('stoneI', 'FLAG', `
#######################
#,,,,,,,,,,,,,,,,.....#
#,,,,,,,,,,,,,,,,.....#
#,,,,,,,,,,,,,,,,.....#
#,,,,,,,,,,,,,,,,.....#
#,,,,,,,,,,,,,,,,.....#
#.....................#
#.....................#
#.....................#
#.....................#
#.....................#
#.....................#
#######################`, { ',': 'COBBLE' });
  for (const [x, v] of [[2, 1], [3.95, 2], [7.05, 1], [9, 2], [11, 1], [13, 1], [15, 1]]) r.hang('inn_front', x, 0, v, v === 2 ? ex('Lit from inside. Somebody has just moved the curtain back into place.') : {}); r.wallDoor(5, 0, 'under:tavern', 'The front door of the Sunk Chimney', 4); r.hang('inn_front', 7.05, 0, 3, 'The old sign. A chimney, painted when it was still the tallest thing in the street.');
  r.put('undertenant_lamp', 4, 4.4, 1); r.put('boots_wet', 6.9, 4, 4, 'A pair of small blue slippers on the doorstep, toes pointing in.'); r.put('doormat', 5.5, 3.75, 2);
  r.stairsW('stairs_up', 19.4, 0, 3, 'tavern', 'Up to the bar'); r.hang('wall_lamp', 21.4, 0, 1);
  r.put('cask_rack', 3.2, 8.6, 1); r.put('cask_rack', 6.6, 8.6, 3, 'One cask is ticketed "Not for sale. Rent." It is empty on the first of the month.'); r.put('cask_rack', 10, 8.6, 2); r.put('barrel_in', 12.4, 8.5, 1); r.put('barrel_in', 13.6, 8.7, 2); r.put('crate_in', 1.8, 11.7, 4, search('cellar')); r.put('crate_in', 3.4, 11.6, 1, search('cellar')); r.put('sacks_flour', 5.6, 11.7, 4); r.put('chest', 9.8, 11.7, 3, { use: 'chest', data: { loot: 'chest_wick', lock: 'sunk_chimney_cellar', lt: 'A box let into the floor, with a lid like a door. Brown. It must be that one.' } }); r.put('ceiling_prop', 15.4, 8.2, 1); r.put('ceiling_prop', 8.3, 11.6, 3);
  const t = r.put('table_small', 18.8, 9.6, 6, read('cellar_tally', 'A tally in two hands. One counts casks down, the other counts casks up. They agree, which Maudlin finds suspicious.')); r.chair(17.4, 9.5, 3, 'stool'); r.on('candle_table', t, 9, 1); r.put('urn', 21.2, 11.5, 1); r.put('urn', 20.2, 11.6, 4); r.maybe(0.6, 'urn', 13, 11.5, 5); r.put('litter_floor', 11, 11.2, 4); r.hang('cobweb', 16.9, 0, 1); r.spot('idle', 16, 10.6, 0); r.spot('work', 8, 9.8, 1); };

// ================================================================== the working village
K.postoffice = (r) => {
  r.title = 'Imperial Post, Much Tolling'; r.amb = 'office'; r.loot = 'letters';
  r.plan('plasterI', 'PLANK', `
########################
#...............#......#
#...............#......#
#...............#......#
#...............#......#
#...............#......#
#......................#
#......................#
#......................#
#......................#
#...............#......#
#...............#......#
#...............#......#
#...............#......#
#######+################`);
  // behind the counter
  r.stand('sorting_rack', 3, 0, 1, search('letters', 'Much Tolling, by street. "Under" has its own row.')); r.stand('sorting_rack', 6, 0, 2, search('letters')); r.stand('clock', 8.1, 0, 1); r.hang('map_wall', 10.4, 0, 1, 'The Amberlow delivery round. Three addresses have been moved down a little, in red, more than once.'); r.stand('desk', 13.5, 0, 1, read('hesper_ledger', 'H. Vane, Postmistress. "The seven have gone out with the new carrier. I told them it was routine. It is the least routine thing I have done in thirty years."')); r.hang('painting', 13.5, 0, 6, {});
  r.chair(13.3, 5.3, 1); r.spot('work', 12, 5.2, 3); r.spot('work', 6.4, 5.2, 0);
  for (const [x, v, e] of [[2.6, 3, {}], [5.85, 3, { use: 'shop', data: { id: 'post' } }], [9.1, 3, read('post_rules', 'Rule 1: every letter is for somebody. There is no rule 2. There used to be, but it was argued with.')]]) r.put('shop_counter', x, 7.6, v, e); const c = { x: 94, y: 122 }; r.on('scale', c, -16, 1); r.on('things', c, 12, 3); r.on('writing_slope', { x: 146, y: 122 }, 8, 1); r.on('candlestick', { x: 42, y: 122 }, -8, 1);
  // public side
  r.sit(r.put('bench_in', 2.2, 12.6, 1), 1); r.put('sacks_flour', 13.6, 12.9, 2, search('letters', 'Outgoing. One sack is only for the coast. It is very light.')); r.put('stove', 14.8, 10.6, 1); r.put('woodstack_in', 12.8, 10.6, 2); r.put('rug', 7.5, 12.4, 2); r.put('plant_pot', 1.7, 10, 2); r.maybe(0.6, 'boots_wet', 9.4, 13.4, 1); r.put('table_small', 4.6, 12.8, 1); r.on('things', { x: 74, y: 205 }, 0, 3, ex('A public pen. The chain is newer than the pen.'));
  // the dead letters
  r.stand('sorting_rack', 18.45, 0, 3, read('dead_letters', 'The Wall. Every letter that could not be delivered, by year. The oldest is addressed in a hand nobody has written for four centuries, and is correctly stamped.')); r.stand('sorting_rack', 21.45, 0, 3, search('dead_letters', 'Moved, sunk, moved, sunk, "try lower", sunk.')); r.put('litter_floor', 19, 5.6, 2); r.put('rug', 20, 9.2, 5); r.sit(r.put('armchair', 19.6, 8.4, 2)); const l = r.put('side_table', 21.4, 8.3, 1); r.on('candle_table', l, 0, 1);
  r.put('crate_in', 17.8, 12.9, 3, search('dead_letters', 'Parcels. One is ticking, politely.')); r.put('crate_in', 21.9, 12.9, 1, search('dead_letters')); r.put('chest', 19.9, 13, 4, { use: 'chest', data: { loot: 'hesper_keepsakes', t: 'Letters tied in blue ribbon, all addressed to H. Vane, all in H. Vane\'s handwriting.' } }); r.spot('idle', 20, 10.6, 1); r.spot('idle', 8, 11, 1); };

K.smithy = (r) => {
  r.title = 'Stamp and Daughter, Smiths'; r.amb = 'forge'; r.loot = 'smithy';
  r.plan('stoneI', 'FLAG', `
#######################
#.............#,,,,,,,#
#.............#,,,,,,,#
#.............#,,,,,,,#
#.............#,,,,,,,#
#.............#,,,,,,,#
#.............,,,,,,,,#
#.............,,,,,,,,#
#.............,,,,,,,,#
#.............,,,,,,,,#
#.............#,,,,,,,#
#.............#,,,,,,,#
######+################`, { ',': 'PLANK' });
  r.stand('forge', 5.6, 0, 1, craft('anvil')); r.put('bellows', 2.8, 4.6, 1, 'Leather, ash, and a patch shaped like the county.'); r.put('litter_floor', 3.4, 5.9, 7); r.hang('tool_rack', 9, 0, 1, {}); r.hang('weapon_rack', 11.8, 0, 1, 'Orders. Mostly scythes that have been told to be swords.'); r.hang('wall_lamp', 1.6, 0, 1);
  r.put('anvil', 5.4, 7.2, 1); r.put('quench_tub', 7.9, 6.7, 1); r.spot('work', 5.4, 6.2, 0); r.put('workbench', 11.6, 6.6, 2); r.spot('work', 11.6, 7.4, 1); r.put('barrel_in', 9.4, 4.6, 3, search('smithy', 'Scrap. Hinges, mostly. People keep needing shorter doors.')); r.put('ore_cart', 2.6, 11.5, 1, search('ore')); r.put('crate_in', 4.6, 11.7, 3, search('smithy')); r.put('armour_stand', 1.7, 9.2, 1); r.put('shop_counter', 10.9, 10.6, 3, { use: 'shop', data: { id: 'smithy' } }); r.on('things', { x: 174, y: 170 }, 14, 5); r.spot('work', 10.9, 9.4, 0); r.put('litter_floor', 8.2, 9.4, 7); r.put('woodstack_in', 12.4, 11.8, 2); r.stand('sacks_flour', 8.1, 0, 3, search('smithy', 'Charcoal. The sack is stitched by two people, from opposite ends.')); r.on('things', r.put('stool', 9.4, 8.4, 3, {}), 0, 7, ex('A little bell of Tib\'s, sawn in half to see why it says clonk.'), 1);
  // living end: two beds, one of them mostly a workshop
  r.bed('bed_single', 16, 0, 3, { use: 'sleep', data: { owner: 'corrow' } }); r.bed('bed_single', 21.2, 0, 6, { use: 'sleep', data: { owner: 'tib' } }); r.hang('window_in', 18.6, 0, 2); bedside(r, 17.4, 0, 1); r.put('chest', 19.4, 4.3, 1, { use: 'chest', data: { loot: 'tib_secret', t: 'Tib\'s. Under the socks is a bell the size of a pear, cast from hinge pins. It is very nearly round.' } }); r.put('rug', 19.2, 8.8, 4); r.dine(19.2, 8.4, 'table_small', 3, 'lr'); r.put('stove', 21.3, 11.2, 1); r.put('woodstack_in', 19.2, 11.7, 2); r.put('boots_wet', 15.9, 11.6, 2, 'Two pairs. The smaller pair has the bigger nails.'); r.put('cupboard', 17.2, 11.7, 1); r.spot('idle', 17, 6.6, 1); r.spot('idle', 7.4, 10, 1); };

K.bakery = (r) => {
  r.title = 'Crumb\'s'; r.amb = 'bakery'; r.loot = 'bakery';
  r.plan('plasterI', 'BRICKF', `
#######################
#.............#,,,,,,,#
#.............#,,,,,,,#
#.............#,,,,,,,#
#.............#,,,,,,,#
#.............#,,,,,,,#
#.............,,,,,,,,#
#.............,,,,,,,,#
#.............,,,,,,,,#
#.............,,,,,,,,#
#.............#,,,,,,,#
#.............#,,,,,,,#
#.............#,,,,,,,#
#########+#############`, { ',': 'PLANK' });
  r.stand('oven_bread', 3.6, 0, 1); r.stand('oven_bread', 7, 0, 2, 'The second oven is lit in winter and for funerals.'); r.stand('shop_shelf', 10.2, 0, 4, search('bakery', 'Yesterday\'s, half price. Tomorrow\'s, by arrangement.')); r.stand('sacks_flour', 12.7, 0, 1, search('bakery')); r.put('litter_floor', 5.4, 6.8, 6); r.put('litter_floor', 9.6, 6.2, 6);
  const t = r.put('table_long', 4.6, 7.6, 1, craft('oven')); r.on('food_plate', t, -16, 2); r.on('things', t, 14, 10); r.spot('work', 4.6, 6.2, 0); r.spot('work', 9.4, 5.6, 1); r.put('broom', 1.5, 6.4, 1); r.put('barrel_in', 1.7, 7.9, 4);
  r.put('shop_counter', 3, 10.2, 2, {}); r.put('shop_counter', 6.25, 10.2, 2, { use: 'shop', data: { id: 'bakery' } }); r.put('shop_counter', 9.5, 10.2, 1, ex('One loaf on its own, wrapped, marked O.P. It goes to Little Tolling every morning. Nobody has ordered it.')); r.spot('work', 6.2, 9.2, 0); r.on('scale', { x: 152, y: 163 }, 8, 1); r.put('bench_in', 3, 12.7, 2); r.put('plant_pot', 12.8, 12.7, 1); r.spot('idle', 6.4, 11.9, 1);
  // Ansel lives in the warm end of the building and goes to bed at six
  r.bed('bed_single', 21, 0, 7, { use: 'sleep', data: { owner: 'ansel' } }); bedside(r, 19.6, 0, 4); r.hang('window_in', 17.7, 0, 4 - 1); r.stand('cupboard', 15.9, 0, 6); r.put('rug', 18.8, 10.7, 3); r.dine(18.8, 9.7, 'table_round', 3, 'lr', 'chair', 'Two cups, one chair pulled out, and a slice of seed cake under a glass. He bakes for company. The company is running late, this year.'); r.put('dresser_plates', 20.2, 12.7, 1); r.put('cat_sleeping', 16, 12.4, 1); r.put('woodstack_in', 17.2, 12.8, 2); r.sit(r.put('armchair', 16.2, 9.6, 3)); r.put('plant_pot', 21.4, 8.4, 2); r.spot('idle', 16.4, 7.4, 0); };

K.shop = (r) => {
  r.title = 'Pell\'s General'; r.amb = 'shop'; r.loot = 'shop';
  r.plan('plasterI', 'PLANK', `
######################
#.............#......#
#.............#......#
#.............#......#
#.............#......#
#.............#......#
#....................#
#....................#
#....................#
#....................#
#.............#......#
#.............#......#
#.............#......#
#######+##############`);
  r.stand('shop_shelf', 2.4, 0, 1, search('shop')); r.stand('shop_shelf', 4.8, 0, 3, search('shop')); r.stand('shop_shelf', 7.2, 0, 2, search('shop', 'String: short, long, and "Tam\'s".')); r.stand('shop_shelf', 9.6, 0, 1, search('shop')); r.hang('wall_shelf', 12.1, 0, 4, {}); r.stand('cupboard', 12.4, 0, 5);
  r.put('shop_counter', 4.2, 7, 1, { use: 'shop', data: { id: 'shop' } }); r.put('shop_counter', 7.45, 7, 3, read('yarrow_orders', 'Orders. "Halloran Stott: one door, shorter." "T. Weatherall: string, usual length plus two inches."')); r.on('scale', { x: 119, y: 112 }, -4, 1); r.on('things', { x: 119, y: 112 }, 14, 11); r.spot('work', 4.4, 5.2, 0); r.spot('work', 7.2, 5.2, 0);
  r.put('barrel_in', 1.7, 10.1, 1); r.put('barrel_in', 2.7, 10.4, 3); r.put('crate_in', 1.9, 12.7, 2, search('shop')); r.put('crate_in', 3.5, 12.7, 4, search('shop')); r.put('sacks_flour', 12.6, 12.8, 4); r.put('table_small', 11.6, 9.8, 5); r.put('farm_tools', 12.9, 7.8, 1, 'Spades. There is one with a very long handle. There is a waiting list for it.'); r.put('rug', 7.5, 10.6, 1); r.put('plant_pot', 5.8, 12.7, 3); r.maybe(0.6, 'toybox', 10, 12.8, 2); r.maybe(0.5, 'boots_wet', 8.9, 12.5, 2); r.spot('idle', 7.4, 9.6, 1); r.spot('idle', 9.8, 9, 0);
  // Yarrow's room
  r.bed('bed_single', 19.6, 0, 2, { use: 'sleep', data: { owner: 'yarrow' } }); r.hang('window_in', 17.7, 0, 3); r.stand('wardrobe', 16, 0, 2); const d = r.put('desk', 18.8, 8.8, 1, read('yarrow_letters', 'Eleven letters beginning "Dear Mum". The longest is two lines. None of them has been posted. It is a mile and a half.')); r.on('candle_table', d, -14, 1); r.chair(18.8, 9.45, 1); r.put('crate_in', 15.9, 12.8, 1, 'Packed: a kettle, bed linen, a good coat, a name card that says ORLA. It has been packed for three years.'); r.put('rug', 18.6, 12.4, 4); r.put('washstand', 20.3, 12.8, 1); r.spot('idle', 16.6, 8, 0); };

K.church = (r) => { // nave with a tower bay on the left and a vestry on the right
  r.title = 'St Tolleth\'s'; r.amb = 'church'; r.loot = 'church';
  r.plan('stoneI', 'FLAG', `
#########################
#.....#...........#.....#
#.....#...........#.....#
#.....#...........#.....#
#.....#.....,.....#.....#
#.....#.....,.....#.....#
#.....#.....,.....#.....#
#...........,...........#
#...........,...........#
#...........,...........#
#.....#.....,.....#.....#
#.....#.....,.....#.....#
#######.....,.....#######
      #.....,.....#
      #.....,.....#
      #.....,.....#
      #.....,.....#
      #.....,.....#
      #.....,.....#
      #.....,.....#
      ######+######`, { ',': 'CARPET' });
  r.stand('altar', 12.5, 0, 1, 'The bell on the altar has no clapper. It is on a chain, in the vestry, in a locked box. People steal them.'); r.hang('stained_window', 8.3, 0, 2, 'The wheel of hours. The bottom hour is painted black.'); r.hang('stained_window', 16.7, 0, 1, 'St Tolleth, who is only ever shown as a bell. There was some disagreement about the rest of her.'); r.put('chandelier_floor', 9.4, 5.4, 1); r.put('chandelier_floor', 15.6, 5.4, 1); r.put('lectern', 14.9, 7.4, 2, read('church_lectern', 'The reading for today, and every day: "Ring, and be answered. If you are not answered, ring."')); r.put('font', 9.6, 7.7, 1); r.spot('work', 12.5, 5.5, 0); r.spot('work', 14.9, 6.3, 0);
  for (const y of [10.4, 12.4, 14.4, 16.4]) for (const [x, k] of [[9.2, 1], [15.8, 0]]) { const o = r.put('pew', x, y, y === 12.4 && k ? 2 : 1, y === 16.4 && k ? { use: 'sit', data: { t: 'Somebody has carved a line on the end of the pew every year, at the height of the outside step. There are thirty-one. They are not level.' } } : seat()); r.sit(o, 1, -10); r.sit(o, 1, 12); }
  r.put('side_table', 8, 19.2, 2, read('church_book', 'Visitors\' book. "Very moving." "Slightly, yes."')); r.put('plant_pot', 17, 19.4, 5); r.put('candle_table', 16.9, 17.9, 1);
  // tower: the rope, the ladder, Ambrose's chair
  r.stairsW('ladder_up', 1.9, 0, 1, 'belfry', 'Up to the bells'); r.put('bell_rope', 3.5, 7, 1); r.spot('work', 3.4, 7.4, 1); r.put('rug', 3.5, 8.4, 4); r.sit(r.put('armchair', 1.9, 9.6, 2)); r.put('side_table', 1.7, 11.5, 1); r.on('things', { x: 27, y: 184 }, 0, 11, ex('Ambrose Knell\'s tea things, and an ear trumpet. The trumpet is stuffed with wool. He says it is for the birds.')); r.hang('window_in', 4.7, 0, 6); r.put('crate_in', 4.9, 11.6, 1);
  // vestry: Sister Wren sleeps here, on paper, temporarily
  r.stand('bookshelf', 20.2, 0, 4); r.bed('bed_single', 22.9, 0, 5, { use: 'sleep', data: { owner: 'wren' } }); r.hang('window_in', 21.5, 0, 6); const vd = r.put('desk', 22, 8.8, 5, read('wren_sermon', '"Dearly beloved." Crossed out. "Friends." Crossed out. "Mind the step."')); r.on('candle_table', vd, -14, 1); r.chair(22, 9.45, 1); r.put('chest', 23, 11.6, 5, { use: 'chest', data: { loot: 'church_box', t: 'The clapper box. Two locks, one chain, and a note from Constable Bratton: "Well done."' } }); r.put('confession', 20.4, 11.7, 1, 'The curtain is worn on the listener\'s side.'); r.spot('idle', 19.8, 8, 0); r.spot('idle', 12.5, 9, 1); };

K.belfry = (r) => {
  r.title = 'The Belfry'; r.amb = 'wind_high'; r.back = 'church'; r.loot = 'church';
  r.plan('woodI', 'DARKPLANK', `
################
#..............#
#..............#
#..............#
#..............#
#..............#
#..............#
#..............#
#..............#
#..............#
#..............#
################`);
  r.put('bell_great', 8, 8, 1, { use: 'bell', data: { t: 'TOLLETH, cast by nobody who signed it. It is much older than the tower. The tower was built round it, and has been raised eleven times.' } }); for (const x of [3.3, 12.7]) r.hang('window_in', x, 0, 7, x > 9 ? ex('Through the slats: the whole valley, and four chimneys standing in fields.') : {}); r.hang('banner', 8, 0, 4, 'A ringers\' banner, so faded that the bell on it could be a pear.'); r.hang('plumb_line', 10, 0, 2, 'A surveyor\'s line, hung from the roof. The chalk mark on the floor under it has been redrawn nine times, each a thumb to the east.').y += 24; r.stairs('trapdoor', 2.4, 10.4, 2, 'church', 'Down to the church'); r.put('stool', 5.2, 9.7, 1); r.spots.seat.push([83, 156, 3]); r.put('chest', 13.6, 10.6, 3, { use: 'chest', data: { loot: 'belfry' } }); r.put('ceiling_prop', 3.2, 7.4, 1); r.put('ceiling_prop', 12.8, 7.4, 1); r.put('bell_rope', 9.6, 6.4, 1, 'The ringing rope, tied off up here. The knot is Ambrose\'s own and nobody else can undo it.'); r.put('barrel_in', 14.2, 5, 3); r.hang('wall_shelf', 5.6, 0, 3, {}); r.put('broom', 1.6, 5, 1); r.put('litter_floor', 11.6, 10.6, 3); r.put('litter_floor', 3.6, 5.6, 1); r.on('things', r.put('crate_in', 11.8, 5.1, 1, {}), 0, 4, read('ringers_book', 'The ringers\' book. Every dusk for two hundred and six years, initialled. One entry is only a blot. The next morning the road to Little Tolling needed a step.')); r.spot('work', 8, 9, 1); r.spot('idle', 6, 9, 3); r.loose(9.4, 10.6, 'belfry_hidden', 2); };

K.mill = (r) => {
  r.title = 'Sluice\'s Mill'; r.amb = 'mill'; r.loot = 'mill';
  r.plan('woodI', 'PLANK', `
#####################
#...................#
#...................#
#...................#
#...................#
#...................#
#...................#
#...................#
#...................#
#...................#
#...................#
#...................#
#...................#
#...................#
##########+##########`);
  r.hang('gear_wall', 8.6, 0, 1, { use: 'lever', data: { id: 'mill_wheel', t: 'The pit wheel. A wooden lever beside it says IN and OUT. Somebody has added "OF THE ROAD, PIP".' } }); r.stand('hopper', 4.4, 0, 1); r.put('millstone', 4.4, 6.1, 1, ex('French burr, dressed twice a year by Nell, who does not let Garrick near it.')); r.put('millstone', 12.6, 6.1, 1, {}); r.stand('hopper', 12.6, 0, 1); r.stand('chute', 15.2, 0, 1); r.put('litter_floor', 6.5, 8.6, 6); r.put('litter_floor', 9.6, 6.8, 6); r.spot('work', 6.7, 6.4, 2); r.spot('work', 10.4, 6, 3);
  r.stand('sacks_flour', 18.4, 0, 1, search('mill')); const wt = r.put('table_small', 8.6, 8.4, 1); r.on('things', wt, -4, 4, ex('The toll dish: one sixteenth of every sack. It has a false bottom. Nell put it there, in the customer\'s favour.')); r.put('sacks_flour', 10.6, 8.8, 2, search('mill')); r.put('sacks_flour', 18.6, 6.1, 4, search('mill')); r.put('sacks_flour', 2, 13.6, 1); r.put('sacks_flour', 4, 13.7, 3); r.hang('window_in', 1.9, 0, 5, 'The race runs past at the level of the sill. Garrick remembers looking down at it.');
  const d = r.put('desk', 17, 10.4, 3, read('nell_books', 'The mill\'s accounts, in Nell\'s hand. Everything balances. A separate page is headed "What Garrick thinks we have" and does not.')); r.on('scale', d, -14, 1); r.chair(17, 11, 1); r.spot('work', 15.2, 10.6, 3); r.put('barrel_in', 1.7, 10.4, 4); r.put('rug', 17, 11.9, 4); r.put('cat_sleeping', 3.4, 11, 4, { use: 'pet', data: { t: 'Payroll lists this cat as "Security".' } }); r.put('ceiling_prop', 6.6, 11.4, 1); r.put('ceiling_prop', 13.4, 11.4, 1); r.put('crate_in', 7.4, 13.7, 3); r.put('broom', 12.4, 13.6, 2); r.put('doll', 18.9, 13.2, 1, 'Dot\'s doll, on lookout. She has a view of the honey jar.'); r.put('crate_in', 18, 13.7, 1); r.put('bucket', 14.6, 13.6, 1); r.spot('idle', 10.5, 9.6, 1); r.loose(9.4, 11.5, 'pip_treasure'); };

K.herbalist = (r) => {
  r.title = 'Tansy, Simples and Remedies'; r.amb = 'herbalist'; r.loot = 'herbs';
  r.plan('limeI', 'FLAG', `
#####################
#.............#,,,,,#
#.............#,,,,,#
#.............#,,,,,#
#.............#,,,,,#
#.............#,,,,,#
#.............,,,,,,#
#.............,,,,,,#
#.............,,,,,,#
#.............,,,,,,#
#.............#,,,,,#
#.............#,,,,,#
#####+###############`, { ',': 'PLANK' });
  r.stand('shop_shelf', 2.2, 0, 1, search('herbs', 'Feverfew, comfrey, self-heal, and a jar labelled "Not This One".')); r.stand('bookshelf', 4.5, 0, 4); r.hang('herbs_hanging', 7.6, 0, 1); r.hang('herbs_hanging', 10.2, 0, 3); r.put('workbench', 7.6, 4.7, 4, craft('alchemy')); r.on('alembic', { x: 122, y: 75 }, -11, 1); r.on('mortar', { x: 122, y: 75 }, 14, 1); r.spot('work', 7.6, 5.5, 1); r.stand('cupboard', 10.4, 0, 4); r.stand('barrel_in', 12.9, 0, 4); r.hang('window_in', 12.4, 0, 3);
  r.put('cauldron', 11.7, 7.6, 2); r.spot('work', 10.4, 7.7, 3); r.put('shop_counter', 3.6, 7.4, 1, { use: 'shop', data: { id: 'herbalist' } }); r.on('specimen_jars', { x: 58, y: 118 }, 12, 1); r.spot('work', 3.6, 5.8, 0); r.put('plant_pot', 1.7, 9.6, 1); r.put('plant_pot', 1.8, 11.4, 2); r.put('plant_pot', 3, 11.6, 4); r.put('plant_pot', 13, 9.7, 3); r.put('plant_pot', 12.9, 11.6, 5); r.put('drying_rack', 9.4, 11.6, 2, search('herbs')); r.put('bench_in', 7.4, 9.6, 3, 'The waiting bench. A small stool beside it for people with ankles.'); r.spots.seat.push([118, 155, 0]); r.maybe(0.7, 'crate_in', 11.2, 11.6, 2); r.spot('idle', 5.4, 10, 1);
  r.bed('bed_single', 15.9, 0, 3, { use: 'sleep', data: { owner: 'tansy' } }); r.hang('window_in', 18, 0, 1); bedside(r, 17.4, 0, 1, 'things', 1, ex('Spectacles on a closed book. The book is "On Damp", volume one.')); r.sit(r.put('armchair', 18.4, 7.4, 2)); r.put('rug', 17.2, 9.4, 3); r.put('stove', 19, 11.5, 2); r.put('woodstack_in', 16.4, 11.6, 2); r.put('birdcage', 15.8, 9.4, 2, 'An open cage and a saucer of seed. He says the finch knows where he lives.'); };

K.carpenter = (r) => {
  r.title = 'J. Adze, Carpenter and Cooper'; r.amb = 'workshop'; r.loot = 'tools';
  r.plan('woodI', 'PLANK', `
######################
#..............#.....#
#..............#.....#
#..............#.....#
#..............#.....#
#....................#
#....................#
#....................#
#....................#
#..............#.....#
#..............#.....#
#..............#.....#
#######+##############`);
  r.hang('tool_rack', 3, 0, 1); r.hang('tool_rack', 5.6, 0, 2); r.put('workbench', 4, 4.9, 1); r.spot('work', 4, 5.7, 1); r.put('litter_floor', 5.6, 6.6, 5); r.put('litter_floor', 3, 6.9, 5); r.stand('crate_in', 7.7, 0, 1, search('tools')); r.stand('woodstack_in', 9.6, 0, 3, 'Seasoned oak. Chalked on the end: DOORS (SHORT).'); r.stand('farm_tools', 12, 0, 1); r.hang('window_in', 13.6, 0, 2); r.stand('barrel_in', 14, 0, 1);
  r.put('coffin', 8.6, 8.2, 1, 'A good coffin, half a foot too long. "For height," says the docket. "He asked to come out level."'); r.spot('work', 8.4, 9, 1); r.put('cradle', 12, 8.1, 1, 'A cradle on the next bench along from the coffin. Same oak, same hand, same week.'); r.put('barrel_in', 1.7, 8.4, 2); r.put('barrel_in', 2.8, 8.6, 1); r.put('barrel_in', 2.1, 9.3, 3); r.put('workbench', 3.4, 11.1, 2); r.put('bucket', 5.4, 11.6, 3); r.put('door_in', 12.6, 11.7, 6, 'A finished door, three feet high. There are eleven more on order.'); r.put('woodstack_in', 10.4, 11.7, 1); r.put('ceiling_prop', 14.4, 11.5, 1); r.spot('idle', 9, 10.4, 0);
  r.bed('bed_single', 19.8, 0, 8, { use: 'sleep', data: { owner: 'joss' } }); r.hang('window_in', 17.7, 0, 1); r.stand('side_table', 18.4, 0, 1); const t = r.dine(18, 8.4, 'table_small', 1, 'lb'); r.on('food_plate', t, 0, 2); r.put('stove', 19.8, 11.6, 1); r.put('rug', 18, 11.2, 4); r.put('chest', 16.8, 11.8, 1, { use: 'chest', data: { loot: 'tools' } }); r.put('chair', 20.1, 7, 3, 'A chair with three finished legs. The fourth has been "tomorrow" for a while.'); };

K.reeve = (r) => {
  r.title = 'The Reeve\'s House'; r.amb = 'parlour'; r.loot = 'home_fine';
  r.plan('paperI', 'PLANK', `
########################
#..............#.......#
#..............#.......#
#..............#.......#
#..............#.......#
#..............#.......#
#......................#
#......................#
#......................#
#......................#
#..............#.......#
#..............#.......#
#..............#.......#
#..............#.......#
########+###############`);
  r.hang('banner', 1.8, 0, 1, {}); r.stand('bookshelf', 3.6, 0, 1); r.stand('bookshelf_false', 5.7, 0, 1, { use: 'false', data: { to: 'under:reeve', t: 'The third shelf is a painted board. Behind the case a draught is coming up, not in.' } }); r.stand('bookshelf', 7.8, 0, 2); r.hearth(11, 0, 2); r.stand('clock', 13.3, 0, 1); r.hang('mirror', 14.3, 0, 1);
  r.put('rug', 6, 9.4, 1); const d = r.put('desk', 6, 8, 1, read('reeve_report', '"To the Crown Commissioner. All is well in Much Tolling. The ground remains the ground." Eleven drafts. In the first the word "well" has a question mark.')); r.on('candlestick', d, -14, 1); r.chair(6, 7, 0, 'chair_fine'); r.chair(4.4, 9.4, 1, 'chair_fine'); r.chair(7.6, 9.4, 1, 'chair_fine'); r.spot('work', 7.7, 7.4, 2); r.hang('plumb_line', 9.2, 0, 1, 'A plumb line. A brass plate on the floor marks where it pointed when he took office. It does not point there.').y += 14; r.put('globe', 1.9, 7.8, 1, 'A globe. The Shattered Isles have been glued.'); r.sit(r.put('armchair', 12.8, 7.6, 1)); r.sit(r.put('armchair', 9.8, 7.4, 4)); r.put('rug_hide', 11.3, 7.8, 3);
  r.put('chest', 1.9, 13.6, 4, { use: 'chest', data: { loot: 'reeve_box' } }); r.put('plant_pot', 13.9, 13.5, 2); r.put('museum_plinth', 11.8, 13.5, 1, 'A plinth awaiting a bust. The Reeve has been "between sculptors" for nine years.'); r.put('settle', 4.2, 13.7, 3); r.spots.seat.push([67, 220, 0]); r.put('boots_wet', 9.8, 13.6, 1); r.put('notched_post', 6.9, 13.6, 1, 'A notched post by the front door, with dates. He has papered round it.'); r.spot('idle', 10.6, 11, 0);
  r.bed('bed_double', 21, 0, 1, { use: 'sleep', data: { owner: 'stott' } }); r.hang('window_in', 18.6, 0, 1); bedside(r, 19.2, 0, 2); r.stand('wardrobe', 17, 0, 1); r.put('rug', 19.4, 8.6, 5); const t = r.put('table_round', 19.4, 11.9, 1); r.on('mugs', t, 0, 2, ex('Tea for two, untouched. He sets out the second cup so that he can say he was expecting someone.')); r.chair(17.7, 11.8, 3, 'chair_fine'); r.chair(21, 11.8, 2, 'chair_fine'); r.put('washstand', 22, 13.6, 1); r.put('toybox', 17.2, 13.6, 1, 'Toys, in very good condition. None of them has been played with, and none has been given away.'); r.loose(20, 13.6, 'reeve_hidden'); };

K.lockup = (r) => {
  r.title = 'The Lock-up'; r.amb = 'office'; r.loot = 'office';
  r.plan('stoneI', 'FLAG', `
###################
#..........#......#
#..........#......#
#..........#......#
#..........#......#
#.................#
#.................#
#.................#
#.................#
#.................#
#.................#
####+##############`);
  const d = r.put('desk', 4, 6.4, 2, read('peg_daybook', '"Tuesday. Arrested S. Fenwick for the song about the Reeve. Released S. Fenwick when he promised a second verse about me."')); r.on('mugs', d, -12, 4); r.chair(4, 5.4, 0); r.spot('work', 5.7, 6, 2); r.hang('notice_board', 2.4, 0, 1); r.hang('map_wall', 5.4, 0, 4, 'The parish, with a corner missing. The missing corner is where The Toll is. Captain Dainty has asked for it back.'); r.stand('stove', 7.8, 0, 1); r.stand('cupboard', 9.8, 0, 1, search('evidence', 'Evidence. A ham, tagged. Half a ham.')); r.put('rug', 4, 8.2, 4); r.sit(r.put('bench_in', 2.2, 9.6, 1)); r.put('bucket', 6.9, 10.5, 1); r.put('plant_pot', 8, 10.5, 3); r.put('barrel_in', 9.2, 10.5, 4); r.spot('idle', 6.4, 8.8, 0);
  // the cell: three bars wide and nicer than most lodgings
  r.put('cell_bars', 13, 7, 1, {}); { const g = r.put('cell_bars', 15, 7, 3, 'The gate is open. The key is on a hook inside, for convenience.'); g.walk = true; } r.put('cell_bars', 17, 7, 1, {}); r.bed('bed_single', 17.2, 0, 5); r.hang('window_in', 14.6, 0, 6, 'Barred. A jam jar of cornflowers has been put on the sill by the management.'); r.hang('shackles', 12.8, 0, 2, 'Shackles, rusted open. Used for drying socks.'); r.put('stool', 12.8, 6.1, 3); r.spots.seat.push([205, 99, 3]); r.stand('side_table', 16, 0, 4, read('cell_knitting', 'A guest book. "Clean, quiet, good soup. Would be detained again. - M. the Unlucky"')); r.put('rug', 15, 6.3, 4);
  r.dine(13.2, 9.8, 'table_round', 2, 'lr'); r.sit(r.put('settle', 16.7, 9.2, 4)); r.put('chest', 10.9, 10.7, 3, { use: 'chest', data: { loot: 'evidence' } }); r.maybe(0.5, 'boots_wet', 6, 10.6, 1); };

K.tithebarn = (r) => { // the museum-to-be. 24 plinths and cases, read left to right, deepest things last
  r.title = 'The Tithe Barn (Museum, Opening Soon)'; r.amb = 'barn'; r.loot = 'dig';
  r.plan('woodI', 'FLAG', `
#############################
#...........................#
#...........................#
#...........................#
#...........................#
#...........................#
#...........................#
#...........................#
#...........................#
#...........................#
#...........................#
#...........................#
#...........................#
#...........................#
#...........................#
#...........................#
#...........................#
#############++##############`);
  let n = 0; const seeded = { 2: 2, 9: 4 }; // two cases already hold something
  for (const y of [5.8, 9, 12.2]) for (const x of [3.4, 6.2, 9, 11.8, 17.2, 20, 22.8, 25.6]) { const cs = (n % 3) === 2; const o = cs ? r.put('museum_case', x, y, seeded[n] || 1, { use: 'plinth', data: { slot: n } }) : r.put('museum_plinth', x, y, n % 4 === 1 ? 2 : 1, { use: 'plinth', data: { slot: n } }); n++; }
  for (const x of [2, 27]) for (const y of [8, 14]) r.put('ceiling_prop', x, y, 1);
  r.put('rug', 14.5, 9.4, 1); r.put('rug', 14.5, 13.6, 2); r.hang('banner', 14.5, 0, 5, 'MUSEUM, in Dr Quarrie\'s lettering. The second M is smaller than the first. She ran out of cloth and would not start again.'); for (const x of [6, 23]) r.hang('window_in', x, 0, 2); r.hang('wall_lamp', 11.6, 0, 1); r.hang('wall_lamp', 17.4, 0, 1); r.hang('map_wall', 9, 0, 3, 'A section through the hill, not a map. Much Tolling is the thin line at the top.');
  // Quarrie's end
  const d = r.put('desk', 23.6, 16.2, 4, read('museum_catalogue', '"Catalogue. 1: a door-knocker, found forty feet below the door." The other twenty-three lines are numbered and blank, and very straight.')); r.on('candle_table', d, 15, 1); r.chair(23.6, 15.2, 0); r.spot('work', 21.9, 15.9, 3); r.put('dig_crate', 26.6, 16.2, 1, search('dig')); r.put('dig_crate', 26.9, 15.2, 2, search('dig')); r.put('crate_in', 2, 16.6, 1); r.put('crate_in', 3.5, 16.6, 3, search('dig')); r.put('dig_crate', 5.7, 16.6, 3, search('dig')); r.put('hay_pile', 9, 16.7, 3, 'The last of the tithe. Nobody has come to collect it since the Quiet War, and nobody has liked to use it.'); r.put('chest', 12.8, 16.7, 2, { use: 'chest', data: { loot: 'chest_carillon', lock: 'tithe_barn', lt: 'The barn\'s own strongbox, older than the museum. Dr Quarrie has catalogued it as SHUT.' } }); r.put('broom', 11.4, 16.6, 2); r.put('litter_floor', 25, 14.4, 2); r.put('table_long', 14.5, 5.2, 1, craft('bench')); r.on('things', { x: 232, y: 83 }, -14, 6); r.on('things', { x: 232, y: 83 }, 14, 7); r.spot('idle', 14.5, 11, 1); r.spot('work', 14.5, 6, 1); r.spot('idle', 10.4, 7.4, 1); };

// ================================================================== ordinary houses
K.cottage_fisher = (r) => { // Emeric Gill. One of everything, and two of one thing
  r.title = 'Gill\'s Cottage'; r.amb = 'water_lap'; r.loot = 'fish';
  r.plan('woodI', 'PLANK', `
################
#..............#
#..............#
#..............#
#..............#
#..............#
#..............#
#..............#
#..............#
#..............#
#..............#
#####+##########`);
  r.hang('nets_wall', 3, 0, 1); r.stand('barrel_in', 1.6, 0, 3); r.hearth(6.8, 0, 1, false, { use: 'cook' }); r.hang('trophy', 9.6, 0, 2, 'A pike. The plate says THE OTHER ONE GOT AWAY.'); r.bed('bed_single', 13.8, 0, 3, { use: 'sleep', data: { owner: 'gill' } }); r.hang('window_in', 11.9, 0, 5, 'Stillmere, at eye level. It used to be a view.'); bedside(r, 12.2, 0, 1); r.put('fish_table', 2.7, 6.7, 1, craft('bench')); r.spot('work', 2.8, 7.4, 1); r.put('drying_rack', 2.6, 10.4, 1, search('fish')); r.put('boots_wet', 6.9, 10.4, 1); r.put('bucket', 4.4, 7, 3);
  const t = r.dine(9, 7.6, 'table_round', 1, 'lr'); r.put('rug', 9, 8.6, 4); r.on('mugs', t, 0, 2, ex('Two cups. One is chipped and one is clean, and has been clean a long while.')); r.sit(r.put('armchair', 5.4, 5.7, 1)); r.put('cat_sleeping', 8.2, 5.4, 3, { use: 'pet', data: { t: 'A cat called Bait.' } }); r.put('chest', 13.7, 10.6, 3, { use: 'chest', data: { loot: 'fish' } }); r.put('crate_in', 11.9, 10.5, 4); r.put('plumb_line', 14.4, 7.6, 2, 'A lead line, knotted by the fathom. The last knot is new.'); r.spot('idle', 11, 9.4, 0); r.maybe(0.6, 'litter_floor', 4.8, 9, 4); };

K.cottage_family = (r) => { // the Sluices: two millers, two children, no peace
  r.title = 'The Sluices\''; r.amb = 'home'; r.loot = 'home_common';
  r.plan('plasterI', 'PLANK', `
#####################
#............#......#
#............#......#
#............#......#
#............#......#
#............#......#
#...................#
#...................#
#...................#
#............########
#............#......#
#............#......#
#...................#
#...................#
#...................#
#............#......#
#######+#############`);
  r.hearth(4.2, 0, 1, false, { use: 'cook' }); r.stand('dresser_plates', 7.9, 0, 2); r.hang('window_in', 11, 0, 1); r.stand('cupboard', 11.9, 0, 4); r.stand('barrel_in', 1.6, 0, 4);
  const t = r.dine(6.4, 8.9, 'table_long', 2, 'tTbBlr'); r.on('candle_table', t, 9, 1); r.on('mugs', t, 18, 3); r.put('rug', 6.4, 10.2, 1); r.put('chair', 2.2, 7.4, 4, 'The thinking chair. Pip\'s record is four minutes.'); r.put('sacks_flour', 11.8, 10.6, 2); r.sit(r.put('armchair', 8.6, 5.9, 2)); r.put('side_table', 10, 5.8, 4); r.put('cradle', 11.2, 5.9, 2, 'A cradle, long outgrown. Dot keeps acorns in it.'); r.put('spinning_wheel', 2, 11.9, 1, craft('loom')); r.put('drying_rack', 2.4, 15.2, 3, 'Small socks, all of them odd.'); r.put('boots_wet', 8.6, 15.4, 2); r.put('dog_basket', 11.4, 15.3, 2, 'A basket for a dog they have not got yet. The campaign is in its second year.'); r.put('notched_post', 5.1, 15.4, 1, 'Two children\'s heights, by birthday, and a third line underneath for the doorstep. Dot is winning.'); r.spot('work', 4.2, 5.6, 1); r.spot('idle', 9.8, 12.2, 2);
  r.bed('bed_double', 15.4, 0, 3, { use: 'sleep', data: { owner: 'nell' } }); r.hang('window_in', 17.6, 0, 3); r.stand('wardrobe', 19, 0, 2); bedside(r, 17.1, 0, 1); r.put('chest', 19.3, 8.8, 1); r.put('rug', 16.6, 8.4, 5);
  r.bed('bed_single', 14.8, 9, 5, { use: 'sleep', data: { owner: 'pip' } }); r.bed('bed_single', 19.2, 9, 8, { use: 'sleep', data: { owner: 'dot' } }); r.stand('toybox', 17, 9, 1); r.put('doll', 18, 14.4, 2, 'A tea party. Three guests: a doll, a turnip, and a chair for "the lady under the floor".'); r.put('mugs', 17.1, 15.2, 2, {}); r.put('rug', 17.2, 15.6, 3); r.loose(15.4, 15.6, 'pip_treasure'); };

K.cottage_poor = (r) => { // Sill Fenwick, fiddler: the instrument is the only thing that is looked after
  r.title = 'Fenwick\'s Room'; r.amb = 'draught'; r.loot = 'home_poor';
  r.plan('limeI', 'DARKPLANK', `
#############
#...........#
#...........#
#...........#
#...........#
#...........#
#...........#
#...........#
#...........#
#...........#
####+########`);
  r.hearth(6.5, 0, 1, true, 'Cold. There is a half-burnt chair leg in the grate and a chair with three legs by the wall.'); r.bed('bed_straw', 2, 0, 1, { use: 'sleep', data: { owner: 'sill' } }); r.hang('window_in', 9.4, 0, 7); r.stand('stool', 11, 0, 3); r.put('fiddle', 10.6, 5.7, 1); r.put('rug', 10.4, 6.7, 4); r.chair(9.3, 6.3, 3, 'chair_poor'); r.spot('idle', 8.6, 7.2, 3); const t = r.dine(4.4, 7.4, 'table_small', 4, 'l', 'chair_poor'); r.on('candle_table', t, -9, 2); r.put('things', 2.2, 8.6, 3, read('sill_verses', '"There was a young Reeve of the Tolling, whose confidence always was falling." It goes on. It should not.')); r.put('litter_floor', 6.6, 9.4, 2); r.put('bucket', 8.2, 9.2, 1, 'Under a drip. The drip is in B flat. He has tuned to it.'); r.put('crate_in', 11, 9.6, 1, search('home_poor')); r.put('litter_floor', 2.6, 9.4, 4); r.hang('coat_hooks', 3.9, 0, 3, {}); r.maybe(0.7, 'cat_sleeping', 6.4, 5.3, 1); r.hang('cobweb', 11.5, 0, 2); r.maybe(0.5, 'plant_pot', 1.6, 9.6, 4); };

K.cottage_widow = (r) => { // Widow Marl and Jory. His side of everything is still where he left it
  r.title = 'Marl\'s'; r.amb = 'home_quiet'; r.loot = 'home_common';
  r.plan('limeI', 'PLANK', `
##################
#...........#....#
#...........#....#
#...........#....#
#...........#....#
#................#
#................#
#................#
#................#
#...........#....#
#...........#....#
######+###########`);
  r.hearth(4, 0, 3, true, 'A cold hearth, swept. Two cups stand by it. One has been drunk from.'); r.sit(r.put('armchair', 2.4, 6, 1)); r.sit(r.put('armchair', 5.8, 6, 4)); const st_ = r.put('side_table', 4.1, 5.9, 1); r.on('mugs', st_, 0, 2, ex('Two cups by a cold fire. She takes them in at night and puts them out again in the morning.')); r.put('rug', 4.1, 7.3, 3); r.hang('coat_hooks', 8.4, 0, 1, 'A man\'s coat and hat. The pockets have been turned out, looked at, and carefully filled again.'); r.stand('dresser_plates', 10.6, 0, 3); r.put('boots_wet', 7, 4, 3, 'Big boots, by the door, dry for years. A smaller pair has been put inside them to keep the shape.');
  const t = r.dine(9.4, 8.2, 'table_small', 1, 'lrt'); r.on('food_plate', t, -4, 1); r.on('candle_table', t, 11, 1); r.put('spinning_wheel', 2, 10.6, 1, craft('loom')); r.spot('work', 3.6, 10.5, 2); r.hang('window_in', 6.8, 0, 5, 'The garden wall, from slightly below. She has planted the wall instead.'); r.put('plant_pot', 11, 10.6, 5); r.put('toybox', 9, 10.6, 2, search('toys', 'Jory\'s. A wooden bell on top: it says "clonk".')); r.spot('idle', 7.6, 9.2, 1);
  r.bed('bed_double', 14.2, 0, 4, { use: 'sleep', data: { owner: 'marl', t: 'A double bed, slept in on one side.' } }); r.hang('window_in', 16.2, 0, 1); r.bedAt('bed_single', 15.7, 10.6, 5, { use: 'sleep', data: { owner: 'jory' } }); r.put('chest', 16.3, 5.7, 2); r.put('stool', 13.7, 10.6, 1); };

K.cottage_tidy = (r) => { // Ambrose Knell. Going deaf, and lays things out so that he can see they have not moved
  r.title = 'Knell\'s'; r.amb = 'home_quiet'; r.loot = 'home_common';
  r.plan('limeI', 'CHECK', `
#################
#...........#,,,#
#...........#,,,#
#...........#,,,#
#...........#,,,#
#...........,,,,#
#...........,,,,#
#...........,,,,#
#...........,,,,#
#...........#,,,#
#...........#,,,#
#####+###########`, { ',': 'PLANK' });
  r.stand('clock', 1.7, 0, 2, 'Stopped at dusk. He says one bell a day is enough for anybody.'); r.hearth(4.4, 0, 2); r.stand('dresser_plates', 7.3, 0, 1); r.hang('window_in', 9.4, 0, 1); r.stand('cupboard', 11.2, 0, 4); r.sit(r.put('armchair', 3, 6, 2)); r.put('side_table', 1.7, 6, 1); r.on('things', { x: 27, y: 96 }, 0, 1); r.put('rug', 4.2, 7.6, 2); const t = r.dine(8.4, 7.4, 'table_small', 2, 'lr'); r.put('boots_wet', 3.4, 10.5, 2, 'Boots in order of height, laces tucked in.'); r.put('boots_wet', 2, 10.5, 4, {}); r.put('bell_rope', 10.7, 9.4, 2, { use: 'examine', data: { t: 'A practice rope tied to nothing but a beam. The wool is worn through where his hands go.' } }); r.put('plant_pot', 8, 10.6, 3); r.put('plant_pot', 9, 10.6, 3); r.put('cat_sleeping', 6.2, 5.6, 1, { use: 'pet', data: { t: 'The cat is deaf too. They shout at each other companionably.' } }); r.spot('idle', 6.8, 9.2, 1);
  r.bed('bed_single', 14.8, 0, 1, { use: 'sleep', data: { owner: 'ambrose' } }); bedside(r, 13.5, 0, 1); r.put('chest', 14.8, 10.6, 1); r.put('chair', 13.4, 10.2, 1); };

K.farmhouse = (r) => { // Bartle and Ida Hobday; Luce up the ladder. The good place at table faces the floor
  r.title = 'Hobday\'s Farm'; r.amb = 'farmhouse'; r.loot = 'farm';
  r.plan('plasterI', 'FLAG', `
########################
#..............#,,,,,,,#
#..............#,,,,,,,#
#..............#,,,,,,,#
#..............#,,,,,,,#
#..............#,,,,,,,#
#..............,,,,,,,,#
#..............,,,,,,,,#
#..............,,,,,,,,#
#..............,,,,,,,,#
#..............#,,,,,,,#
#..............#,,,,,,,#
#..............#,,,,,,,#
##########+#############`, { ',': 'PLANK' });
  r.hearth(4.6, 0, 3, false, { use: 'cook' }); r.stand('oven_bread', 8.2, 0, 1); r.stand('dresser_plates', 11.7, 0, 4); r.hang('herbs_hanging', 14, 0, 4, {}); r.stand('barrel_in', 1.7, 0, 1); r.stand('barrel_in', 2.8, 0, 4);
  const t = r.dine(6, 8.9, 'table_long', 2, 'tTbBlr', 'chair', 'Laid for four. There are three of them. The fourth place is for whoever\'s chimney it is. Ida thinks it only manners, with the smoke smelling so good.'); r.on('mugs', t, 0, 3); r.put('rug', 6, 10.2, 5); r.spot('work', 4.8, 5.6, 1); r.spot('work', 8.2, 5.4, 1); r.put('dog_basket', 11.8, 7.2, 1); r.put('sacks_flour', 2.2, 12.6, 4); r.put('crate_in', 4.2, 12.6, 2); r.put('farm_tools', 13.6, 12.6, 1); r.put('boots_wet', 11.9, 12.4, 1); r.put('woodstack_in', 6.6, 12.6, 1); r.put('tub', 9, 11.6, 2, 'Saturday\'s tub, on a Tuesday. Luce fell in the ditch. The ditch was a roof.'); r.put('table_small', 13, 9.8, 3); r.spot('idle', 9.9, 11, 0);
  r.bed('bed_double', 17.4, 0, 3, { use: 'sleep', data: { owner: 'bartle' } }); bedside(r, 19.2, 0, 1); r.hang('window_in', 20.5, 0, 1); r.stand('ladder_up', 22, 0, 1, 'The hatch is bolted from above, and a note says LUCE, WORKING. There is snoring.'); r.put('wardrobe', 21, 12.7, 1); r.put('spinning_wheel', 17.4, 9.4, 1, craft('loom')); r.sit(r.put('armchair', 19.6, 8.6, 2)); r.put('rug', 18.8, 10.6, 3); r.put('chest', 17, 12.7, 1, { use: 'chest', data: { loot: 'farm' } }); r.put('plant_pot', 22.3, 9, 1); r.loose(19, 12.6, 'ida_egg_money'); };

K.barn = (r) => {
  r.title = 'Barn'; r.amb = 'barn'; r.loot = 'farm';
  r.plan('woodI', 'DIRT', `
######################
#,,,,,,,......,,,,,,,#
#,,,,,,,......,,,,,,,#
#,,,,,,,......,,,,,,,#
#,,,,,,,......,,,,,,,#
#,,,,,,,......,,,,,,,#
#,,,,,,,......,,,,,,,#
#....................#
#....................#
#....................#
#....................#
#,,,,,,,......,,,,,,,#
#,,,,,,,......,,,,,,,#
#,,,,,,,......,,,,,,,#
#,,,,,,,......,,,,,,,#
##########++##########`, { ',': 'STRAW' });
  for (const [x, y] of [[2, 7.4], [4, 7.4], [18, 7.4], [20, 7.4]]) r.put('stall_rail', x, y, 1); r.stand('trough', 3.2, 0, 1); r.stand('trough', 18.6, 0, 2, { use: 'water' }); r.stand('hay_pile', 11, 0, 1, search('farm', 'A dent in the hay, the size of a person or a very relaxed sheep.')); r.stand('ladder_up', 14.4, 0, 2, 'The loft is full to the hatch. An owl looks down, and away.'); r.stand('farm_tools', 7.6, 0, 1);
  r.put('plough', 5.2, 12.6, 1, 'The share is notched on the left, from chimneys.'); r.put('hay_pile', 18.6, 14.6, 1, search('farm')); r.put('hay_pile', 16, 14.7, 3); r.put('sacks_flour', 2.2, 14.7, 4, search('farm')); r.put('barrel_in', 4.1, 14.7, 2); r.put('crate_in', 6, 14.7, 1); r.put('bucket', 7.4, 9.4, 1); r.put('farm_tools', 19.6, 10.2, 2); r.put('ceiling_prop', 7.6, 10.6, 1); r.put('ceiling_prop', 14.4, 10.6, 1); r.put('cat_sleeping', 11, 5.8, 4); r.put('litter_floor', 9.6, 8, 1); r.put('litter_floor', 12.8, 12.4, 1); r.spot('idle', 11, 9.6, 0); r.spot('work', 6.4, 9.4, 2); r.maybe(0.6, 'ore_cart', 16.4, 11, 2); };

K.hunter = (r) => { // Rook Aldous, forester
  r.title = 'Aldous\'s Lodge'; r.amb = 'forest_in'; r.loot = 'hunter';
  r.plan('woodI', 'DARKPLANK', `
#################
#...............#
#...............#
#...............#
#...............#
#...............#
#...............#
#...............#
#...............#
#...............#
#...............#
########+########`);
  r.hearth(8.5, 0, 1); r.hang('trophy', 5.6, 0, 1, 'A stag, shed antlers, carved head. "I did not shoot him," says a card. "He was finished with them."'); r.hang('trophy', 11.4, 0, 3, 'A Thatchback, woven from straw. From two paces nobody can tell, which is the whole difficulty.'); r.bed('bed_single', 14.6, 0, 8, { use: 'sleep', data: { owner: 'rook' } }); r.hang('window_in', 12.9, 0, 5 - 3); r.hang('weapon_rack', 2.6, 0, 2, {}); r.put('rug_hide', 8.5, 7.2, 1); r.sit(r.put('armchair', 6.2, 6.4, 2)); r.chair(10.8, 6.4, 2); r.put('workbench', 3, 6.4, 2); r.spot('work', 3, 7.2, 1); r.put('drying_rack', 3, 10.6, 2); const t = r.dine(12.4, 9.2, 'table_small', 3, 'lt'); r.on('mugs', t, -2, 4); r.put('woodstack_in', 5.8, 10.7, 1); r.put('dog_basket', 10.4, 10.6, 1, { use: 'pet', data: { t: 'Not his dog. It has been not his dog for six years.' } }); r.put('chest', 15.1, 10.6, 3); r.put('boots_wet', 7.4, 10.4, 1); r.spot('idle', 9.4, 8.6, 0); r.maybe(0.7, 'litter_floor', 6.4, 8.8, 3); };

K.hermit = (r) => { // Mother Lichen: furniture put where the stones told her, which is in a ring
  r.title = 'Mother Lichen\'s'; r.amb = 'stones'; r.dark = true; r.loot = 'herbs';
  r.plan('stoneI', 'DIRT', `
###############
#.............#
#.............#
#.............#
#.............#
#.............#
#.............#
#.............#
#.............#
#.............#
#.............#
#######+#######`);
  r.put('cauldron', 7.5, 7.6, 2); for (const [x, y] of [[4.6, 5.6], [10.4, 5.6], [3.6, 7.6], [11.4, 7.6]]) r.put('urn', x, y, r.rng.int(1, 4), search('herbs')); r.hang('herbs_hanging', 4.4, 0, 3); r.hang('herbs_hanging', 9.8, 0, 1); r.hang('wall_shelf', 7.1, 0, 5); r.bed('bed_straw', 2.2, 0, 2, { use: 'sleep', data: { owner: 'lichen' } }); r.stand('barrel_in', 13.2, 0, 4); r.put('roots_ceiling', 12, 6.4, 1); r.put('roots_ceiling', 3.6, 6.9, 3); r.chair(7.5, 5.9, 0, 'stool'); r.put('stool', 5.4, 9, 3); r.spots.seat.push([86, 143, 3]); r.spot('work', 9.3, 7.6, 2); r.put('mushroom_tray', 12.4, 10.6, 3, search('mushrooms')); r.put('crate_in', 2, 10.6, 3); r.put('candle_table', 4, 10.6, 3); r.put('things', 10, 10.6, 5, 'A house key, very old, with a label: "Yours. Not yet."'); r.put('plumb_line', 13.4, 7, 2, 'It points at the standing stones. It is hanging indoors, straight down, and it points at the standing stones.'); r.spot('idle', 7.5, 9.4, 1); };

K.charcoal = (r) => { // Ebb and Flo. The room is the same twice, folded down the middle
  r.title = 'The Smoors\' Hut'; r.amb = 'forest_in'; r.loot = 'home_poor';
  r.plan('woodI', 'DIRT', `
#################
#...............#
#...............#
#...............#
#...............#
#...............#
#...............#
#...............#
#...............#
#...............#
########+########`);
  r.hearth(8.5, 0, 1); for (const [m, own] of [[-1, 'ebb'], [1, 'flo']]) { const X = (d) => 8.5 + m * d; r.bed('bed_straw', X(6.6), 0, 1, { use: 'sleep', data: { owner: own } }); r.hang('coat_hooks', X(4.2), 0, 3, {}); r.stand('stool', X(3.7), 0, 1); r.put('woodstack_in', X(6.4), 9.7, 1); r.chair(X(2.3), 6.2, m < 0 ? 3 : 2); r.put('bucket', X(4.6), 6.4, 2); r.put('boots_wet', X(2), 9.3, 3, {}); r.put('candle_table', X(5.4), 6.3, 1); } const t = r.put('table_small', 8.5, 7.8, 1); r.on('things', t, 0, 4, read('smoor_ledger', 'The left half of every line is in one hand and the right half in another. The sentences are finished. The sums are not.')); r.put('litter_floor', 8.5, 6.2, 7); r.put('litter_floor', 5, 8.4, 7); r.put('litter_floor', 12, 8.4, 7); r.spot('idle', 6.6, 8.6, 3); r.spot('idle', 10.4, 8.6, 2); r.spot('work', 8.5, 5.4, 1); r.put('crate_in', 3.9, 9.7, 1, search('home_poor')); r.put('crate_in', 13.1, 9.7, 1, search('home_poor', 'Identical contents to the crate on the other side, except for one spoon.')); };

// ================================================================== Little Tolling: houses that have gone down, and people who have not
K.sunk = (r, o) => { // you come in by what used to be the bedroom window, and go down
  const who = o.owner || ['orla', 'tam', 'gone'][(r.seed >>> 0) % 3]; r.amb = 'earth'; r.dark = true; r.loot = who === 'gone' ? 'home_poor' : 'home_common'; r.title = { orla: 'The Last House, Little Tolling', tam: 'Weatherall\'s', marl: 'The Marls\'' }[who] || 'A House, Kept Tidy';
  r.plan('limeI', 'PLANK', `
###################
#............#....#
#............#....#
#............#....#
#............#....#
#.................#
#.................#
#.................#
#.................#
#............#....#
#............#....#
#............#....#
###################`);
  r.stairsW('stairs_up', 2.4, 0, 3, 'out', 'Up to the road'); r.put('boots_wet', 4.2, 4.6, 2); r.hang('window_in', 11.8, 0, 4, 'The kitchen window. Roots, two worms, and an excellent view of the rhubarb from underneath.'); r.put('ceiling_prop', 5.2, 6.7, 2, 'An apple-tree prop, holding up the ceiling. There are still a few leaves on it.'); r.put('ceiling_prop', 11.8, 9.4, 1); r.put('roots_ceiling', 11.4, 6.2, 2); r.put('roots_ceiling', 14.6, 9, 4); r.put('litter_floor', 6.4, 7.4, 9);
  if (who === 'tam') {
    r.stand('fireplace', 6.6, 0, 2); r.spots.hearth.push([106, 76, 1]); for (const [x, y] of [[8.4, 5.1], [9.2, 5.1], [10, 5.1]]) r.put('notched_post', x, y, 1, x < 9 ? read('tam_stick', 'Tam\'s first stick. "Year one: a thumb. Year two: two thumbs. Year three, first half: a hand. I have ordered longer sticks."') : {}); const d = r.put('desk', 8.4, 8.6, 2, read('tam_ledger', 'Every morning at six, to the sixteenth of an inch, in a very steady hand. The last page has tomorrow\'s date and a figure already filled in. He is usually right.')); r.on('candle_table', d, -14, 1); r.chair(8.4, 9.25, 1); r.put('plumb_line', 10.6, 8.3, 2); r.put('plumb_line', 3.6, 9.8, 1); r.put('crate_in', 1.9, 11.7, 1, search('string', 'String. All of it measured, none of it cut.')); r.put('barrel_in', 3.4, 11.6, 4); r.put('table_small', 6.2, 11.4, 5); r.stand('bookshelf', 15.4, 0, 4); r.bed('bed_single', 17, 0, 3, { use: 'sleep', data: { owner: 'tam', t: 'The bed legs are four different lengths. The bed is perfectly level.' } }); r.put('chest', 16.9, 11.7, 2, { use: 'chest', data: { loot: 'church_box', lock: 'little_tolling_belfry', lt: 'Belfry chest. It came down with the belfry.' } }); r.put('stool', 15, 7.8, 1); r.spot('work', 6.9, 9, 3); r.spot('idle', 4.4, 8.6, 0);
  } else if (who === 'gone') {
    r.hearth(6.8, 0, 1, true, 'Swept out and laid ready, with paper and kindling and a match on the mantel, for whoever is next.'); r.stand('cupboard', 9.4, 0, 3); const t = r.dine(8.4, 8.6, 'table_small', 1, 'lr', 'chair_poor'); r.on('things', t, 0, 5, read('sunk_note', '"Gone up to my sister\'s. Key is on the table. Stove draws well if you talk to it. Mind the chimney."')); r.put('crate_in', 1.9, 11.7, 1, 'Packed, corded, and too wide for the window.'); r.put('broom', 3.6, 11.4, 1); r.bed('bed_single', 16.9, 0, 7, { use: 'sleep', data: { t: 'Made up with clean sheets. There is a sprig of lavender, gone to dust, on the pillow.' } }); bedside(r, 15.4, 0, 1, 'candle_table', 2); r.put('rug', 15.8, 7.8, 4); r.put('chair', 14.6, 11.4, 1); r.put('chest', 16.8, 11.7, 3); r.loose(9.4, 11.4, 'sunk_key'); r.spot('idle', 6.4, 9.6, 1); r.spot('work', 6.8, 5.6, 1);
  } else {
    r.hearth(6.8, 0, 1, false, { use: 'cook' }); r.stand('dresser_plates', 9.6, 0, who === 'orla' ? 4 : 3, search('home_common', 'The plates are wired to the rack. "They used to walk," she says.')); const t = r.dine(8.4, 8.7, 'table_small', 2, 'lr'); r.sit(r.put('armchair', 4, 8.2, who === 'orla' ? 3 : 1)); r.put('rug', 8.4, 9.8, 4); r.put('rug', 4, 9.2, 3); r.put('cat_sleeping', 6.6, 5.4, 3); r.put('barrel_in', 1.7, 11.6, 4); r.put('woodstack_in', 3.6, 11.7, 2); r.put('plant_pot', 5.2, 11.6, who === 'orla' ? 1 : 5); r.spot('work', 6.8, 6.6, 1); r.spot('idle', 6, 9.8, 1);
    if (who === 'orla') { r.put('side_table', 10.6, 11.6, 1); r.on('food_plate', { x: 170, y: 186 }, 0, 2, ex('Three loaves, wrapped, marked O.P. She has written the dates on them. She does not say who she thinks sends them.')); r.put('things', 7.6, 11.4, 5, 'A house key on a hook by the floor, with a label: "For those below".'); r.bed('bed_double', 15.6, 0, 1, { use: 'sleep', data: { owner: 'orla', t: 'On bricks. The bricks are on older bricks.' } }); r.stand('side_table', 17.2, 0, 1); r.on('undertenant_lamp', { x: 275, y: 58 }, 0, 3, { use: 'light', data: { t: 'The lamp in the lowest room, always lit. It is not one of ours.' } }); r.put('chest', 14.8, 11.7, 1, { use: 'chest', data: { loot: 'orla_letters', t: 'Eleven years of birthday cards from Yarrow, and none from the last three.' } }); r.put('wardrobe', 16.8, 11.7, 1); }
    else { r.put('toybox', 10.2, 11.7, 2); r.put('spinning_wheel', 7.8, 11.7, 1, craft('loom')); r.bed('bed_double', 15.4, 0, 4, { use: 'sleep', data: { owner: 'marl' } }); r.bedAt('bed_single', 16.9, 11.6, 5, { use: 'sleep', data: { owner: 'jory' } }); r.put('stool', 14.7, 11.4, 2); } } };

// ================================================================== places on hills
K.windmill_in = (r) => {
  r.title = 'The Windmill'; r.amb = 'mill'; r.loot = 'mill';
  r.plan('limeI', 'PLANK', `
   ###########
 ###.........###
##.............##
#...............#
#...............#
#...............#
#...............#
#...............#
#...............#
#...............#
#...............#
##.............##
 ###.........###
   ####+######`);
  r.hang('gear_wall', 8.5, 0, 1, { use: 'lever', data: { id: 'windmill_brake', t: 'The brake wheel. It stops of its own accord at dusk, when the bells go, and starts again when it feels it decently can.' } }); r.put('hopper', 8.5, 5.6, 1); r.put('millstone', 8.5, 7.4, 1, {}); r.spot('work', 8.5, 8.4, 1); r.stand('sacks_flour', 5, 0, 1, search('mill')); r.stand('sacks_flour', 12.3, 0, 2, search('mill')); r.put('ladder_up', 14.6, 6.5, 1, 'Up to the cap. The ladder is on a rope. So is the cap.'); r.put('sacks_flour', 1.9, 9.6, 4); r.put('barrel_in', 2.3, 6.6, 1); r.put('crate_in', 14.6, 10.8, 3); r.put('bedroll', 3.2, 11.2, 1); r.spots.bed.push([51, 180, 0]); r.put('candle_table', 4.4, 10.7, 1); r.put('table_small', 12, 11, 3); r.chair(10.6, 10.9, 3, 'stool'); r.put('litter_floor', 6, 8.9, 6); r.put('litter_floor', 11, 8.3, 6); r.put('cat_sleeping', 4.9, 8.6, 4); r.put('broom', 5.2, 12.6, 2); r.spot('idle', 7.4, 10.6, 0); r.flippable = true; };

K.watchtower_in = (r) => {
  r.title = 'The Watchtower'; r.amb = 'wind_high'; r.loot = 'watch';
  r.plan('stoneI', 'FLAG', `
  ##########
###........###
#............#
#............#
#............#
#............#
#............#
#............#
#............#
#............#
###........###
  #####+####`);
  r.stand('ladder_up', 4, 0, 2, 'The roof hatch. Through the gap, rooks, and more sky than you were expecting.'); r.hang('window_in', 6.2, 0, 6); r.hang('weapon_rack', 9, 0, 1); r.put('telescope', 7.2, 6.4, 1, 'It is trained on a chimney in a wheat field, and someone has chalked the hours it smokes on the tripod.'); r.spot('work', 7.2, 7.1, 1); const d = r.put('desk', 11, 7.6, 2, read('watch_log', '"Chimneys smoking, dusk: nineteen. Houses, dusk: sixteen." The sum has been checked, underlined, and left.')); r.on('candle_table', d, 14, 1); r.chair(11, 8.2, 1); r.put('brazier', 4.4, 8.2, 1); r.sit(r.put('bench_in', 4.4, 9.3, 3), 1); r.bedAt('bed_straw', 2.2, 7.4, 4); r.put('chest', 11.6, 9.8, 3); r.put('barrel_in', 12.1, 5.7, 4); r.put('barrel_in', 1.8, 9.7, 1); r.put('litter_floor', 8.4, 10.2, 3); r.spot('idle', 7.5, 9.4, 0); r.flippable = true; };

K.ship_in = (r) => { // a cutter, whole, sixty miles from the sea. Everything aboard is stowed for bad weather
  r.title = 'Aboard the Patient Margaret'; r.amb = 'ship'; r.loot = 'sea';
  r.plan('woodI', 'PLANK', `
########################
#.........#...........####
#.........#.............###
#.........#..............##
#.........#...............#
#.........................#
#.........................#
#.........................#
#.........................#
#.........#..............##
#.........#.............###
#####+####################`);
  for (const [x, v] of [[2.4, 2], [4.5, 2], [6.6, 2]]) r.hang('window_in', x, 0, v, x === 4.5 ? ex('Stern windows. Bracken, a surprised sheep, and the long way down to the valley.') : {}); r.stand('bookshelf', 8.8, 0, 3); const d = r.put('table_long', 4.6, 6.6, 1, read('ship_chart', 'Charts, weighted at the corners. The course runs from the Silent Coast across open water, over the shoreline and up the hill, without a single correction.')); r.on('things', d, -8, 4, {}); r.on('candle_table', d, 20, 1); r.chair(4.6, 5.6, 0, 'chair_fine'); r.chair(2.3, 6.5, 3, 'chair_fine'); r.put('rug', 4.6, 7.9, 1); r.put('globe', 1.8, 9.6, 1); r.put('chest', 8.6, 9.9, 4, { use: 'chest', data: { loot: 'captain', lock: 'cutter_cabin', t: 'The captain\'s sea-chest. On top, a coat brushed and folded for going ashore.' } }); r.spot('work', 6.7, 7.4, 2);
  // the hold: hammocks, and the thing they came for, which is not here
  r.put('bell_great', 16.6, 7, 4, { use: 'cradle', data: { t: 'A cradle, bolted to the keel and padded with good blankets. Whatever lay in it was eleven feet round and was stolen gently. The blankets are still warm-looking.' } }); r.put('rug', 16.6, 7.8, 5); r.put('hammock', 13.4, 4.4, 1); r.spots.bed.push([214, 71, 0]); r.put('hammock', 19.4, 4.4, 2); r.spots.bed.push([310, 71, 0]); r.put('barrel_in', 23.2, 6, 1); r.put('barrel_in', 24.2, 6.2, 4, { use: 'water', data: { t: 'Sea water. It still goes in and out, about a hand\'s breadth, twice a day.' } }); r.put('crate_in', 12.2, 9.8, 4, search('sea')); r.put('crate_in', 13.8, 9.9, 1, search('sea')); r.put('cask_rack', 20.4, 9.9, 1); r.hang('nets_wall', 16.4, 0, 2); r.hang('coat_hooks', 21, 0, 1, 'Six oilskins on six hooks. The names sewn into them are all the same name.'); r.hang('wall_lamp', 11.6, 0, 1); r.put('plumb_line', 22.3, 7.7, 2, 'A line and lead, hung from a deck beam. It makes a very definite angle with the ship.'); r.put('bucket', 17.6, 9.8, 3); r.spot('idle', 14, 8.2, 1); r.spot('idle', 20, 8, 2); r.loose(16.4, 10.4, 'ship_hidden'); };

// ================================================================== Hallow Castle and the Priory: the Wick Kings
K.castle_hall = (r) => {
  r.title = 'Hallow Castle, the Great Hall'; r.amb = 'castle'; r.dark = true; r.loot = 'castle';
  r.plan('stoneI', 'FLAG', `
#############################
#...........................#
#...........................#
#...........................#
#............,,,............#
#............,,,............#
#............,,,............#
#............,,,............#
#............,,,............#
#............,,,............#
#............,,,............#
#............,,,............#
#............,,,............#
#............,,,............#
#............,,,............#
#............,,,............#
#............,,,............#
#............,,,............#
#............,,,............#
#............,,,............#
#############+++#############`, { ',': 'CARPET' });
  r.stand('throne', 14.5, 0, 1, { use: 'sit', data: { t: 'The last Wick King melted his own bell on the Tuesday. The throne has a cushion on it, recently plumped.' } }); for (const [x, v] of [[10.6, 1], [12.4, 4], [16.6, 4], [18.4, 1]]) r.hang('banner', x, 0, v, x === 12.4 ? ex('The Wick arms: a lit candle in a bell. The candle has been re-gilded. The rest is rags.') : {}); r.put('chandelier_floor', 12.2, 5.4, 1); r.put('chandelier_floor', 16.8, 5.4, 1);
  for (const x of [8.4, 20.6]) for (const y of [7.4, 12.4, 17.4]) r.put('pillar', x, y, 1); r.wallDoor(2, 0, 'castle_kitchen', 'The kitchens', 3); r.wallDoor(26, 0, 'castle_bedroom', 'The turret stair', 3); r.hearth(5.6, 0, 1, true); r.hearth(23.2, 0, 1, false, { use: 'hearth', data: { t: 'A fire, banked properly for the night. It is a good fire. Nobody will admit to it.' } }); r.stand('armour_stand', 7.9, 0, 1, 'An empty suit of the bell-guard. The dust on the floor in front of it has two clean patches, the size of knees.'); r.stand('armour_stand', 21, 0, 3);
  for (const [x, s1] of [[4.8, 4], [24.2, 6]]) { const t = r.put('table_long', x, 9.6, s1 === 4 ? 4 : 6, s1 === 4 ? ex('A feast, mostly dust. One place in the middle has been wiped clean, and used, and washed up.') : null); r.sit(r.put('bench_in', x - 0.9, 8.5, 3)); r.sit(r.put('bench_in', x + 1.05, 8.5, 3)); r.put('bench_in', x - 0.9, 10.6, 3); r.on('candlestick', t, 0, s1 === 4 ? 2 : 1); } r.put('table_long', 4.8, 14.4, 5); r.put('table_long', 24.2, 14.4, 1); r.put('bench_in', 25.2, 15.6, 3); r.put('rubble_in', 3, 18.7, 1); r.put('rubble_in', 5.6, 19.4, 4); r.put('litter_floor', 6.6, 18, 3); r.put('litter_floor', 21.8, 16.2, 3); r.put('litter_floor', 9.8, 14.9, 9); r.put('brazier', 11.3, 10.2, 1); r.put('brazier', 17.7, 10.2, 2); r.put('brazier', 11.3, 16.2, 2); r.put('brazier', 17.7, 16.2, 1);
  r.stairs('stairs_down_in', 25.6, 18.6, 3, 'under:castle', 'The third stair down'); r.put('things', 23.4, 18.4, 5, 'A small brass plate: TENANT. Under it, a letterbox, polished.'); r.put('chest', 10.6, 19.6, 3, { use: 'chest', data: { loot: 'chest_rare', lock: 'hallow_gate', lt: 'The gatekeeper\'s chest. The gate is gone. The gatekeeper took the key home.' } }); r.put('urn', 1.7, 5.4, 2); r.spot('idle', 14.5, 9, 1); r.spot('idle', 19.4, 12, 3); r.spot('idle', 9.8, 8, 0); };

K.castle_kitchen = (r) => {
  r.title = 'Hallow Castle, the Kitchens'; r.amb = 'castle'; r.dark = true; r.back = 'castle_hall'; r.loot = 'castle_kitchen';
  r.plan('stoneI', 'FLAG', `
########################
#...............#......#
#...............#......#
#...............#......#
#...............#......#
#...............#......#
#......................#
#......................#
#......................#
#......................#
#...............#......#
#...............#......#
#...............#......#
#######+################`);
  r.doors[0].label = 'The great hall'; r.hearth(4, 0, 1, true, 'A hearth you could stable a horse in. Forty hooks for forty pots. One of them has been used this week.'); r.stand('oven_bread', 8.2, 0, 1); r.hearth(12.4, 0, 3, true); r.hang('wall_lamp', 14.9, 0, 1); const a = r.put('table_long', 5.4, 7.6, 4, search('castle_kitchen', 'Four hundred years of dust, and in the middle of it a very fresh cabbage.')); r.put('table_long', 9.6, 7.6, 1); r.on('food_plate', { x: 154, y: 122 }, -8, 3); r.on('candle_table', { x: 154, y: 122 }, 14, 1); r.chair(9.6, 8.4, 1); r.put('stool', 6.2, 8.4, 1); r.put('cauldron', 13, 9.4, 3); r.put('barrel_in', 1.8, 9.4, 4); r.put('barrel_in', 1.8, 12.5, 1); r.put('barrel_in', 2.9, 12.6, 3); r.put('sacks_flour', 5, 12.7, 1, 'Flour, long since a sort of stone. The mice have carved a flight of steps in it.'); r.put('dresser_plates', 10.4, 12.7, 3, search('castle_kitchen', 'Forty pewter plates, dull. One pewter plate, bright.')); r.put('woodstack_in', 13.2, 12.7, 1); r.hang('cobweb', 1.6, 0, 1); r.spot('work', 9.6, 6.2, 0); r.spot('idle', 7, 10.4, 1);
  r.stand('shop_shelf', 18.2, 0, 3, search('castle_kitchen')); r.stand('cask_rack', 21, 0, 2); r.put('urn', 17.6, 12.6, 2); r.put('urn', 18.7, 12.7, 4); r.put('urn', 19.8, 12.6, 5); r.put('crate_in', 22, 12.7, 3, search('castle_kitchen')); r.put('litter_floor', 19, 7.4, 1); r.put('table_small', 21.2, 8.6, 4); r.spot('idle', 19, 9, 0); r.put('bucket', 22.3, 5.8, 1); };

K.castle_bedroom = (r) => { // a child's room, untouched. Except that somebody comes in to dust
  r.title = 'The Turret Room'; r.amb = 'music_box'; r.back = 'castle_hall'; r.loot = 'castle_child';
  r.plan('paperI', 'PLANK', `
#################
#...............#
#...............#
#...............#
#...............#
#...............#
#...............#
#...............#
#...............#
#...............#
#...............#
########+########`);
  r.doors[0].label = 'Down to the hall'; r.bed('bed_single', 3, 0, 1, { use: 'examine', data: { t: 'A child\'s bed, turned down for the night. The sheets are four hundred years old and were changed on Sunday.' } }); bedside(r, 4.6, 0, 1, 'undertenant_lamp', 3, { use: 'light' }); r.hang('window_in', 6.6, 0, 6); r.hang('painting', 8.6, 0, 8, 'The woman with the blue brooch, very old. Behind her the window is nearly all earth. She looks as if somebody has just asked her something funny.'); r.stand('bookshelf_false', 10.8, 0, 2, { use: 'false', data: { to: 'under:nursery', t: 'One shelf of books is painted on. There are small fingerprints round the edge, and large ones over them.' } }); r.stand('wardrobe', 13.4, 0, 4); r.hang('mirror', 15.2, 0, 1); r.put('rug', 8.4, 8.9, 1);
  r.put('toybox', 2.4, 9.6, 1, search('castle_child', 'Lead soldiers, a top, a wooden bell. All of them put away in the right order by somebody who had to guess.')); r.put('doll', 6.9, 7.8, 1); r.put('doll', 8, 7.4, 2); r.put('doll', 9.2, 7.6, 3, 'Three dolls at tea. The third is newer than the others and has been knitted from Undertenant wool.'); r.put('mugs', 8.1, 8.9, 2); r.put('cradle', 13.8, 6.2, 1); r.sit(r.put('armchair', 12.2, 7, 3, 'A nursing chair. The arms are worn through and have been darned. The darning is recent.')); r.put('harmonium', 13.6, 9.9, 1); r.put('plant_pot', 5, 9.8, 1, 'Fresh flowers. In a tower with no garden and one door.'); r.put('birdcage', 1.8, 7.4, 2); r.spot('idle', 6.2, 6.4, 0); r.loose(10.4, 10.4, 'nursery_hidden'); };

K.crypt = (r) => {
  r.title = 'The Undercroft'; r.amb = 'crypt'; r.dark = true; r.loot = 'crypt';
  r.plan('stoneI', 'FLAG', `
   ###################
   #.................#
   #.................#
####.................####
#.......................#
#.......................#
#.......................#
#.......................#
#.......................#
#.......................#
#.......................#
#.......................#
#.......................#
####.................####
   #.................#
   #.................#
   ########+##########`);
  r.stand('altar', 12.4, 0, 3, 'A Carillon altar, older than the church on top of it, and better made. Nobody will say so upstairs.'); r.hang('stained_window', 7.4, 0, 3, 'A window, forty feet down. Something behind it is lit.'); r.hang('stained_window', 17.4, 0, 1); for (const [x, v] of [[6.6, 1], [18.4, 2]]) for (const y of [8.4, 11.8]) r.put('sarcophagus', x, y, y > 9 ? 3 - v : v, y > 9 && v === 2 ? read('crypt_effigy', '"EDRIC, KING, WHO RANG LAST AND STOPPED FIRST." The stone hands hold a stone bell. The clapper is real, and moves.') : null); r.put('sarcophagus', 12.5, 10.4, 3, search('crypt', 'Empty. The inside of the lid is worn smooth, by hands. There is a cushion.')); r.put('pillar', 9.4, 6.6, 1); r.put('pillar', 15.6, 6.6, 1); r.put('pillar', 9.4, 12.6, 1); r.put('pillar', 15.6, 12.6, 1);
  r.put('chandelier_floor', 10.4, 5.2, 1); r.put('chandelier_floor', 14.6, 5.2, 2); for (const [x, y, v] of [[1.8, 7, 2], [2.8, 7.1, 4], [22.4, 7, 2], [23.4, 7.2, 5], [1.7, 12.6, 1], [23.2, 12.6, 3]]) r.put('urn', x, y, v); r.put('coffin', 5.9, 15.6, 3, { use: 'sleep', data: { t: 'A coffin with the lid off and a pillow in it. Somebody has been getting the use out of it.' } }); r.put('candle_table', 8, 15.4, 3); r.put('litter_floor', 16.4, 14.6, 4); r.put('rubble_in', 18.4, 15.6, 1); r.hang('cobweb', 4.6, 0, 1); r.hang('cobweb', 20.4, 0, 2); r.spot('idle', 12.5, 12.4, 1); r.spot('work', 12.4, 5.5, 1); r.put('brazier', 3, 9.9, 1); };

K.priory_cell = (r) => {
  r.title = 'A Cell in the Priory of the Last Hour'; r.amb = 'water_lap'; r.loot = 'priory';
  r.plan('stoneI', 'FLAG', `
############
#..........#
#..........#
#..........#
#..........#
#..........#
#..........#
#..........#
#..........#
######+#####`);
  r.bed('bed_single', 2, 0, 3); r.hang('window_in', 4.4, 0, 6, 'The lake, a hand\'s breadth below the sill. The brothers fished from here in the last years, and thanked God for the convenience.'); r.stand('clock', 6.4, 0, 2, 'Stopped at the last hour. It says ten to five.'); r.stand('bookshelf', 9.6, 0, 4, read('priory_rule', 'The Rule of the Last Hour. "Ring it as if there were another." The bell is not mentioned in the later copies.')); r.put('lectern', 8.3, 6.6, 1); const d = r.put('desk', 3, 7.2, 5, read('priory_diary', '"The water came to the third step. Brother Anselm asked if we should move the books or the wine. We have moved the wine."')); r.on('candle_table', d, -14, 2); r.chair(3, 7.85, 1); r.put('rug', 6, 6.2, 5); r.put('chest', 10, 8.6, 3); r.put('litter_floor', 6.6, 7.8, 4); r.hang('cobweb', 1.6, 0, 1); r.put('boots_wet', 1.8, 5.8, 2, 'Sandals. Two left.'); r.loose(8.4, 8.7, 'priory_hidden', 3); r.spot('idle', 6.4, 7.2, 1); r.spot('work', 8.3, 5.5, 0); };

// ================================================================== Nether Tolling: bronze, glow-worms, and everything dusted
const NL = (r, x, y) => r.put('undertenant_lamp', x, y, 1);
K.nether_inn = (r) => { // the same inn, one storey and four hundred years down: compare K.tavern
  r.title = 'The Sunk Chimney (Lower Bar)'; r.amb = 'nether_inn'; r.dark = true; r.loot = 'nether';
  r.plan('plasterI', 'DARKPLANK', `
##########################
#................#,,,,,,,#
#................#,,,,,,,#
#................#,,,,,,,#
#................,,,,,,,,#
#................,,,,,,,,#
#................,,,,,,,,#
#................,,,,,,,,#
#................#,,,,,,,#
#................#########
#........................#
#........................#
#........................#
#........................#
#................#.......#
#................#.......#
#................#.......#
#................#.......#
########+#################`, { ',': 'FLAG' });
  r.stand('settle', 3, 0, 4); r.sit(r.objs[r.objs.length - 1]); r.stand('harmonium', 6.2, 0, 2); r.hang('painting', 8.7, 0, 8, 'A very old woman with a blue brooch. Ember says she was the last person to live upstairs of here before upstairs moved.'); r.stand('bar_back', 11.2, 0, 3, search('nether', 'Mushroom stout, mushroom gin, and a bottle of something clear, marked GUESTS.')); r.stand('bar_back', 14.1, 0, 1); for (const [x, v, e] of [[10, 1, null], [12, 3, { use: 'shop', data: { id: 'nether_inn' } }], [14, 2, read('nether_slate', 'The slate. "Upstairs: 400 yrs ground rent, less one song." The song is ticked.')]]) r.put('bar_counter', x, 6.9, v, e || {}); r.put('barrel_in', 8.55, 6.6, 3); r.spot('work', 11.8, 5.2, 0); r.spot('work', 14.4, 5.2, 0); for (const x of [10.2, 11.8, 13.4]) r.chair(x, 7.75, 1, 'stool');
  // the hearth is where the chimney upstairs begins
  r.put('fireplace', 8.2, 12, 2, { use: 'hearth', data: { t: 'The bottom of the chimney. If you listen you can hear a fiddle, badly, from the top.' } }); r.spots.hearth.push([131, 204, 1]); r.put('woodstack_in', 5.6, 12, 2, 'Pit props, mostly. "Fallen," says Ember. "Eventually."'); r.dine(3.6, 9.2, 'table_round', 5, 'lrt'); r.dine(12.8, 11, 'table_small', 1, 'lrb'); r.on('things', { x: 205, y: 176 }, 0, 1); r.dine(12.6, 15.8, 'table_long', 5, 'tTbB'); r.dine(4.4, 15.8, 'table_round', 2, 'lr'); NL(r, 1.8, 13); NL(r, 16, 9.4); NL(r, 9.6, 15.4); r.put('ceiling_prop', 6.4, 8.2, 3, 'A prop, holding up the taproom floor. It is polished at shoulder height, from leaning.'); r.put('roots_ceiling', 2.4, 7.2, 3);
  // the snug down here is laid too
  r.stand('clock', 18, 9, 2, 'Ten minutes slow, so that people will stay.'); r.sit(r.stand('settle', 20.4, 9, 2)); r.put('chest', 19, 17.7, 1, { use: 'chest', data: { loot: 'nether_home', lock: 'nether_lodgings', lt: 'A lodger\'s trunk. The label says HELD FOR COLLECTION, in a hand you half know.' } }); r.put('rug', 20.4, 17, 1); r.on('mugs', r.put('table_small', 20.4, 16, 1), 0, 1, ex('One empty, one full. Ember changes the full one on Fridays, and always asks if the other place has been taken yet.')); r.chair(20.4, 16.7, 1); r.chair(19, 15.9, 3); r.put('mushroom_tray', 23.6, 17.7, 2); r.put('broom', 24.2, 14.6, 2, 'A broom with a nine-foot handle. The end is worn flat. So, they say, is the underside of the taproom.'); r.hang('window_in', 23.2, 9, 4, 'Bricks, then earth, then a small brass plaque: VIEW CLOSED FOR IMPROVEMENTS.');
  r.stand('stove', 19, 0, 1); r.hang('herbs_hanging', 21.4, 0, 2); r.put('table_long', 21.2, 7.2, 4, search('nether')); r.spot('work', 21, 5.6, 0); r.stand('dresser_plates', 23.2, 0, 3); r.put('mushroom_tray', 19.4, 8.8, 1); r.put('barrel_in', 24.2, 8.8, 4); r.put('crate_in', 22.6, 8.9, 3); r.spot('idle', 9.6, 9, 1); r.spot('idle', 16.4, 13, 2); r.hang('wall_lamp', 16.2, 0, 1); };

K.nether_home = (r, o) => {
  const who = { plumb: 0, damp: 1, echo: 2 }[o.owner] ?? (r.seed >>> 0) % 3; r.dark = true; r.amb = 'nether'; r.loot = 'nether'; r.title = ['Downey, Surveyor of Ceilings', 'Granny Damp\'s', 'Echo\'s House'][who];
  if (who === 0) { // a drawing office where every plan is of the ceiling
    r.plan('stoneI', 'LOWSTREET', `
####################
#..........,,,,,,,,#
#..........,,,,,,,,#
#..........,,,,,,,,#
#..........,,,,,,,,#
#..........,,,,,,,,#
#..........,,,,,,,,#
#..........,,,,,,,,#
#..........,,,,,,,,#
#..........,,,,,,,,#
#..........,,,,,,,,#
#####+##############`, { ',': 'PLANK' });
    r.hang('map_wall', 2.4, 0, 1, 'Not a map of the ground. A map of the ceiling, with every cellar, well and careless rabbit marked in red.'); r.hang('map_wall', 5.2, 0, 3); r.stand('ladder_up', 7.6, 0, 1, 'Leads to a small platform, a cushion, and a stethoscope against the roof.'); r.hang('map_wall', 9.8, 0, 4, {}); for (const [x, y, v] of [[2.6, 7.4, 1], [6.8, 6.2, 1], [9.6, 8.4, 2]]) r.put('ceiling_prop', x, y, v, x < 3 ? ex('Stamped PROP 31. INSPECTED. HOLDING. GOOD LAD.') : {}); r.put('plumb_line', 4.6, 5.6, 1); r.put('plumb_line', 8.4, 6, 2); const d = r.put('desk', 4.6, 8.2, 1, read('plumb_report', '"To the Upstairs Tenants. Re: dancing. We would be obliged." It has been redrafted for thirty years and never sent up.')); r.on('undertenant_lamp', d, 15, 3); r.on('things', d, -12, 4); r.chair(4.6, 7.2, 0); r.spot('work', 6.3, 7.9, 2); r.put('crate_in', 1.8, 10.6, 1, search('nether')); r.put('notched_post', 8.6, 10.5, 1, {}); r.bed('bed_single', 17.8, 0, 3, { use: 'sleep', data: { owner: 'plumb' } }); r.hang('window_in', 14.6, 0, 4); r.stand('bookshelf', 12.4, 0, 4); r.stand('side_table', 16.3, 0, 3); r.dine(15, 8, 'table_small', 1, 'lr'); r.on('food_plate', { x: 240, y: 128 }, 0, 5); r.put('rug', 15, 9.1, 2); r.put('stove', 18.2, 10.6, 2); r.put('chest', 12.4, 10.6, 3); NL(r, 11.6, 6.4); r.spot('idle', 7.4, 9.4, 1); }
  else if (who === 1) { // damp on purpose
    r.plan('limeI', 'DAMP', `
################
#..............#
#..............#
#..............#
#..............#
#..............#
#..............#
#..............#
#..............#
#..............#
#..............#
#..............#
#######+########`);
    r.hearth(3.4, 0, 3, true, 'She does not hold with fires. "Dries the walls."'); r.stand('dresser_plates', 6.6, 0, 2); r.hang('window_in', 9, 0, 4); r.bed('bed_double', 13.6, 0, 5, { use: 'sleep', data: { owner: 'damp' } }); bedside(r, 11.7, 0, 2, 'undertenant_lamp', 3); for (const [x, y, v] of [[2.2, 7, 1], [2.2, 8.7, 2], [2.2, 10.4, 4], [4.8, 10.6, 3], [13.6, 10.6, 2], [13.6, 9, 1]]) r.put('mushroom_tray', x, y, v, search('mushrooms', v === 4 ? 'Labelled FOR VISITORS WHO STAY TOO LONG.' : undefined)); r.sit(r.put('armchair', 6.4, 7, 2)); r.put('rug', 6.4, 8.6, 3); r.put('cat_sleeping', 7.9, 6.6, 1, { use: 'pet', data: { t: 'The cat is faintly luminous. It has been at the trays.' } }); r.put('barrel_in', 14.2, 7.2, 4); r.put('bucket', 9.6, 6.4, 1); r.put('litter_floor', 9.8, 7.6, 4); r.put('litter_floor', 8.6, 11, 4); r.put('table_small', 10.4, 9.6, 2); r.chair(9, 9.5, 3); r.put('roots_ceiling', 4.6, 6.4, 1); r.put('roots_ceiling', 11.8, 7.6, 2); r.put('spinning_wheel', 10.9, 11.6, 1, craft('loom')); r.spot('work', 4.2, 8.8, 2); r.spot('idle', 7.6, 9.8, 0); NL(r, 5.2, 5.4); }
  else { // everything Echo owns fell in from above
    r.plan('plasterI', 'DARKPLANK', `
###################
#............#....#
#............#....#
#............#....#
#............#....#
#.................#
#.................#
#.................#
#.................#
#............#....#
#............#....#
####+##############`);
    r.hearth(6.4, 0, 1, false, { use: 'cook' }); r.stand('dresser_plates', 2.4, 0, 4); r.stand('cupboard', 9.4, 0, 5); r.hang('window_in', 11.6, 0, 4); const t = r.dine(6.4, 8.4, 'table_small', 2, 'lrt'); r.put('rug', 6.4, 9.4, 4); r.on('candle_table', t, 11, 1); r.put('bucket', 1.8, 7.4, 1, 'Nine well-buckets, stacked. Each has a neat label with the date it came down and who was shouting.'); r.put('bucket', 2.7, 7.5, 2); r.put('bucket', 2.2, 8.1, 3); r.put('boots_wet', 1.9, 10.4, 3, 'One left boot. Echo is waiting for the other one. "They always throw it down in the end."'); r.sit(r.put('armchair', 10.4, 7.2, 4)); r.put('spinning_wheel', 10.8, 10.6, 1, craft('loom')); r.put('barrel_in', 8.6, 10.5, 1); NL(r, 3.6, 5.8); r.put('ceiling_prop', 11.8, 6, 1); r.bed('bed_single', 14.8, 0, 2, { use: 'sleep', data: { owner: 'echo' } }); r.hang('wall_shelf', 16.6, 0, 5, 'Coins, mostly wishes. Echo keeps a list of which ones have been seen to.'); r.put('toybox', 16.6, 10.6, 1); r.put('doll', 14.9, 7.6, 3); r.put('rug', 15.8, 8.2, 5); r.spot('idle', 8, 6.4, 0); r.spot('work', 6.4, 5.5, 1); }
};

K.nether_shop = (r) => {
  r.title = 'Tallow, Chandler'; r.amb = 'nether'; r.dark = true; r.loot = 'candles';
  r.plan('stoneI', 'LOWSTREET', `
####################
#..............#...#
#..............#...#
#..............#...#
#..............#...#
#..................#
#..................#
#..................#
#..................#
#..............#...#
#..............#...#
######+#############`);
  for (const [x, v] of [[2.4, 3], [4.8, 3], [7.2, 1]]) r.stand('shop_shelf', x, 0, v, search('candles', x === 4.8 ? 'Sorted by how long you mean to be frightened.' : undefined)); for (let i = 0; i < 5; i++) r.put('candle_table', 9.4 + i * 1.05, 4.5 + (i % 2) * 0.5, i === 3 ? 4 : 3 - (i % 2) * 2, {}); r.stand('crate_in', 13.9, 0, 1); const c = r.put('shop_counter', 3.4, 7.2, 3, { use: 'shop', data: { id: 'nether_shop' } }); r.on('candlestick', c, -8, 1); r.on('scale', c, 9, 1); r.put('shop_counter', 6.65, 7.2, 1, read('tallow_sign', '"One candle, one penny. One penny from upstairs, two candles, because of the novelty."')); r.spot('work', 4.8, 5.6, 0); r.put('cauldron', 11.4, 7.6, 1, 'Tallow, at a slow heat. It smells like Sunday in a very old church.'); r.put('drying_rack', 12.4, 10.6, 2, 'Dips, hung to set.'); r.spot('work', 9.9, 7.6, 3); r.put('barrel_in', 1.8, 10.5, 3); r.put('barrel_in', 2.9, 10.6, 1); r.put('sacks_flour', 9.2, 10.6, 3); NL(r, 8.1, 9.6); r.bed('bed_single', 17.8, 0, 8, { use: 'sleep', data: { owner: 'tallow' } }); r.put('chest', 17.6, 10.6, 5); r.put('table_small', 17.6, 7.8, 6, read('tallow_letter', 'A half-written advertisement. "WANTED: any young person of the upstairs, for conversation. Must be able to describe weather."')); r.spot('idle', 6.2, 9.4, 1); };

K.nether_bellhouse = (r) => {
  r.title = 'The House of the Low Bell'; r.amb = 'low_bell'; r.dark = true; r.loot = 'nether';
  r.plan('stoneI', 'MOSAIC', `
   #################
####...............####
#.....................#
#.....................#
#.....................#
#.....................#
#.....................#
#.....................#
#.....................#
#.....................#
#.....................#
#.....................#
####...............####
   #...............#
   ########+########`);
  r.put('bell_great', 11.5, 8, 3, { use: 'bell', data: { t: 'Not the Low Bell. Its small sister, for practice. The Low Bell is further down, and is not rung. It is kept company.' } }); for (const [x, y] of [[7, 5.6], [16, 5.6], [7, 10.6], [16, 10.6]]) r.put('pillar', x, y, 3); r.hang('banner', 8.6, 0, 5, {}); r.hang('banner', 14.4, 0, 5, 'Twelve bells in a ring, in thread that is still bright. Eleven have been unpicked. The twelfth has a needle left in it.'); r.hang('map_wall', 11.5, 0, 2, 'The Twelve Cities, each with its note. Somebody has pencilled a rest over all but one.'); NL(r, 9, 4.6); NL(r, 14, 4.6); r.put('bell_rope', 11.6, 11.8, 2, { use: 'examine', data: { t: 'The rope goes down through a brass ring in the floor, not up. It is very slightly taut.' } });
  r.bedAt('bed_single', 2.2, 7.4, 1, { use: 'sleep', data: { owner: 'osric' } }); r.put('side_table', 3.7, 6.8, 1); r.on('undertenant_lamp', r.objs[r.objs.length - 1], 0, 3); r.put('rug', 3.2, 9.4, 5); r.sit(r.put('armchair', 2.4, 11.2, 2)); r.stand('bookshelf', 19.8, 1, 3, read('osric_log', 'The Keeper\'s book, volume 61. "Quiet. Quiet. Quiet. Turned over. Quiet."')); const d = r.put('desk', 20, 8, 1, read('osric_letter', '"To my successor, if they would only send one." Under it, a stack of the same letter, one for every year.')); r.chair(20, 8.65, 1); r.on('candle_table', d, -14, 1); r.put('urn', 21.7, 11.6, 3); r.put('urn', 20.6, 11.7, 3); r.put('chest', 5.2, 11.7, 4); r.spot('work', 11.5, 9, 1); r.spot('idle', 9.6, 12.4, 0); r.spot('idle', 18.2, 6.6, 2); };

// ================================================================== frontiers
K.mine_office = (r) => {
  r.title = 'Old Patience, Pay Office'; r.amb = 'mine'; r.dark = true; r.loot = 'mine';
  r.plan('woodI', 'DARKPLANK', `
#################
#...............#
#...............#
#...............#
#...............#
#...............#
#...............#
#...............#
#...............#
#...............#
#####+###########`);
  r.hang('coat_hooks', 2.4, 0, 3, read('mine_tally', 'The tally board. Fourteen went down on the last shift. Thirteen brass tags have been hung back up. The fourteenth was hung up much later, by someone who had to reach.')); r.hang('map_wall', 5.2, 0, 4, 'The workings. Level 6 is drawn in, then rubbed out, then drawn in again wider.'); r.hang('window_in', 7.8, 0, 7); r.hearth(10.4, 0, 1, true); r.stand('shop_shelf', 14.8, 0, 3, search('mine')); const d = r.put('desk', 11.6, 7.2, 3, read('mine_paybook', 'Wages, neatly, to the day it closed. After that, one name goes on being paid. The money has gone, so somebody was collecting it.')); r.on('candle_table', d, -14, 2); r.chair(11.6, 6.2, 0); r.put('chest', 14.8, 7.6, 3, { use: 'chest', data: { loot: 'mine_safe', lock: 'old_patience_winding', lt: 'The company safe. The company took the key down with it.' } }); r.put('ore_cart', 3, 7, 1, search('ore')); r.put('ore_cart', 2.4, 9.6, 2); r.put('ceiling_prop', 6.4, 7.4, 3); r.put('ceiling_prop', 14.4, 9.6, 2); r.put('rubble_in', 9.6, 9.6, 1); r.put('farm_tools', 12, 9.6, 1, 'Picks and shovels, returned clean. That was the rule.'); r.put('litter_floor', 8.6, 6.4, 2); r.put('litter_floor', 4.6, 8, 7); r.hang('cobweb', 1.6, 0, 1); r.spot('idle', 7.6, 8.4, 0); r.spot('work', 9.9, 6.7, 3); r.put('birdcage', 6.8, 5.2, 2, 'An empty cage, the door tied open with a ribbon. They let it go first.'); };

K.bandit_tent = (r) => { // Captain Dainty. The Toll keeps receipts
  r.title = 'The Toll, Head Office'; r.amb = 'tent'; r.loot = 'bandit';
  r.plan('limeI', 'DIRT', `
  ###############
###.............###
#.................#
#.................#
#.................#
#.................#
#.................#
#.................#
#.................#
#.................#
###.............###
  #######+#######`);
  r.put('rug', 9.5, 7.7, 1); r.put('rug', 5, 8.6, 3); r.put('rug', 14.4, 8.2, 2); r.put('tent_pole', 6.8, 5.6, 1); r.put('tent_pole', 12.2, 5.6, 1); const d = r.put('desk', 9.5, 6.6, 3, read('toll_ledger', 'Receipts, in triplicate. "Received of One Traveller: four pence, with thanks. Discount applied for politeness."')); r.on('things', d, -6, 12); r.on('candlestick', d, 15, 1); r.put('armchair', 9.5, 5.4, 1); r.sit({ x: 152, y: 86 }, 0); r.chair(8.6, 7.8, 1, 'chair_fine'); r.chair(10.6, 7.8, 1, 'stool'); r.spot('work', 11.3, 6.2, 2); r.hang('notice_board', 4.8, 0, 1, { use: 'board', data: { t: 'Tariff. On foot: 2d. With goods: 4d. With sad story: free, once.' } }); r.hang('weapon_rack', 8.6, 0, 2, {}); r.hang('mirror', 13.2, 0, 1); r.hang('coat_hooks', 11, 0, 2, {});
  r.bedAt('bed_double', 15.6, 6.4, 4, { use: 'sleep', data: { owner: 'dainty', t: 'Two beds lashed together, and a third for his feet. The pillow has a lace edge.' } }); r.put('chest', 13.4, 5.2, 5, { use: 'chest', data: { loot: 'toll_box' } }); r.put('chest_open', 2.6, 5.4, 1); r.put('crate_in', 4.3, 5.4, 2); r.put('barrel_in', 1.9, 7.6, 1); for (const [x, y, v] of [[2.2, 10, 1], [5, 9.8, 2]]) { r.put('bedroll', x, y, v); r.spots.bed.push([Math.round(x * T), Math.round(y * T) + 1, 0]); } r.put('brazier', 14, 10.6, 1); r.put('lute', 12.2, 10.6, 1); r.put('sacks_flour', 16.4, 9.8, 1, search('bandit', 'Turnips, taken in lieu.')); r.spot('idle', 8, 9.6, 1); r.spot('idle', 11.4, 9.4, 1); };

// ================================================================== everyone else
const STORY = [ // small things that say who lives in a house nobody wrote a line about. (r, x, y) on open floor or a table
  (r, t) => r.on('mugs', t, 0, 2, ex('Two cups. One of them has been turned upside down.')), (r, t) => r.on('things', t, 0, 5, ex('A house key, tagged "for those below". Somebody has not got round to burying it.')), (r, t) => r.on('things', t, -2, 3, ex('A letter, opened, read, and put back in the envelope very carefully.')), (r, t) => r.on('food_plate', t, 0, 1, ex('A supper with a bowl turned over it to keep it warm. It is not warm.')), (r, t) => r.on('things', t, 0, 2, ex('A family register. The addresses are all the same house, each one a little lower.')), (r, t) => r.on('things', t, 0, 8, ex('Fresh flowers, in the good jug, for no reason that anyone will give.')), (r, t) => r.on('things', t, 0, 10, ex('Seven eggs and a note: "Owed to Ida: seven eggs."')),
];
const LIFE = [ // what somebody in the house does of an evening: a corner about three tiles wide, (x, y) at its middle front. All optional, so it gives way to the walking lanes
  (r, x, y) => { r.maybe(1, 'drying_rack', x, y, 1); r.maybe(1, 'bucket', x + 1.9, y, 3, 'Worms. Named.'); },
  (r, x, y) => { for (const d of [-1, 0, 1]) r.maybe(1, 'plant_pot', x + d, y - (d ? 0 : 0.5), r.rng.int(1, 5)); r.maybe(1, 'bucket', x + 1.9, y, 1); },
  (r, x, y) => { r.maybe(1, 'bookshelf', x - 0.5, y, r.rng.int(1, 4)); r.maybe(1, 'stool', x + 1.4, y - 0.2, 1); },
  (r, x, y) => { r.maybe(1, 'workbench', x, y, 1, craft('bench')); r.maybe(1, 'litter_floor', x + 0.4, y + 0.1, 5); },
  (r, x, y) => { r.maybe(1, 'lute', x - 0.8, y, 1); r.maybe(1, 'stool', x + 0.5, y - 0.1, 2); r.maybe(1, 'rug', x + 0.2, y + 0.1, 4); },
  (r, x, y) => { r.maybe(1, 'toybox', x - 0.4, y, r.rng.int(1, 2)); r.maybe(1, 'doll', x + 1.1, y - 0.1, r.rng.int(1, 3)); },
  (r, x, y) => { r.maybe(1, 'spinning_wheel', x - 0.4, y, 1, craft('loom')); r.maybe(1, 'stool', x + 1.4, y - 0.3, 1); },
  (r, x, y) => { r.maybe(1, 'drying_rack', x, y, 3, 'The week\'s washing. One very small sock, unclaimed.'); r.maybe(1, 'broom', x + 1.9, y, 1); },
  (r, x, y) => { r.maybe(1, 'barrel_in', x - 0.9, y, 1, search('cellar', 'Home brew. It is ticking.')); r.maybe(1, 'barrel_in', x + 0.2, y + 0.1, 2); r.maybe(1, 'crate_in', x + 1.5, y, 4); },
  (r, x, y) => { r.maybe(1, 'plumb_line', x - 0.8, y - 0.3, 1, 'A homemade plumb line, tied to a nail. Someone in this house has started checking.'); r.maybe(1, 'notched_post', x + 0.3, y, 1); },
];
const HOMES = ['A House in the Village', 'A Cottage', 'Somebody\'s House', 'A Lived-in House'];
K.home = (r, o) => {
  const w = Math.max(0, Math.min(3, o.wealth ?? 1)), style = o.style || 'timber', q = r.rng, face = w === 3 ? 'paperI' : { timber: q.chance(0.3) ? 'woodI' : 'plasterI', stone: 'stoneI', lime: 'limeI' }[style] || 'plasterI', C_ = ['chair_poor', 'chair', 'chair', 'chair_fine'][w], fl = [q.pick(['DIRT', 'DARKPLANK', 'FLAG']), 'PLANK', 'PLANK', q.pick(['PLANK', 'CHECK'])][w];
  r.title = q.pick(HOMES); r.amb = 'home'; r.loot = ['home_poor', 'home_common', 'home_common', 'home_fine'][w]; r.flippable = true; const cup = [3, 1, 4, 2][w], hv = { stone: 1, lime: 3 }[style] || 2, bedv = [3, 1, 5, 7][w], tv = [4, 1, 3, 2][w], win = [7, q.pick([1, 2, 3]), 1, 3][w], pot = () => q.int(1, 5);
  const lay = w === 0 ? 0 : w === 3 ? 2 : q.int(0, 2);
  if (lay === 0) { // one room
    r.plan(face, fl, `
##############
#............#
#............#
#............#
#............#
#............#
#............#
#............#
#............#
#............#
######+#######`);
    r.hearth(6.6, 0, hv, w === 0 && q.chance(0.5), { use: 'cook' }); if (w === 0) r.bed('bed_straw', 2.2, 0, q.int(1, 4)); else r.bed('bed_single', 2, 0, bedv + q.int(0, 1)); if (w) bedside(r, 3.5, 0, q.pick([1, 3])); r.hang('window_in', w ? 4.3 : 4.3, 0, win, {}); r.stand('cupboard', 9.4, 0, cup); r.hang('window_in', 11.4, 0, win, {}); r.stand('barrel_in', 12.4, 0, 4);
    const t = r.dine(8.8, 7.4, 'table_small', tv, q.pick(['lr', 'lrt', 'lb']), C_); if (w) r.put('rug', 8.8, 8.7, 4); q.pick(STORY)(r, t); r.sit(r.put('stool', 4.9, 5.7, 1), 3); q.pick(LIFE)(r, 2.6, 9.6); r.maybe(0.5, 'cat_sleeping', 8.7, 5.4, q.int(1, 4)); r.put('chest', 12.2, 9.6, w ? q.int(1, 5) : 3); r.maybe(0.6, 'woodstack_in', 9.4, 9.7, 2); r.maybe(0.5, 'boots_wet', 7.6, 9.6, q.int(1, 3)); r.maybe(0.3, 'cradle', 1.9, 7.4, q.int(1, 3)); if (w === 0) { r.maybe(0.8, 'bucket', 5.4, 7.6, 1, 'Under a drip.'); r.maybe(0.6, 'litter_floor', 4.2, 7.8, 1); r.hang('cobweb', 1.5, 0, 1); }
    if (q.chance(0.35)) r.loose(4.4, 8.6, r.loot); r.spot('work', 6.6, 5.5, 1); r.spot('idle', 6.4, 7.6, 0);
  } else if (lay === 1) { // two rooms side by side
    r.plan(face, fl, `
###################
#............#....#
#............#....#
#............#....#
#............#....#
#.................#
#.................#
#.................#
#.................#
#............#....#
#............#....#
#####+#############`);
    r.hearth(4.4, 0, hv, false, { use: 'cook' }); r.stand('dresser_plates', 7.6, 0, q.int(1, 4)); r.hang('window_in', 10, 0, win, {}); r.stand('barrel_in', 1.7, 0, 4); r.stand('cupboard', 11.9, 0, cup); r.sit(r.put('armchair', 2.4, 6.6, q.int(1, 4))); r.put('rug', 3.6, 8, 3); const t = r.dine(8.8, 8.2, 'table_round', q.pick([1, 3, 4]), q.pick(['lr', 'lrb']), C_); q.pick(STORY)(r, t); r.bed('bed_double', 15.4, 0, q.int(1, 6)); r.hang('window_in', 17, 0, win, {}); r.put('chest', 16.8, 10.7, q.int(1, 5)); r.maybe(0.6, 'wardrobe', 14.9, 10.8, q.int(1, 4)); r.maybe(0.6, 'plant_pot', 12, 10.6, pot()); r.maybe(0.5, 'woodstack_in', 9.6, 10.7, 1); r.maybe(0.5, 'boots_wet', 6.9, 10.4, q.int(1, 3)); q.pick(LIFE)(r, 2.6, 10.6); r.maybe(0.4, 'cat_sleeping', 6, 5.6, q.int(1, 4)); r.maybe(0.4, 'dog_basket', 11.4, 5.6, 1); if (q.chance(0.35)) r.loose(9, 10.4, r.loot); r.spot('work', 4.4, 5.5, 1); r.spot('idle', 6.4, 7.6, 0); r.spot('idle', 14.6, 7.6, 1);
  } else { // kitchen, parlour, bedroom
    r.plan(face, fl, `
#####################
#..........#........#
#..........#........#
#..........#........#
#..........#........#
#..........#........#
#...................#
#...................#
#...................#
#...................#
#..........#........#
#..........#........#
#..........#........#
######+##############`);
    r.hearth(3.6, 0, hv, false, { use: 'cook' }); r.stand('dresser_plates', 6.6, 0, q.int(1, 4)); r.stand('cupboard', 9.9, 0, cup); const t = r.dine(5, 8.6, 'table_long', w === 3 ? 2 : q.pick([1, 3]), q.pick(['tTbB', 'tTbBlr']), C_); r.on('candlestick', t, 0, 1); r.put('rug', 5, 10, w === 3 ? 1 : 5); r.put('barrel_in', 10.2, 5.8, 4); q.pick(LIFE)(r, 2.6, 12.6); r.maybe(0.6, 'boots_wet', 8.2, 12.5, q.int(1, 3)); r.maybe(0.6, 'plant_pot', 9.8, 12.6, pot());
    r.bed('bed_double', 18.6, 0, q.int(1, 6)); bedside(r, 16.8, 0, w === 3 ? 2 : 1); r.hang('window_in', 15.2, 0, win, {}); r.stand('wardrobe', 13.2, 0, q.int(1, 4)); if (w === 3) { r.put('clock', 12.7, 12.7, 1); r.put(q.pick(['harmonium', 'bookshelf', 'bookshelf']), 15, 12.7, 1); } else r.put(q.pick(['spinning_wheel', 'loom', 'toybox']), 15, 12.6, 1); const s2 = r.put('side_table', 16.6, 8.7, 1); q.pick(STORY)(r, s2); r.sit(r.put('armchair', 15, 8.8, q.int(1, 4))); r.sit(r.put('armchair', 18.2, 8.8, q.int(1, 4))); r.put('rug', 16.6, 10.4, q.pick([2, 3])); r.put('chest', 18.8, 12.7, q.int(1, 5)); r.maybe(0.5, 'cat_sleeping', 7, 5.8, q.int(1, 4)); if (q.chance(0.35)) r.loose(6.8, 11.6, r.loot); r.spot('work', 3.6, 5.6, 1); r.spot('idle', 9.4, 8.4, 0); r.spot('idle', 14, 7.4, 0); } };

K.workshop = (r, o) => {
  const q = r.rng, trade = q.pick(['wood', 'cloth', 'clay', 'metal']); r.title = { wood: 'A Cooper\'s Shop', cloth: 'A Weaver\'s Shop', clay: 'A Potter\'s Shop', metal: 'A Tinker\'s Shop' }[trade]; r.amb = 'workshop'; r.loot = 'tools'; r.flippable = true;
  r.plan({ stone: 'stoneI', lime: 'limeI' }[o.style] || 'woodI', trade === 'clay' ? 'FLAG' : 'PLANK', `
#################
#...............#
#...............#
#...............#
#...............#
#...............#
#...............#
#...............#
#...............#
#...............#
#######+#########`);
  r.hang('tool_rack', 3.4, 0, q.int(1, 3)); r.stand('stove', 14.8, 0, 1); r.put('workbench', 3.6, 6.2, { wood: 1, cloth: 4, clay: 3, metal: 2 }[trade]); r.spot('work', 3.6, 7, 1); r.put('shop_counter', 11.8, 7.8, 3, { use: 'shop', data: { id: 'workshop_' + trade } }); r.spot('work', 11.8, 6.4, 0); if (trade !== 'metal') r.chair(5.6, 6.6, 2, 'stool'); r.maybe(0.6, 'cat_sleeping', 6.6, 8.2, q.int(1, 4)); r.maybe(0.5, 'plant_pot', 15, 9.6, q.int(1, 5)); r.put('chest', 1.9, 9.6, q.int(1, 3)); r.put('broom', 9.4, 9.5, 1); r.hang('notice_board', 7.4, 0, 2, {}); r.put('crate_in', 12.6, 9.6, 1); r.put('barrel_in', 13.9, 9.7, 3);
  if (trade === 'wood') { for (const [x, v] of [[9.4, 1], [10.5, 2]]) r.stand('barrel_in', x, 0, v); r.stand('woodstack_in', 12.6, 0, 2); r.put('barrel_in', 7.7, 6.4, 3, 'A barrel with no ends yet. The cooper is very patient about people asking.'); r.put('litter_floor', 7.4, 7.3, 5); r.put('litter_floor', 4.4, 8, 5); r.put('barrel_in', 4, 9.6, 2); } else if (trade === 'cloth') { r.stand('loom', 10.3, 0, q.int(1, 2)); r.spot('work', 10.3, 5.6, 1); r.stand('shop_shelf', 13, 0, 2, search('cloth')); r.put('spinning_wheel', 4.4, 9.6, 1, craft('loom')); r.put('rug', 7.6, 7.6, q.int(1, 5)); } else if (trade === 'clay') { r.stand('oven_bread', 10.6, 0, 2, 'A kiln. The bricks are signed on the inside.'); for (const [x, y, v] of [[13.2, 4.2, 1], [7.6, 6.2, 4], [3.6, 9.6, 5], [4.6, 9.6, 1], [5.6, 9.7, 4]]) r.put('urn', x, y, v); r.put('litter_floor', 5.4, 8, 9); } else { r.stand('quench_tub', 10, 0, 1); r.stand('shop_shelf', 12.6, 0, 3, search('tools')); r.put('kettle', 9, 8.8, 1, 'Eleven kettles have been mended here. This is not one of them.'); r.put('anvil', 6.6, 6.2, 1); r.put('crate_in', 4, 9.6, 3); r.put('litter_floor', 6, 7.6, 7); }
  r.spot('idle', 7.6, 8.8, 1); };
