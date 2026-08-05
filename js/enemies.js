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
    const f = this.facing;
    const lean = this.windupLean();
    const bone = Riso.L('bone');
    bone.fillStyle = PAL.bone;
    const step = Math.sin(this.x * 0.09) * 3; // stride offset from position
    Riso.poly('ochre', 0.4, [[mid - 12, y + 8], [mid + 12, y + 8], [mid + 14, y + h * 0.6], [mid - 14, y + h * 0.6]], 'hatch');
    // bedroll slung across the back
    const brx = mid - f * 12;
    Riso.poly('ochre', 0.85, [[brx - 4, y + h * 0.2], [brx + 4, y + h * 0.22], [brx + 3, y + h * 0.52], [brx - 5, y + h * 0.5]], 'hatch');
    Riso.line('ink', brx - 4, y + h * 0.28, brx + 4, y + h * 0.3, 1.4);
    Riso.line('ink', brx - 5, y + h * 0.42, brx + 3, y + h * 0.44, 1.4);
    // legs with puttee wraps
    Riso.poly('ink', 0.92, [[mid - 11 + step, y + h * 0.6], [mid - 3 + step, y + h * 0.6], [mid - 2 + step, y + h], [mid - 12 + step, y + h]]);
    Riso.poly('ink', 0.92, [[mid + 3 - step, y + h * 0.6], [mid + 11 - step, y + h * 0.6], [mid + 12 - step, y + h], [mid + 2 - step, y + h]]);
    bone.fillRect(mid - 11 + step, y + h * 0.82, 8, 1.2);
    bone.fillRect(mid + 3 - step, y + h * 0.84, 8, 1.2);
    bone.fillRect(mid - 11 + step, y + h * 0.88, 8, 1.2);
    // trench coat block, skirt flared
    Riso.poly('ink', 0.92, [
      [mid - 13 + lean, y + h * 0.16], [mid + 13 + lean, y + h * 0.16],
      [mid + 16, y + h * 0.64], [mid - 16, y + h * 0.64]
    ]);
    // cross-strap and cartridge pouch on the belt
    Riso.poly('blood', 0.85, [
      [mid - 11 + lean, y + h * 0.18], [mid - 6 + lean, y + h * 0.17],
      [mid + 12, y + h * 0.44], [mid + 7, y + h * 0.46]
    ]);
    Riso.rect('ink', 0.95, mid - 14, y + h * 0.46, 28, 3.4);
    Riso.rect('ochre', 0.9, mid + f * 6 - 3, y + h * 0.44, 7, 6);
    // coat carve: centre placket + hem
    bone.fillRect(mid + f * 2, y + h * 0.22, 1.2, h * 0.24);
    bone.fillRect(mid - 13, y + h * 0.62, 26, 1);
    // head under a budenovka: tall felt point folded slightly back
    bone.fillRect(mid - 4 + lean + f * 2, y + h * 0.1, 8, 3); // face slit
    Riso.poly('ink', 0.92, [
      [mid - 9 + lean, y + h * 0.16], [mid + 9 + lean, y + h * 0.16],
      [mid + 8 + lean, y + h * 0.06], [mid + 1 + lean - f * 3, y - 7],
      [mid - 6 + lean, y + h * 0.05]
    ]);
    Riso.star('blood', 0.95, mid + lean, y + h * 0.09, 3.4, 5, 0);
    // ear flaps tied under the chin
    Riso.line('ink', mid - 7 + lean, y + h * 0.14, mid - 5 + lean, y + h * 0.19, 2);
    // rifle with fixed bayonet
    const a = this.telegraphing() || this.state === 'attack'
      ? Math.atan2((G.player ? G.player.cy : this.cy) - this.cy, (G.player ? G.player.cx : 0) - this.cx)
      : (this.facing > 0 ? 0.08 : Math.PI - 0.08);
    const c = Riso.L('ink');
    c.save();
    c.translate(mid, y + h * 0.34);
    c.rotate(a);
    c.fillStyle = Riso.pat('ink', 0.95, 'dot');
    c.fillRect(-4, -2.2, 30, 4.4);
    c.fillRect(24, -1.2, 6, 2.4);
    c.restore();
    const co = Riso.L('ochre');
    co.save();
    co.translate(mid, y + h * 0.34);
    co.rotate(a);
    co.fillStyle = PAL.ochre;
    co.beginPath(); // wooden stock
    co.moveTo(-4, -2.2); co.lineTo(-10, 0); co.lineTo(-10, 3.4); co.lineTo(-2, 2.2);
    co.closePath(); co.fill();
    co.restore();
    bone.save();
    bone.translate(mid, y + h * 0.34);
    bone.rotate(a);
    bone.fillStyle = PAL.bone;
    bone.beginPath(); // bayonet spike
    bone.moveTo(30, -1.4); bone.lineTo(37, -0.2); bone.lineTo(30, 1);
    bone.closePath(); bone.fill();
    bone.restore();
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
    const f = this.facing;
    const lean = this.windupLean() * 1.6;
    const bone = Riso.L('bone');
    bone.fillStyle = PAL.bone;
    Riso.poly('blood', 0.35, [[mid - 15, y + 10], [mid + 15, y + 10], [mid + 18, y + h * 0.66], [mid - 18, y + h * 0.66]], 'hatch');
    // wide stance legs with cleated boots
    Riso.poly('ink', 0.93, [[mid - 17, y + h], [mid - 7, y + h * 0.6], [mid + 1, y + h * 0.6], [mid - 8, y + h]]);
    Riso.poly('ink', 0.93, [[mid + 17, y + h], [mid + 7, y + h * 0.6], [mid - 1, y + h * 0.6], [mid + 8, y + h]]);
    Riso.rect('ink', 0.93, mid - 20, y + h - 4, 10, 4);
    Riso.rect('ink', 0.93, mid + 10, y + h - 4, 10, 4);
    bone.fillRect(mid - 18, y + h - 2.4, 7, 1.2); // cleat glints
    bone.fillRect(mid + 12, y + h - 2.4, 7, 1.2);
    // bull torso — heavy trapezoid, one shoulder bigger than the other
    Riso.poly('ink', 0.93, [
      [mid - 18 + lean, y + h * 0.14], [mid + 18 + lean, y + h * 0.14],
      [mid + 14, y + h * 0.66], [mid - 14, y + h * 0.66]
    ]);
    Riso.poly('ink', 0.93, [ // overdeveloped cleaver-arm shoulder
      [mid + f * 10 + lean, y + h * 0.1], [mid + f * 22 + lean, y + h * 0.16],
      [mid + f * 20, y + h * 0.34], [mid + f * 8 + lean, y + h * 0.26]
    ]);
    // leather apron, spattered, with crossed back-straps
    Riso.poly('ochre', 0.8, [[mid - 8 + lean, y + h * 0.26], [mid + 8 + lean, y + h * 0.26], [mid + 6, y + h * 0.64], [mid - 6, y + h * 0.64]], 'hatch');
    Riso.line('ink', mid - 8 + lean, y + h * 0.26, mid - 3 + lean, y + h * 0.2, 2);
    Riso.line('ink', mid + 8 + lean, y + h * 0.26, mid + 3 + lean, y + h * 0.2, 2);
    // old ink spatter on the apron
    const csp = Riso.L('cyan');
    csp.fillStyle = PAL.cyan;
    csp.fillRect(mid - 3 + lean, y + h * 0.34, 2.4, 2.4);
    csp.fillRect(mid + 2 + lean, y + h * 0.45, 1.8, 1.8);
    csp.fillRect(mid - 1 + lean, y + h * 0.55, 2, 2);
    // chain of hooks at the belt
    for (let i = 0; i < 3; i++) {
      Riso.circle('ochre', 0.9, mid - f * (6 + i * 5), y + h * (0.62 + (i % 2) * 0.02), 1.8);
    }
    // executioner hood: full head sack with a single red eye slit
    Riso.poly('ink', 0.93, [
      [mid - 9 + lean * 1.2, y + h * 0.16], [mid + 9 + lean * 1.2, y + h * 0.16],
      [mid + 8 + lean * 1.2, y - 3], [mid - 6 + lean * 1.2, y - 5]
    ]);
    Riso.rect('blood', 0.95, mid - 5 + lean * 1.2 + f * 3, y + h * 0.05, 8, 2.6);
    // hood stitch carve
    bone.fillRect(mid - 2 + lean * 1.2, y - 3, 1, h * 0.1);
    // the cleaver: swings from cocked to slammed; notched blade, riveted haft
    const cocked = this.telegraphing();
    const swing = this.swingT > 0 ? 1 - this.swingT / 0.18 : 0;
    const ca = cocked ? -f * 2.2 : (swing > 0 ? -f * 2.2 + f * swing * 3.4 : -f * 0.7);
    const c = Riso.L('ink');
    c.save();
    c.translate(mid + f * 12, y + h * 0.3);
    c.rotate(ca);
    c.fillStyle = Riso.pat('ink', 0.95, 'dot');
    c.fillRect(-2.4, -36, 4.8, 36);            // haft
    c.fillRect(-4, -6, 8, 4);                  // pommel wrap
    c.restore();
    const cb = Riso.L('blood');
    cb.save();
    cb.translate(mid + f * 12, y + h * 0.3);
    cb.rotate(ca);
    cb.fillStyle = Riso.pat('blood', 0.88, 'dot');
    cb.beginPath();
    cb.moveTo(-2, -36); cb.lineTo(22, -36); cb.lineTo(28, -14); cb.lineTo(2, -16);
    cb.closePath(); cb.fill();
    cb.restore();
    bone.save();
    bone.translate(mid + f * 12, y + h * 0.3);
    bone.rotate(ca);
    bone.fillStyle = PAL.bone;
    bone.fillRect(4, -33, 2, 2);               // blade rivets
    bone.fillRect(12, -32, 2, 2);
    bone.beginPath();                          // edge notch
    bone.moveTo(24, -18); bone.lineTo(27, -15.4); bone.lineTo(21, -15.8);
    bone.closePath(); bone.fill();
    bone.restore();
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
    const f = this.facing;
    const bone = Riso.L('bone');
    bone.fillStyle = PAL.bone;
    // kneeling silhouette wrapped in a ragged greatcape
    Riso.poly('cyan', 0.4, [[mid - 12, y + 8], [mid + 12, y + 8], [mid + 13, y + h], [mid - 13, y + h]], 'hatch');
    Riso.poly('ink', 0.92, [
      [mid - 12, y + h], [mid + 12, y + h], [mid + 10, y + h * 0.5],
      [mid + 6, y + h * 0.22], [mid - 8, y + h * 0.22], [mid - 12, y + h * 0.6]
    ]);
    // cape drape trailing behind, torn hem
    Riso.poly('ink', 0.9, [
      [mid - f * 8, y + h * 0.24], [mid - f * 16, y + h * 0.5],
      [mid - f * 18, y + h], [mid - f * 13, y + h * 0.92], [mid - f * 14, y + h],
      [mid - f * 9, y + h * 0.94], [mid - f * 8, y + h]
    ]);
    // kneeling shin carve + boot
    bone.fillRect(mid - 6, y + h * 0.78, 14, 1.2);
    Riso.rect('ink', 0.93, mid + f * 6, y + h - 5, 9, 5);
    // ammo pouch and three long cartridges laid out on the ground
    Riso.rect('ochre', 0.9, mid - f * 4 - 3, y + h * 0.55, 7, 5);
    for (let i = 0; i < 3; i++) {
      Riso.rect('ochre', 0.95, mid + f * (14 + i * 5), y + h - 3, 4, 1.8);
    }
    // hooded head, deep cowl; cyan optic slit
    Riso.poly('ink', 0.92, [[mid - 7, y + h * 0.22], [mid + 7, y + h * 0.22], [mid + 6, y - 2], [mid - 8, y + 3]]);
    Riso.poly('ink', 0.92, [[mid - 8, y + 3], [mid - 11, y + h * 0.14], [mid - 7, y + h * 0.22]]); // cowl fold
    Riso.rect('cyan', 0.85, mid - 4 + f * 2, y + h * 0.12, 8, 3); // visor slit
    bone.fillRect(mid - 4 + f * 2, y + h * 0.12, 2, 3); // slit glint
    // long rifle on a bipod
    const ra = this.state === 'windup' ? this.aimA : (f > 0 ? -0.06 : Math.PI + 0.06);
    const c = Riso.L('ink');
    c.save();
    c.translate(mid, y + h * 0.3);
    c.rotate(ra);
    c.fillStyle = Riso.pat('ink', 0.95, 'dot');
    c.fillRect(-8, -2, 52, 4);
    c.fillRect(44, -2.8, 5, 1.6);   // muzzle brake
    c.fillRect(26, -6, 10, 3.4);    // scope body
    c.strokeStyle = PAL.ink;
    c.lineWidth = 1.6;
    c.beginPath();                  // bipod legs
    c.moveTo(34, 2); c.lineTo(30, 12);
    c.moveTo(34, 2); c.lineTo(39, 12);
    c.stroke();
    c.restore();
    const co2 = Riso.L('ochre');
    co2.save();
    co2.translate(mid, y + h * 0.3);
    co2.rotate(ra);
    co2.fillStyle = PAL.ochre;
    co2.fillRect(34, -5.4, 2.4, 2.2); // scope lens
    co2.beginPath();                  // cheek stock
    co2.moveTo(-8, -2); co2.lineTo(-14, 1); co2.lineTo(-14, 3.6); co2.lineTo(-6, 2);
    co2.closePath(); co2.fill();
    co2.restore();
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
    const f = this.facing;
    const bone = Riso.L('bone');
    bone.fillStyle = PAL.bone;
    // ochre gasbag under-print
    Riso.poly('ochre', 0.55, [[x + 4, y + 4], [x + w - 4, y + 4], [x + w + 6, y + h / 2], [x + w - 4, y + h - 8], [x + 4, y + h - 8], [x - 6, y + h / 2]], 'hatch');
    // hull: riveted hexagon with panel seams
    Riso.poly('ink', 0.9, [[x, y + h / 2], [x + 8, y], [x + w - 8, y], [x + w, y + h / 2], [x + w - 8, y + h - 6], [x + 8, y + h - 6]]);
    for (let i = 1; i < 4; i++) {
      bone.fillRect(x + 8 + i * (w - 16) / 4, y + 3, 1, h - 11); // panel seams
    }
    for (let i = 0; i < 6; i++) bone.fillRect(x + 8 + i * (w - 18) / 5, y + 5, 2, 2); // rivet row
    for (let i = 0; i < 6; i++) bone.fillRect(x + 10 + i * (w - 18) / 5, y + h - 11, 2, 2);
    // tail fins on the trailing end
    const tx = mid - f * (w / 2 + 2);
    Riso.poly('ink', 0.9, [[tx, y + h * 0.28], [tx - f * 12, y - 4], [tx - f * 4, y + h * 0.34]]);
    Riso.poly('ink', 0.9, [[tx, y + h * 0.6], [tx - f * 12, y + h + 2], [tx - f * 4, y + h * 0.52]]);
    Riso.poly('blood', 0.85, [[tx - f * 2, y + h * 0.34], [tx - f * 12, y + h * 0.44], [tx - f * 2, y + h * 0.52]]);
    // red star roundel amidships
    Riso.circle('bone', 1, mid + f * 6, y + h * 0.4, 6.5);
    Riso.star('blood', 0.95, mid + f * 6, y + h * 0.4, 5.4, 5, 0.3);
    // gondola with lit window slits and a bomb in the rack
    Riso.rect('ink', 0.9, mid - 10, y + h - 7, 20, 9);
    for (let i = 0; i < 3; i++) Riso.rect('ochre', 0.95, mid - 7 + i * 6, y + h - 4.6, 3, 2.4);
    Riso.rect('ink', 0.92, mid - 3.4, y + h + 2, 6.8, 5); // racked bomb
    Riso.line('blood', mid, y + h + 2, mid + 2, y + h, 1.6);
    // prop discs with motion spokes
    const spin = this.t * 26;
    for (const px of [x - 4, x + w + 4]) {
      Riso.circle('blood', 0.55, px, y + h / 2, 8);
      const c2 = Riso.L('ink');
      c2.strokeStyle = PAL.ink;
      c2.lineWidth = 1.4;
      c2.beginPath();
      for (let s = 0; s < 3; s++) {
        const a2 = spin + s * Math.PI * 2 / 3;
        c2.moveTo(px, y + h / 2);
        c2.lineTo(px + Math.cos(a2) * 8, y + h / 2 + Math.sin(a2) * 8);
      }
      c2.stroke();
    }
    // dangling mooring line, swinging with drift
    const c3 = Riso.L('ink');
    c3.strokeStyle = PAL.ink;
    c3.lineWidth = 1.4;
    c3.beginPath();
    c3.moveTo(mid - f * 16, y + h - 4);
    c3.quadraticCurveTo(mid - f * 18 - this.vx * 0.06, y + h + 10, mid - f * 14 - this.vx * 0.12, y + h + 20);
    c3.stroke();
    // bomb-bay doors open during windup
    if (this.telegraphing()) {
      Riso.poly('blood', 0.9, [[mid - 10, y + h + 2], [mid + 10, y + h + 2], [mid, y + h + 12]]);
    }
    this.drawTelegraph();
    this.drawHpPip();
  }
}
