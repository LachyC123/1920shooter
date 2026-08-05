// The Cantor — player character. Heavy, deliberate. Stamina gates dash,
// parry (the melee), and reload-cancel. Never shooting.

const DASH_IFRAMES = 8 / 60;    // exactly 8 frames of invulnerability
const PARRY_PERFECT = 0.12;     // perfect-parry window (s) at the front of the parry
const PARRY_TOTAL = 0.24;
const HITSTOP_PARRY = 0.12;     // 120ms

class Player extends GameObject {
  constructor(x, y) {
    super(x, y, 34, 58);
    this.vx = 0; this.vy = 0;
    this.speed = 250;
    this.hp = 100; this.hpMax = 100;
    this.stamina = 100; this.staminaMax = 100;
    this.staminaRegen = 38;
    this.staminaDelay = 0;      // regen pause after spending
    this.onGround = false;
    this.coyote = 0;
    this.jumpV = -620;
    this.ammo = 8; this.ammoMax = 8;
    this.reloading = 0; this.reloadTotal = 1.15;
    this.fireCd = 0;
    this.fireRate = 0.26;
    this.aim = 0;
    this.facing = 1;
    this.dashCd = 0; this.dashTime = 0; this.dashDir = 1;
    this.iFrames = 0;
    this.parryTime = 0; this.parryCd = 0;
    this.parryFlash = 0;
    this.hitFlash = 0;
    this.rites = 0;
    this.walkPhase = 0;
    this.recoilKick = 0;        // visual gun kick
    this.ghostTimer = 0;
  }

  spendStamina(v) {
    this.stamina = Math.max(0, this.stamina - v);
    this.staminaDelay = 0.5;
  }

  tryDash() {
    if (this.dashCd > 0 || this.dashTime > 0 || this.dead) return;
    if (this.stamina < 25) { G.staminaFail(); return; }
    this.spendStamina(25);
    this.cancelReload();
    this.dashTime = 0.2;
    this.dashDir = (G.input.moveX !== 0) ? Math.sign(G.input.moveX) : this.facing;
    this.iFrames = Math.max(this.iFrames, DASH_IFRAMES);
    this.dashCd = 0.42;
    this.ghostTimer = 0;
  }

  tryParry() {
    if (this.parryCd > 0 || this.parryTime > 0 || this.dead) return;
    if (this.stamina < 20) { G.staminaFail(); return; }
    this.spendStamina(20);
    this.cancelReload();
    this.parryTime = PARRY_TOTAL;
    this.parryCd = 0.55;
  }

  tryReload() {
    if (this.reloading > 0 || this.ammo >= this.ammoMax || this.dead) return;
    this.reloading = this.reloadTotal;
  }

  cancelReload() {
    // dash/parry interrupt the reload — the stamina they spend IS the
    // reload-cancel cost.
    if (this.reloading > 0) this.reloading = 0;
  }

  parryActive() { return this.parryTime > 0; }
  parryPerfect() { return this.parryTime > PARRY_TOTAL - PARRY_PERFECT; }

  gunMuzzle() {
    const gx = this.cx + Math.cos(this.aim) * 26;
    const gy = this.cy - 4 + Math.sin(this.aim) * 26;
    return { x: gx, y: gy };
  }

  tryShoot() {
    if (this.fireCd > 0 || this.reloading > 0 || this.dead || this.parryTime > 0) return;
    if (this.ammo <= 0) { this.tryReload(); return; }
    this.ammo--;
    this.fireCd = this.fireRate;
    const m = this.gunMuzzle();
    const dir = this.aim;
    const sp = 860;
    const b = new Bullet(m.x, m.y, Math.cos(dir) * sp, Math.sin(dir) * sp, { fromPlayer: true, damage: 34, ink: 'ink' });
    G.addBullet(b);
    G.particles.muzzleFlash(m.x, m.y, dir);
    G.particles.casing(this.cx, this.cy - 8, dir);
    // REAL recoil: the shot shoves the body backward along the aim vector
    this.vx -= Math.cos(dir) * 150;
    this.vy -= Math.sin(dir) * 46;
    this.recoilKick = 1;
    G.shakeFromDamage(10, m.x, m.y);
  }

  onPerfectParry(x, y) {
    G.hitstop(HITSTOP_PARRY);
    G.whiteFlash(0.1);
    G.particles.parryShock(x, y);
    G.shockwave(x, y, 130);
    G.shakeFromDamage(26, x, y);
    this.parryFlash = 0.2;
    this.stamina = Math.min(this.staminaMax, this.stamina + 30);
  }

  takeDamage(dmg, dirX) {
    if (this.iFrames > 0 || this.dead) return false;
    if (this.parryActive()) {
      // a late (non-perfect) parry still blocks most of it
      dmg = Math.ceil(dmg * 0.25);
      G.particles.hitSpark(this.cx + this.facing * 20, this.cy - 6, 'bone');
    }
    this.hp -= dmg;
    this.hitFlash = 0.2;
    this.iFrames = 0.6;
    this.vx += (dirX || 0) * 140;
    this.vy = Math.min(this.vy, -160);
    G.particles.blood(this.cx, this.cy, Math.atan2(-0.7, -(dirX || 0.01)), 8);
    G.shakeFromDamage(dmg * 1.6, this.cx, this.cy);
    if (this.hp <= 0) {
      this.hp = 0;
      this.dead = true;
      G.onPlayerDeath();
    }
    return true;
  }

  update(dt) {
    const input = G.input;
    if (this.dead) {
      this.vy += 1700 * dt;
      this.y += this.vy * dt;
      if (this.y + this.height > G.groundY) { this.y = G.groundY - this.height; this.vy = 0; }
      return;
    }

    this.fireCd -= dt;
    this.dashCd -= dt;
    this.parryCd -= dt;
    if (this.dashTime > 0) this.dashTime -= dt;
    if (this.parryTime > 0) this.parryTime -= dt;
    if (this.iFrames > 0) this.iFrames -= dt;
    if (this.hitFlash > 0) this.hitFlash -= dt;
    if (this.parryFlash > 0) this.parryFlash -= dt;
    this.recoilKick = Math.max(0, this.recoilKick - dt * 7);
    if (this.reloading > 0) {
      this.reloading -= dt;
      if (this.reloading <= 0) {
        this.reloading = 0;
        this.ammo = this.ammoMax;
        G.particles.hitSpark(this.cx, this.cy - 10, 'ochre');
      }
    }

    // stamina
    if (this.staminaDelay > 0) this.staminaDelay -= dt;
    else this.stamina = Math.min(this.staminaMax, this.stamina + this.staminaRegen * dt);

    // aim
    const a = G.aimWorld();
    this.aim = Math.atan2(a.y - (this.cy - 4), a.x - this.cx);
    if (this.dashTime <= 0) this.facing = Math.cos(this.aim) >= 0 ? 1 : -1;

    // actions (edge-triggered from input)
    if (input.dash) this.tryDash();
    if (input.parry) this.tryParry();
    if (input.reload) this.tryReload();

    // movement — heavy: slowish accel, hard stops
    const targetVX = input.moveX * this.speed;
    if (this.dashTime > 0) {
      this.vx = this.dashDir * 560;
      this.ghostTimer -= dt;
      if (this.ghostTimer <= 0) {
        this.ghostTimer = 0.028;
        G.particles.dashGhost(this.x, this.y, this.width, this.height, this.facing);
      }
    } else {
      this.vx += (targetVX - this.vx) * Math.min(1, dt * 11);
    }

    // jump w/ coyote time
    if (this.onGround) this.coyote = 0.1; else this.coyote -= dt;
    if (input.jump && this.coyote > 0) {
      this.vy = this.jumpV;
      this.coyote = 0;
      G.particles.smoke(this.cx, this.y + this.height, 0, 10, 2);
    }
    // low jump on release
    if (!input.jumpHeld && this.vy < -220 && !input.usingTouch) this.vy = -220;

    this.vy += 1800 * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    if (this.x < 20) this.x = 20;
    if (this.x + this.width > Level.worldW - 20) this.x = Level.worldW - 20 - this.width;
    // boss gate: once triggered, the arena seals
    if (G.bossFight && !G.boss.dead) {
      if (this.x < Level.bossArena.left - 40) this.x = Level.bossArena.left - 40;
      if (this.x + this.width > Level.bossArena.right + 40) this.x = Level.bossArena.right + 40 - this.width;
    }

    this.onGround = false;
    if (this.y + this.height >= G.groundY) {
      if (this.vy > 500) G.particles.smoke(this.cx, G.groundY, 0, -14, 2);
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

    if (this.onGround && Math.abs(this.vx) > 30) this.walkPhase += dt * (9 * Math.abs(this.vx) / this.speed);

    if (input.shoot) this.tryShoot();
  }

  // ---- print ---------------------------------------------------------------
  draw() {
    const flicker = (this.iFrames > 0 && this.dashTime <= 0 && ((this.iFrames * 30) | 0) % 2 === 0);
    if (flicker) return;

    const x = this.x, y = this.y, w = this.width, h = this.height;
    const f = this.facing;
    const t = performance.now() / 1000;
    const leg = Math.sin(this.walkPhase) * 5 * (this.onGround ? 1 : 0);
    const airLeg = this.onGround ? 0 : Math.min(6, Math.abs(this.vy) * 0.012);
    const lean = this.dashTime > 0 ? this.dashDir * 6 : (Math.abs(this.vx) > 40 ? Math.sign(this.vx) * 3 : 0);
    const mid = x + w / 2;
    const bone = Riso.L('bone');
    bone.fillStyle = PAL.bone;

    // cyan under-print of the whole figure (the loose second pass)
    Riso.poly('cyan', 0.45, [
      [mid - 12 + lean, y + 6], [mid + 12 + lean, y + 6],
      [mid + 15, y + h * 0.62], [mid - 15, y + h * 0.62]
    ], 'hatch');

    // trailing scarf — three quads streaming behind, waving
    const swayV = Math.max(-8, Math.min(8, -this.vx * 0.03));
    for (let i = 0; i < 3; i++) {
      const sx = mid - f * (6 + i * 7) + swayV * i * 0.6 + lean;
      const sy = y + h * 0.2 + Math.sin(t * 7 + i * 1.7) * (1.2 + i);
      Riso.poly('blood', 0.88, [
        [sx, sy], [sx - f * 8, sy + 1.5 + i * 0.6],
        [sx - f * 8, sy + 6 + i], [sx, sy + 5]
      ]);
    }

    // legs — hard black blocks, scissoring; boots widen at the ankle
    const legPoly = (side, ph) => {
      const lx = mid + side * 7;
      const kick = ph * 1.6;
      Riso.poly('ink', 0.94, [
        [lx - 4 + ph, y + h * 0.58], [lx + 4 + ph, y + h * 0.58],
        [lx + 4.5 + kick, y + h * 0.86], [lx - 4.5 + kick, y + h * 0.86]
      ]);
      // boot: broader, squared toe pointing at facing
      Riso.poly('ink', 0.94, [
        [lx - 5 + kick, y + h * 0.86], [lx + 5 + kick, y + h * 0.86],
        [lx + 5 + kick + f * 4, y + h], [lx - 6 + kick, y + h]
      ]);
      // puttee wrap carve line
      bone.fillRect(lx - 4 + kick, y + h * 0.8, 8, 1.2);
    };
    legPoly(-1, leg - airLeg);
    legPoly(1, -leg + airLeg);

    // greatcoat — faceted wedge with split hem flaps that swing with stride
    Riso.poly('ink', 0.94, [
      [mid - 14 + lean, y + h * 0.17],
      [mid + 14 + lean, y + h * 0.17],
      [mid + 17, y + h * 0.5],
      [mid + 12, y + h * 0.62],
      [mid - 12, y + h * 0.62],
      [mid - 17, y + h * 0.5]
    ]);
    Riso.poly('ink', 0.94, [  // rear hem flap kicks opposite the stride
      [mid - 12, y + h * 0.55], [mid - 2, y + h * 0.58],
      [mid - 4 - leg * 0.8 - f * 3, y + h * 0.78], [mid - 14 - leg - f * 5, y + h * 0.74]
    ]);
    Riso.poly('ink', 0.94, [
      [mid + 2, y + h * 0.58], [mid + 12, y + h * 0.55],
      [mid + 14 + leg - f * 2, y + h * 0.75], [mid + 4 + leg * 0.8, y + h * 0.78]
    ]);
    // carve lines: coat centre seam + hem
    bone.fillRect(mid + f * 2 + lean * 0.5, y + h * 0.24, 1.2, h * 0.34);
    bone.fillRect(mid - 12, y + h * 0.6, 24, 1);

    // belt with square buckle
    Riso.rect('ink', 0.96, mid - 15 + lean * 0.6, y + h * 0.42, 30, 4);
    Riso.rect('ochre', 0.95, mid + f * 2 - 3 + lean * 0.6, y + h * 0.415, 6, 5);
    bone.fillRect(mid + f * 2 - 1 + lean * 0.6, y + h * 0.43, 2, 2.4);

    // bandolier: strap + three brass shells riding it
    Riso.poly('bone', 1, [
      [mid - 12 + lean, y + h * 0.2], [mid - 7 + lean, y + h * 0.19],
      [mid + 13 + lean, y + h * 0.4], [mid + 8 + lean, y + h * 0.42]
    ]);
    for (let i = 0; i < 3; i++) {
      const bx = mid - 8 + i * 7 + lean * 0.8;
      const by = y + h * (0.225 + i * 0.055);
      Riso.rect('ochre', 0.95, bx, by, 3, 6);
    }
    // coat buttons
    bone.fillRect(mid - f * 6, y + h * 0.28, 2, 2);
    bone.fillRect(mid - f * 6, y + h * 0.34, 2, 2);

    // head: face slit between cap and collar, with one printed eye
    Riso.poly('ink', 0.94, [
      [mid - 8 + lean, y + h * 0.05], [mid + 8 + lean, y + h * 0.05],
      [mid + 7 + lean, y + h * 0.19], [mid - 7 + lean, y + h * 0.19]
    ]);
    bone.fillRect(mid - 5 + lean + f * 2, y + h * 0.095, 9, 3.4); // face slit
    Riso.L('ink').fillStyle = PAL.ink;
    Riso.L('ink').fillRect(mid + lean + f * 4, y + h * 0.1, 2, 2.4); // eye
    // ushanka: crown, brim and a hanging ear-flap on the trailing side
    Riso.poly('blood', 0.9, [
      [mid - 11 + lean, y + h * 0.02], [mid + 11 + lean, y + h * 0.02],
      [mid + 9 + lean, y + h * 0.09], [mid - 9 + lean, y + h * 0.09]
    ]);
    Riso.poly('blood', 0.9, [
      [mid - f * 9 + lean, y + h * 0.07], [mid - f * 12 + lean, y + h * 0.08],
      [mid - f * 12 + lean + Math.sin(t * 6) * 0.8, y + h * 0.17], [mid - f * 8 + lean, y + h * 0.16]
    ]);
    Riso.star('bone', 1, mid + lean, y + h * 0.055, 3.6, 5, 0);
    // collar
    Riso.poly('blood', 0.9, [
      [mid - 9 + lean, y + h * 0.17], [mid + 9 + lean, y + h * 0.17],
      [mid + 7 + lean, y + h * 0.21], [mid - 7 + lean, y + h * 0.21]
    ]);

    // ---- the gun: rides the aim vector, kicks back on fire
    const kick = this.recoilKick * 7;
    const gx = this.cx - Math.cos(this.aim) * kick;
    const gy = this.cy - 4 - Math.sin(this.aim) * kick;
    const ci = Riso.L('ink');
    ci.save();
    ci.translate(gx, gy);
    ci.rotate(this.aim);
    ci.fillStyle = Riso.pat('ink', 0.95, 'dot');
    ci.fillRect(-6, -3, 10, 6);                        // stock root
    ci.fillRect(2, -3.4, 18, 6.8);                     // receiver
    ci.fillRect(20, -2.2, 12, 4.4);                    // barrel
    ci.fillRect(30, -3.8, 2.4, 2);                     // front sight
    ci.beginPath();                                    // angled magazine
    ci.moveTo(12, 3); ci.lineTo(17, 3); ci.lineTo(15.5, 11); ci.lineTo(10.5, 10);
    ci.closePath(); ci.fill();
    ci.fillRect(5, 3, 4.5, 7);                         // grip
    // sling sagging under the weapon
    ci.strokeStyle = PAL.ink;
    ci.lineWidth = 1.2;
    ci.beginPath();
    ci.moveTo(-4, 3);
    ci.quadraticCurveTo(8, 12 + this.recoilKick * 3, 22, 3);
    ci.stroke();
    ci.restore();
    const co = Riso.L('ochre');
    co.save();
    co.translate(gx, gy);
    co.rotate(this.aim);
    co.fillStyle = PAL.ochre;
    co.beginPath();                                    // wooden stock wedge
    co.moveTo(-6, -3); co.lineTo(-13, -1); co.lineTo(-13, 4); co.lineTo(-4, 3);
    co.closePath(); co.fill();
    co.fillRect(20, -3.4, 7, 1.6);                     // wooden foregrip
    co.restore();
    const cbn = Riso.L('bone');
    cbn.save();
    cbn.translate(gx, gy);
    cbn.rotate(this.aim);
    cbn.fillStyle = PAL.bone;
    cbn.fillRect(3.5, -1.4, 8, 1.2);                   // receiver carve line
    cbn.fillRect(13, 4.5, 2.4, 1.2);                   // mag catch
    cbn.restore();

    // reload arc — a stencil dial above the head
    if (this.reloading > 0) {
      const t = 1 - this.reloading / this.reloadTotal;
      const cR = Riso.L('ochre');
      cR.strokeStyle = PAL.ochre;
      cR.lineWidth = 4;
      cR.beginPath();
      cR.arc(this.cx, y - 16, 11, -Math.PI / 2, -Math.PI / 2 + t * Math.PI * 2);
      cR.stroke();
      Riso.text('ink', 1, 'ЗАРЯД', this.cx, y - 32, 10, { align: 'center' });
    }

    // parry: a hard bone wedge held out front
    if (this.parryTime > 0) {
      const perfect = this.parryPerfect();
      const px = this.cx + f * 20;
      Riso.poly(perfect ? 'bone' : 'cyan', perfect ? 1 : 0.7, [
        [px, this.cy - 26], [px + f * 10, this.cy - 18],
        [px + f * 10, this.cy + 14], [px, this.cy + 22]
      ]);
      Riso.line('ink', px + f * 4, this.cy - 24, px + f * 4, this.cy + 20, 2);
    }
    if (this.parryFlash > 0) {
      Riso.ring('bone', 1, this.cx, this.cy, (0.2 - this.parryFlash) * 600 + 20, 5);
    }
  }
}
