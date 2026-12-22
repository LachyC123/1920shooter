// What the world sounds like when nobody is doing anything to it.
//
// Beds are loops that swell and sink; events are single voices placed at real positions around the listener, so that
// a blackbird stays in its tree as you walk past. A slow tide (`lull`) runs under everything alive: some minutes are
// busy, some are nearly empty, and the empty ones are the reason you notice the busy ones.
import { clamp, lerp } from './dsp.js';
import { Piece } from './music.js';

const PLACES = ['forest', 'meadow', 'village', 'city', 'coast', 'wetland', 'mountain', 'desert', 'snow', 'jungle', 'ash', 'cave', 'deep', 'nether', 'interior'];
const UNDER = { cave: 1, deep: 1, nether: 1, interior: 1 };
const bump = (h, c, w) => { let d = Math.abs(h - c); if (d > 12) d = 24 - d; return Math.exp(-(d * d) / (w * w)); };
const step = (h, a, b, soft) => clamp((h - a) / soft + 0.5, 0, 1) * clamp((b - h) / soft + 0.5, 0, 1);

// Beds: [id, loop, filter, base cutoff, Q]. Levels come from mix() below, in this order.
const BEDS = [
  ['wind', 'wind', 'lowpass', 400, 0.5], ['whistle', 'wind', 'bandpass', 640, 5], ['leaves', 'leaves', 'lowpass', 8000, 0.4], ['rain', 'rain', 'lowpass', 9000, 0.4],
  ['roof', 'roof', 'lowpass', 2400, 0.4], ['sea', 'sea', 'lowpass', 5000, 0.4], ['crickets', 'crickets', 'lowpass', 9000, 0.4], ['cicadas', 'cicadas', 'lowpass', 9000, 0.4],
  ['murmur', 'murmur', 'lowpass', 1700, 0.4], ['rumble', 'rumble', 'lowpass', 300, 0.5], ['howl', 'wind', 'bandpass', 420, 7], ['sand', 'wind', 'highpass', 2100, 0.5],
  ['hearth', 'fire', 'lowpass', 7000, 0.4], ['clock', 'clock', 'lowpass', 9000, 0.4], ['wheel', 'wheel', 'lowpass', 1100, 0.4], ['forge', 'forge', 'lowpass', 6000, 0.4], ['bees', 'bees', 'lowpass', 2500, 0.4],
];
const B = Object.fromEntries(BEDS.map((b, i) => [b[0], i]));

// Events: [kind, name, level, near px, far px, least seconds between, perches (keeps its place, may be answered from
// further off), rate per minute as a function of the scene]
const s1 = (bySeason, season) => bySeason[season];
const EVENTS = [
  ['fauna', 'blackbird', 1, 60, 260, 4, 1, (s) => s.green * (s.dawn * 9 + s.dusk * 6 + s.day * 0.7) * s1({ spring: 1, summer: 0.7, autumn: 0.04, winter: 0 }, s.season)],
  ['fauna', 'robin', 1, 50, 200, 4, 1, (s) => s.green * (s.dawn * 5 + s.dusk * 5 + s.day) * s1({ spring: 0.7, summer: 0.3, autumn: 1, winter: 0.7 }, s.season)],
  ['fauna', 'wren', 0.9, 50, 200, 6, 1, (s) => s.wood * (s.dawn * 6 + s.day * 1.1) * s1({ spring: 1, summer: 0.7, autumn: 0.4, winter: 0.25 }, s.season)],
  ['fauna', 'greattit', 0.9, 60, 240, 5, 1, (s) => s.wood * (s.dawn * 4 + s.day * 1.4) * s1({ spring: 1, summer: 0.35, autumn: 0.15, winter: 0.3 }, s.season)],
  ['fauna', 'chiffchaff', 0.9, 80, 260, 6, 1, (s) => s.wood * (s.dawn * 4 + s.day * 1.5) * s1({ spring: 1, summer: 0.7, autumn: 0.1, winter: 0 }, s.season)],
  ['fauna', 'thrush', 1, 80, 300, 7, 1, (s) => s.wood * (s.dawn * 5 + s.dusk * 4 + s.day * 0.3) * s1({ spring: 1, summer: 0.5, autumn: 0, winter: 0.12 }, s.season)],
  ['fauna', 'woodpigeon', 1, 90, 300, 9, 1, (s) => s.wood * (s.dawn * 2.2 + s.day * 1.1) * s1({ spring: 1, summer: 1, autumn: 0.4, winter: 0 }, s.season)],
  ['fauna', 'cuckoo', 1, 220, 380, 20, 1, (s) => (s.season === 'spring' ? s.green * (s.dawn * 1.4 + s.day * 0.45) : 0)],
  ['fauna', 'skylark', 1, 100, 260, 14, 1, (s) => (s.meadow + s.mountain * 0.4) * (s.day * 1.6 + s.dawn * 2) * s1({ spring: 1, summer: 0.8, autumn: 0.1, winter: 0 }, s.season)],
  ['fauna', 'sparrow', 1, 40, 180, 1.5, 0, (s) => (s.village + s.city * 0.7) * (s.day * 6 + s.dawn * 9)],
  ['fauna', 'swift', 1, 60, 260, 5, 0, (s) => (s.season === 'summer' ? (s.village + s.city) * (s.dusk * 6 + s.day * 0.5) : 0)],
  ['fauna', 'curlew', 1, 160, 360, 20, 1, (s) => (s.wetland + s.coast * 0.7 + s.mountain * 0.4) * (s.day * 0.5 + s.dawn * 1.5 + s.dusk * 1.2)],
  ['fauna', 'gull', 1, 80, 340, 3, 0, (s) => (s.coast + s.ship * 0.4) * (s.day * 5 + s.dawn * 6 + 0.25)],
  ['fauna', 'raven', 1, 120, 340, 14, 0, (s) => (s.mountain + s.snow * 0.6 + s.ash * 0.4) * s.day * 1.1],
  ['sfx', 'crow', 0.55, 180, 380, 12, 0, (s) => (s.meadow + s.village * 0.5 + s.ash * 0.5 + s.forest * 0.3) * (s.day + s.dusk) * s1({ spring: 0.4, summer: 0.3, autumn: 1.1, winter: 1.1 }, s.season)],
  ['fauna', 'nightjar', 1, 120, 260, 24, 1, (s) => (s.season === 'summer' ? (s.meadow * 0.6 + s.forest) * (s.dusk * 1.2 + s.night * 0.35) : 0)],
  ['fauna', 'bittern', 1, 200, 380, 25, 1, (s) => s.wetland * (s.dawn * 1.6 + s.dusk * 1.6 + s.night * 0.5) * (s.season === 'spring' || s.season === 'summer' ? 1 : 0)],
  ['fauna', 'diver', 1, 180, 380, 35, 1, (s) => (s.wetland * 0.7 + s.coast * 0.25 + s.lake) * (s.night * 0.5 + s.dusk * 0.6)],
  ['sfx', 'owl', 0.75, 140, 420, 16, 1, (s) => s.green * s.night * 1.3],
  ['sfx', 'frog', 0.55, 50, 220, 0.3, 0, (s) => s.warm * (s.wetland * (s.night * 26 + s.dusk * 16 + s.day * 2) + s.jungle * s.night * 14 + s.meadow * s.wet * s.night * 4)],
  ['fauna', 'piha', 1, 100, 320, 9, 1, (s) => s.jungle * (s.day * 2 + s.dawn * 4)],
  ['fauna', 'motmot', 1, 80, 260, 7, 1, (s) => s.jungle * (s.dawn * 5 + s.dusk * 3 + s.day)],
  ['fauna', 'oropendola', 1, 80, 300, 8, 1, (s) => s.jungle * (s.day * 1.6 + s.dawn * 4)],
  ['fauna', 'parrot', 1, 100, 340, 6, 0, (s) => s.jungle * (s.day * 1.4 + s.dusk * 4)],
  ['fauna', 'desertlark', 1, 80, 260, 9, 1, (s) => s.desert * (s.dawn * 3 + s.day * 0.6 + s.dusk)],
  ['sfx', 'hen', 0.5, 70, 220, 5, 0, (s) => s.village * s.day * 2.4],
  ['sfx', 'dog', 0.3, 260, 440, 20, 0, (s) => (s.village * 0.6 + s.meadow * 0.25 + s.city * 0.4) * (s.day * 0.6 + s.dusk + s.night * 0.35)],
  ['sfx', 'sheep', 0.4, 160, 360, 8, 0, (s) => (s.meadow * 0.8 + s.mountain * 0.4) * s.day],
  ['sfx', 'cow', 0.35, 220, 440, 25, 0, (s) => s.meadow * (s.day * 0.35 + s.dawn * 0.8)],
  ['fauna', 'hammer', 0.5, 220, 360, 14, 1, (s) => (s.village + s.city * 0.6) * s.people * s.work * 1.5],
  ['fauna', 'axe', 0.6, 240, 380, 25, 1, (s) => (s.forest * 0.45 + s.village * 0.25) * s.work * (s.season === 'autumn' ? 1.6 : 0.8)],
  ['sfx', 'howl', 0.5, 500, 1300, 40, 1, (s) => (s.snow * 0.5 + s.forest * 0.2 + s.mountain * 0.3) * s.night * 0.6],
  ['fauna', 'drip', 1, 30, 200, 0.35, 0, (s) => s.cave * 13 + s.deep * 6 + s.cellar * 4 + s.crypt * 6 + s.nether * 1.4 + s.out * s.after * (s.tree * 22 + s.village * 9)],
  ['fauna', 'rockfall', 0.7, 160, 380, 30, 0, (s) => s.cave * 0.3 + s.deep * 0.2 + s.mountain * 0.25],
  ['fauna', 'groan', 1, 0, 60, 90, 0, (s) => s.deep * 0.4 + s.cave * 0.04],
  ['fauna', 'oldwork', 0.7, 160, 340, 40, 1, (s) => s.deep * 0.4],
  ['fauna', 'ice', 0.8, 120, 380, 8, 0, (s) => s.snow * (0.5 + s.night * 0.7 + s.dawn)],
  ['fauna', 'vent', 0.8, 80, 260, 5, 1, (s) => s.ash * 2.4],
  ['fauna', 'timber', 1, 20, 160, 4, 0, (s) => (s.interior - s.crypt) * (0.8 + s.wind * 3 + s.storm * 2)],
  ['fauna', 'rigging', 1, 20, 160, 2.5, 0, (s) => s.ship * 9 + s.mill * 2],
  ['fauna', 'belowstairs', 1, 0, 90, 16, 0, (s) => s.interior * (1 - s.ship) * (0.45 + s.cellar * 1.6) * (1 - s.church * 0.8) + s.nether * 0.7],
  ['fauna', 'cough', 0.7, 60, 200, 20, 0, (s) => s.church * s.people * 1.4],
  ['fauna', 'gust', 0.8, 40, 220, 5, 0, (s) => (s.out * 5 + s.interior * 2) * Math.max(0, s.wind - 0.3)],
  ['sfx', 'thunder', 0.4, 900, 3600, 9, 0, (s) => (s.out + s.interior * 0.8) * s.storm * 2.2],
];
const WILD = new Set('blackbird robin wren greattit chiffchaff thrush woodpigeon cuckoo skylark sparrow swift curlew gull raven crow nightjar bittern diver owl frog piha motmot oropendola parrot desertlark hen dog sheep cow howl'.split(' '));

// Things with an address. loop, level, audible range.
const SOURCES = {
  river: ['stream', 0.55, 260], waterfall: ['falls', 0.95, 420], fire: ['fire', 0.6, 220], forge: ['forge', 0.6, 260], wheel: ['wheel', 0.6, 280], sea: ['sea', 0.45, 420],
  crowd: ['murmur', 0.6, 260], bees: ['bees', 0.5, 150], windmill: ['windmill', 0.5, 280], machine: ['machine', 0.5, 280], drip: [null, 0, 240], fiddle: [null, 1, 340],
};

export class Ambience {
  constructor(E) {
    this.E = E; this.t = 0; this.T = new Float32Array(BEDS.length); this.F = new Float32Array(BEDS.length);
    this.beds = BEDS.map((b) => ({ d: b, v: null, cur: 0, f: 0, idle: 0 }));
    this.ev = EVENTS.map((d) => ({ d, next: 0, x: 0, y: 0, n: 0, x2: 0, y2: 0, wild: WILD.has(d[1]) }));
    this.later = []; this.s = { season: 'spring', lake: 0 }; for (const p of PLACES) this.s[p] = 0;
    this.slots = Array.from({ length: 8 }, () => ({ kind: '', x: 0, y: 0, vol: 1, seen: 0, v: null, piece: null, out: null, pan: null, cur: 0, cp: 0, cl: 0, next: 0 }));
    this.stamp = 0; this.gust = 0.5; this.gv = 0; this.phase = E.rand() * 100;
  }
  // Read the scene into plain numbers.
  scene(e) {
    const s = this.s, place = PLACES.includes(e.place) ? e.place : 'meadow', w = e.weather || 'clear', h = typeof e.hour === 'number' ? ((e.hour % 24) + 24) % 24 : 12;
    for (const p of PLACES) s[p] = 0; s[place] = 1;
    const a = place === 'interior' ? e.amb || '' : ''; s.amb = a;
    s.season = typeof e.season === 'number' ? ['spring', 'summer', 'autumn', 'winter'][e.season & 3] : e.season in { spring: 1, summer: 1, autumn: 1, winter: 1 } ? e.season : 'spring';
    s.dawn = 1.5 * bump(h, 5.4, 1.25); s.dusk = bump(h, 19.8, 1.3); s.day = step(h, 7, 19, 1.5); s.night = 1 - step(h, 5.2, 20.6, 1.4); s.work = step(h, 8, 17.8, 0.6);
    s.wind = clamp(+e.wind || 0, 0, 1); s.tree = clamp(+e.tree || 0, 0, 1); s.people = clamp(+e.people || 0, 0, 1); s.danger = clamp(+e.danger || 0, 0, 1);
    s.wet = clamp(+e.wetness || 0, 0, 1); s.rain = w === 'rain' ? 1 : w === 'storm' ? 1.5 : 0; s.storm = w === 'storm' ? 1 : 0; s.fog = w === 'fog' ? 1 : 0; s.falling = w === 'snow' ? 1 : 0; s.bliz = w === 'blizzard' ? 1 : 0; s.sandy = w === 'sand' ? 1 : 0;
    if (w === 'wind') s.wind = Math.max(s.wind, 0.6); if (s.storm) s.wind = Math.max(s.wind, 0.55); if (s.bliz || s.sandy) s.wind = Math.max(s.wind, 0.8);
    s.after = s.rain ? 0 : s.wet; s.out = UNDER[place] ? 0 : 1;
    s.cellar = a === 'cellar' ? 1 : 0; s.crypt = a === 'crypt' ? 1 : 0; s.church = a === 'church' || a === 'crypt' ? 1 : 0; s.ship = a === 'ship' ? 1 : 0; s.mill = a === 'mill' ? 1 : 0;
    s.wood = s.forest ? 1 : s.out * (1 - s.jungle) * (1 - s.desert) * (1 - s.snow * 0.8) * (1 - s.ash) * clamp(s.tree * 1.4 + (s.meadow + s.village) * 0.12, 0, 1);
    s.green = clamp(s.wood + (s.meadow + s.village + s.wetland) * 0.55, 0, 1); s.warm = s.season === 'winter' ? 0 : s.season === 'summer' ? 1 : 0.6;
    s.lake = typeof e.region === 'string' && e.region.toLowerCase().includes('stillmere') ? 1 : 0;
    return s;
  }
  mix(s, g) {
    const T = this.T, F = this.F, o = s.out, inn = s.interior, L = this.lull; T.fill(0); for (let i = 0; i < BEDS.length; i++) F[i] = BEDS[i][3];
    const hollow = s.cellar || s.crypt ? 0.25 : 1, open = s.meadow * 0.5 + s.village * 0.28 + s.city * 0.25 + s.forest * 0.3 + s.coast * 0.7 + s.wetland * 0.4 + s.mountain + s.desert * 0.6 + s.snow * 0.8 + s.jungle * 0.12 + s.ash * 0.7;
    // Wind is weather plus exposure, and it breathes.
    const blow = (0.12 + s.wind * 1.05) * (0.35 + 0.65 * open) * g * (s.fog ? 0.8 : 1);
    T[B.wind] = o * blow * 0.5 + inn * hollow * (0.03 + s.wind * 0.16 * g) + s.cave * 0.05 * g; F[B.wind] = o ? 200 + 900 * s.wind * g + 200 * open : inn ? 190 : 150;
    T[B.whistle] = (o * open * Math.max(0, s.wind - 0.25) * 0.75 + inn * hollow * Math.max(0, s.wind - 0.45) * 0.16) * g * g; F[B.whistle] = 430 + 420 * g + 200 * s.wind;
    const leaf = s.season === 'winter' ? 0.2 : s.season === 'autumn' ? 1.15 : 1;
    T[B.leaves] = o * leaf * (s.tree * (0.018 + 0.8 * Math.pow(s.wind, 1.4) * g) + s.jungle * 0.05 + s.meadow * s.wind * 0.12 * g); F[B.leaves] = 3800 + 5200 * s.wind * g;
    T[B.rain] = o * s.rain * (s.snow ? 0.1 : 0.42) * (0.85 + 0.15 * g); F[B.rain] = 9500 - 4500 * s.tree;
    T[B.roof] = inn * s.rain * 0.3 * (s.cellar || s.crypt ? 0.12 : s.ship ? 0.9 : 1); F[B.roof] = s.church ? 1300 : 2400;
    T[B.sea] = s.coast * (0.3 + 0.32 * s.wind) + s.ship * 0.26; F[B.sea] = s.ship ? 520 : 5200;
    const dry = 1 - Math.min(1, s.rain) * 0.9;
    T[B.crickets] = o * (s.night + s.dusk * 0.6) * s.warm * dry * (1 - 0.85 * s.danger) * (s.meadow + (s.forest + s.village) * 0.45 + s.wetland * 0.6 + s.desert * 0.5 + s.jungle * 0.8 + s.coast * 0.2) * (0.35 + 0.65 * L) * 0.42;
    T[B.cicadas] = dry * (s.jungle * (0.2 + 0.3 * s.day) + (s.desert * 0.12 + s.meadow * (s.season === 'summer' ? 0.1 : 0)) * s.day) * (0.4 + 0.6 * L);
    const talk = s.people * (s.village * 0.22 + s.city * 0.42 + s.nether * 0.26 + inn * (s.church ? 0.06 : 0.26)); T[B.murmur] = talk * (o ? Math.max(0.12, s.work * 0.9 + s.dusk * 0.6) : 1); F[B.murmur] = s.church ? 650 : inn ? 1900 : 1400;
    T[B.rumble] = s.cave * 0.17 + s.deep * 0.34 + s.nether * 0.09 + s.ash * 0.2 + (s.cellar + s.crypt) * 0.09 + s.mill * 0.2;
    T[B.howl] = o * s.bliz * (0.35 + 0.9 * g) * 1.6 + o * s.snow * s.wind * 0.3 * g; F[B.howl] = 300 + 380 * g;
    T[B.sand] = o * (s.sandy * 0.7 + s.bliz * 0.28) * (0.5 + 0.7 * g); F[B.sand] = 1900 + 900 * g;
    const a = s.amb; T[B.hearth] = a === 'hearth' || a === 'tavern' || a === 'inn' || a === 'kitchen' || a === 'home' || a === 'house' ? 0.26 : a === 'cellar' || a === 'crypt' || a === 'church' || a === 'mill' || a === 'ship' || a === 'smithy' || a === 'forge' ? 0 : inn * 0.1;
    T[B.clock] = a === 'clock' || a === 'post' || a === 'office' || a === 'library' || a === 'museum' || a === 'manor' || a === 'study' ? 0.3 : 0;
    T[B.wheel] = s.mill * 0.3; T[B.forge] = a === 'smithy' || a === 'forge' ? 0.36 : 0;
    T[B.bees] = 0;
  }
  tick(dt, e) {
    const E = this.E, now = E.now, s = this.scene(e), r = E.rand; this.t += dt;
    const p = this.t + this.phase; this.lull = clamp(0.58 + 0.34 * Math.sin(p / 19) + 0.3 * Math.sin(p / 47 + 1.3), 0.06, 1);
    // Gusts: a damped random walk that likes to overshoot.
    this.gv += (r() - 0.5) * dt * 3.2 - (this.gust - 0.5) * dt * 0.9 - this.gv * dt * 0.9; this.gust = clamp(this.gust + this.gv * dt, 0.12, 1.15);
    this.mix(s, this.gust);
    E.indoors = !s.out;
    E.setSpace(s.church ? (s.crypt ? 'cave' : 'church') : s.cellar ? 'cellar' : s.interior ? 'interior' : s.deep ? 'deep' : s.cave ? 'cave' : s.nether ? 'nether' : s.forest || s.jungle || s.tree > 0.55 ? 'forest' : 'out');
    for (let i = 0; i < this.beds.length; i++) this.bed(this.beds[i], this.T[i], this.F[i], now, dt);
    this.events(s, now, dt, r); this.places(e.sources, now, dt, s, r);
  }
  rest(dt) { const n = this.E.now; for (let i = 0; i < this.beds.length; i++) this.bed(this.beds[i], 0, 0, n, dt); this.places(null, n, dt, this.s, this.E.rand); this.later.length = 0; }
  bed(b, target, f, now, dt) {
    const E = this.E;
    if (target < 0.004) { if (b.v) { if (b.cur) { b.cur = 0; b.v.g.gain.setTargetAtTime(0, now, 0.45); } if ((b.idle += dt) > 2.6) { E.release(b.v, 0.1); b.v = null; } } return; }
    b.idle = 0;
    if (b.v && b.v.dying) b.v = null;
    if (!b.v) {
      const buf = E.bank.get('loop', b.d[1]); if (!buf) return;
      b.v = E.play(buf, { cat: 'loop', prio: 1, loop: true, gain: 0, lp: 9999, rate: 0.96 + E.rand() * 0.08, offset: E.rand() * buf.duration, out: E.bus.amb }); if (!b.v) return;
      b.v.filter.type = b.d[2]; b.v.filter.Q.value = b.d[4]; b.v.filter.frequency.value = f; b.f = f; b.cur = 0;
    }
    if (Math.abs(target - b.cur) > 0.025 * (b.cur + 0.02)) { b.v.g.gain.setTargetAtTime(target, now, b.cur ? 0.4 : 0.7); b.cur = target; }
    if (Math.abs(f - b.f) > b.f * 0.04) { b.v.filter.frequency.setTargetAtTime(f, now, 0.45); b.f = f; }
  }
  events(s, now, dt, r) {
    const E = this.E, alive = this.lull * (1 - 0.92 * s.danger) * (s.fog || s.falling ? 0.35 : 1) * (s.rain ? 0.28 / s.rain : 1) * (s.bliz || s.sandy ? 0 : 1);
    for (let i = 0; i < this.ev.length; i++) {
      const q = this.ev[i], d = q.d; if (now < q.next) continue;
      const rate = d[7](s) * (q.wild ? alive * 1.8 : 1); if (rate <= 0 || r() > (rate * dt) / 60) continue;
      if (q.n <= 0 || Math.hypot(q.x - E.lx, q.y - E.ly) > d[4] * 1.3) { this.perch(q, d); q.n = 3 + Math.floor(r() * 6); } else if (!d[6]) this.perch(q, d);
      q.n--; q.next = now + d[5] * (0.7 + r() * 0.8);
      this.say(q, q.x, q.y, 1);
      if (d[6] && q.wild && r() < 0.35 && this.later.length < 4) this.later.push({ q, t: now + 2.5 + r() * 4 });
    }
    for (let i = this.later.length - 1; i >= 0; i--) if (now >= this.later[i].t) { const q = this.later[i].q; this.later.splice(i, 1); if (s.out && alive > 0.05) this.say(q, q.x2, q.y2, 0.5); }
  }
  perch(q, d) { const E = this.E, r = E.rand, a = r() * 6.283, l = lerp(d[3], d[4], Math.sqrt(r())), b = a + 1.6 + r() * 3; q.x = E.lx + Math.cos(a) * l; q.y = E.ly + Math.sin(a) * l * 0.7; q.x2 = E.lx + Math.cos(b) * d[4]; q.y2 = E.ly + Math.sin(b) * d[4] * 0.7; }
  say(q, x, y, v) { const d = q.d; this.E.shot(d[0], d[1], { x, y, vol: d[2] * v * (0.75 + this.E.rand() * 0.4) * (q.wild ? 2.9 : 1.5), range: d[4] * 1.9, cat: 'amb', bus: 'amb', prio: q.wild ? 1 : 2, lp: v < 1 ? 3200 : 0, send: this.s.cave || this.s.deep ? 1.4 : 0.9, wander: d[4] > 340 ? 0.35 : 0 }); }

  // Positioned sources: matched by kind and rough position, so the caller may hand over fresh objects every frame.
  places(list, now, dt, s, r) {
    const E = this.E, st = ++this.stamp;
    if (list) for (let i = 0; i < list.length; i++) {
      const q = list[i], D = q && SOURCES[q.kind]; if (!D) continue; let slot = null, free = null;
      const dx = q.x - E.lx, dy = q.y - E.ly; if (!(dx * dx + dy * dy < D[2] * D[2] * 1.3)) continue;
      for (let k = 0; k < this.slots.length; k++) { const c = this.slots[k]; if (c.kind === q.kind && c.seen !== st && Math.abs(c.x - q.x) + Math.abs(c.y - q.y) < 72) { slot = c; break; } if (!c.kind) free = free || c; }
      if (!slot) { if (!free) continue; slot = free; slot.kind = q.kind; slot.cur = 0; slot.next = now + 0.3; }
      slot.x = q.x; slot.y = q.y; slot.vol = typeof q.vol === 'number' ? q.vol : 1; slot.seen = st;
    }
    for (let k = 0; k < this.slots.length; k++) {
      const c = this.slots[k]; if (!c.kind) continue; const D = SOURCES[c.kind];
      let twins = 0; for (let j = 0; j < this.slots.length; j++) if (this.slots[j].kind === c.kind && this.slots[j].seen === st) twins++;
      const inEar = c.seen === st && !(c.kind === 'fiddle' && E.band) && E.hear(c.x, c.y, D[2]), pan = inEar ? E.h.pan : 0, lp = inEar ? E.h.lp : 8000, g = inEar ? E.h.gain * c.vol * D[1] / Math.sqrt(Math.max(1, twins)) : 0;
      if (c.kind === 'drip') { if (!inEar) c.kind = ''; else if (now > c.next) { c.next = now + 0.6 + r() * r() * 5; E.shot('fauna', 'drip', { x: c.x, y: c.y, vol: c.vol * 1.1, cat: 'amb', bus: 'amb', send: 1.4 }); } continue; }
      if (c.kind === 'forge' && inEar && s.work > 0.5 && s.out && now > c.next) { c.next = now + 0.5 + (r() < 0.12 ? 5 + r() * 9 : r() * 0.06); E.shot('sfx', 'anvil', { x: c.x, y: c.y, vol: 0.32 * c.vol, cat: 'amb', bus: 'amb' }); }
      if (!c.v && !c.piece) {
        if (!g) { c.kind = ''; continue; }
        if (c.kind === 'fiddle') {
          c.out = E.G(0); c.pan = E.ctx.createStereoPanner(); c.lp = E.ctx.createBiquadFilter(); c.lp.type = 'lowpass'; c.lp.frequency.value = 9000; c.out.connect(c.lp); c.lp.connect(c.pan); c.pan.connect(E.bus.amb); c.wet = E.G(0.5, E.send.amb); c.pan.connect(c.wet);
          c.piece = new Piece(E, 'tavern', c.out, { solo: true, hall: 0, vol: 1.1 }); c.cp = 9; c.cl = 0;
        } else {
          const buf = E.bank.get('loop', D[0]); if (!buf) continue;
          c.v = E.play(buf, { cat: 'loop', prio: 1, loop: true, gain: 0, lp: Math.min(lp, 13900), pan: pan || 0.001, send: 0.35, sendTo: E.send.amb, rate: 0.95 + r() * 0.1, offset: r() * buf.duration, out: E.bus.amb }); if (!c.v) { c.kind = ''; continue; } c.cp = pan; c.cl = lp;
        }
      }
      const gp = c.piece ? c.out.gain : c.v.g.gain, pp = c.piece ? c.pan.pan : c.v.panner.pan, fp = c.piece ? c.lp.frequency : c.v.filter?.frequency;
      if (Math.abs(g - c.cur) > 0.02 * (c.cur + 0.02) || (!g && c.cur)) { gp.setTargetAtTime(g, now, 0.12); c.cur = g; c.gone = now; }
      if (g) { if (Math.abs(pan - c.cp) > 0.02) { pp.setTargetAtTime(pan, now, 0.12); c.cp = pan; } if (fp && Math.abs(lp - c.cl) > c.cl * 0.05) { fp.setTargetAtTime(lp, now, 0.12); c.cl = lp; } }
      if (c.piece) { c.piece.tick(now); if (c.piece.done && g) { if (!c.next || now > c.next) { if (c.again) { c.piece = new Piece(E, 'tavern', c.out, { solo: true, hall: 0, vol: 1.1 }); c.again = false; } else { c.again = true; c.next = now + 3 + r() * 6; } } } }
      if (!g && now - c.gone > 0.9) this.drop(c);
    }
  }
  drop(c) {
    if (c.v) this.E.release(c.v, 0.05); if (c.piece) { c.piece.dispose(); c.out.disconnect(); c.lp.disconnect(); c.pan.disconnect(); c.wet.disconnect(); }
    c.v = null; c.piece = null; c.kind = ''; c.cur = 0; c.again = false;
  }
  stopAll() { for (const b of this.beds) if (b.v) { this.E.release(b.v, 0.05); b.v = null; b.cur = 0; } for (const c of this.slots) if (c.kind) this.drop(c); this.later.length = 0; }
}
export const BED_LOOPS = [...new Set(BEDS.map((b) => b[1]))];
export const EVENT_LIST = EVENTS.map((e) => [e[0], e[1]]);
