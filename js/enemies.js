// Four archetypes. Every attack is preceded by a readable wind-up frame:
// the body cocks back and a hard red telegraph wedge prints above the head.

class Enemy extends GameObject {
  constructor(x, y, w, h) {
    super(x, y, w, h);
    this.spawnX = x; this.spawnY = y;
    this.vx = 0; this.vy = 0;
    this.hp = 40; this.hpMax = 40;
    this.onGround = false;
    this.hitFlash = 0;
    this.stagger = 0;
    this.rites = 8;
    this.facing = -1;
    this.state = 'idle';   // idle | windup | attack | recover
    this.stateT = 0;
    this.windupTotal = 0.5;
  }

  telegraphing() { return this.state === 'windup'; }

  hit(dmg, dirX) {
    if (this.dead) return;
    this.hp -= dmg;
    this.hitFlash = 0.16;
    G.particles.blood(this.cx, this.cy, Math.atan2(-0.5, dirX || 0.01), 9);
    G.shakeFromDamage(dmg * 0.5, this.cx, this.cy);
    G.hitstop(0.03);
    if (this.hp <= 0) this.die();
  }

  parried() {
    this.stagger = 1.2;
    this.state = 'recover';
    this.stateT = 1.2;
    this.vx = -this.facing * 200;
  }

  die() {
    if (this.dead) return;
    this.dead = true;
    G.particles.explosion(this.cx, this.cy, 0.7, 'cyan');
    G.particles.blood(this.cx, this.cy, -Math.PI / 2, 14);
    G.dropRites(this.cx, this.cy, this.rites);
    G.shakeFromDamage(14, this.cx, this.cy);
  }

  physics(dt) {
    this.vy += 1800 * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.onGround = false;
    if (this.y + this.height >= G.groundY) {
      this.y = G.groundY - this.height;
      this.vy = 0;
      this.onGround = true;
    }
    for (const p of G.platforms) {
      if (this.x + this.width > p.x && this.x < p.x + p.width) {
        const prevBottom = this.y + this.height - this.vy * dt;
        if (this.vy >= 0 && prevBottom <= p.y + 1 && this.y + this.height >= p.y && this.y + this.height <= p.y + 22) {
          this.y = p.y - this.height;
          this.vy = 0;
          this.onGround = true;
        }
      }
    }
  }

  baseUpdate(dt) {
    if (this.hitFlash > 0) this.hitFlash -= dt;
    if (this.stagger > 0) { this.stagger -= dt; this.vx *= 0.9; }
    this.stateT -= dt;
  }

  // The red telegraph wedge — the universal "attack incoming" mark.
  drawTelegraph() {
    if (!this.telegraphing()) return;
    const blink = ((this.stateT * 14) | 0) % 2 === 0;
    const x = this.cx, y = this.y - 22;
    Riso.poly('blood', blink ? 0.95 : 0.6, [
      [x - 9, y - 14], [x + 9, y - 14], [x + 4, y + 2], [x - 4, y + 2]
    ]);
    Riso.rect('blood', blink ? 0.95 : 0.6, x - 3, y + 5, 6, 6);
  }

  drawHpPip() {
    if (this.hp >= this.hpMax || this.dead) return;
    const w = this.width * 1.1;
    const x = this.cx - w / 2, y = this.y - 10;
    Riso.rect('ink', 0.9, x - 1, y - 1, w + 2, 5);
    Riso.rect('blood', 0.95, x, y, w * (this.hp / this.hpMax), 3);
  }

  // Windup pose lean shared by grounded humanoids
  windupLean() {
    return this.telegraphing() ? -this.facing * (5 + Math.sin(this.stateT * 30) * 1.5) : 0;
  }
}

// ---------------------------------------------------------------------------
// 1. GRUNT — rifleman. Patrols; winds up, fires a 3-round burst.
class Grunt extends Enemy {
  constructor(x, y) {
    super(x, y, 32, 56);
    this.hp = this.hpMax = 55;
    this.rites = 9;
    this.patrolDir = Math.random() < 0.5 ? -1 : 1;
    this.stateT = 1 + Math.random();
    this.burst = 0;
    this.windupTotal = 0.55;
  }
  update(dt) {
    this.baseUpdate(dt);
    if (this.stagger > 0) { this.physics(dt); return; }
    const p = G.player;
    const dx = p ? p.cx - this.cx : 0;
    const dist = Math.abs(dx);
    const sees = p && !p.dead && dist < 560 && Math.abs(p.cy - this.cy) < 200;

    if (this.state === 'idle') {
      if (sees) this.facing = Math.sign(dx) || -1;
      this.vx += ((sees ? 0 : this.patrolDir * 46) - this.vx) * Math.min(1, dt * 6);
      if (!sees && Math.abs(this.x - this.spawnX) > 130) this.patrolDir *= -1;
      if (sees && this.stateT <= 0) {
        this.state = 'windup';
        this.stateT = this.windupTotal;
        this.vx = 0;
      }
    } else if (this.state === 'windup') {
      if (this.stateT <= 0) { this.state = 'attack'; this.burst = 3; this.stateT = 0; }
    } else if (this.state === 'attack') {
      if (this.stateT <= 0 && this.burst > 0) {
        this.burst--;
        this.stateT = 0.14;
        const a = Math.atan2((p.cy - 6) - (this.cy - 8), p.cx - this.cx) + (Math.random() - 0.5) * 0.12;
        const mx = this.cx + Math.cos(a) * 24, my = this.cy - 8 + Math.sin(a) * 24;
        G.addBullet(new Bullet(mx, my, Math.cos(a) * 520, Math.sin(a) * 520, { damage: 12 }));
        G.particles.muzzleFlash(mx, my, a);
        G.particles.casing(this.cx, this.cy - 10, a);
      }
      if (this.burst <= 0 && this.stateT <= 0) { this.state = 'recover'; this.stateT = 1.3 + Math.random() * 0.7; }
    } else if (this.state === 'recover') {
      if (this.stateT <= 0) { this.state = 'idle'; this.stateT = 0.4; }
    }
    this.physics(dt);
  }
  draw() {
    const mid = this.cx, y = this.y, h = this.height;
    const lean = this.windupLean();
    Riso.poly('ochre', 0.4, [[mid - 12, y + 8], [mid + 12, y + 8], [mid + 14, y + h * 0.6], [mid - 14, y + h * 0.6]], 'hatch');
    // legs
    Riso.rect('ink', 0.92, mid - 11, y + h * 0.6, 8, h * 0.4);
    Riso.rect('ink', 0.92, mid + 3, y + h * 0.6, 8, h * 0.4);
    // trench coat block
    Riso.poly('ink', 0.92, [
      [mid - 13 + lean, y + h * 0.16], [mid + 13 + lean, y + h * 0.16],
      [mid + 15, y + h * 0.64], [mid - 15, y + h * 0.64]
    ]);
    // pointed helmet
    Riso.poly('ink', 0.92, [
      [mid - 9 + lean, y + h * 0.16], [mid + 9 + lean, y + h * 0.16], [mid + lean, y - 4]
    ]);
    Riso.rect('blood', 0.9, mid - 9 + lean, y + h * 0.1, 18, 3);
    // rifle
    const a = this.telegraphing() || this.state === 'attack'
      ? Math.atan2((G.player ? G.player.cy : this.cy) - this.cy, (G.player ? G.player.cx : 0) - this.cx)
      : (this.facing > 0 ? 0 : Math.PI);
    const c = Riso.L('ink');
    c.save();
    c.translate(mid, y + h * 0.34);
    c.rotate(a);
    c.fillStyle = Riso.pat('ink', 0.95, 'dot');
    c.fillRect(0, -2.4, 30, 4.8);
    c.restore();
    this.drawTelegraph();
    this.drawHpPip();
  }
}

// ---------------------------------------------------------------------------
// 2. CLEAVER — melee rusher. Sprints in, winds up big, swings. Parryable.
class Cleaver extends Enemy {
  constructor(x, y) {
    super(x, y, 40, 60);
    this.hp = this.hpMax = 95;
    this.rites = 14;
    this.windupTotal = 0.5;
    this.swingT = 0;
  }
  update(dt) {
    this.baseUpdate(dt);
    if (this.stagger > 0) { this.physics(dt); return; }
    const p = G.player;
    const dx = p ? p.cx - this.cx : 0;
    const dist = Math.abs(dx);
    const sees = p && !p.dead && dist < 520 && Math.abs(p.cy - this.cy) < 160;

    if (this.state === 'idle') {
      if (sees) {
        this.facing = Math.sign(dx) || -1;
        this.vx += (this.facing * 210 - this.vx) * Math.min(1, dt * 5);
        if (dist < 76) { this.state = 'windup'; this.stateT = this.windupTotal; this.vx *= 0.2; }
      } else {
        this.vx *= 0.9;
      }
    } else if (this.state === 'windup') {
      this.vx *= 0.86;
      if (this.stateT <= 0) {
        this.state = 'attack';
        this.stateT = 0.18;
        this.swingT = 0.18;
        this.vx = this.facing * 320;
        // the swing itself: check player in front arc
        const hitX = this.cx + this.facing * 40;
        if (p && !p.dead && Math.abs(p.cx - hitX) < 46 && Math.abs(p.cy - this.cy) < 52) {
          if (p.parryActive()) {
            if (p.parryPerfect()) p.onPerfectParry(this.cx + this.facing * 30, this.cy - 6);
            else G.particles.hitSpark(this.cx + this.facing * 30, this.cy - 6, 'bone');
            this.parried();
          } else {
            p.takeDamage(22, this.facing);
          }
        }
      }
    } else if (this.state === 'attack') {
      if (this.stateT <= 0) { this.state = 'recover'; this.stateT = 1.0; }
    } else if (this.state === 'recover') {
      this.vx *= 0.9;
      if (this.stateT <= 0) { this.state = 'idle'; this.stateT = 0; }
    }
    this.swingT -= dt;
    this.physics(dt);
  }
  draw() {
    const mid = this.cx, y = this.y, h = this.height;
    const lean = this.windupLean() * 1.6;
    Riso.poly('blood', 0.35, [[mid - 15, y + 10], [mid + 15, y + 10], [mid + 18, y + h * 0.66], [mid - 18, y + h * 0.66]], 'hatch');
    // wide stance legs
    Riso.poly('ink', 0.93, [[mid - 16, y + h], [mid - 6, y + h * 0.6], [mid + 1, y + h * 0.6], [mid - 8, y + h]]);
    Riso.poly('ink', 0.93, [[mid + 16, y + h], [mid + 6, y + h * 0.6], [mid - 1, y + h * 0.6], [mid + 8, y + h]]);
    // bull torso — heavy trapezoid
    Riso.poly('ink', 0.93, [
      [mid - 18 + lean, y + h * 0.14], [mid + 18 + lean, y + h * 0.14],
      [mid + 14, y + h * 0.66], [mid - 14, y + h * 0.66]
    ]);
    // butcher apron mark
    Riso.poly('ochre', 0.8, [[mid - 7 + lean, y + h * 0.3], [mid + 7 + lean, y + h * 0.3], [mid + 5, y + h * 0.6], [mid - 5, y + h * 0.6]], 'hatch');
    // flat head block
    Riso.rect('ink', 0.93, mid - 8 + lean * 1.2, y - 2, 16, h * 0.16);
    Riso.rect('blood', 0.9, mid - 8 + lean * 1.2, y + 2, 16, 3);
    // the cleaver: swings from cocked to slammed
    const cocked = this.telegraphing();
    const swing = this.swingT > 0 ? 1 - this.swingT / 0.18 : 0;
    const ca = cocked ? -this.facing * 2.2 : (swing > 0 ? -this.facing * 2.2 + this.facing * swing * 3.4 : -this.facing * 0.7);
    const c = Riso.L('ink');
    c.save();
    c.translate(mid + this.facing * 12, y + h * 0.3);
    c.rotate(ca);
    c.fillStyle = Riso.pat('ink', 0.95, 'dot');
    c.fillRect(-2, -34, 4, 34);            // haft
    c.restore();
    const cb = Riso.L('blood');
    cb.save();
    cb.translate(mid + this.facing * 12, y + h * 0.3);
    cb.rotate(ca);
    cb.fillStyle = Riso.pat('blood', 0.88, 'dot');
    cb.beginPath();
    cb.moveTo(-2, -34); cb.lineTo(20, -34); cb.lineTo(26, -16); cb.lineTo(2, -16);
    cb.closePath(); cb.fill();
    cb.restore();
    this.drawTelegraph();
    this.drawHpPip();
  }
}

// ---------------------------------------------------------------------------
// 3. SNIPER — stationary. Long dashed aim-line telegraph, then a hitscan
// crack you must dash through.
class Sniper extends Enemy {
  constructor(x, y) {
    super(x, y, 30, 52);
    this.hp = this.hpMax = 40;
    this.rites = 12;
    this.windupTotal = 1.25;
    this.aimA = 0;
    this.flashT = 0;
  }
  update(dt) {
    this.baseUpdate(dt);
    this.flashT -= dt;
    if (this.stagger > 0) { this.physics(dt); return; }
    const p = G.player;
    const sees = p && !p.dead && Math.abs(p.cx - this.cx) < 900 && Math.abs(p.cy - this.cy) < 420;
    if (sees) this.facing = Math.sign(p.cx - this.cx) || -1;

    if (this.state === 'idle') {
      if (sees && this.stateT <= 0) { this.state = 'windup'; this.stateT = this.windupTotal; }
    } else if (this.state === 'windup') {
      if (p && this.stateT > 0.3) {
        // track until the last 0.3s, then the line locks
        const ta = Math.atan2(p.cy - (this.cy - 10), p.cx - this.cx);
        this.aimA += (ta - this.aimA) * Math.min(1, dt * 6);
      }
      if (this.stateT <= 0) {
        this.state = 'recover';
        this.stateT = 2.2;
        this.flashT = 0.12;
        // hitscan along locked line
        const sx = this.cx, sy = this.cy - 10;
        G.particles.muzzleFlash(sx + Math.cos(this.aimA) * 26, sy + Math.sin(this.aimA) * 26, this.aimA, true);
        G.particles.casing(sx, sy, this.aimA);
        G.shakeFromDamage(12, sx, sy);
        if (p && !p.dead) {
          const nx = -Math.sin(this.aimA), ny = Math.cos(this.aimA);
          const dxp = p.cx - sx, dyp = p.cy - sy;
          const perp = Math.abs(dxp * nx + dyp * ny);
          const along = dxp * Math.cos(this.aimA) + dyp * Math.sin(this.aimA);
          if (perp < 20 && along > 0 && along < 1000) {
            if (p.parryActive() && p.parryPerfect()) p.onPerfectParry(p.cx + Math.cos(this.aimA) * -18, p.cy);
            else p.takeDamage(26, Math.sign(Math.cos(this.aimA)));
          }
        }
      }
    } else if (this.state === 'recover') {
      if (this.stateT <= 0) { this.state = 'idle'; this.stateT = 0.5; }
    }
    this.physics(dt);
  }
  draw() {
    const mid = this.cx, y = this.y, h = this.height;
    // kneeling silhouette
    Riso.poly('cyan', 0.4, [[mid - 12, y + 8], [mid + 12, y + 8], [mid + 13, y + h], [mid - 13, y + h]], 'hatch');
    Riso.poly('ink', 0.92, [
      [mid - 12, y + h], [mid + 12, y + h], [mid + 10, y + h * 0.5],
      [mid + 6, y + h * 0.22], [mid - 8, y + h * 0.22], [mid - 12, y + h * 0.6]
    ]);
    // hooded head
    Riso.poly('ink', 0.92, [[mid - 7, y + h * 0.22], [mid + 7, y + h * 0.22], [mid + 4, y], [mid - 6, y + 4]]);
    Riso.rect('cyan', 0.85, mid - 4, y + h * 0.12, 8, 3); // visor slit
    // long rifle
    const c = Riso.L('ink');
    c.save();
    c.translate(mid, y + h * 0.3);
    c.rotate(this.state === 'windup' ? this.aimA : (this.facing > 0 ? -0.06 : Math.PI + 0.06));
    c.fillStyle = Riso.pat('ink', 0.95, 'dot');
    c.fillRect(0, -2, 44, 4);
    c.fillRect(30, -5, 8, 3); // scope
    c.restore();
    // telegraph: the dashed kill-line, blinking faster as it locks
    if (this.state === 'windup') {
      const lock = this.stateT <= 0.3;
      const blink = ((this.stateT * (lock ? 30 : 10)) | 0) % 2 === 0;
      if (blink || lock) {
        const sx = this.cx, sy = this.cy - 10;
        Riso.line(lock ? 'blood' : 'cyan', sx, sy,
          sx + Math.cos(this.aimA) * 1000, sy + Math.sin(this.aimA) * 1000,
          lock ? 3 : 2, lock ? [14, 5] : [6, 8]);
      }
    }
    if (this.flashT > 0) {
      const sx = this.cx, sy = this.cy - 10;
      Riso.line('blood', sx, sy, sx + Math.cos(this.aimA) * 1000, sy + Math.sin(this.aimA) * 1000, 7);
      Riso.line('bone', sx, sy, sx + Math.cos(this.aimA) * 1000, sy + Math.sin(this.aimA) * 1000, 2.5);
    }
    this.drawTelegraph();
    this.drawHpPip();
  }
}

// ---------------------------------------------------------------------------
// 4. BOMBER — a riveted airship drone that hovers and drops bombs.
class Bomber extends Enemy {
  constructor(x, y) {
    super(x, y, 56, 34);
    this.hp = this.hpMax = 70;
    this.rites = 16;
    this.baseY = y;
    this.t = Math.random() * 6;
    this.windupTotal = 0.6;
    this.stateT = 1.5;
  }
  update(dt) {
    this.baseUpdate(dt);
    this.t += dt;
    const p = G.player;
    const sees = p && !p.dead && Math.abs(p.cx - this.cx) < 640;
    // hover drift toward a spot above the player
    const targetX = sees ? p.cx + Math.sin(this.t * 0.7) * 120 : this.spawnX + Math.sin(this.t * 0.5) * 90;
    this.vx += ((targetX - this.cx) * 1.4 - this.vx) * Math.min(1, dt * 2);
    this.vx = Math.max(-130, Math.min(130, this.vx));
    this.x += this.vx * dt;
    this.y = this.baseY + Math.sin(this.t * 1.3) * 14;
    this.facing = this.vx >= 0 ? 1 : -1;

    if (this.state === 'idle') {
      if (sees && this.stateT <= 0 && Math.abs(p.cx - this.cx) < 190) {
        this.state = 'windup';
        this.stateT = this.windupTotal;
      }
    } else if (this.state === 'windup') {
      if (this.stateT <= 0) {
        this.state = 'recover';
        this.stateT = 2.4;
        const b = new Bullet(this.cx, this.y + this.height + 6, this.vx * 0.4, 60, { damage: 20, isBomb: true, ink: 'ink', life: 6 });
        G.addBullet(b);
        G.particles.smoke(this.cx, this.y + this.height, 0, 20, 2);
      }
    } else if (this.state === 'recover') {
      if (this.stateT <= 0) { this.state = 'idle'; this.stateT = 0.6; }
    }
    // engine smoke
    if (Math.random() < 0.2) G.particles.smoke(this.cx - this.facing * 24, this.cy + 6, -this.facing * 20, 6, 1);
  }
  draw() {
    const x = this.x, y = this.y, w = this.width, h = this.height;
    const mid = this.cx;
    // ochre gasbag under-print
    Riso.poly('ochre', 0.55, [[x + 4, y + 4], [x + w - 4, y + 4], [x + w + 6, y + h / 2], [x + w - 4, y + h - 8], [x + 4, y + h - 8], [x - 6, y + h / 2]], 'hatch');
    // hull: riveted hexagon
    Riso.poly('ink', 0.9, [[x, y + h / 2], [x + 8, y], [x + w - 8, y], [x + w, y + h / 2], [x + w - 8, y + h - 6], [x + 8, y + h - 6]]);
    // gondola
    Riso.rect('ink', 0.9, mid - 8, y + h - 6, 16, 8);
    // red prop discs
    Riso.circle('blood', 0.7, x - 4, y + h / 2, 7 + Math.sin(this.t * 26) * 2);
    Riso.circle('blood', 0.7, x + w + 4, y + h / 2, 7 + Math.cos(this.t * 26) * 2);
    // bone rivet dots
    const c = Riso.L('bone');
    c.fillStyle = PAL.bone;
    for (let i = 0; i < 4; i++) c.fillRect(x + 10 + i * 12, y + 6, 2.5, 2.5);
    // bomb-bay doors open during windup
    if (this.telegraphing()) {
      Riso.poly('blood', 0.9, [[mid - 10, y + h + 2], [mid + 10, y + h + 2], [mid, y + h + 12]]);
    }
    this.drawTelegraph();
    this.drawHpPip();
  }
}
