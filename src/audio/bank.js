// Holds rendered buffers. Asks a worker when there is one, falls back to rendering between frames when there is
// not (single-file builds, file://), and renders on the spot when told to (offline tests, tiny sounds).
import { renderAsset, variants } from './render.js';

const CAP = 56e6; // bytes of samples kept; least recently used go first

export class Bank {
  constructor(ctx, { seed = 1, sync = false } = {}) {
    this.ctx = ctx; this.seed = seed; this.sync = sync;
    this.map = new Map(); this.wait = new Map(); this.queue = []; this.ids = new Map();
    this.bytes = 0; this.nid = 1; this.worker = null; this.busy = 0; this.timer = 0; this.dead = false; this.clock = 0;
    if (!sync) this.hire();
  }
  hire() {
    try {
      if (typeof Worker === 'undefined') return;
      const w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
      w.onmessage = (e) => {
        const m = e.data; if (m.id === -1) { this.worker = w; return this.pump(); }
        const j = this.ids.get(m.id); this.ids.delete(m.id); this.busy--;
        if (j) this.finish(j, m.ch ? m : null);
        this.pump();
      };
      w.onerror = (e) => { e.preventDefault?.(); w.terminate(); this.worker = null; this.busy = 0; for (const j of this.ids.values()) this.queue.unshift(j); this.ids.clear(); this.pump(); };
      this.w0 = w;
    } catch { this.worker = null; }
  }
  has(kind, name, v = 0) { return this.map.has(`${kind}/${name}/${v}`); }
  // Buffer now, or null (and it is requested).
  get(kind, name, v = 0) {
    const key = `${kind}/${name}/${v}`, e = this.map.get(key);
    if (e) { e.used = ++this.clock; return e.buf; }
    if (this.sync) return this.now(kind, name, v);
    this.ask(key, kind, name, v); return null;
  }
  now(kind, name, v = 0) {
    const key = `${kind}/${name}/${v}`, e = this.map.get(key); if (e) { e.used = ++this.clock; return e.buf; }
    return this.store(key, renderAsset(kind, name, v, this.seed, this.ctx.sampleRate));
  }
  // cb(buffer) as soon as it exists; immediately if it already does.
  want(kind, name, v, cb) {
    const b = this.get(kind, name, v); if (b) return cb(b);
    const key = `${kind}/${name}/${v}`, l = this.wait.get(key); if (l) l.push(cb); else this.wait.set(key, [cb]);
  }
  ask(key, kind, name, v, late = false) {
    if (this.wait.has(key) && this.pending(key)) return;
    if (this.pending(key)) return;
    const j = { key, kind, name, v }; if (late) this.queue.push(j); else this.queue.unshift(j);
    this.pump();
  }
  pending(key) { for (const j of this.queue) if (j.key === key) return true; for (const j of this.ids.values()) if (j.key === key) return true; return false; }
  warm(kind, name, all = true) { const n = all ? variants(kind, name) : 1; for (let v = 0; v < n; v++) this.warmOne(kind, name, v); }
  warmOne(kind, name, v) { const key = `${kind}/${name}/${v}`; if (!this.map.has(key)) this.ask(key, kind, name, v, true); }
  pump() {
    if (this.dead || !this.queue.length) return;
    if (this.worker) {
      while (this.busy < 2 && this.queue.length) { const j = this.queue.shift(), id = this.nid++; this.ids.set(id, j); this.busy++; this.worker.postMessage({ id, kind: j.kind, name: j.name, v: j.v, seed: this.seed, rate: this.ctx.sampleRate }); }
    } else if (!this.timer) {
      this.timer = setTimeout(() => { this.timer = 0; if (this.worker) return this.pump(); const j = this.queue.shift(); if (j) this.finish(j, this.map.has(j.key) ? null : renderAsset(j.kind, j.name, j.v, this.seed, this.ctx.sampleRate)); this.pump(); }, 24);
    }
  }
  finish(j, r) {
    if (r) this.store(j.key, r);
    const l = this.wait.get(j.key), e = this.map.get(j.key); if (l) { this.wait.delete(j.key); if (e) for (const cb of l) cb(e.buf); }
  }
  store(key, { ch, sr }) {
    const old = this.map.get(key); if (old) return old.buf;
    const buf = this.ctx.createBuffer(ch.length, ch[0].length, sr);
    for (let c = 0; c < ch.length; c++) buf.copyToChannel(ch[c], c);
    const size = ch.length * ch[0].length * 4; this.bytes += size;
    this.map.set(key, { buf, size, used: ++this.clock });
    while (this.bytes > CAP) { let k = null, m = Infinity; for (const [q, e] of this.map) if (e.used < m && !q.startsWith('loop') && !q.startsWith('space')) { m = e.used; k = q; } if (!k || k === key) break; this.bytes -= this.map.get(k).size; this.map.delete(k); }
    return buf;
  }
  close() { this.dead = true; clearTimeout(this.timer); (this.worker || this.w0)?.terminate(); }
}
