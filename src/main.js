import { Renderer } from './gfx/renderer.js';
import { World } from './engine/world.js';
import { Input } from './engine/input.js';
import { GameAudio } from './audio/audio.js';
import { UI } from './ui/ui.js';
import { Game } from './game/game.js';
import { newState } from './game/state.js';
import { OX, OY } from './world/amberlow.js';
// Boot: find a canvas, find a GPU, paint a title, start.
// ?at=150,203,0 starts a throwaway visit at a local Amberlow tile; ?tile=x,y,z at an absolute one; ?t=19.5 sets the hour, ?day=3 the day, ?weather=rain the sky.
const $ = (id) => document.getElementById(id);
function visit(q) {
  if (!q.has('at') && !q.has('tile')) return null; const s = newState(+q.get('seed') || 1920), a = (q.get('at') || q.get('tile')).split(',').map(Number), o = q.has('at') ? [OX, OY] : [0, 0]; s.p.x = (o[0] + a[0]) * 16; s.p.y = (o[1] + a[1]) * 16; s.p.z = a[2] || 0; if (q.has('t')) s.t = +q.get('t') * 60; if (q.has('day')) s.t += +q.get('day') * 1440; s.p.lantern = q.has('lantern'); return { state: s, slot: 'visit' };
}
const WX = { clear: { rain: 0, snow: 0, sand: 0, fog: 0, cloud: 0.1, wind: 0.25, storm: 0, kind: 'clear' }, rain: { rain: 0.8, snow: 0, sand: 0, fog: 0.1, cloud: 1, wind: 0.5, storm: 0, kind: 'rain' }, storm: { rain: 1, snow: 0, sand: 0, fog: 0.05, cloud: 1, wind: 0.9, storm: 1, kind: 'storm' }, fog: { rain: 0, snow: 0, sand: 0, fog: 0.7, cloud: 0.5, wind: 0.05, storm: 0, kind: 'fog' }, snow: { rain: 0, snow: 0.8, sand: 0, fog: 0, cloud: 0.8, wind: 0.3, storm: 0, kind: 'snow' } };
export async function boot(o = {}) {
  const note = (t) => { const e = $('note'); if (e) { e.textContent = t; e.hidden = !t; } }, q = new URLSearchParams(location.search);
  try {
    let R; try { R = new Renderer($('world')); } catch (e) { note('LOWBELL needs WebGL2, and this browser says no. ' + e.message); throw e; } const v = visit(q), g = new Game(R, $('ui'), { World, Input, GameAudio, UI, seed: +q.get('seed') || 1920, auto: v, weather: WX[q.get('weather')], ...o }); window.LOWBELL = g; if (v) g.visiting = true; await g.boot(note); note(''); return g;
  } catch (e) { console.error(e); const n = $('note'); if (n && (!n.textContent || n.hidden || n.textContent.startsWith('Waking'))) note('Something under the floor gave way: ' + e.message); throw e; }
}
