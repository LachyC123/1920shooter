// Base object, platforms, shrines, Rites currency, bullets, and the level
// itself (geometry + constructivist background composition).

class GameObject {
  constructor(x, y, w, h) {
    this.x = x; this.y = y; this.width = w; this.height = h;
    this.dead = false;
  }
  get cx() { return this.x + this.width / 2; }
  get cy() { return this.y + this.height / 2; }
  intersects(o) {
    return this.x < o.x + o.width && this.x + this.width > o.x &&
           this.y < o.y + o.height && this.y + this.height > o.y;
  }
}

class Bullet extends GameObject {
  constructor(x, y, vx, vy, opts) {
    super(x - 3, y - 3, 6, 6);
    const o = opts || {};
    this.vx = vx; this.vy = vy;
    this.fromPlayer = !!o.fromPlayer;
    this.damage = o.damage || 10;
    this.ink = o.ink || (this.fromPlayer ? 'ink' : 'blood');
    this.isBomb = !!o.isBomb;
    this.gravity = o.gravity || (this.isBomb ? 900 : 0);
    this.life = o.life || 2.2;
    this.trail = 0;
  }
  update(dt) {
    this.life -= dt;
    if (this.life <= 0) { this.dead = true; return; }
    this.vy += this.gravity * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.trail -= dt;
    if (this.trail <= 0 && !this.isBomb) {
      this.trail = 0.03;
      // speck trail in own ink
      const c = Riso.L(this.ink);
      c.globalAlpha = 0.5;
      c.fillStyle = PAL[this.ink];
      c.fillRect(this.cx - 1, this.cy - 1, 2, 2);
      c.globalAlpha = 1;
    }
  }
  draw() {
    if (this.isBomb) {
      const c = Riso.L('ink');
      c.save();
      c.translate(this.cx, this.cy);
      c.rotate(this.vx * 0.004 + this.vy * 0.002);
      c.fillStyle = Riso.pat('ink', 0.92, 'dot');
      c.fillRect(-7, -7, 14, 14);
      c.restore();
      Riso.line('blood', this.cx, this.cy - 9, this.cx + 4, this.cy - 13, 2);
    } else {
      // a hard slug: rectangle along velocity
      const a = Math.atan2(this.vy, this.vx);
      const c = Riso.L(this.ink);
      c.save();
      c.translate(this.cx, this.cy);
      c.rotate(a);
      c.fillStyle = PAL[this.ink];
      c.fillRect(-7, -2.4, 14, 4.8);
      c.restore();
    }
  }
}

class Platform extends GameObject {
  constructor(x, y, w, h, ink) {
    super(x, y, w, h);
    this.ink = ink || 'ink';
    this.seed = Math.random() * 10;
  }
  draw() {
    // slab: dense ink hatch, red top rule, ochre under-print offset
    Riso.rect('ochre', 0.5, this.x + 4, this.y + 4, this.width, this.height, 'hatch');
    Riso.rect('ink', 0.9, this.x, this.y, this.width, this.height, 'dot');
    // the red rule breaks where the press skipped
    const s = this.seed;
    const gapX = this.x + (s * 73 % (this.width - 30)) + 8;
    Riso.rect('blood', 0.95, this.x, this.y, gapX - this.x, 3);
    Riso.rect('blood', 0.95, gapX + 14 + (s * 7 % 9), this.y, this.x + this.width - gapX - 14, 3);
    // chipped corners and edge nicks — no slab came off the form clean
    const c = Riso.L('bone');
    c.fillStyle = PAL.bone;
    if ((s * 10 | 0) % 3 !== 0) c.fillRect(this.x - 1, this.y - 1, 4 + s * 2 % 5, 4);
    if ((s * 10 | 0) % 4 !== 1) c.fillRect(this.x + this.width - 5 - (s * 3 % 4), this.y + this.height - 4, 6, 5);
    c.fillRect(this.x + (s * 131 % (this.width - 20)) + 10, this.y + this.height - 2, 5 + s % 6, 3);
    // rivet marks
    for (let rx = this.x + 10; rx < this.x + this.width - 6; rx += 34) {
      c.fillRect(rx, this.y + this.height / 2 - 1.5, 3, 3);
    }
  }
}

// Checkpoint shrine: an agit-prop obelisk. Rest to bank progress — refills
// ammo & HP, respawns every enemy.
class Shrine extends GameObject {
  constructor(x, y) {
    super(x, y, 44, 96);
    this.lit = false;
    this.pulse = Math.random() * 6;
  }
  activate() { this.lit = true; }
  update(dt) { this.pulse += dt; }
  draw() {
    const x = this.x, y = this.y, w = this.width, h = this.height;
    // ochre under-slab
    Riso.poly('ochre', 0.55, [[x - 6, y + h], [x + w + 6, y + h], [x + w - 2, y + h - 12], [x + 2, y + h - 12]]);
    // obelisk
    Riso.poly('ink', 0.92, [[x + 6, y + h - 10], [x + w - 6, y + h - 10], [x + w - 12, y + 8], [x + 12, y + 8]]);
    // red star crest
    const flick = this.lit ? (Math.sin(this.pulse * 6) * 0.5 + 0.5) : 0;
    if (this.lit) {
      Riso.star('blood', 0.95, x + w / 2, y - 2, 13 + flick * 2, 5, this.pulse * 0.4);
      // votive smoke
      if (Math.random() < 0.12) G.particles.smoke(x + w / 2, y + 2, 0, -34, 1, 'blood');
      // radiant rules
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i - 2) * 0.35;
        Riso.line('blood', x + w / 2 + Math.cos(a) * 18, y - 2 + Math.sin(a) * 18,
          x + w / 2 + Math.cos(a) * (26 + flick * 6), y - 2 + Math.sin(a) * (26 + flick * 6), 2);
      }
    } else {
      Riso.star('ink', 0.6, x + w / 2, y - 2, 12, 5, 0);
    }
    // stencil letters down the shaft
    Riso.text('bone', 1, 'МИР', x + w / 2, y + 40, 13, { align: 'center' });
    Riso.text('bone', 1, 'ТРУД', x + w / 2, y + 58, 11, { align: 'center' });
    // rivet seam + votive plaque
    const cb = Riso.L('bone');
    cb.fillStyle = PAL.bone;
    cb.fillRect(x + 10, y + 70, 2, 2);
    cb.fillRect(x + w - 12, y + 70, 2, 2);
    Riso.rect('ochre', 0.9, x + 8, y + 76, w - 16, 8);
    Riso.line('ink', x + 11, y + 79, x + w - 11, y + 79, 1.2);
    Riso.line('ink', x + 11, y + 82, x + w - 16, y + 82, 1.2);
    // candle cluster at the base, flames guttering
    for (let i = 0; i < 3; i++) {
      const cx2 = x - 8 + i * 6;
      const ch = 5 + (i * 13 % 5);
      cb.fillRect(cx2, y + h - ch, 3, ch);
      if (this.lit) Riso.rect('blood', 0.95, cx2 + 0.5, y + h - ch - 3 - Math.sin(this.pulse * 9 + i * 2) * 1.2, 2, 3);
    }
    // offerings: a rifle laid flat and a helmet
    Riso.rect('ink', 0.9, x + w + 4, y + h - 4, 22, 2.4);
    Riso.poly('ink', 0.9, [[x + w + 8, y + h - 4], [x + w + 20, y + h - 4], [x + w + 14, y + h - 10]]);
  }
}

// A single Rites pickup that scatters from kills.
class Rites extends GameObject {
  constructor(x, y, amount) {
    super(x - 5, y - 5, 10, 10);
    this.amount = amount;
    this.vx = (Math.random() - 0.5) * 220;
    this.vy = -220 - Math.random() * 130;
    this.spin = Math.random() * Math.PI;
    this.magnet = false;
    this.life = 25;
  }
  update(dt) {
    this.life -= dt;
    if (this.life <= 0) { this.dead = true; return; }
    const p = G.player;
    if (p && !p.dead) {
      const dx = p.cx - this.cx, dy = p.cy - this.cy;
      const d = Math.hypot(dx, dy);
      if (d < 90) this.magnet = true;
      if (this.magnet) {
        this.vx += (dx / (d || 1)) * 2600 * dt;
        this.vy += (dy / (d || 1)) * 2600 * dt;
        this.vx *= 0.9; this.vy *= 0.9;
      }
      if (d < 22) {
        this.dead = true;
        p.rites += this.amount;
        G.particles.hitSpark(this.cx, this.cy, 'ochre');
        return;
      }
    }
    if (!this.magnet) {
      this.vy += 1500 * dt;
      this.vx *= 0.99;
    }
    this.x += this.vx * dt; this.y += this.vy * dt;
    if (this.y + this.height > G.groundY) { this.y = G.groundY - this.height; this.vy *= -0.4; this.vx *= 0.8; }
    this.spin += dt * 7;
  }
  draw() {
    const c = Riso.L('ochre');
    c.save();
    c.translate(this.cx, this.cy);
    c.rotate(this.spin);
    c.fillStyle = PAL.ochre;
    c.fillRect(-4, -4, 8, 8);
    c.restore();
    const ci = Riso.L('ink');
    ci.save();
    ci.translate(this.cx, this.cy);
    ci.rotate(this.spin);
    ci.strokeStyle = PAL.ink;
    ci.lineWidth = 1.6;
    ci.strokeRect(-4, -4, 8, 8);
    ci.restore();
  }
}

// The corpse-run pile: all Rites dropped at the site of death.
class RitesPile extends GameObject {
  constructor(x, y, amount) {
    super(x - 16, y - 16, 32, 32);
    this.amount = amount;
    this.pulse = 0;
    this.y = Math.min(this.y, G.groundY - 30);
  }
  update(dt) {
    this.pulse += dt;
    const p = G.player;
    if (p && !p.dead && this.intersects(p)) {
      this.dead = true;
      p.rites += this.amount;
      G.recoveredPile();
    }
  }
  draw() {
    const t = this.pulse;
    const x = this.cx, y = G.groundY - 14;
    // a candle-lit heap of ochre squares under a red seal
    Riso.circle('ink', 0.5, x, G.groundY - 4, 20 + Math.sin(t * 3) * 2, 'dot');
    for (let i = 0; i < 5; i++) {
      const a = i * 2.4 + 1;
      Riso.rect('ochre', 0.9, x - 10 + (i * 17 % 22), y - (i * 11 % 14), 8, 8);
      void a;
    }
    Riso.star('blood', 0.95, x, y - 22 + Math.sin(t * 2.4) * 3, 10, 5, t);
    if (Math.random() < 0.1) G.particles.smoke(x, y - 22, 0, -26, 1, 'blood');
    Riso.text('blood', 1, 'ВЕРНИ', x, y - 38, 11, { align: 'center' });
  }
}

// ---------------------------------------------------------------------------
// Level: geometry, spawns, and the printed backdrop.
const Level = {
  worldW: 6400,
  groundY: 620,
  bossGateX: 4650,
  bossArena: { left: 4700, right: 6300 },

  platforms() {
    const specs = [
      [300, 500, 174, 20], [548, 424, 132, 16], [792, 502, 216, 18],
      [1082, 464, 168, 22], [1338, 374, 126, 16], [1556, 481, 238, 18],
      [1922, 404, 148, 20], [2138, 502, 194, 16], [2422, 431, 170, 18],
      [2678, 354, 152, 16], [2942, 471, 212, 22], [3196, 414, 186, 18],
      [3502, 492, 148, 16], [3758, 394, 234, 20], [4082, 464, 166, 18],
      [4318, 397, 158, 16],
      // boss arena side platforms
      [4812, 462, 198, 20], [5992, 458, 182, 18], [5338, 377, 252, 22]
    ];
    return specs.map(s => new Platform(...s));
  },

  shrines() {
    return [
      new Shrine(130, this.groundY - 96),
      new Shrine(1720, this.groundY - 96),
      new Shrine(3420, this.groundY - 96),
      new Shrine(4520, this.groundY - 96)
    ];
  },

  enemies() {
    const g = this.groundY;
    return [
      new Grunt(720, g - 56),
      new Grunt(1140, 468 - 56),
      new Cleaver(1460, g - 60),
      new Sniper(1640, 478 - 52),
      new Grunt(1990, 408 - 56),
      new Bomber(2220, 210),
      new Cleaver(2510, g - 60),
      new Grunt(2760, 358 - 56),
      new Sniper(3060, g - 52),
      new Cleaver(3310, 418 - 60),
      new Bomber(3620, 230),
      new Grunt(3830, 398 - 56),
      new Sniper(4110, 468 - 52),
      new Cleaver(4230, g - 60),
      new Bomber(4420, 200)
    ];
  },

  // Build the decor catalogue once: every item carries a parallax factor,
  // a width for culling, and its own print routine.
  ensureDecor() {
    if (this._decor) return;
    const D = [];
    const add = (x, w, p, fn) => D.push({ x, w, p, fn });
    const bone = () => { const c = Riso.L('bone'); c.fillStyle = PAL.bone; return c; };

    // --- far skyline band (p 0.62): rooflines, towers, cranes -------------
    const sky = [
      (x, g) => { // sawtooth factory roof with lit windows
        Riso.poly('ink', 0.5, [
          [x, g], [x, g - 120], [x + 40, g - 156], [x + 40, g - 120],
          [x + 80, g - 156], [x + 80, g - 120], [x + 120, g - 156],
          [x + 120, g - 120], [x + 150, g - 132], [x + 150, g]
        ], 'hatch');
        for (let i = 0; i < 4; i++) Riso.rect('ochre', 0.85, x + 12 + i * 34, g - 104, 9, 14);
      },
      (x, g) => { // water tower on crossed legs
        Riso.line('ink', x + 4, g, x + 34, g - 96, 3);
        Riso.line('ink', x + 44, g, x + 14, g - 96, 3);
        Riso.line('ink', x + 2, g - 34, x + 46, g - 34, 2);
        Riso.rect('ink', 0.55, x + 6, g - 148, 36, 52, 'hatch');
        Riso.poly('ink', 0.55, [[x + 2, g - 148], [x + 46, g - 148], [x + 24, g - 168]]);
        Riso.rect('blood', 0.8, x + 6, g - 128, 36, 7);
      },
      (x, g) => { // construction crane
        Riso.rect('ink', 0.5, x + 20, g - 190, 9, 190, 'hatch');
        for (let i = 0; i < 5; i++) Riso.line('ink', x + 20, g - 30 - i * 38, x + 29, g - 62 - i * 38, 1.6);
        Riso.line('ink', x - 34, g - 186, x + 96, g - 196, 4);
        Riso.line('ink', x + 24, g - 214, x + 90, g - 196, 1.6);
        Riso.line('ink', x + 24, g - 214, x - 30, g - 186, 1.6);
        Riso.line('ink', x + 80, g - 195, x + 80, g - 148, 1.4);
        Riso.rect('ochre', 0.9, x + 76, g - 148, 9, 10);
        Riso.rect('ink', 0.7, x - 40, g - 192, 18, 12);
      },
      (x, g) => { // gasometer drum
        Riso.rect('ink', 0.45, x, g - 110, 92, 110, 'dot');
        const c = bone();
        for (let i = 1; i < 4; i++) c.fillRect(x + i * 23, g - 106, 1.2, 102);
        c.fillRect(x, g - 78, 92, 1.4);
        Riso.rect('blood', 0.7, x, g - 116, 92, 8);
      }
    ];
    for (let i = 0; i < 9; i++) add(80 + i * 430 + (i * 137 % 90), 200, 0.62, sky[i % 4]);

    // --- mid band (p 0.72): smokestacks, gears, strung banners ------------
    const stacks = [150, 1250, 2260, 3170, 4750, 5600];
    for (let i = 0; i < stacks.length; i++) {
      const hh = 200 + (i % 3) * 40;
      add(stacks[i] * 0.9, 90, 0.72, (x, g) => {
        Riso.poly('ink', 0.62, [[x, g], [x + 64, g], [x + 50, g - hh], [x + 14, g - hh]], 'hatch');
        Riso.rect('blood', 0.8, x + 8, g - hh + 16, 52, 12);
        const c = bone();
        c.fillRect(x + 30, g - hh + 34, 2, hh - 60); // ladder rail
        for (let r = 0; r < 6; r++) c.fillRect(x + 27, g - hh + 44 + r * (hh - 80) / 5, 8, 1.4);
        const t = performance.now() / 1000 + i * 7;
        for (let s = 0; s < 4; s++) {
          const sy2 = g - hh - 14 - s * 26;
          const sx2 = x + 32 + Math.sin(t * 0.5 + s) * (8 + s * 7) + s * 9;
          Riso.circle('ink', 0.3 - s * 0.05, sx2, sy2, 11 + s * 5);
        }
      });
    }
    const gearSpec = [[900, 250, 46, 1], [2250, 210, 36, -1.4], [3480, 190, 52, 0.8]];
    for (const [gx, gy, gr, gs] of gearSpec) {
      add(gx, gr * 2.4, 0.72, (x) => {
        const t = performance.now() / 2400 * gs;
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2 + t;
          Riso.rect('ink', 0.55, x + gr + Math.cos(a) * gr - 5, gy + Math.sin(a) * gr - 5, 10, 10);
        }
        Riso.ring('ink', 0.6, x + gr, gy, gr, 8);
        Riso.circle('blood', 0.55, x + gr, gy, gr * 0.32);
      });
    }
    const bannerSpec = [[640, 100, 250, 'СЛАВА ТРУДУ', 0], [2540, 92, 236, 'ЖЕЛЕЗО И КРОВЬ', 9]];
    for (const [bx, by, bw, txt, sag] of bannerSpec) {
      add(bx - 40, bw + 80, 0.72, (x) => {
        const xx = x + 40;
        Riso.poly('blood', 0.82, [[xx, by], [xx + bw, by - 14 - sag], [xx + bw, by + 48 - sag], [xx, by + 66]]);
        Riso.text('bone', 1, txt, xx + bw / 2, by + 34 - sag * 0.5, 26, { align: 'center', rot: -0.045 - sag * 0.004 });
        Riso.line('ink', xx - 30, by - 8, xx, by + 2, 3);
        Riso.line('ink', xx + bw, by - 12 - sag, xx + bw + 30, by - 22 - sag, 3);
      });
    }

    // --- world plane (p 1): poles + wires, hoardings, rubble, barrels -----
    for (let i = 0; i < 12; i++) {
      const span = 520;
      add(230 + i * span, span, 1, (x, g) => {
        Riso.rect('ink', 0.9, x, g - 172, 5, 172);
        Riso.rect('ink', 0.9, x - 12, g - 166, 29, 4);
        Riso.rect('ink', 0.9, x - 8, g - 152, 21, 3.4);
        const c = bone();
        c.fillRect(x - 11, g - 169, 2.4, 2.4);
        c.fillRect(x + 13, g - 169, 2.4, 2.4);
        const ci = Riso.L('ink');
        ci.strokeStyle = PAL.ink;
        ci.lineWidth = 1.4;
        ci.beginPath();
        ci.moveTo(x + 2, g - 165);
        ci.quadraticCurveTo(x + span / 2, g - 136, x + span + 2, g - 165);
        ci.stroke();
        if (i % 2 === 0) { // pennant flags on alternate spans
          for (let p2 = 1; p2 < 5; p2++) {
            const t2 = p2 / 5;
            const wy = g - 165 + 2 * (1 - t2) * t2 * 2 * 29;
            Riso.poly('blood', 0.85, [
              [x + span * t2, wy], [x + span * t2 + 7, wy],
              [x + span * t2 + 3.5, wy + 9]
            ]);
          }
        }
      });
    }
    const hoardings = [860, 2050, 3260, 4460];
    for (let i = 0; i < hoardings.length; i++) {
      add(hoardings[i], 110, 1, (x, g) => {
        Riso.rect('ink', 0.9, x + 6, g - 96, 6, 96);
        Riso.rect('ink', 0.9, x + 88, g - 96, 6, 96);
        Riso.rect('ink', 0.92, x, g - 100, 100, 66);
        // pasted bill: bright paper, red wedge, black arc, text bars
        const c = bone();
        c.fillRect(x + 6, g - 94, 88, 54);
        Riso.poly('blood', 0.9, [[x + 8, g - 92], [x + 52, g - 92], [x + 8, g - 48]]);
        Riso.ring('ink', 0.9, x + 66, g - 68, 14, 4);
        Riso.rect('ink', 0.95, x + 12, g - 52, 50, 4);
        Riso.rect('ink', 0.95, x + 12, g - 46, 34, 3);
        // torn corner
        Riso.poly('ink', 0.92, [[x + 94, g - 94], [x + 94, g - 72], [x + 78, g - 94]]);
        if (i % 2 === 1) Riso.poly('blood', 0.5, [[x + 6, g - 44], [x + 30, g - 44], [x + 6, g - 60]], 'hatch');
      });
    }
    const rubbleAt = [520, 1660, 2870, 3980, 5210];
    for (const rx of rubbleAt) {
      add(rx, 90, 1, (x, g) => {
        Riso.poly('ink', 0.8, [[x, g], [x + 26, g - 22], [x + 44, g - 8], [x + 52, g]]);
        Riso.poly('ochre', 0.7, [[x + 30, g], [x + 48, g - 16], [x + 70, g]], 'hatch');
        Riso.poly('ink', 0.85, [[x + 54, g], [x + 66, g - 12], [x + 84, g]]);
        Riso.rect('blood', 0.8, x + 20, g - 6, 12, 6);
        const c = bone();
        c.fillRect(x + 34, g - 12, 6, 1.4); // rebar glint
      });
    }
    const barrelsAt = [430, 1230, 2320, 3115, 4210];
    for (const bx of barrelsAt) {
      add(bx, 60, 1, (x, g) => {
        Riso.rect('ochre', 0.85, x, g - 34, 26, 34, 'hatch');
        Riso.rect('ink', 0.9, x - 1, g - 26, 28, 4);
        Riso.rect('ink', 0.9, x - 1, g - 12, 28, 4);
        const c = bone();
        c.fillRect(x + 4, g - 33, 2, 32);
        Riso.rect('ink', 0.85, x + 30, g - 22, 20, 22, 'dot'); // crate beside
        Riso.line('ink', x + 30, g - 22, x + 50, g, 1.6);
        Riso.star('blood', 0.9, x + 40, g - 11, 5, 5, 0);
      });
    }
    this._decor = D;
  },

  // Backdrop printed fresh every frame (cheap: pattern fills).
  drawBackground(camX) {
    const W = this.worldW, g = this.groundY;
    // vast diagonal cyan sky wedge (parallax 0.5)
    const px = camX * 0.5;
    Riso.poly('cyan', 0.28, [
      [px - 200, 0], [px + 2300, 0], [px + 1250, 330], [px - 200, 240]
    ]);
    Riso.poly('cyan', 0.22, [
      [px + 2700, 0], [px + 4400, 0], [px + 4400, 260], [px + 3400, 380]
    ]);
    // ochre horizon band
    Riso.poly('ochre', 0.4, [[px - 200, 400], [px + 4600, 384], [px + 4600, 470], [px - 200, 505]], 'hatch');
    // the agit sun: red halftone disc with hard rays
    const sx = px + 430, sy = 130;
    Riso.circle('blood', 0.72, sx, sy, 84);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      Riso.poly('blood', 0.85, [
        [sx + Math.cos(a) * 96, sy + Math.sin(a) * 96],
        [sx + Math.cos(a + 0.06) * 150, sy + Math.sin(a + 0.06) * 150],
        [sx + Math.cos(a - 0.06) * 150, sy + Math.sin(a - 0.06) * 150]
      ]);
    }
    // dense layered decor, culled to the camera
    this.ensureDecor();
    const vis = [];
    for (const d of this._decor) {
      const dx = d.x + camX * (1 - d.p);
      if (dx + d.w < camX - 80 || dx > camX + 1360) continue;
      vis.push([d, dx]);
    }
    for (const [d, dx] of vis) d.fn(dx, g);
    // boss arena backdrop: a red cathedral wedge, not a wall
    const aL = this.bossArena.left - 60, aR = this.bossArena.right + 60;
    Riso.poly('blood', 0.16, [[aL, g], [aL + 500, 0], [aR, 0], [aR, g]], 'hatch');
    Riso.poly('blood', 0.32, [[aL + 900, g], [aL + 1250, 0], [aR, 0], [aR, g]], 'dot');
    Riso.star('blood', 0.6, 5500, 210, 110, 5, 0.2);
    Riso.text('ink', 0.95, 'ЛИТУРГИЯ', 5220, 160, 54, { rot: -0.06 });
    for (let i = 0; i < 4; i++) {
      const x = this.bossArena.left + 160 + i * 380;
      Riso.poly('ink', 0.45, [[x, g], [x + 20, g], [x + 17, 60], [x + 3, 60]], 'hatch');
      Riso.rect('blood', 0.7, x - 4, 60, 28, 10);
      // hanging liturgical banner with fringe, swaying
      if (i % 2 === 0) {
        const sway = Math.sin(performance.now() / 1300 + i) * 3;
        Riso.poly('blood', 0.85, [
          [x + 34, 74], [x + 74, 74],
          [x + 74 + sway, 218], [x + 34 + sway, 218]
        ]);
        Riso.star('bone', 1, x + 54 + sway * 0.7, 130, 11, 5, 0);
        Riso.text('bone', 1, 'ЖГИ', x + 54 + sway * 0.9, 186, 15, { align: 'center' });
        for (let fz = 0; fz < 5; fz++) {
          Riso.poly('blood', 0.85, [
            [x + 34 + fz * 8 + sway, 218], [x + 42 + fz * 8 + sway, 218],
            [x + 38 + fz * 8 + sway * 1.1, 230]
          ]);
        }
      }
      // votive candles at the column feet
      const cb2 = Riso.L('bone');
      cb2.fillStyle = PAL.bone;
      for (let cn = 0; cn < 4; cn++) {
        const ch2 = 4 + (cn * 7 % 6);
        cb2.fillRect(x + 26 + cn * 5, g - ch2, 2.6, ch2);
        Riso.rect('blood', 0.95, x + 26.5 + cn * 5, g - ch2 - 3, 1.8, 2.6);
      }
    }
    // ground slab; the red rule is a worn stripe, not an unbroken vector
    Riso.rect('ink', 0.88, -80, g, W + 160, 720 - g, 'dot');
    for (let x = -80; x < W + 160; x += 210) {
      const wob = Math.sin(x * 0.7) * 30;
      Riso.rect('blood', 0.95, x, g, 174 + wob, 4);
    }
    Riso.rect('ochre', 0.4, -80, g + 10, W + 160, 26, 'hatch');
    // foreground mile-marks, stamped a little crooked
    for (let x = 0; x < W; x += 400) {
      Riso.text('bone', 1, String(x / 100 | 0).padStart(2, '0'), x, g + 58, 22, { rot: Math.sin(x * 1.7) * 0.05 });
    }
  }
};
