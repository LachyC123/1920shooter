import { hash2, hash2f, Rng } from '../core/rng.js';
import { CH, F, G } from '../art/ground.js';
import { REGIONS } from './regions.js';
import { linkAt } from './links.js';
// Wild points of interest: small authored compositions, chosen by what the land there is like.
// p(name, dx, dy, opts) places at tile offsets from the site; anything that would land in water or rock is skipped.
const X = (t) => ({ use: 'examine', data: { t } }), S = (loot) => ({ use: 'search', data: { loot } }), C = (loot) => ({ use: 'chest', data: { loot } });
const ring = (p, r, s, n, rad, o = {}) => { for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + (o.a || 0); p(s, Math.cos(a) * rad, Math.sin(a) * rad * 0.72, { v: i, ...o.e }); } };
export const SITES = {
  camp: { w: 5, f(p, r) { p('campfire_cold', 0, 0, { use: 'light' }); p('tent', -2.6, -0.6, S('camp')); p('bedroll', 1.8, 0.6); p('log', 0.3, 1.9, { use: 'sit' }); p('crate', 2.8, -0.9, S('camp')); p(r.pick(['footprints', 'bones', 'pot']), -0.8, 1.2); } },
  cold_tea: { w: 2, f(p, r) { p('table_out', 0, 0, X('Two cups. One is empty. The other has been full for years.')); p('grave', 3, -1.2, { v: 2, use: 'read', data: { grave: 1 } }); p('foxglove', 2.4, -0.6); p('foxglove', 3.6, -0.7); } },
  cart: { w: 3, f(p, r) { p('cart_broken', 0, 0, X('The axle was sawn, neatly, from the inside.')); p('crate', 1.9, 0.7, S('crate')); p('sack', -1.6, 0.9, S('sack')); p('barrel', 2.6, -0.2, S('barrel')); p('wheel_loose', -2.4, -0.3); p('footprints', 0.6, 1.8); } },
  shrine: { w: 3, f(p, r) { p('shrine_road', 0, 0, { use: 'bell' }); p('offering_bowl', 0.9, 0.5, S('offering')); p('candle_cluster', -0.9, 0.4, { use: 'light' }); ring(p, r, 'daisy', 7, 2.2); } },
  stones: { w: 2.4, f(p, r) { ring(p, r, 'standing_stone', 7, 4, { e: { use: 'examine' } }); p('mushroom_ring', 0, 0.2); if (r.chance(0.5)) p('chest_old', 0, 0, C('chest_wick')); } },
  chimney: { w: 3.4, f(p, r) { p('chimney_ground', 0, 0, { use: 'chimney' }); if (r.chance(0.5)) p('chimney_ground', 4.2, 1.1, { use: 'chimney' }); p('rubble', 1.6, 0.9); p('pot', -1.4, 0.7, S('pot')); } },
  sunkhouse: { w: 2, f(p, r) { p('hatch', 0, 0.6, { use: 'examine', data: { t: 'An attic window, level with the grass. Someone has cleaned it.' } }); p('chimney_ground', 1.9, -0.7, { use: 'chimney' }); p('rubble', -1.8, 0.2); p('planter', -1, 1.4); p('planter', 0.9, 1.5); } },
  graves: { w: 2, f(p, r) { for (let i = 0; i < 9; i++) if (r.chance(0.8)) p(i === 4 ? 'grave_fresh' : 'grave', (i % 3) * 1.7 - 1.7, Math.floor(i / 3) * 1.7 - 1.4, { v: i + 1, use: 'read', data: { grave: 1 } }); p('statue_wick', 0, -3, { use: 'examine' }); p('drystone_h', -2.6, 2.6); p('drystone_h', -1.6, 2.6); p('drystone_h', 1.7, 2.6); } },
  ruin: { w: 4, f(p, r) { p('arch_ruin', 0, -0.6); p('pillar_broken', -3, 0.8); p('pillar_broken', 3.1, 1.1, { v: 1 }); p('rubble_big', 2, -1.4); p('rubble', -1.8, 1.6); p('statue_broken', -3.6, -1.2, { use: 'examine' }); if (r.chance(0.6)) p('chest_old', 0.4, -1.8, C('chest_wick')); p('moss_patch', 0.8, 0.8); } },
  reaching: { w: 1.6, f(p, r) { p('skeleton_reach', 0, 0.3, { use: 'examine' }); p('chest_iron', 1.8, 0, { use: 'chest', data: { loot: 'chest_good' } }); p('bones', -1.6, 0.8); } },
  hollow: { w: 2.4, forest: 1, f(p, r) { p('tree_hollow', 0, 0, S('hollow_tree')); p('toadstool_cluster', 1.4, 0.5); p('moss_patch', -1.2, 0.7); p('nest', 2, -0.3, S('nest')); } },
  fallengiant: { w: 2, forest: 1, f(p, r) { p('log', 0, 0, { v: 1 }); p('log', 2.8, 0.3, { v: 2 }); p('roots_exposed', -2.6, -0.2); p('stump', -4, 0.3); p('mushroom_shelf', 1, 0.5); p('fern', -1, 1.2); } },
  logging: { w: 1.4, forest: 1, f(p, r) { for (let i = 0; i < 7; i++) p('stump', r.range(-5, 5), r.range(-3.4, 3.4), { v: i }); p('lumber', 0, 0); p('stump_axe', 2, 1); p('sawhorse', -2, 1.4); } },
  bees: { w: 1.2, f(p, r) { p('beehive', 0, 0, S('hive')); p('beehive', 1.4, 0.3, S('hive')); p('beehive', -1.3, 0.4, S('hive')); ring(p, r, 'lavender', 10, 3); } },
  garden: { w: 1.6, f(p, r) { p('chimney_ground', -2.4, -1.2, { use: 'chimney' }); for (let i = 0; i < 12; i++) p(['cabbage', 'sunflower', 'foxglove', 'beans_pole'][Math.floor(i / 4) % 4], (i % 4) * 1 - 0.6, Math.floor(i / 4) * 1 - 0.8, { v: i }); p('bucket', 3.4, 0.6, X('Full, and not with rain. Somebody watered this today.')); for (let i = 0; i < 5; i++) p('fence_h', i - 1, 2.4); } },
  xmarks: { w: 1.6, f(p, r) { p('digspot', 0, 0, { use: 'dig', data: { loot: r.pick(['dig_common', 'dig_common', 'dig_wick']) } }); p(r.pick(['rock_mid', 'standing_stone', 'tree_dead']), -1.6, -0.4); } },
  watch: { w: 1.4, f(p, r) { p('@watchtower', 0, 0, { kind: 'watchtower_in' }); p('rubble', 2.4, 0.6); p('campfire_cold', -2, 1.4, { use: 'light' }); } },
  well: { w: 2, f(p, r) { p('well_dry', 0, 0, S('well')); p('bucket', 1.2, 0.4); p('nettle', -1.3, 0.3); } },
  bandits: { w: 1.6, f(p, r, c) { p('campfire', 0, 0); p('tent_bandit', -3, -0.6, S('bandit')); p('tent_bandit', 2.8, -1, S('bandit')); p('chest_iron', 0.2, -2.2, C('chest_common')); p('barrel', 1.8, 1.2, S('barrel')); for (let i = 0; i < 3; i++) c.spawn('tollman', r.range(-3, 3), r.range(-1, 3)); } },
  den: { w: 1.6, f(p, r, c) { p('burrow', 0, 0, S('nest')); p('bones', 1.2, 0.6); p('bones', -1, 0.9, { v: 1 }); for (let i = 0; i < 3; i++) c.spawn('wolf', r.range(-2, 2), r.range(0, 2)); } },
  bellfall: { w: 0.8, f(p, r) { p('bell_fallen', 0, 0, { use: 'bell', data: { note: 45 } }); ring(p, r, 'bellflower', 9, 2.6); p('rubble', 2.2, 1); } },
  lamp: { w: 1.4, f(p, r) { p('lamppost', 0, 0, X('A street lamp, lit, with no street.')); p('bench', 1.6, 0.2, { use: 'sit' }); } },
  haystacks: { w: 1.2, f(p, r, c) { p('haystack', -1.6, 0); p('haystack', 1.8, 0.7, { v: 1 }); c.spawn('thatchback', 0.4, -1.6, { asleep: 1 }); } },
  pond_statues: { w: 1, f(p, r) { ring(p, r, 'statue_broken', 5, 3.4, { e: { use: 'examine' } }); p('birdbath', 0, 0, X('Coins at the bottom, all face down.')); } },
  bones: { w: 1, id: ['golden', 'salt_road', 'glass_steppe', 'ashen'], f(p, r) { p('desert_bones', 0, 0); p('desert_bones', 3, 0.5, { v: 1 }); p('desert_bones', -3, 0.4, { v: 2 }); p('chest_old', 0.6, 1.4, C('chest_good')); } },
  oasis: { w: 2, id: ['golden', 'salt_road'], f(p, r) { ring(p, r, 'date_palm', 6, 3.6); ring(p, r, 'reeds', 8, 1.8); p('pot', 1, 1, S('pot')); p('rowboat_wreck', 0, 0, X('There is no water for forty miles. The oars are wet.')); } },
  obelisk: { w: 1.6, id: ['golden', 'ashen', 'verdant'], f(p, r) { p('@obelisk', 0, 0); p('pillar_broken', -3, 1); p('pillar_broken', 3, 1.2, { v: 1 }); p('digspot', 0, 2.2, { use: 'dig', data: { loot: 'dig_carillon' } }); } },
  pyramid: { w: 1, id: ['golden'], f(p, r) { p('@pyramid_small', 0, 0); p('digspot', 5.4, 1.4, { use: 'dig', data: { loot: 'dig_carillon' } }); p('urn_out', -5, 1); } },
  wreck: { w: 1.4, id: ['shattered', 'silent', 'frozen', 'long_shallows', 'drowned'], f(p, r) { p('rowboat_wreck', 0, 0); p('barrel', 1.8, 0.3, S('barrel')); p('crate', -1.7, 0.6, S('ship')); p('anchor', 2.8, 1); p('chest_iron', -3, -0.4, C('chest_pirate')); } },
  igloo: { w: 1, id: ['frozen', 'chime_barrens'], f(p, r) { p('@igloo_lodge', 0, 0, { kind: 'hunter' }); p('fishrack', 3, 0.6); p('brazier', -2.8, 1); } },
  treeroost: { w: 1.4, id: ['evergreen', 'verdant'], f(p, r) { p('@treehouse', 0, 0, { kind: 'hunter' }); p('ladder', 1.4, 0.8); p('basket', -1.6, 0.8, S('basket')); } },
  mirelights: { w: 1.6, id: ['mire', 'drowned', 'inkwood'], f(p, r, c) { ring(p, r, 'mire_glowplant', 8, 2.8); p('grave', 0, 0, { v: 4, use: 'read', data: { grave: 1 } }); for (let i = 0; i < 2; i++) c.spawn('mirewisp', r.range(-3, 3), r.range(-2, 2)); } },
  gears: { w: 1.6, id: ['rustmoor', 'ashen'], f(p, r) { p('rust_gear', -2, 0); p('rust_gear', 2.4, 0.6, { v: 1 }); p('carillon_console', 0, 0.4, { use: 'examine', data: { t: 'Nine levers. Eight are rusted. One has been oiled.' } }); } },
  kingstatue: { w: 1.4, id: ['kings_waste', 'hollow_hills', 'imperial', 'cinder_downs'], f(p, r) { p('statue_wick', 0, 0, { use: 'examine' }); ring(p, r, 'candle_cluster', 5, 1.8, { e: { use: 'light' } }); p('banner_wick', -2.4, -0.6); p('banner_wick', 2.4, -0.6); } },
  door: { w: 0.7, f(p, r) { p('arch_ruin', 0, 0); p('lantern_ground', -1.4, 0.7); p('lantern_ground', 1.4, 0.7); p('stairs_down', 0, -0.4, { use: 'examine', data: { t: 'Four steps down, and then a very well-made wall.' } }); } },
};
const ENTRY = { cave_mouth: 'cave_mouth', well: 'well_dry', stairs: 'stairs_down', hatch: 'hatch' };
export function wildPoi(gen, ch, c) {
  const { cx, cy } = ch, R = c.C0, r = new Rng(hash2(cx, cy, gen.seed + 800)), town = gen.townsNear(cx, cy).some((t) => Math.abs(t.x - cx) <= 1 && Math.abs(t.y - cy) <= 1 && t.size > 0);
  const site = (tx, ty, S, name) => { const px = (c.X + tx) * 16, py = (c.Y + ty) * 16; const api = { spawn: (n, dx, dy, o) => ch.spawns.push({ c: n, x: px + dx * 16, y: py + dy * 16, ...o }) }; c.claim.push([px - 62, py - 60, px + 62, py + 46]);
    S.f((s, dx, dy, o = {}) => { const x = px + dx * 16, y = py + dy * 16; if (s[0] === '@') { ch.buildings.push({ id: `w${cx}_${cy}`, x: Math.round(x), y: Math.round(y), land: s.slice(1), kind: o.kind || null, door: null, seed: r.u32() }); return; } if (c.free(x, y)) c.put(s, x, y, { v: r.int(0, 15), ...o }); }, r, api);
    ch.pois.push({ id: `wild:${name}:${cx}:${cy}`, x: c.X + tx, y: c.Y + ty, r: 5, minor: 1, kind: name }); };
  const flat = (tx, ty) => { let n = 0; for (let a = -4; a <= 4; a += 2) for (let b = -3; b <= 2; b += 1) if (c.free((c.X + tx + a) * 16, (c.Y + ty + b) * 16) && c.at(c.f.R, tx + a, ty + b) > 0.4 && c.at(c.f.D, tx + a, ty + b) > 0.6) n++; return n / 30; };
  const L = linkAt(gen, 0, cx, cy); // a way down, at the same coordinates as the cave below it
  if (L) { const tx = L.x - c.X, ty = L.y - c.Y; if (c.free(L.x * 16, L.y * 16) && c.free(L.x * 16, L.y * 16 + 14)) { const s = ENTRY[L.kind]; c.put(s, L.x * 16, L.y * 16, { use: 'enter', data: { z: 1 } }); c.claim.push([L.x * 16 - 34, L.y * 16 - 50, L.x * 16 + 34, L.y * 16 + 30]); ch.links.push({ x: L.x, y: L.y, to: 1 }); } }
  if (town || r.f() > 0.36) return; let best = null, bs = 0; for (let i = 0; i < 9; i++) { const tx = r.range(6, 26), ty = r.range(7, 25), v = flat(tx, ty) + r.f() * 0.1; if (v > bs && !(L && Math.hypot(L.x - c.X - tx, L.y - c.Y - ty) < 8)) { bs = v; best = [tx, ty]; } } if (bs < 0.86) return;
  const fr = c.at(c.fo, best[0], best[1]), opts = Object.entries(SITES).filter(([k, s]) => (!s.id || s.id.includes(R.id)) && (!s.forest || fr > 0.3)).map(([k, s]) => [k, s.w * (s.id ? 2.4 : 1)]), k = r.weighted(opts); site(best[0], best[1], SITES[k], k);
}
