import { WorldGen } from '../world/chunkgen.js';
import { findSite } from '../world/errands.js';
// Chunk painting happens here, off the main thread. The same bundle runs as page and as worker.
let gen = null;
export function workerMain() {
  self.onmessage = ({ data: m }) => {
    if (m.t === 'init') { gen = new WorldGen(m.seed, m.season); self.postMessage({ t: 'ready' }); return; } if (m.t === 'season') { gen.season = m.season; return; }
    if (m.t === 'site') { let q = null; try { q = findSite(gen, m.town, m.on, m.salt); } catch { /* nowhere, then */ } self.postMessage({ t: 'site', n: m.n, q }); return; }
    if (m.t === 'gen') { let c; try { c = gen.generate(m.z, m.cx, m.cy); } catch (e) { self.postMessage({ t: 'fail', k: m.k, z: m.z, cx: m.cx, cy: m.cy, err: String(e && e.stack) }); return; } const tr = [c.rgba.buffer, c.flags.buffer, c.lvl.buffer]; for (const b of c.buildings) if (b.px) { b.px = { w: b.px.w, h: b.px.h, d: b.px.d }; tr.push(b.px.d.buffer); } self.postMessage({ t: 'chunk', k: m.k, ep: m.ep, c }, tr); }
  };
}
if (typeof document === 'undefined' && typeof self !== 'undefined' && self.postMessage && !globalThis.process) workerMain();
