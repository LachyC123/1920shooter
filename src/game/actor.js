import { drawPerson, drawSleeping, POSE_I, FAX, FAY } from '../art/people.js';
import { CREATURES } from '../art/creatures.js';
import { CREATURE_DATA } from '../data/creatures.js';
import { BIT } from '../gfx/renderer.js';
import { F } from '../art/ground.js';
// Everything that moves. Sprites are painted the first time a pose is seen, then kept on the GPU.
export const DIRS = [[0, 1], [0, -1], [-1, 0], [1, 0]], dirOf = (dx, dy, d = 0) => (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01 ? d : Math.abs(dx) > Math.abs(dy) * 1.05 ? (dx < 0 ? 2 : 3) : dy < 0 ? 1 : 0);
export class PersonSheet { constructor(R, look) { this.R = R; this.look = look; this.h = {}; } get(dir, pose) { const d = dir === 1 ? 'up' : dir === 0 ? 'down' : 'right', k = d + pose; let h = this.h[k]; if (!this.R.alive(h)) h = this.h[k] = this.R.packDyn(pose === 'sleep' ? drawSleeping(this.look) : drawPerson(this.look, d, pose), FAX, FAY); return h; } }
const bs = new Map();
export function beastSheet(R, name, v = 0) { const n = CREATURES[name].n || 1, i = (((v | 0) % n) + n) % n + 1, k = name + i; let s = bs.get(k); if (!s) { s = CREATURES[name].make(i); s.H = new Map(); bs.set(k, s); } return s; }
export function beastFrame(R, s, anim, dir, t) { const a = s.anims[anim] || s.anims.walk || s.anims.idle, view = dir === 0 && a.down ? a.down : dir === 1 && a.up ? a.up : a.side, i = Math.floor(t * a.fps) % view.length, px = view[i]; let h = s.H.get(px); if (!R.alive(h)) { h = R.pack(px, s.ax, s.ay); s.H.set(px, h); } return h; }
export const resetSheets = () => bs.clear();
let NEXT = 1;
export class Actor {
  constructor(o) { Object.assign(this, { x: 0, y: 0, h: 0, vh: 0, dir: 0, t: Math.random() * 9, anim: 'idle', moving: 0, kx: 0, ky: 0, flash: 0, w: 4, d: 4, speed: 40, dead: false, phase: Math.random() * 6 }, o); this.uid = NEXT++; }
  // Move with sliding. Returns how far it actually got, 0..1
  step(W, dx, dy, o) {
    const opt = o || this.mopt || (this.mopt = { w: this.w, h: this.d, dry: !this.swims, wet: this.wet }), n = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 3) || 1; let got = 0; const sx = dx / n, sy = dy / n;
    for (let i = 0; i < n; i++) { const { x, y } = this; if (W.free(x + sx, y + sy, x, y, opt)) { this.x += sx; this.y += sy; got++; } else if (sx && W.free(x + sx, y, x, y, opt)) { this.x += sx; got += 0.7; } else if (sy && W.free(x, y + sy, x, y, opt)) { this.y += sy; got += 0.7; } else if (this.nudge && sx && !sy) { for (const k of [3, -3, 6, -6]) if (W.free(x + sx, y + k, x, y, opt)) { this.y += Math.sign(k) * Math.min(1, Math.abs(sx)); got += 0.4; break; } } else if (this.nudge && sy && !sx) { for (const k of [3, -3, 6, -6]) if (W.free(x + k, y + sy, x, y, opt)) { this.x += Math.sign(k) * Math.min(1, Math.abs(sy)); got += 0.4; break; } } else break; } return got / n;
  }
  physics(W, dt) { if (this.kx || this.ky) { this.step(W, this.kx * dt, this.ky * dt); const q = Math.exp(-dt * 8); this.kx *= q; this.ky *= q; if (Math.abs(this.kx) + Math.abs(this.ky) < 4) this.kx = this.ky = 0; } if (this.flash > 0) this.flash -= dt; }
  wetness(W) { const f = W.cell(this.x, this.y); return f & F.WATER && !(f & F.BRIDGE) ? (f & F.DEEP ? 2 : 1) : 0; }
}
export function drawPersonActor(g, a, dt) { // pose choice shared by player, villagers and rivals
  const R = g.R, W = g.world, wet = a.h > 0 ? 0 : a.sitOn ? 0 : a.wetness(W); let pose, t = a.t; if (a.pose === 'sleep') pose = 'sleep'; else if (a.act) pose = a.act; else if (a.moving > 0.05) pose = 'walk' + (Math.floor(t * (a.runs ? 13 : 9)) % 6); else if (a.pose) pose = a.pose === 'work' ? 'work' + (Math.floor(t * 2.2) % 2) : a.pose === 'hold' ? 'hold' + (Math.floor(t * 1.5) % 2) : a.pose; else pose = 'idle' + (Math.floor(t * 1.6) % 2);
  const h = a.sheet.get(a.dir, pose), clip = wet === 2 ? 15 : wet === 1 ? 5 : 0, bob = wet === 2 ? Math.sin(t * 3) * 1.2 : 0, o = R.sprite(h, a.x, a.y - a.h + (clip ? clip - 1 + bob : 0) - (a.lift || 0), (a.dir === 2 && pose !== 'sleep' ? BIT.FLIP : 0) | (a.flash > 0 ? BIT.FLASH : 0), 0, 0, a.y + (a.sortUp || 0)); if (clip) o.clip = clip; else if (a.h < 2) o.refl = !W.room; o.sh = a.h < 4 && !clip && !W.room ? 1 : 0; if (a.ghost) { o.bits |= BIT.FADE; o.a = a.ghost; } if (a.h > 1 || W.room || g.env.shade < 0.3) { const s = R.flat(g.shadowH[a.h > 14 ? 0 : 1], a.x, a.y); s.bits = BIT.FADE; s.a = 0.42; } return o;
}
export { CREATURES, CREATURE_DATA, POSE_I };
