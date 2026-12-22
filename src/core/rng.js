// Deterministic randomness. Everything in the world derives from (seed, coordinates),
// never from Math.random(), so every client that shares a seed sees the same world.

export function hash1(a, s = 0) {
  let h = (a | 0) ^ Math.imul(s | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}
export function hash2(x, y, s = 0) {
  let h = Math.imul(x | 0, 0x27d4eb2f) ^ Math.imul(y | 0, 0x165667b1) ^ Math.imul(s | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}
export const hash2f = (x, y, s = 0) => hash2(x, y, s) / 4294967296;
export function hashStr(str, s = 0) {
  let h = 2166136261 ^ s;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return hash1(h);
}

export class Rng {
  constructor(seed) { this.s = (seed >>> 0) || 1; }
  static at(x, y, s) { return new Rng(hash2(x, y, s)); }
  static of(str, s = 0) { return new Rng(hashStr(str, s)); }
  u32() {
    let t = (this.s = (this.s + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (t ^ (t >>> 14)) >>> 0;
  }
  f() { return this.u32() / 4294967296; }
  range(a, b) { return a + (b - a) * this.f(); }
  int(a, b) { return a + Math.floor(this.f() * (b - a + 1)); } // inclusive
  chance(p) { return this.f() < p; }
  pick(arr) { return arr[Math.floor(this.f() * arr.length)]; }
  weighted(pairs) { // [[value, weight], ...]
    let t = 0; for (const p of pairs) t += p[1];
    let r = this.f() * t;
    for (const p of pairs) if ((r -= p[1]) < 0) return p[0];
    return pairs[pairs.length - 1][0];
  }
  shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) { const j = this.int(0, i); [arr[i], arr[j]] = [arr[j], arr[i]]; }
    return arr;
  }
  gauss() { return (this.f() + this.f() + this.f() + this.f() - 2) / 2; } // approx, -1..1
}
