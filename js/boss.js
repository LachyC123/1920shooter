// ЧУГУННЫЙ ПРОРОК — The Cast-Iron Prophet. Three phases, each with its own
// arena hazard:
//   I   — steam vents erupt from fixed floor grates (cyan geysers)
//   II  — the cathedral roof sheds ochre debris (marked drop-lines)
//   III — liturgical fire: red ink pillars ignite across the floor
// Every attack telegraphs. Parry the swipe, dodge the rest.

class Boss extends Enemy {
  constructor(x, y) {
    super(x, y, 120, 170);
    this.hp = this.hpMax = 2400;
    this.rites = 300;
    this.phase = 1;
    this.awake = false;
    this.action = 'idle';
    this.actionT = 1.6;
    this.data = {};
    this.walk = 0;
    this.facing = -1;
    this.hazards = [];
    this.hazardT = 0;
    this.vents = [4850, 5250, 5650, 6050]; // phase-1 steam grates
    this.beamA = 0;
  }

  hit(dmg, dirX) {
    if (this.dead || !this.awake) return;
    this.hp -= dmg;
    this.hitFlash = 0.14;
    G.particles.blood(this.cx + (Math.random() - 0.5) * 60, this.cy + (Math.random() - 0.5) * 60, Math.atan2(-0.5, dirX || 0.01), 5);
    if (this.phase === 1 && this.hp <= this.hpMax * 0.66) this.enterPhase(2);
    else if (this.phase === 2 && this.hp <= this.hpMax * 0.33) this.enterPhase(3);
    if (this.hp <= 0) this.die();
  }

  enterPhase(n) {
    this.phase = n;
    this.action = 'idle';
    this.actionT = 1.4;
    this.hazards.length = 0;
    this.hazardT = 0;
    G.particles.explosion(this.cx, this.cy, 2.2, 'blood');
    G.whiteFlash(0.06);
    G.hitstop(0.09);
    G.shakeFromDamage(40, this.cx, this.cy);
    G.toast(n === 2 ? 'ФАЗА II — ОБВАЛ' : 'ФАЗА III — ОГОНЬ');
  }

  die() {
    if (this.dead) return;
    this.dead = true;
    this.hazards.length = 0;
    G.dropRites(this.cx, this.cy, this.rites);
    G.onBossDefeated(this.cx, this.cy);
  }

  update(dt) {
    this.baseUpdate(dt);
    if (this.dead) return;
    if (!this.awake) return;
    const p = G.player;
    if (!p) return;
    const dx = p.cx - this.cx;
    if (this.action === 'idle' || this.action === 'volley') this.facing = dx > 0 ? 1 : -1;
    this.actionT -= dt;

    switch (this.action) {
      case 'idle': {
        const spd = this.phase === 1 ? 46 : this.phase === 2 ? 76 : 112;
        this.vx += (this.facing * spd - this.vx) * Math.min(1, dt * 3);
        if (Math.abs(this.vx) > 8) this.walk += dt * 3.4;
        if (this.actionT <= 0) this.pickAction(p);
        break;
      }
      case 'windup': {
        this.vx *= 0.86;
        if (this.data.next === 'beam' && p) {
          const ta = Math.atan2(p.cy - (this.cy - 30), p.cx - this.cx);
          this.beamA += (ta - this.beamA) * Math.min(1, dt * 5);
        }
        if (this.actionT <= 0) this.beginAttack(p);
        break;
      }
      case 'volley': {
        this.vx *= 0.9;
        if (this.data.shots > 0 && this.actionT <= 0) {
          this.data.shots--;
          this.actionT = 0.09;
          const base = Math.atan2(p.cy - (this.cy - 30), p.cx - this.cx);
          const a = base + (this.data.shots - this.data.total / 2) * 0.13;
          const mx = this.cx + this.facing * 44, my = this.cy - 30;
          G.addBullet(new Bullet(mx, my, Math.cos(a) * 430, Math.sin(a) * 430, { damage: 14 }));
          G.particles.muzzleFlash(mx, my, a, true);
        }
        if (this.data.shots <= 0 && this.actionT <= 0) this.rest(0.9);
        break;
      }
      case 'slam': {
        if (!this.data.landed && this.onGround && this.data.airborne) {
          this.data.landed = true;
          G.particles.explosion(this.cx, this.y + this.height, 1.8, 'ochre');
          G.shakeFromDamage(46, this.cx, this.cy);
          G.hitstop(0.05);
          if (p.onGround && Math.abs(p.cx - this.cx) < 210 && p.iFrames <= 0) p.takeDamage(24, Math.sign(p.cx - this.cx) || 1);
          if (this.phase === 3) {
            // phase-3 slams send a travelling floor shockwave both ways
            this.hazards.push({ type: 'wave', x: this.cx - 60, dir: -1, t: 2 });
            this.hazards.push({ type: 'wave', x: this.cx + 60, dir: 1, t: 2 });
          }
        }
        if (!this.onGround) this.data.airborne = true;
        if (this.actionT <= 0) this.rest(1.1);
        break;
      }
      case 'swipe': {
        // lunging melee swing — the parry showcase
        this.vx = this.facing * 430;
        if (!this.data.struck && this.actionT <= 0.16) {
          this.data.struck = true;
          const hx = this.cx + this.facing * 80;
          if (!p.dead && Math.abs(p.cx - hx) < 70 && Math.abs(p.cy - this.cy) < 90) {
            if (p.parryActive()) {
              if (p.parryPerfect()) {
                p.onPerfectParry(this.cx + this.facing * 60, this.cy - 10);
                this.stagger = 1.6;
                this.hit(60, -this.facing); // punish window
              }
              this.vx = -this.facing * 260;
            } else {
              p.takeDamage(30, this.facing);
            }
          }
        }
        if (this.actionT <= 0) this.rest(1.0);
        break;
      }
      case 'beam': {
        this.vx *= 0.8;
        if (!this.data.fired) {
          this.data.fired = true;
          const sx = this.cx + this.facing * 40, sy = this.cy - 30;
          G.particles.explosion(sx, sy, 0.9, 'blood');
          G.shakeFromDamage(30, sx, sy);
          const nx = -Math.sin(this.beamA), ny = Math.cos(this.beamA);
          const dxp = p.cx - sx, dyp = p.cy - sy;
          const perp = Math.abs(dxp * nx + dyp * ny);
          const along = dxp * Math.cos(this.beamA) + dyp * Math.sin(this.beamA);
          if (perp < 26 && along > 0 && along < 1200 && !p.dead) p.takeDamage(28, this.facing);
        }
        if (this.actionT <= 0) this.rest(1.2);
        break;
      }
      case 'rest':
        this.vx *= 0.9;
        if (this.actionT <= 0) { this.action = 'idle'; this.actionT = 0.3; }
        break;
    }

    this.updateHazards(dt, p);
    this.physics(dt);
    // stay in arena
    if (this.x < Level.bossArena.left) this.x = Level.bossArena.left;
    if (this.x + this.width > Level.bossArena.right) this.x = Level.bossArena.right - this.width;
  }

  rest(t) { this.action = 'rest'; this.actionT = t; this.data = {}; }

  pickAction(p) {
    const dist = Math.abs(p.cx - this.cx);
    const r = Math.random();
    let next;
    if (dist < 150) next = r < 0.6 ? 'swipe' : 'slam';
    else if (this.phase === 1) next = r < 0.55 ? 'volley' : (r < 0.8 ? 'slam' : 'swipe');
    else if (this.phase === 2) next = r < 0.4 ? 'volley' : (r < 0.65 ? 'beam' : (r < 0.85 ? 'slam' : 'swipe'));
    else next = r < 0.3 ? 'volley' : (r < 0.6 ? 'beam' : (r < 0.85 ? 'slam' : 'swipe'));
    this.action = 'windup';
    this.data = { next };
    // heavier attacks wind up longer; phase 3 is meaner but still readable
    const w = { volley: 0.5, slam: 0.65, swipe: 0.55, beam: 0.9 }[next];
    this.actionT = w * (this.phase === 3 ? 0.85 : 1);
    if (next === 'beam') this.beamA = Math.atan2(p.cy - (this.cy - 30), p.cx - this.cx);
  }

  beginAttack(p) {
    const next = this.data.next;
    this.data = {};
    this.action = next;
    if (next === 'volley') {
      const total = this.phase === 1 ? 5 : this.phase === 2 ? 7 : 9;
      this.data.shots = total; this.data.total = total;
      this.actionT = 0;
    } else if (next === 'slam') {
      this.vy = -760;
      this.vx = this.facing * Math.min(340, Math.abs(p.cx - this.cx) * 1.2);
      this.actionT = 1.6;
    } else if (next === 'swipe') {
      this.actionT = 0.3;
    } else if (next === 'beam') {
      this.actionT = 0.5;
      this.data.fired = false;
    }
  }

  telegraphing() { return this.action === 'windup'; }

  // ---- arena hazards -------------------------------------------------------
  updateHazards(dt, p) {
    this.hazardT -= dt;
    if (this.hazardT <= 0) {
      if (this.phase === 1) {
        this.hazardT = 2.6;
        // two random vents hiss, then erupt
        const picks = this.vents.slice().sort(() => Math.random() - 0.5).slice(0, 2);
        for (const vx of picks) this.hazards.push({ type: 'ventWarn', x: vx, t: 0.8 });
      } else if (this.phase === 2) {
        this.hazardT = 1.5;
        for (let i = 0; i < 2; i++) {
          this.hazards.push({ type: 'debrisWarn', x: Level.bossArena.left + 60 + Math.random() * (Level.bossArena.right - Level.bossArena.left - 120), t: 0.85 });
        }
      } else {
        this.hazardT = 2.3;
        for (let i = 0; i < 3; i++) {
          this.hazards.push({ type: 'fireWarn', x: Level.bossArena.left + 60 + Math.random() * (Level.bossArena.right - Level.bossArena.left - 120), t: 0.9 });
        }
      }
    }

    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      h.t -= dt;
      switch (h.type) {
        case 'ventWarn':
          if (Math.random() < 0.3) G.particles.smoke(h.x, G.groundY - 4, 0, -30, 1, 'ink');
          if (h.t <= 0) { this.hazards.splice(i, 1); this.hazards.push({ type: 'vent', x: h.x, t: 1.1 }); }
          break;
        case 'vent': {
          if (Math.random() < 0.6) G.particles.smoke(h.x + (Math.random() - 0.5) * 16, G.groundY - 100 * (1 - h.t / 1.1), 0, -60, 1, 'cyan');
          const hgt = 150;
          if (p && !p.dead && Math.abs(p.cx - h.x) < 24 && p.cy > G.groundY - hgt && p.iFrames <= 0) {
            if (!h.tick || h.tick <= 0) { p.takeDamage(9, Math.sign(p.cx - h.x) || 1); h.tick = 0.3; }
          }
          if (h.tick) h.tick -= dt;
          if (h.t <= 0) this.hazards.splice(i, 1);
          break;
        }
        case 'debrisWarn':
          if (h.t <= 0) { this.hazards.splice(i, 1); this.hazards.push({ type: 'debris', x: h.x, y: -40, vy: 300, t: 4 }); }
          break;
        case 'debris':
          h.y += h.vy * dt;
          h.vy += 900 * dt;
          if (h.y >= G.groundY - 14) {
            G.particles.explosion(h.x, G.groundY, 1, 'ochre');
            G.shakeFromDamage(16, h.x, G.groundY);
            if (p && !p.dead && Math.abs(p.cx - h.x) < 46 && p.cy > G.groundY - 60) p.takeDamage(18, Math.sign(p.cx - h.x) || 1);
            this.hazards.splice(i, 1);
          }
          break;
        case 'fireWarn':
          if (h.t <= 0) { this.hazards.splice(i, 1); this.hazards.push({ type: 'fire', x: h.x, t: 1.6 }); }
          break;
        case 'fire':
          if (p && !p.dead && Math.abs(p.cx - h.x) < 26 && p.cy > G.groundY - 130 && p.iFrames <= 0) {
            if (!h.tick || h.tick <= 0) { p.takeDamage(8, Math.sign(p.cx - h.x) || 1); h.tick = 0.28; }
          }
          if (h.tick) h.tick -= dt;
          if (Math.random() < 0.3) G.particles.smoke(h.x, G.groundY - 120, 0, -40, 1, 'ink');
          if (h.t <= 0) this.hazards.splice(i, 1);
          break;
        case 'wave': {
          h.x += h.dir * 420 * dt;
          if (Math.random() < 0.5) G.particles.smoke(h.x, G.groundY - 8, 0, -30, 1, 'ochre');
          if (p && !p.dead && p.onGround && Math.abs(p.cx - h.x) < 26 && p.iFrames <= 0) { p.takeDamage(16, h.dir); }
          if (h.t <= 0 || h.x < Level.bossArena.left || h.x > Level.bossArena.right) this.hazards.splice(i, 1);
          break;
        }
      }
    }
  }

  drawHazards() {
    const g = G.groundY;
    for (const h of this.hazards) {
      const blink = ((h.t * 12) | 0) % 2 === 0;
      switch (h.type) {
        case 'ventWarn':
          Riso.rect('cyan', blink ? 0.9 : 0.5, h.x - 18, g - 6, 36, 6, 'hatch');
          break;
        case 'vent': {
          const life = h.t / 1.1;
          const hgt = 150 * Math.min(1, (1 - life) * 4 + 0.3);
          Riso.poly('cyan', 0.75, [
            [h.x - 16, g], [h.x - 8, g - hgt * 0.7], [h.x, g - hgt],
            [h.x + 8, g - hgt * 0.7], [h.x + 16, g]
          ], 'dot');
          Riso.poly('bone', 1, [[h.x - 6, g], [h.x, g - hgt * 0.62], [h.x + 6, g]]);
          break;
        }
        case 'debrisWarn':
          Riso.line('blood', h.x, 30, h.x, g, blink ? 3 : 2, [8, 6]);
          Riso.poly('blood', blink ? 0.95 : 0.55, [[h.x - 14, g - 4], [h.x + 14, g - 4], [h.x, g - 20]]);
          break;
        case 'debris': {
          const c = Riso.L('ochre');
          c.save();
          c.translate(h.x, h.y);
          c.rotate(h.y * 0.02);
          c.fillStyle = Riso.pat('ochre', 0.85, 'hatch');
          c.fillRect(-17, -13, 34, 26);
          c.restore();
          const ci = Riso.L('ink');
          ci.save();
          ci.translate(h.x, h.y);
          ci.rotate(h.y * 0.02);
          ci.strokeStyle = PAL.ink;
          ci.lineWidth = 3;
          ci.strokeRect(-17, -13, 34, 26);
          ci.restore();
          break;
        }
        case 'fireWarn':
          Riso.line('blood', h.x - 20, g - 2, h.x + 20, g - 2, blink ? 4 : 2);
          Riso.line('blood', h.x, g - 110, h.x, g, 2, [5, 5]);
          break;
        case 'fire': {
          const hgt = 120 + Math.sin(h.t * 17) * 12;
          Riso.poly('blood', 0.85, [
            [h.x - 18, g], [h.x - 11, g - hgt * 0.6], [h.x, g - hgt],
            [h.x + 11, g - hgt * 0.6], [h.x + 18, g]
          ]);
          Riso.poly('ochre', 0.8, [
            [h.x - 9, g], [h.x - 5, g - hgt * 0.5], [h.x, g - hgt * 0.72],
            [h.x + 5, g - hgt * 0.5], [h.x + 9, g]
          ]);
          break;
        }
        case 'wave':
          Riso.poly('ochre', 0.9, [[h.x - 20, g], [h.x, g - 34], [h.x + 20, g]], 'hatch');
          Riso.poly('ink', 0.9, [[h.x - 10, g], [h.x, g - 22], [h.x + 10, g]]);
          break;
      }
    }
  }

  // ---- print ---------------------------------------------------------------
  draw() {
    if (this.dead) return;
    this.drawHazards();
    const x = this.x, y = this.y, w = this.width, h = this.height;
    const mid = this.cx;
    const f = this.facing;
    const lean = this.telegraphing() ? -f * (8 + Math.sin(this.actionT * 26) * 3) : 0;
    const sleep = !this.awake;

    // beam telegraph line
    if (this.action === 'windup' && this.data.next === 'beam') {
      const sx = mid + f * 40, sy = this.cy - 30;
      const blink = ((this.actionT * 16) | 0) % 2 === 0;
      Riso.line(blink ? 'blood' : 'cyan', sx, sy, sx + Math.cos(this.beamA) * 1300, sy + Math.sin(this.beamA) * 1300, 3, [12, 6]);
    }
    if (this.action === 'beam' && this.data.fired) {
      const sx = mid + f * 40, sy = this.cy - 30;
      Riso.line('blood', sx, sy, sx + Math.cos(this.beamA) * 1300, sy + Math.sin(this.beamA) * 1300, 16);
      Riso.line('bone', sx, sy, sx + Math.cos(this.beamA) * 1300, sy + Math.sin(this.beamA) * 1300, 5);
    }

    // under-print: blood + cyan slabs, deliberately loose
    Riso.poly('blood', 0.45, [[x + 8 + lean, y + 30], [x + w - 4 + lean, y + 28], [x + w - 14, y + h * 0.78], [x + 16, y + h * 0.78]], 'hatch');
    Riso.poly('cyan', 0.35, [[x + 2 + lean, y + 36], [x + w - 10 + lean, y + 34], [x + w - 20, y + h * 0.74], [x + 10, y + h * 0.74]], 'dot');

    const bone = Riso.L('bone');
    bone.fillStyle = PAL.bone;

    // iron legs — piston columns with visible rods
    const step = Math.sin(this.walk) * 5;
    Riso.rect('ink', 0.93, x + w * 0.13, y + h * 0.7 + Math.max(0, step), w * 0.24, h * 0.3 - Math.max(0, step));
    Riso.rect('ink', 0.93, x + w * 0.62, y + h * 0.7 + Math.max(0, -step), w * 0.24, h * 0.3 - Math.max(0, -step));
    bone.fillRect(x + w * 0.235, y + h * 0.74 + Math.max(0, step), 3, h * 0.2); // piston rods
    bone.fillRect(x + w * 0.725, y + h * 0.74 + Math.max(0, -step), 3, h * 0.2);
    Riso.rect('ochre', 0.9, x + w * 0.11, y + h * 0.94, w * 0.28, 5); // shoe plates
    Riso.rect('ochre', 0.9, x + w * 0.6, y + h * 0.94, w * 0.28, 5);
    // hip-skirt of overlapping armour plates
    for (let i = 0; i < 4; i++) {
      const px2 = x + w * 0.16 + i * w * 0.18;
      Riso.poly('ink', 0.93, [[px2, y + h * 0.72], [px2 + w * 0.15, y + h * 0.72], [px2 + w * 0.12, y + h * 0.8], [px2 + w * 0.03, y + h * 0.8]]);
      bone.fillRect(px2 + w * 0.06, y + h * 0.735, 2, 2);
    }
    // colossal torso wedge with riveted seams
    Riso.poly('ink', 0.93, [
      [x + w * 0.06 + lean, y + h * 0.3], [x + w * 0.94 + lean, y + h * 0.3],
      [x + w * 0.84, y + h * 0.74], [x + w * 0.16, y + h * 0.74]
    ]);
    bone.fillRect(x + w * 0.5 + lean * 0.5 - 0.5, y + h * 0.31, 1.4, h * 0.42); // centre seam
    for (let i = 0; i < 5; i++) {                                                // rivet columns
      bone.fillRect(x + w * 0.14 + lean * 0.8, y + h * (0.34 + i * 0.075), 2.4, 2.4);
      bone.fillRect(x + w * 0.83 + lean * 0.8, y + h * (0.34 + i * 0.075), 2.4, 2.4);
    }
    // shoulder pauldrons crowned with organ pipes
    Riso.rect('ink', 0.93, x - 6 + lean, y + h * 0.27, w * 0.24, h * 0.15);
    Riso.rect('ink', 0.93, x + w * 0.82 + lean, y + h * 0.27, w * 0.24, h * 0.15);
    for (let s = 0; s < 2; s++) {
      const bx = s === 0 ? x - 4 + lean : x + w * 0.84 + lean;
      for (let i = 0; i < 4; i++) {
        const ph = 10 + ((i * 7 + s * 3) % 3) * 7 + (i === 1 ? 12 : 0);
        Riso.rect('ink', 0.93, bx + i * 7, y + h * 0.27 - ph, 5, ph);
        bone.fillRect(bx + i * 7 + 1.4, y + h * 0.27 - ph + 2, 2.2, 4); // pipe mouths
      }
    }
    // exhaust breath from the pipes
    if (this.awake && Math.random() < 0.2) {
      G.particles.smoke(x + (Math.random() < 0.5 ? 4 : w - 4) + lean, y + h * 0.27 - 26, 0, -30, 1, 'ink');
    }
    // mitre head — the prophet's crown, with vent slits
    Riso.poly('ink', 0.93, [
      [mid - w * 0.2 + lean, y + h * 0.3], [mid + w * 0.2 + lean, y + h * 0.3],
      [mid + w * 0.16 + lean, y + h * 0.06], [mid + lean, y - 8], [mid - w * 0.16 + lean, y + h * 0.06]
    ]);
    for (let i = 0; i < 3; i++) {
      bone.fillRect(mid - 8 + i * 7 + lean, y + h * 0.02, 3, 9); // crown vents
    }
    Riso.star('ochre', 0.9, mid + lean, y - 1, 5, 5, 0.2); // crown finial
    // eye-line: blood when hunting, cyan asleep — split into two lamp eyes
    Riso.rect(sleep ? 'cyan' : 'blood', 0.95, mid - w * 0.15 + lean, y + h * 0.16, w * 0.3, 5);
    bone.fillRect(mid - w * 0.09 + lean, y + h * 0.165, 3, 3.6);
    bone.fillRect(mid + w * 0.06 + lean, y + h * 0.165, 3, 3.6);
    // chest: an ochre icon frame around the star, like a carried ikon
    Riso.rect('ochre', 0.9, mid - 24 + lean * 0.5, y + h * 0.38, 48, 4);
    Riso.rect('ochre', 0.9, mid - 24 + lean * 0.5, y + h * 0.58, 48, 4);
    Riso.rect('ochre', 0.9, mid - 24 + lean * 0.5, y + h * 0.38, 4, h * 0.2);
    Riso.rect('ochre', 0.9, mid + 20 + lean * 0.5, y + h * 0.38, 4, h * 0.2);
    Riso.star('ochre', 0.9, mid + lean * 0.5, y + h * 0.48, 17, 5, this.walk * 0.2);
    Riso.star('blood', 0.9, mid + lean * 0.5, y + h * 0.48, 9, 5, -this.walk * 0.3);
    // hanging censer chains
    Riso.line('ochre', mid - 30 + lean, y + h * 0.55, mid - 36 + Math.sin(this.walk * 2) * 3, y + h * 0.72, 2);
    Riso.line('ochre', mid + 30 + lean, y + h * 0.55, mid + 36 + Math.sin(this.walk * 2 + 1) * 3, y + h * 0.72, 2);
    Riso.circle('blood', 0.85, mid - 37 + Math.sin(this.walk * 2) * 3, y + h * 0.74, 5);
    Riso.circle('blood', 0.85, mid + 37 + Math.sin(this.walk * 2 + 1) * 3, y + h * 0.74, 5);
    if (this.awake && Math.random() < 0.15) {
      G.particles.smoke(mid - 37, y + h * 0.74, 0, -20, 1, 'blood');
      G.particles.smoke(mid + 37, y + h * 0.74, 0, -20, 1, 'blood');
    }
    // the great cleaver-arm during swipe/windup
    if (this.action === 'swipe' || (this.action === 'windup' && this.data.next === 'swipe')) {
      const cocked = this.action === 'windup';
      const prog = cocked ? 0 : 1 - Math.max(0, this.actionT / 0.3);
      const aa = -f * 2 + f * prog * 3.2;
      const c = Riso.L('ink');
      c.save();
      c.translate(mid + f * w * 0.4, y + h * 0.36);
      c.rotate(aa);
      c.fillStyle = Riso.pat('ink', 0.95, 'dot');
      c.fillRect(-4, -70, 8, 70);
      c.restore();
      const cb = Riso.L('blood');
      cb.save();
      cb.translate(mid + f * w * 0.4, y + h * 0.36);
      cb.rotate(aa);
      cb.fillStyle = Riso.pat('blood', 0.9, 'dot');
      cb.beginPath();
      cb.moveTo(-4, -70); cb.lineTo(34, -70); cb.lineTo(44, -34); cb.lineTo(4, -34);
      cb.closePath(); cb.fill();
      cb.restore();
    }
    // universal telegraph wedge, boss-sized
    if (this.telegraphing()) {
      const blink = ((this.actionT * 14) | 0) % 2 === 0;
      Riso.poly('blood', blink ? 0.95 : 0.55, [
        [mid - 14, y - 44], [mid + 14, y - 44], [mid + 6, y - 20], [mid - 6, y - 20]
      ]);
      Riso.rect('blood', blink ? 0.95 : 0.55, mid - 5, y - 15, 10, 9);
    }
  }
}
