import { newFields, paintChunk, ti, CC, CPX } from '../art/ground.js';
import { makeInterior } from '../world/interiors.js';
import { PORTALS, OX, OY } from '../world/amberlow.js';
import { day, hour } from './state.js';
import { linkAt } from '../world/links.js';
import { smooth } from '../core/noise.js';
// Going through things: buildings, rooms, stairs between layers, and sleep.
const NIGHT_OPEN = new Set(['tavern', 'postoffice', 'church', 'nether_inn', 'castle_hall', 'ship_in', 'mine_office', 'watchtower_in', 'windmill_in', 'tavern_cellar', 'nether_bellhouse', 'priory_cell', 'crypt', 'barn', 'bandit_tent']);
export class Doors {
  constructor(g) { this.g = g; }
  build(kind, b) { // make an interior and paint it as a pseudo-chunk
    const g = this.g, r = makeInterior(kind, b.seed || 1, { wealth: b.wealth || 0, style: b.style || (b.b && b.b.style), owner: b.owner || undefined, title: b.title || undefined }), f = newFields(); f.wall.fill(r.wall[0]); for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) { f.wall[ti(x, y)] = r.wall[y * r.w + x]; f.floor[ti(x, y)] = r.floor[y * r.w + x]; }
    const p = paintChunk(f, 0, 0, 5), c = { ...r, room: b.id + '/' + kind, bid: b.id, kind, b, cx: 0, cy: 0, z: g.s.p.z, rgba: p.rgba, flags: p.flags, lvl: new Uint8Array(CC * CC), objs: r.objs, buildings: [], spawns: [], water: 0, canopy: 0, dark: r.dark, title: b.title && kind === (b.kind || kind) ? b.title : r.title };
    for (const d of r.doors) if (d.dir === 0) for (let j = 0; j < 4; j++) for (let i = 0; i < 2; i++) c.flags[(d.y * 2 + j) * CC + d.x * 2 + i] &= ~1; // the way out can be walked into
    g.world.prepare(c); c.tex = g.R.groundTex(c.rgba, CPX); c.id = -1; return c;
  }
  info(o) { const g = this.g; return g.people.building(o.id) || (g.people.place(o, g.s.p.z), g.people.building(o.id)); }
  async enter(o, at) { // o: building object in a chunk
    const g = this.g, b = this.info(o); if (!o.kind) { if (o.use) return; g.toast('Bricked up from the inside, and neatly.', { kind: 'note' }); return; } const h = hour(g.s), late = h > 22.4 || h < 5.4; if (late && !NIGHT_OPEN.has(o.kind) && g.s.p.z === 0 && !o.abandoned && !(o.spec && o.spec.boarded)) { g.sfx('hit_wood', g.player, { vol: 0.5 }); g.toast('Locked. There is a light on upstairs, and then there is not.', { kind: 'note' }); return; }
    await g.fadeTo(() => { const p = g.player; g.s.p.room = { id: o.id, kind: o.kind, x: p.x, y: p.y, z: g.s.p.z, bx: b.x, by: b.y + 5 }; this.show(o.kind, { ...b, kind: o.kind, title: o.title }, at || 'out'); g.sfx('door_open', p); }, 'wipe');
  }
  show(kind, b, from) { const g = this.g, W = g.world, p = g.player; if (W.room) this.close(); const c = this.build(kind, b); W.room = c; g.beasts.clear(); g.people.clear(); g.fx.list.length = 0; const d = c.doors.find((q) => q.to === from), sp = d ? d.at : c.spots.enter; let q = [sp[0], sp[1]]; if (!W.free(q[0], q[1], undefined, undefined, { w: 4, h: 4 })) q = W.settle(q[0], q[1], { w: 4, h: 4 }, 60) || q; p.x = q[0]; p.y = q[1]; p.dir = d ? (d.dir === 1 ? 0 : d.dir === 0 ? 1 : d.dir) : 1; p.h = 0; p.dry = null; p.sit = null; p.sitOn = false; g.s.p.room.kind = kind; g.envSnap = true; g.people.sync(true); g.camSnap = true; const T = c.title; if (T && !g.s.notes['room:' + c.room]) { g.s.notes['room:' + c.room] = 1; g.ui.stamp(T, '', false); } g.story.entered(kind, b); }
  close() { const g = this.g, r = g.world.room; if (!r) return; g.R.dropTex(r.tex); g.world.room = null; g.people.clear(); g.beasts.clear(); g.fx.list.length = 0; g.envSnap = true; g.camSnap = true; }
  async through(D) {
    const g = this.g, p = g.player, rm = g.world.room, st = g.s.p.room; if (!rm || !st) return; const from = rm.kind; if (D.to === 'out') { await g.fadeTo(() => { this.close(); g.sfx('door_close', p); this.outside(st.bx, st.by, st.z); }, 'wipe'); return; }
    if (D.to.startsWith('under:')) { const q = PORTALS[D.to.slice(6)]; if (!q) { g.toast('The stair goes down four steps and then into earth. Somebody has left a chair there.', { kind: 'note' }); return; } if (q.z === st.z && from.endsWith('_cellar')) { await g.fadeTo(() => { this.close(); this.outside(st.bx, st.by, st.z); }, 'wipe'); return; } await g.fadeTo(() => { this.close(); g.s.p.room = null; g.goLayer(q.z, (OX + q.x) * 16, (OY + q.y) * 16 + 12); }, 'wipe'); return; }
    const b = { ...rm.b }; await g.fadeTo(() => { g.sfx(/up|belfry|bedroom/.test(D.to) || /cellar/.test(D.to) ? 'ladder' : 'door_open', p); this.show(D.to, { ...b, title: undefined }, from); }, 'wipe');
  }
  outside(x, y, z) { const g = this.g, p = g.player; g.s.p.room = null; if (z !== g.s.p.z) { g.goLayer(z, x, y); return; } p.x = x; p.y = y; g.afterMove(true); const q = g.world.settle(x, y + 2, { w: 4, h: 4 }, 60); if (q) { p.x = q[0]; p.y = q[1]; } p.dir = 0; g.readmit(); }
  async layer(z, o) { // stairs, wells, shafts, holes
    const g = this.g, p = g.player, down = z > g.s.p.z, dl = o && o.data; if (dl && dl.lock && !g.unlock(dl.lock)) { g.sfx('error', o); g.toast(dl.lt || 'Locked.', { kind: 'note' }); return; } if (o && o.s === 'well' && down && !g.has('rope') && !(o.st && o.st.rope)) { g.toast('The bucket rope would hold a bucket. You would want better, to go down.', { kind: 'note' }); g.sfx('splash', o, { vol: 0.2 }); return; } if (o && o.s === 'well' && down && !(o.st && o.st.rope)) { g.s.obj[o.id] = { rope: 1 }; o.st = g.s.obj[o.id]; g.toast('You tie off the rope and leave it for the way back.', { kind: 'note' }); }
    if (z > 0 && !g.s.p.lantern && g.has('tin_lantern')) { g.s.p.lantern = true; } await g.fadeTo(() => { g.sfx(o && /well|ladder|hatch|mine/.test(o.s) ? 'ladder' : 'step_stone', p); let x = o ? o.x : p.x, y = (o ? o.y : p.y) + 14, bd = 240; const was = g.s.p.z, A = g.gen.amber[z]; if (A) for (const l of A.links) { const d = Math.hypot(l.x * 16 - x, l.y * 16 + 14 - y); if (l.to === was && d < bd) { bd = d; x = l.x * 16; y = l.y * 16 + 14; } } g.goLayer(z, x, y); g.xp('wayfaring', 5); g.playerDescended(z); }, 'wipe');
  }
  async sleep(o, d) {
    const g = this.g, s = g.s, h = hour(s), own = d.owner; if (own && g.people.all.get(own) && !(s.friend[own] >= 6)) { g.toast(d.t ? d.t : `This is ${(g.people.all.get(own).name || 'somebody').split(' ').pop()}'s bed. There are limits.`, { kind: 'note' }); return; } const inn = g.world.room && /tavern|inn/.test(g.world.room.kind); if (inn && s.flags.room !== day(s) && s.flags.room !== day(s) - 1) { g.toast('The bed is made, and is not yours. Ask at the bar.', { kind: 'note' }); return; } if (d.t) g.toast(d.t, { kind: 'note' }); const w = await g.ui.open('wait', { title: 'Sleep until...', bed: true }); const hrs = w && w.hours !== undefined ? w.hours : typeof w === 'number' ? w : null; if (hrs === null || hrs === undefined) return; await this.pass(hrs, true);
  }
  async pass(hrs, bed) { const g = this.g, s = g.s; if (g.danger > 0.25) { g.toast('Not with that about.', { kind: 'bad' }); return; } await g.fadeTo(() => { const d0 = day(s); g.skip(hrs * 60); s.p.hp = Math.min(s.p.hpMax, s.p.hp + hrs * (bed ? 14 : 5)); s.p.st = s.p.stMax; s.p.buffs = bed && hrs >= 5 ? [{ fx: { stam: 0.25, regen: 0.15 }, t: 300, name: 'Rested' }] : []; if (bed) { s.stats.slept++; s.p.bed = { room: s.p.room ? { ...s.p.room } : null, z: s.p.z, x: g.player.x, y: g.player.y }; } g.envSnap = true; g.people.clear(); g.people.sync(true); if (day(s) !== d0) g.save(); }, 'fade', 0.7); if (bed) g.ui.stamp(`Day ${day(s) + 1}`, g.dayLine(), false); }
}
