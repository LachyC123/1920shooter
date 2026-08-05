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
    Riso.rect('blood', 0.95, this.x, this.y, this.width, 3);
    // rivet marks
    const c = Riso.L('bone');
    c.fillStyle = PAL.bone;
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
      [300, 500, 170, 18], [560, 428, 140, 18], [780, 498, 200, 18],
      [1090, 468, 180, 18], [1330, 378, 140, 18], [1570, 478, 220, 18],
      [1910, 408, 160, 18], [2150, 498, 180, 18], [2410, 428, 180, 18],
      [2690, 358, 160, 18], [2930, 468, 200, 18], [3210, 418, 180, 18],
      [3490, 488, 160, 18], [3770, 398, 220, 18], [4070, 468, 180, 18],
      [4330, 400, 150, 18],
      // boss arena side platforms
      [4820, 460, 190, 18], [5980, 460, 190, 18], [5350, 380, 240, 18]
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
    // smokestacks (parallax 0.72)
    const p2 = camX * 0.72;
    const stacks = [150, 1250, 2260, 3170, 4750, 5600];
    for (let i = 0; i < stacks.length; i++) {
      const x = p2 + stacks[i] * 0.9;
      const h = 200 + (i % 3) * 40;
      Riso.poly('ink', 0.62, [[x, g], [x + 64, g], [x + 50, g - h], [x + 14, g - h]], 'hatch');
      Riso.rect('blood', 0.8, x + 8, g - h + 16, 52, 12);
      // drifting chimney smoke — cheap printed puffs
      const t = performance.now() / 1000 + i * 7;
      for (let s = 0; s < 4; s++) {
        const sy2 = g - h - 14 - s * 26;
        const sx2 = x + 32 + Math.sin(t * 0.5 + s) * (8 + s * 7) + s * 9;
        Riso.circle('ink', 0.3 - s * 0.05, sx2, sy2, 11 + s * 5);
      }
    }
    // gears
    const gearAt = (x, y, r, t) => {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + t;
        Riso.rect('ink', 0.55, x + Math.cos(a) * r - 5, y + Math.sin(a) * r - 5, 10, 10);
      }
      Riso.ring('ink', 0.6, x, y, r, 8);
      Riso.circle('blood', 0.55, x, y, r * 0.32);
    };
    const gt = performance.now() / 2400;
    gearAt(p2 + 900, 250, 46, gt);
    gearAt(p2 + 2250, 210, 36, -gt * 1.4);
    gearAt(p2 + 3480, 190, 52, gt * 0.8);
    // agit banners strung high
    const banner = (x, y, w, txt) => {
      Riso.poly('blood', 0.82, [[x, y], [x + w, y - 14], [x + w, y + 48], [x, y + 66]]);
      Riso.text('bone', 1, txt, x + w / 2, y + 34, 26, { align: 'center', rot: -0.045 });
      Riso.line('ink', x - 30, y - 8, x, y + 2, 3);
      Riso.line('ink', x + w, y - 12, x + w + 30, y - 22, 3);
    };
    banner(p2 + 640, 100, 250, 'СЛАВА ТРУДУ');
    banner(p2 + 2540, 92, 250, 'ЖЕЛЕЗО И КРОВЬ');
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
    }
    // ground slab
    Riso.rect('ink', 0.88, -80, g, W + 160, 720 - g, 'dot');
    Riso.rect('blood', 0.95, -80, g, W + 160, 4);
    Riso.rect('ochre', 0.4, -80, g + 10, W + 160, 26, 'hatch');
    // foreground mile-marks
    for (let x = 0; x < W; x += 400) {
      Riso.text('bone', 1, String(x / 100 | 0).padStart(2, '0'), x, g + 58, 22);
    }
  }
};
