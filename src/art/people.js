import { Px, C, mix, shade, A_GLOW } from './px.js';
import { P, INK } from './palettes.js';
import { Rng } from '../core/rng.js';

// People are painted from a "look": body, skin, hair, layered clothing, hat, kit. Every pose is drawn,
// not transformed, so pixels stay on the grid. Frame box is 32x40 with the feet at (16, 36).
export const FW_ = 32, FH_ = 40, FAX = 16, FAY = 36;
export const POSES = ['idle0', 'idle1', 'walk0', 'walk1', 'walk2', 'walk3', 'walk4', 'walk5', 'act0', 'act1', 'act2', 'sit', 'hold0', 'hold1', 'work0', 'work1'];
export const POSE_I = Object.fromEntries(POSES.map((p, i) => [p, i]));

const HEAD = {
  down: ['..222222..', '.22333322.', '2233333221', '2223332221', '2222222221', '22e2222e21', '22e2222e21', '2k222222k1', '.12211221.', '..111111..'],
  right: ['..222222..', '.22333322.', '2223333332', '2222333332', '2222222222', '122222e222', '112222e2222', '112222222k', '.11222222.', '..111111..'],
  up: ['..222222..', '.22222222.', '2222222221', '2222222221', '2222222221', '2222222221', '2222222211', '1222222211', '.11222211.', '..111111..'],
};
// Hair overlays. digits index the hair ramp; '_' leaves what is beneath. Offsets are relative to the head box.
const HAIR = {
  short: { down: [-1, -1, ['..23333322..', '.2333333221.', '223332222211', '2232_2__2211', '22________11', '1__________1']], right: [-1, -1, ['..23333322..', '.2333333322.', '223333332222', '22332222___2', '12221_______', '112_________', '.12_________']], up: [-1, -1, ['..23333322..', '.2333333221.', '223333322211', '223332222211', '222322222211', '122222222111', '.1222222211.', '..11222111..']] },
  crop: { down: [0, 0, ['.1222221..', '1222222211', '12______11', '1________1']], right: [0, 0, ['.1222221..', '1222222221', '122222____', '1122______', '.1________']], up: [0, 0, ['.1222221..', '1222222211', '1222222211', '1222222211', '1122222211', '.112222111']] },
  bob: { down: [-1, -1, ['..23333322..', '.2333333221.', '223332222211', '223322222211', '223_____2211', '22________11', '22________11', '22________11', '12________11', '.1________1.']], right: [-1, -1, ['..23333322..', '.2333333322.', '223333332222', '223333222__2', '222332______', '22232_______', '22222_______', '12222_______', '11222_______', '.1111_______']], up: [-1, -1, ['..23333322..', '.2333333221.', '223333322211', '223332222211', '222322222211', '222222222111', '122222222111', '122222222111', '112222221111', '.1111111111.']] },
  long: { down: [-1, -1, ['..23333322..', '.2333333221.', '223332222211', '2233_2__2211', '223______211', '22________11', '22________11', '22________11', '22________11', '222______211', '122______211', '122______21.', '.12______1..']], right: [-2, -1, ['...23333322..', '..2333333322.', '.223333332222', '2223333222__2', '222233_______', '22223________', '22222________', '22222________', '12222________', '122221_______', '112221_______', '11221________', '.1111________', '..11_________']], up: [-1, -1, ['..23333322..', '.2333333221.', '223333322211', '223332222211', '222322222211', '222322222211', '222222222111', '122322222111', '122222222111', '122222221111', '112222221111', '.12222221111', '.1122221111.', '..11111111..']] },
  bun: { down: [-1, -4, ['....2332....', '...233221...', '...122211...', '..23333322..', '.2333333221.', '223332222211', '223______211', '22________11', '1__________1']], right: [-2, -3, ['..22.........', '.2332........', '.12223333322.', '..1233333332.', '..23333332222', '.222333222__2', '..1222_______', '...112_______', '....1________']], up: [-1, -4, ['....2332....', '...233221...', '...122211...', '..23333322..', '.2333333221.', '223333322211', '223332222211', '222322222211', '122222222111', '.1222222211.', '..11111111..']] },
  curly: { down: [-2, -2, ['...2332332....', '.23322332332..', '.332332233221.', '22332_22_33221', '2332______2211', '122________211', '233________321', '.22________21.', '..1________1..']], right: [-2, -2, ['...2332332....', '.23322332332..', '.3323322332332', '22332332_22_3.', '23323322______', '1223322_______', '2332232_______', '.223322_______', '..12211_______']], up: [-2, -2, ['...2332332....', '.23322332332..', '.332332233221.', '22332332233221', '23323322332211', '12233223322211', '23322332233211', '.2233223322111', '..12211221111.', '...11...11....']] },
  tail: { down: [-1, -1, ['..23333322..', '.2333333221.', '223332222211', '2232____2211', '22________11', '1__________1']], right: [-5, -1, ['.....23333322..', '....2333333322.', '...223333332222', '.2223332222___2', '2332122________', '2322.12________', '2221...........', '1221...........', '1221...........', '.121...........', '..1............']], up: [-1, -1, ['..23333322..', '.2333333221.', '223333322211', '223333222211', '222233322211', '122233222111', '.1223322111.', '...2332.....', '...2322.....', '...2221.....', '...1221.....', '....11......']] },
  fringe: { down: [0, 2, ['1________1', '22______22', '32______21', '22______21', '.1______1.']], right: [0, 2, ['12________', '2232______', '22322_____', '12221_____', '.121______']], up: [0, 2, ['1________1', '2222222221', '2232222221', '1222222211', '.11222211.']] },
  bald: { down: [0, 0, []], right: [0, 0, []], up: [0, 0, []] },
  plait: { down: [-1, -1, ['..23333322..', '.2333333221.', '223322332211', '223_____2211', '22________11', '12________11', '.1________1.', '.2________2.', '23________22', '12________11', '23________22', '12________11', '.1________1.']], right: [-1, -1, ['..23333322..', '.2333333322.', '223333332222', '223333222__2', '22233_______', '.1223_______', '..122_______', '..232_______', '..122_______', '..232_______', '..121_______', '...1________']], up: [-1, -1, ['..23333322..', '.2333333221.', '223332322211', '223322232211', '223222223211', '122222222111', '232222222221', '1222222222.1', '23........22', '12........11', '23........22', '.1........1.']] },
};
const BEARD = {
  full: { down: [0, 6, ['2________2', '2222222222', '2233223322', '.22222222.', '..222222..', '...1221...']], right: [0, 6, ['.2________', '.222222222', '..22333322', '..1222222.', '...12222..', '....112...']] },
  short: { down: [0, 7, ['1________1', '1222__2221', '.12222221.', '..111111..']], right: [0, 7, ['..1_______', '..12222222', '...222222.', '....1111..']] },
  tache: { down: [2, 7, ['222222', '2____2']], right: [6, 7, ['2222', '2...']] },
  long: { down: [0, 6, ['2________2', '2222222222', '2233223322', '2233333322', '.22333322.', '.12233221.', '..122221..', '...1221...', '....11....']], right: [0, 6, ['.2________', '.222222222', '..22333322', '..22333322', '..12233322', '...122332.', '....12221.', '.....111..']] },
};
// Hats: digits index the hat ramp, letters: b = band
const HAT = {
  straw: { down: [-4, -3, ['......2333332.....', '.....234444322....', '.....2bbbbbb21....', '..223333333333221.', '.23333333333333221', '..1112222222221111']], right: [-4, -3, ['......2333332.....', '.....234444322....', '.....2bbbbbb21....', '..223333333333221.', '.23333333333333221', '..1112222222221111']] },
  cap: { down: [-1, -2, ['...233332...', '..23333322..', '.2333332221.', '223333222211', '122222222211', '.1111111111.']], right: [-1, -2, ['...233332...', '..23333322..', '.2333333221.', '2233333222211..', '12222222222233.', '.1111111111111.']] },
  hood: { down: [-2, -2, ['....233322....', '..2333333221..', '.233332222211.', '.2332____2211.', '2332______2211', '232________211', '232________211', '232________211', '2332______2211', '.2332____2211.', '..2233332211..']], right: [-3, -2, ['....2333322....', '..23333333321..', '.2333333322221.', '.233333222____.', '2333332________', '233332_________', '233322_________', '233322_________', '.23322_________', '.223322________', '..22223332.....']], up: [-2, -2, ['....233322....', '..2333333221..', '.233333222211.', '.233332222211.', '23333322222211', '23333222222211', '23332222222211', '23332222222211', '22332222222111', '.223222222111.', '..2222222111..']] },
  felt: { down: [-3, -3, ['.....233322.....', '....23333221....', '....2bbbbb21....', '..2333333322211.', '.12222222222111.']], right: [-3, -3, ['.....233322.....', '....23333221....', '....2bbbbb21....', '..2333333322211.', '.12222222222111.']] },
  coif: { down: [-1, -1, ['..34444433..', '.3444444332.', '344433333322', '34________32', '34________32', '34________32', '3__________2', '.3________2.', '..33____22..']], right: [-1, -1, ['..34444433..', '.3444444433.', '34444444333.', '3444443_____', '344443______', '34443_______', '33443_______', '.3333_______', '..22322_____']], up: [-1, -1, ['..34444433..', '.3444444332.', '344444433322', '344443333322', '344433333322', '344333333322', '334333333222', '.3333333222.', '..22222222..']] },
  helm: { down: [-1, -3, ['.....33.....', '....3443....', '..34444433..', '.3445544332.', '344554433321', '344444333321', '222222222211', '4____33___21', '4____33___21', '3____32___21']], right: [-1, -3, ['.....33.....', '....3443....', '..34444433..', '.3445544332.', '344554433321', '344444333321', '222222222211', '44433_____2.', '34433_____2.', '.3332_______']], up: [-1, -3, ['.....33.....', '....3443....', '..34444433..', '.3445544332.', '344554433321', '344444333321', '222222222211', '344443333321', '344433333321', '.3333333221.']] },
  tricorn: { down: [-3, -3, ['................', '.....233322.....', '.b..23333221..b.', '.2bb2222222bb21.', '..2222222222221.', '...1111111111...']], right: [-3, -3, ['................', '.....2333322....', '.bb.233333221...', '.22b22222222bbb.', '..222222222222b.', '...11111111111..']] },
  crown: { down: [0, -2, ['4.4.44.4.4', '4444554443', '3322222223']], right: [0, -2, ['4.4.44.4.4', '4444554443', '3322222223']] },
  bandana: { down: [-1, -1, ['..23333322..', '.2333333221.', '223333322211', '122222222111']], right: [-3, -1, ['....23333322..', '...2333333321.', '..223333322221', '22122222222211', '.21...........', '2.1...........']] },
  cowl: { down: [-1, -1, ['..12222211..', '.1222222211.', '122222222211', '12________11', '12________11', '12________11', '12________11', '12________11', '122______211', '.1222222211.']], right: [-1, -1, ['..12222211..', '.1222222221.', '12222222222.', '122222______', '12222_______', '12222_______', '12222_______', '12222_______', '122222______', '.1222222....']], up: [-1, -1, ['..12222211..', '.1222222211.', '122222222211', '122222222211', '122222222211', '122222222211', '122222222211', '122222222211', '122222222211', '.1222222211.']] },
  post: { down: [-2, -3, ['....2333332...', '...23333332...', '..233333322...', '..2bbyybb21...', '.122222222211.', '..1111111111..']], right: [-2, -3, ['....2333332...', '...23333332...', '..233333322...', '..2bbbbyb21...', '.12222222222333', '..11111111111..']], up: [-2, -3, ['....2333332...', '...23333332...', '..233333322...', '..2bbbbbb21...', '..122222222...', '...11111111...']] },
};

function overlay(px, rows, x, y, rmp, o = {}) {
  rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) { const ch = r[i]; if (ch === '.' || ch === '_' || ch === ' ') continue; const c = ch >= '0' && ch <= '9' ? shade(rmp, +ch - (o.sub || 0)) : (o.key || {})[ch]; if (c) px.set(x + i, y + j, c); } });
}
// A limb: tapered 2-3px wide bar from (x0,y0) to (x1,y1)
function limb(px, x0, y0, x1, y1, w, R, base = 2) {
  const n = Math.max(1, Math.abs(y1 - y0), Math.abs(x1 - x0));
  for (let i = 0; i <= n; i++) { const x = Math.round(x0 + ((x1 - x0) * i) / n), y = Math.round(y0 + ((y1 - y0) * i) / n); for (let k = 0; k < w; k++) px.set(x + k, y, shade(R, k === 0 ? base + 1 : k === w - 1 && w > 1 ? base - 1 : base)); }
}

const D = { skin: 0, hair: 0, hairStyle: 'short', beard: null, top: P.madder, topStyle: 'tunic', trim: null, legs: P.umber, boots: P.bark, hat: null, hatR: P.thatch, band: P.madder, cloak: null, apron: null, belt: P.bark, bag: null, scarf: null, glasses: false, build: 0, child: false, old: false, pauldron: null, ghostly: false };

export function drawPerson(look, dir, pose) {
  const L = { ...D, ...look }, px = new Px(FW_, FH_), sk = P.skin[L.skin], hr = P.hair[L.hair], side = dir === 'right', up = dir === 'up';
  const cx = FAX, wide = L.build, child = L.child, legH = child ? 5 : 8, torsoH = child ? 6 : 9;
  let bob = 0, lA = 0, lB = 0, liftA = 0, liftB = 0, aA = 0, aB = 0, lean = 0, sit = false, act = -1, hold = -1, work = -1;
  if (pose === 'idle1') bob = 0.5;
  if (pose.startsWith('walk')) { const i = +pose[4], ph = [[3, -3, 0, 0, 0], [2, -2, 0, 2, 1], [-1, 1, 0, 2, 1], [-3, 3, 0, 0, 0], [-2, 2, 2, 0, 1], [1, -1, 2, 0, 1]][i]; lA = ph[0]; lB = ph[1]; liftA = ph[2]; liftB = ph[3]; bob = -ph[4]; aA = -ph[0]; aB = -ph[1]; }
  if (pose.startsWith('act')) { act = +pose[3]; lA = 2; lB = -2; lean = [-1, 1, 1][act]; }
  if (pose.startsWith('hold')) hold = +pose[4]; if (pose.startsWith('work')) work = +pose[4]; if (pose === 'sit') { sit = true; }
  const foot = FAY, by = Math.round(bob < 0 ? bob : 0), breathe = pose === 'idle1' ? 1 : 0;
  const hipY = foot - legH + by + (sit ? 3 : 0), torY = hipY - torsoH + breathe * 0, headY = torY - 9 + breathe, tw = (side ? 7 : 9) + wide * (side ? 1 : 2) - (child ? 2 : 0), tx = cx - (tw >> 1) + (side ? lean : 0) - (side ? 0 : 0);
  const skirt = L.topStyle === 'dress' || L.topStyle === 'robe', long = skirt || L.topStyle === 'coat';
  // ---- cloak behind
  if (L.cloak && !up) { const w = tw + 3; for (let j = 0; j < torsoH + legH - 3; j++) { const x0 = side ? tx - 2 - (j > 6 ? 1 : 0) + Math.round(aA * 0.2 * (j / 10)) : cx - (w >> 1) - (j > 5 ? 1 : 0), ww = side ? 5 : w + (j > 5 ? 2 : 0); for (let i = 0; i < ww; i++) px.set(x0 + i, torY + 1 + j, shade(L.cloak, i === 0 ? 2 : i > ww - 3 ? 0 : 1)); } }
  if (L.bag && side) { px.rect(tx - 3, torY + 4, 4, 6, shade(L.bag, 2)); px.rect(tx - 3, torY + 4, 4, 1, shade(L.bag, 4)); px.rect(tx - 3, torY + 9, 4, 1, shade(L.bag, 1)); }
  // ---- legs
  const lr = L.legs, bt = L.boots;
  if (sit) { if (side) { px.rect(cx - 1, hipY, 6, 3, shade(lr, 2)); px.rect(cx - 1, hipY, 6, 1, shade(lr, 3)); px.rect(cx + 3, hipY + 2, 2, 3, shade(lr, 1)); px.rect(cx + 3, hipY + 4, 4, 1, shade(bt, 2)); } else if (!up) { for (const s of [-4, 1]) { px.rect(cx + s, hipY, 3, 4, shade(lr, 3)); px.rect(cx + s, hipY + 3, 3, 2, shade(bt, 2)); } } }
  else if (side) { for (const [o, lf, b] of [[lB, liftB, 1], [lA, liftA, 2]]) { limb(px, cx - 1, hipY, cx - 1 + Math.round(o * 0.9), foot - 3 - lf, 3, lr, b); const fx = cx - 1 + o; px.rect(fx, foot - 3 - lf, 3, 2, shade(bt, b)); px.rect(fx, foot - 1 - lf, 4, 1, shade(bt, b - 1)); px.set(fx, foot - 3 - lf, shade(bt, b + 1)); } }
  else { const g = child ? 0 : 0; for (const [s, lf, o] of [[-4 + g, liftA, lA], [1 - g, liftB, lB]]) { const yy = foot - lf - (up ? 0 : 0); px.rect(cx + s, hipY, 3, legH - 3 - lf, shade(lr, 2)); px.rect(cx + s, hipY, 1, legH - 3 - lf, shade(lr, 3)); px.rect(cx + s + 2, hipY, 1, legH - 3 - lf, shade(lr, 1)); px.rect(cx + s, yy - 3, 3, 3, shade(bt, 2)); px.rect(cx + s, yy - 3, 1, 2, shade(bt, 3)); px.rect(cx + s, yy - 1, 3, 1, shade(bt, 1)); if (o > 0 && !up) px.rect(cx + s, yy, 3, 1, shade(bt, 1)); } }
  // ---- arm behind (side view)
  const slv = L.sleeve || L.top, armY = torY + 2, armL = child ? 4 : 6;
  const hand = (x, y) => { px.rect(x, y, 2, 2, sk[2]); px.set(x + 1, y + 1, sk[1]); };
  if (side && act < 0 && hold < 0 && work < 0) { const s = Math.round(aB * 0.8); limb(px, cx - 0, armY, cx + s, armY + armL - 1, 2, slv, 1); hand(cx + s, armY + armL - 1); }
  // ---- torso
  const T = L.top, skirtH = L.topStyle === 'robe' ? legH - 1 : L.topStyle === 'dress' ? legH - 2 : L.topStyle === 'coat' ? 5 : 2;
  for (let j = 0; j < torsoH; j++) { const inset = j === 0 ? 1 : 0; for (let i = inset; i < tw - inset; i++) { const u = i / (tw - 1); let v = 3 - u * 2.4 + (j < 2 ? 0.6 : 0) - (j > torsoH - 3 ? 0.4 : 0); if (!side && !up && i === (tw >> 1) && j > 1 && L.topStyle !== 'robe') v -= 0.8; px.set(tx + i, torY + j, shade(T, Math.round(v) + (T.length > 6 ? 1 : 0))); } }
  if (!sit) for (let j = 0; j < skirtH; j++) { const fl = skirt ? Math.floor(j * 0.45) : L.topStyle === 'coat' ? (j >> 1) : 0, sw = side ? Math.round(lA * 0.2 * (j / skirtH)) : 0; for (let i = -fl; i < tw + fl; i++) { if (L.topStyle === 'coat' && !up && !side && Math.abs(i - (tw >> 1)) < 1 + (j >> 1)) continue; const u = (i + fl) / (tw + 2 * fl); let v = 2.8 - u * 2.3 - ((i + 20) % 3 === 0 && skirt ? 0.8 : 0) - (j === skirtH - 1 ? 0.6 : 0); px.set(tx + i + sw, hipY + j, shade(T, Math.round(v) + (T.length > 6 ? 1 : 0))); } }
  else if (skirt) px.rect(tx - 1, hipY, tw + 2, 4, shade(T, 2));
  if (L.trim) { if (!side && !up) { px.rect(cx - 1, torY + 1, 1, torsoH - 2, shade(L.trim, 3)); } px.rect(tx - (skirt ? Math.floor((skirtH - 1) * 0.45) : 0), hipY + skirtH - 1, tw + (skirt ? 2 * Math.floor((skirtH - 1) * 0.45) : 0), 1, shade(L.trim, 3)); }
  if (L.belt) { px.rect(tx, hipY - 1, tw, 1, shade(L.belt, 2)); if (!up) px.set(side ? tx + tw - 2 : cx - 1, hipY - 1, P.gold2[3]); }
  if (L.apron && !up) { const ax = side ? tx + 3 : tx + 1, aw = side ? tw - 3 : tw - 2; for (let j = 2; j < torsoH + Math.max(3, skirtH - 1); j++) for (let i = 0; i < aw; i++) px.set(ax + i, torY + j, shade(L.apron, 4 - (i > aw - 3 ? 1 : 0) - (j === torsoH - 1 ? 1 : 0))); }
  if (L.topStyle === 'mail') for (let j = 1; j < torsoH + 1; j++) for (let i = 0; i < tw; i++) if ((i + j) % 2 === 0) px.on(tx + i, torY + j, shade(P.iron, 4 - (i > tw * 0.6 ? 2 : 0)));
  if (L.topStyle === 'plate') { for (let j = 0; j < torsoH - 1; j++) for (let i = 0; i < tw; i++) px.set(tx + i, torY + j, shade(P.iron, 5 - Math.round((i / tw) * 3) - (j === 5 ? 1 : 0))); px.rect(tx, torY + 4, tw, 1, shade(P.iron, 2)); }
  if (L.scarf) { px.rect(tx + (side ? 1 : 1), torY - 1, tw - 2, 2, shade(L.scarf, 3)); px.rect(tx + 1, torY, tw - 2, 1, shade(L.scarf, 2)); if (!up) px.rect(side ? tx + 1 : cx + 1, torY + 1, 2, 4, shade(L.scarf, 2)); }
  if (L.bag && !side) { px.line(tx + 1, torY + 1, tx + tw - 1, hipY - 1, shade(L.bag, 1)); if (!up) { px.rect(tx + tw - 3, hipY - 2, 5, 5, shade(L.bag, 3)); px.rect(tx + tw - 3, hipY - 2, 5, 1, shade(L.bag, 4)); px.rect(tx + tw - 3, hipY, 5, 1, shade(L.bag, 1)); px.set(tx + tw - 1, hipY, P.gold2[4]); } else { px.rect(tx - 2, hipY - 2, 5, 5, shade(L.bag, 2)); px.rect(tx - 2, hipY - 2, 5, 1, shade(L.bag, 4)); } }
  if (L.bag && side) { px.line(tx + 1, torY + 1, tx, torY + 5, shade(L.bag, 1)); }
  if (L.pauldron) { for (const s of side ? [1] : [-1, tw - 2]) { px.rect(tx + s, torY, 3, 3, shade(L.pauldron, 3)); px.rect(tx + s, torY, 2, 1, shade(L.pauldron, 5)); } }
  if (L.cloak && up) { for (let j = 0; j < torsoH + legH - 3; j++) { const e = j > 5 ? 1 : 0; for (let i = -1 - e; i < tw + 1 + e; i++) px.set(tx + i, torY + j, shade(L.cloak, (i < 1 ? 3 : i > tw - 2 ? 1 : 2) - ((i + 9) % 4 === 0 && j > 4 ? 1 : 0))); } }
  else if (L.cloak && !side) { px.rect(tx - 1, torY, 2, 7, shade(L.cloak, 3)); px.rect(tx + tw - 1, torY, 2, 7, shade(L.cloak, 1)); px.rect(tx, torY - 1, tw, 2, shade(L.cloak, 2)); px.set(cx - 1, torY, P.gold2[4]); } else if (L.cloak) px.rect(tx, torY - 1, tw - 1, 3, shade(L.cloak, 2));
  // ---- head
  const hx = side ? cx - 5 + lean : cx - 5, H = HEAD[dir];
  const key = { e: C('#1f1826'), k: mix(sk[2], P.madder[4], 0.3) }; if (L.old) key.k = sk[1];
  if (L.ghostly) key.e = C('#bfeee0', A_GLOW);
  overlay(px, H, hx, headY, sk, { key });
  if (side) px.set(hx + 10, headY + 6, sk[2]);
  if (!up && L.brow !== false) { const bc = shade(hr, 1); if (side) px.rect(hx + 6, headY + 4, 2, 1, bc); else { px.rect(hx + 2, headY + 4, 1, 1, bc); px.rect(hx + 7, headY + 4, 1, 1, bc); } }
  if (L.glasses && !up) { if (side) { px.frame(hx + 5, headY + 4, 4, 4, P.iron[2]); px.set(hx + 7, headY + 5, P.ice[5]); } else { for (const s of [1, 6]) px.frame(hx + s, headY + 4, 3, 4, P.iron[3]); px.rect(hx + 4, headY + 5, 2, 1, P.iron[3]); } }
  if (L.beard && !up) { const b = BEARD[L.beard][dir]; overlay(px, b[2], hx + b[0], headY + b[1], hr); }
  const hs = HAIR[L.hairStyle] || HAIR.short, hd = hs[dir]; overlay(px, hd[2], hx + hd[0], headY + hd[1], hr);
  if (L.hat) { const h = HAT[L.hat], q = h[dir] || h.down; overlay(px, q[2], hx + q[0], headY + q[1], L.hatR, { sub: L.hatR.length > 5 ? 0 : 1, key: { b: shade(L.band, 3), y: P.gold2[4] } }); }
  // ---- near arms
  if (act >= 0 || hold >= 0 || work >= 0) {
    if (side) { const p = act >= 0 ? [[-4, -5], [5, 0], [5, 5]][act] : hold >= 0 ? [6, hold ? 1 : 2] : [[4, -4], [6, 3]][work]; limb(px, cx + lean - 1, armY + 1, cx + lean + p[0], armY + 2 + p[1], 2, slv, 2); hand(cx + lean + p[0], armY + 2 + p[1]); }
    else { const y = act >= 0 ? [-4, 3, 5][act] : hold >= 0 ? 4 - hold : [-3, 4][work], f = up ? -1 : 1; limb(px, tx - 1, armY, tx - 1 + (act >= 0 ? act * 2 : 1), armY + 3 + (up ? -2 : y * 0.5), 2, slv, 2); limb(px, tx + tw - 1, armY, tx + tw - 1 - (act === 2 ? 5 : 1), armY + 3 + y * 0.5 * f, 2, slv, 1); if (!up) { hand(tx + (act >= 0 ? act * 2 : 1), armY + 4 + Math.round(y * 0.5)); hand(tx + tw - 2 - (act === 2 ? 5 : 1), armY + 4 + Math.round(y * 0.5)); } }
  } else if (side) { const s = Math.round(aA * 0.8); limb(px, cx - 2, armY, cx - 2 + s, armY + armL - 1, 3, slv, 2); hand(cx - 2 + s, armY + armL - 1); }
  else { const o = up ? -1 : 1, f = sit ? -1 : 0; limb(px, tx - 2, armY, tx - 2, armY + armL - 1 + Math.sign(aA) * o * (aA ? 1 : 0) + f, 2, slv, 2); hand(tx - 2, armY + armL - 1 + Math.sign(aA) * o + f); limb(px, tx + tw, armY, tx + tw, armY + armL - 1 + Math.sign(aB) * o + f, 2, slv, 1); hand(tx + tw, armY + armL - 1 + Math.sign(aB) * o + f); }
  if (L.ghostly) px.each((x, y, c) => mix(c, P.teal[4], 0.45));
  px.outline(INK, 0.86);
  return px;
}
export function drawSleeping(look) { // on the back, blanket supplied by the bed
  const L = { ...D, ...look }, px = new Px(FW_, FH_), sk = P.skin[L.skin], hr = P.hair[L.hair], hx = 11, hy = 14;
  overlay(px, HEAD.down.map((r) => r.replace(/e/g, '2')), hx, hy, sk, { key: { k: sk[1] } }); px.rect(hx + 2, hy + 6, 2, 1, sk[0]); px.rect(hx + 6, hy + 6, 2, 1, sk[0]);
  const hd = (HAIR[L.hairStyle] || HAIR.short).down; overlay(px, hd[2], hx + hd[0], hy + hd[1], hr); if (L.beard) { const b = BEARD[L.beard].down; overlay(px, b[2], hx + b[0], hy + b[1], hr); }
  px.outline(INK, 0.8); return px;
}
// Full sheet for one look: [dir][pose] -> Px, with left produced by flipping right at draw time.
export function personSheet(look) {
  const s = { down: [], up: [], right: [], sleep: drawSleeping(look) };
  for (const d of ['down', 'up', 'right']) for (const p of POSES) s[d].push(drawPerson(look, d, p));
  return s;
}

const CLOTH = [P.madder, P.woad, P.weld, P.mossc, P.plum, P.undyed, P.umber, P.teal, P.rust, P.char];
// Region flavours nudge what strangers wear.
const WEAR = { amberlow: [P.weld, P.mossc, P.undyed, P.umber, P.madder, P.woad], desert: [P.undyed, P.weld, P.teal, P.madder, P.limewash], snow: [P.umber, P.woad, P.char, P.undyed, P.madder], imperial: [P.plum, P.woad, P.madder, P.char, P.teal], sea: [P.woad, P.undyed, P.madder, P.teal], nether: [P.plum, P.char, P.teal, P.undyed, P.umber], jungle: [P.teal, P.mossc, P.rust, P.weld] };
export function randomLook(seed, o = {}) {
  const r = new Rng(seed), child = o.child ?? false, old = o.old ?? r.chance(0.16), W = WEAR[o.wear] || WEAR.amberlow, dressy = r.chance(0.48);
  const L = { skin: o.skin ?? r.int(0, 4), hair: old ? 4 : r.int(0, 3), old, child, build: child ? 0 : r.weighted([[0, 6], [1, 2.4]]), top: r.pick(W), legs: r.pick([P.umber, P.char, P.bark, P.undyed]), boots: r.pick([P.bark, P.umber, P.char]), topStyle: dressy ? r.pick(['dress', 'dress', 'robe', 'tunic']) : r.pick(['tunic', 'tunic', 'coat']), hairStyle: dressy ? r.pick(['long', 'bun', 'bob', 'plait', 'tail', 'curly']) : r.pick(['short', 'crop', 'short', 'curly', 'tail', 'bob', old ? 'fringe' : 'short']) };
  if (!dressy && !child && r.chance(old ? 0.7 : 0.36)) L.beard = r.pick(['full', 'short', 'tache', old ? 'long' : 'short']);
  if (r.chance(0.3)) L.trim = r.pick(CLOTH); if (r.chance(0.16)) L.scarf = r.pick(CLOTH); if (r.chance(0.12)) L.cloak = r.pick(CLOTH); if (old && r.chance(0.3)) L.glasses = true;
  const job = o.job;
  if (job === 'farmer' && r.chance(0.7)) { L.hat = 'straw'; L.hatR = P.thatch; L.band = r.pick(CLOTH); } if (job === 'guard') Object.assign(L, { topStyle: 'mail', hat: 'helm', hatR: P.iron, top: o.livery || P.woad, legs: P.char, build: 1 }); if (job === 'smith' || job === 'cook') L.apron = job === 'cook' ? P.limewash : P.umber;
  if (job === 'monk') Object.assign(L, { topStyle: 'robe', top: P.umber, hat: r.chance(0.5) ? 'cowl' : null, hatR: P.umber, hairStyle: 'fringe', belt: P.undyed }); if (job === 'noble') Object.assign(L, { topStyle: dressy ? 'dress' : 'coat', trim: P.gold2, hat: r.chance(0.4) ? 'felt' : null, hatR: P.plum }); if (job === 'bandit') Object.assign(L, { hat: r.pick(['hood', 'bandana', null]), hatR: r.pick([P.char, P.madder]), topStyle: 'tunic', top: r.pick([P.char, P.umber, P.rust]) });
  if (job === 'sailor') Object.assign(L, { hat: r.pick(['bandana', 'tricorn', null]), hatR: r.pick([P.madder, P.char, P.woad]) }); if (job === 'miner') Object.assign(L, { hat: 'cap', hatR: P.rust }); if (job === 'nomad') Object.assign(L, { hat: 'hood', hatR: L.top, topStyle: 'robe' }); if (job === 'northerner') Object.assign(L, { hat: 'hood', hatR: P.umber, topStyle: 'coat', scarf: r.pick(CLOTH) }); if (job === 'hunter') Object.assign(L, { cloak: P.mossc, hat: r.chance(0.5) ? 'hood' : 'felt', hatR: P.mossc });
  if (!L.hat && dressy && !child && r.chance(0.25)) { L.hat = 'coif'; L.hatR = P.limewash; }
  if (o.under) { L.skin = r.pick([0, 4]); }
  return { ...L, ...o.look };
}
