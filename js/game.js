// RED LITURGY — core loop. Owns camera, hitstop, screenshake, the boss
// misfeed tear, Rites drops, shrine rests, and state flow.

let G = null;

class Game {
  constructor(canvas) {
    G = this;
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    canvas.width = Riso.W; canvas.height = Riso.H;
    Riso.init();
    this.input = new Input(canvas);
    this.particles = new ParticleSystem();

    this.state = 'menu';
    this.groundY = Level.groundY;
    this.camX = 0; this.camY = 0;
    this.trauma = 0;
    this.shakeX = 0; this.shakeY = 0;
    this.hitstopT = 0;
    this.flashT = 0; this.flashMax = 0.1;
    this.tearT = 0; this.tearCanvas = null;
    this.toastT = 0;
    this.lastTime = 0;
    this.fpsAcc = 0; this.fpsN = 0; this.fps = 60;

    this.checkpointIdx = 0;   // index into shrines
    this.deathPile = null;
    this.pendingPile = null;  // survives rebuilds
    this.bossFight = false;
    this.staminaFailT = 0;

    this.ui = {};
    for (const id of ['hpFill', 'stFill', 'ammoBig', 'ammoMax', 'ritesText', 'bossHud', 'bossFill',
      'bossPhase', 'toast', 'startScreen', 'deathScreen', 'winScreen', 'deathRites', 'reticle']) {
      this.ui[id] = document.getElementById(id);
    }
    document.getElementById('startBtn').addEventListener('click', () => this.begin());
    document.getElementById('reviveBtn').addEventListener('click', () => this.revive());
    document.getElementById('restartBtn').addEventListener('click', () => { this.buildLevel(true); this.begin(); });
    window.addEventListener('keydown', e => {
      if (e.key === 'Enter') {
        if (this.state === 'menu') this.begin();
        else if (this.state === 'dead') this.revive();
      }
    });

    this.buildLevel(true);
    requestAnimationFrame(t => this.frame(t));
  }

  begin() {
    this.state = 'playing';
    this.ui.startScreen.classList.add('hidden');
    this.ui.winScreen.classList.add('hidden');
  }

  buildLevel(fresh) {
    this.platforms = Level.platforms();
    this.shrines = Level.shrines();
    this.enemies = Level.enemies();
    this.bullets = [];
    this.pickups = [];
    this.boss = new Boss(5750, this.groundY - 170);
    this.bossFight = false;
    this.ui.bossHud.classList.add('hidden');
    if (fresh) {
      this.checkpointIdx = 0;
      this.deathPile = null;
      this.pendingPile = null;
    }
    const cp = this.shrines[this.checkpointIdx] || this.shrines[0];
    cp.activate();
    const keepRites = this.player && fresh !== true ? this.player.rites : 0;
    this.player = new Player(cp.x + 60, cp.y + cp.height - 58);
    this.player.rites = keepRites;
    if (this.pendingPile) {
      this.pickups.push(this.pendingPile);
      this.deathPile = this.pendingPile;
    }
    this.camX = this.player.cx - Riso.W / 2;
    this.camY = 0;
  }

  // ---- feel systems --------------------------------------------------------
  hitstop(t) { this.hitstopT = Math.max(this.hitstopT, t); }
  whiteFlash(t) { this.flashT = this.flashMax = t; }

  // trauma-based shake, scaled to damage dealt/received
  shakeFromDamage(dmg, x, y) {
    let falloff = 1;
    if (x != null && this.player) {
      const d = Math.hypot(x - this.player.cx, y - this.player.cy);
      falloff = Math.max(0.25, 1 - d / 900);
    }
    this.trauma = Math.min(1, this.trauma + (dmg / 100) * falloff);
  }

  staminaFail() { this.staminaFailT = 0.3; }

  shockwave(x, y, r) {
    // radial parry shock: reflect enemy bullets, stagger enemies
    for (const b of this.bullets) {
      if (b.fromPlayer || b.dead) continue;
      if (Math.hypot(b.cx - x, b.cy - y) < r) {
        b.fromPlayer = true;
        b.vx *= -1.4; b.vy *= -1.4;
        b.damage *= 2;
        b.ink = 'cyan';
        b.isBomb = false; b.gravity = 0;
      }
    }
    for (const e of this.enemies) {
      if (!e.dead && Math.hypot(e.cx - x, e.cy - y) < r) e.parried();
    }
  }

  addBullet(b) { this.bullets.push(b); }

  dropRites(x, y, amount) {
    const n = Math.max(1, Math.min(6, Math.round(amount / 4)));
    const each = Math.max(1, Math.round(amount / n));
    for (let i = 0; i < n; i++) this.pickups.push(new Rites(x, y - 10, each));
  }

  recoveredPile() {
    this.deathPile = null;
    this.pendingPile = null;
    this.toast('ОБРЯД ВОЗВРАЩЁН — RITES RECOVERED');
    this.whiteFlash(0.05);
  }

  toast(msg) {
    this.ui.toast.textContent = msg;
    this.ui.toast.classList.add('show');
    this.toastT = 2.2;
  }

  // ---- flow ----------------------------------------------------------------
  onPlayerDeath() {
    this.state = 'dying';
    this.deathT = 1.1;
    // drop the pile where you were unmade; a previous unrecovered pile is
    // lost forever.
    if (this.player.rites > 0) {
      const pile = new RitesPile(this.player.cx, this.player.cy, this.player.rites);
      this.pickups.push(pile);
      if (this.deathPile) this.deathPile.dead = true; // the old rites are forfeit
      this.deathPile = pile;
      this.pendingPile = pile;
      this.player.rites = 0;
    }
    this.particles.blood(this.player.cx, this.player.cy, -Math.PI / 2, 22);
    this.shakeFromDamage(60, this.player.cx, this.player.cy);
    this.hitstop(0.12);
  }

  revive() {
    this.ui.deathScreen.classList.add('hidden');
    // shrine rule: all enemies respawn
    this.buildLevel(false);
    this.state = 'playing';
  }

  restAtShrine(shrine) {
    this.checkpointIdx = Math.max(0, this.shrines.indexOf(shrine));
    const keepRites = this.player.rites;
    const px = this.player.x, py = this.player.y;
    this.buildLevel(false);
    this.player.x = px; this.player.y = py;
    this.player.rites = keepRites;
    this.player.hp = this.player.hpMax;
    this.player.stamina = this.player.staminaMax;
    this.player.ammo = this.player.ammoMax;
    this.toast('ОБРЯД СОВЕРШЁН — AMMO BLESSED · FOES RESTORED');
    this.whiteFlash(0.06);
    this.particles.explosion(shrine.cx, shrine.cy, 0.8, 'blood');
  }

  onBossDefeated(x, y) {
    // the print misfeeds
    this.tearT = 1.6;
    this.whiteFlash(0.12);
    this.hitstop(0.25);
    this.trauma = 1;
    for (let i = 0; i < 5; i++) {
      this.particles.explosion(x + (Math.random() - 0.5) * 160, y + (Math.random() - 0.5) * 140, 1.6, i % 2 ? 'blood' : 'cyan');
    }
    setTimeout(() => {
      if (this.state === 'playing') {
        this.state = 'won';
        this.ui.winScreen.classList.remove('hidden');
      }
    }, 1700);
  }

  aimWorld() {
    const p = this.player;
    if (this.input.aimVec && p) {
      return { x: p.cx + this.input.aimVec.x * 320, y: p.cy + this.input.aimVec.y * 320 };
    }
    return { x: this.camX + this.input.aimScreenX, y: this.camY + this.input.aimScreenY };
  }

  // ---- loop ----------------------------------------------------------------
  frame(t) {
    let dt = Math.min((t - this.lastTime) / 1000 || 0, 0.05);
    this.lastTime = t;
    this.fpsAcc += dt; this.fpsN++;
    if (this.fpsAcc > 0.5) { this.fps = Math.round(this.fpsN / this.fpsAcc); this.fpsAcc = 0; this.fpsN = 0; }

    this.input.frame();

    // hitstop freezes the sim, not the press
    if (this.hitstopT > 0) {
      this.hitstopT -= dt;
      dt = 0;
    }

    if (dt > 0) {
      this.update(dt);
      // edge inputs are only consumed by a real update — presses during
      // hitstop buffer until the sim resumes
      this.input.lateFrame();
    }
    this.draw(dt || 0.0001);
    requestAnimationFrame(tt => this.frame(tt));
  }

  update(dt) {
    if (this.state === 'playing' || this.state === 'dying') {
      this.player.update(dt);
      for (const e of this.enemies) if (!e.dead) e.update(dt);
      if (this.boss) this.boss.update(dt);
      for (const s of this.shrines) s.update(dt);
      for (const pk of this.pickups) if (!pk.dead) pk.update(dt);
      this.updateBullets(dt);
      this.enemies = this.enemies.filter(e => !e.dead);
      this.pickups = this.pickups.filter(p => !p.dead);

      // boss trigger
      if (!this.bossFight && this.player.cx > Level.bossGateX && !this.boss.dead) {
        this.bossFight = true;
        this.boss.awake = true;
        this.ui.bossHud.classList.remove('hidden');
        this.toast('ЧУГУННЫЙ ПРОРОК ПРОБУЖДАЕТСЯ');
        this.shakeFromDamage(50, this.boss.cx, this.boss.cy);
      }
      if (this.bossFight && this.boss.dead) this.ui.bossHud.classList.add('hidden');

      // shrine interaction
      if (this.input.interact && this.state === 'playing') {
        for (const s of this.shrines) {
          if (Math.abs(this.player.cx - s.cx) < 60 && Math.abs(this.player.cy - s.cy) < 90) {
            this.restAtShrine(s);
            break;
          }
        }
      }

      if (this.state === 'dying') {
        this.deathT -= dt;
        if (this.deathT <= 0) {
          this.state = 'dead';
          this.ui.deathRites.textContent = this.deathPile ? this.deathPile.amount : 0;
          this.ui.deathScreen.classList.remove('hidden');
        }
      }

      // camera: bias toward aim, heavy follow
      const aim = this.aimWorld();
      const tx = this.player.cx + (aim.x - this.player.cx) * 0.22 - Riso.W / 2;
      const ty = this.player.cy - 60 + (aim.y - this.player.cy) * 0.1 - Riso.H / 2;
      this.camX += (tx - this.camX) * Math.min(1, dt * 5);
      this.camY += (ty - this.camY) * Math.min(1, dt * 4);
      const clampL = this.bossFight && !this.boss.dead ? Level.bossArena.left - 80 : 0;
      const clampR = this.bossFight && !this.boss.dead ? Level.bossArena.right + 80 : Level.worldW;
      this.camX = Math.max(clampL, Math.min(clampR - Riso.W, this.camX));
      this.camY = Math.max(-80, Math.min(720 - Riso.H + 40, this.camY));
    }

    // trauma shake decays; offset is trauma^2 scaled
    this.trauma = Math.max(0, this.trauma - dt * 1.6);
    const sh = this.trauma * this.trauma * 22;
    this.shakeX = (Math.random() * 2 - 1) * sh;
    this.shakeY = (Math.random() * 2 - 1) * sh;

    this.particles.ambient(dt, this.camX, this.camY);
    this.particles.update(dt, this.groundY);
    Riso.updateBlots(dt);

    if (this.flashT > 0) this.flashT -= dt;
    if (this.tearT > 0) this.tearT -= dt;
    if (this.staminaFailT > 0) this.staminaFailT -= dt;
    if (this.toastT > 0) {
      this.toastT -= dt;
      if (this.toastT <= 0) this.ui.toast.classList.remove('show');
    }
    this.updateHUD();
  }

  updateBullets(dt) {
    const p = this.player;
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.update(dt);
      if (b.dead) { this.bullets.splice(i, 1); continue; }

      if (b.fromPlayer) {
        for (const e of this.enemies) {
          if (!e.dead && b.intersects(e)) {
            e.hit(b.damage, Math.sign(b.vx));
            this.particles.hitSpark(b.cx, b.cy, 'cyan');
            b.dead = true;
            break;
          }
        }
        if (!b.dead && this.boss && !this.boss.dead && this.boss.awake && b.intersects(this.boss)) {
          this.boss.hit(b.damage * 0.75, Math.sign(b.vx));
          this.particles.hitSpark(b.cx, b.cy, 'cyan');
          b.dead = true;
        }
      } else if (p && !p.dead) {
        if (b.intersects(p)) {
          if (p.parryActive()) {
            if (p.parryPerfect()) {
              p.onPerfectParry(b.cx, b.cy);
            } else {
              this.particles.hitSpark(b.cx, b.cy, 'bone');
            }
            b.fromPlayer = true;
            b.vx *= -1.4; b.vy *= -1.2;
            b.damage *= 2;
            b.ink = 'cyan';
            b.isBomb = false; b.gravity = 0;
          } else if (p.iFrames <= 0) {
            p.takeDamage(b.damage, Math.sign(b.vx) || 1);
            if (b.isBomb) this.explodeBomb(b);
            b.dead = true;
          }
        }
        if (b.isBomb && !b.dead && b.cy >= this.groundY - 6) {
          this.explodeBomb(b);
          b.dead = true;
        }
      }

      if (!b.dead && !b.isBomb) {
        for (const pl of this.platforms) {
          if (b.intersects(pl)) {
            this.particles.hitSpark(b.cx, b.cy, 'ink');
            this.particles.smoke(b.cx, b.cy, 0, -12, 1);
            b.dead = true;
            break;
          }
        }
        if (b.cy > this.groundY) {
          this.particles.hitSpark(b.cx, this.groundY, 'ink');
          b.dead = true;
        }
      }
    }
  }

  explodeBomb(b) {
    this.particles.explosion(b.cx, Math.min(b.cy, this.groundY), 1.3, 'blood');
    this.shakeFromDamage(28, b.cx, b.cy);
    const p = this.player;
    if (p && !p.dead && p.iFrames <= 0 && Math.hypot(p.cx - b.cx, p.cy - b.cy) < 84) {
      p.takeDamage(16, Math.sign(p.cx - b.cx) || 1);
    }
  }

  updateHUD() {
    const p = this.player;
    if (!p) return;
    this.ui.hpFill.style.width = (p.hp / p.hpMax * 100) + '%';
    this.ui.stFill.style.width = (p.stamina / p.staminaMax * 100) + '%';
    this.ui.stFill.parentElement.classList.toggle('fail', this.staminaFailT > 0 && ((this.staminaFailT * 20) | 0) % 2 === 0);
    this.ui.ammoBig.textContent = p.reloading > 0 ? '—' : String(p.ammo);
    this.ui.ammoMax.textContent = '/ ' + p.ammoMax;
    this.ui.ritesText.textContent = String(p.rites).padStart(4, '0');
    if (this.boss && this.boss.awake && !this.boss.dead) {
      this.ui.bossFill.style.width = (this.boss.hp / this.boss.hpMax * 100) + '%';
      this.ui.bossPhase.textContent = ['I', 'II', 'III'][this.boss.phase - 1];
    }
    // DOM reticle for mouse users
    if (!this.input.usingTouch && !this.input.aimVec) {
      this.ui.reticle.style.display = 'block';
      const r = this.canvas.getBoundingClientRect();
      this.ui.reticle.style.left = (r.left + this.input.aimScreenX / Riso.W * r.width) + 'px';
      this.ui.reticle.style.top = (r.top + this.input.aimScreenY / Riso.H * r.height) + 'px';
    } else {
      this.ui.reticle.style.display = 'none';
    }
  }

  draw(dt) {
    const camX = Math.round(this.camX + this.shakeX);
    const camY = Math.round(this.camY + this.shakeY);
    Riso.beginFrame(dt, camX, camY);

    Level.drawBackground(camX);
    for (const pl of this.platforms) pl.draw();
    for (const s of this.shrines) s.draw();
    for (const pk of this.pickups) pk.draw();
    for (const e of this.enemies) e.draw();
    if (this.boss) this.boss.draw();
    for (const b of this.bullets) b.draw();
    if (this.player && this.state !== 'dead') this.player.draw();
    // stick-aim reticle printed in world
    if (this.input.aimVec && this.player && this.state === 'playing') {
      const a = this.aimWorld();
      Riso.line('blood', a.x - 14, a.y, a.x - 4, a.y, 2.5);
      Riso.line('blood', a.x + 4, a.y, a.x + 14, a.y, 2.5);
      Riso.line('blood', a.x, a.y - 14, a.x, a.y - 4, 2.5);
      Riso.line('blood', a.x, a.y + 4, a.x, a.y + 14, 2.5);
    }
    this.particles.draw();

    Riso.compose(this.ctx);

    const ctx = this.ctx;
    // white flash (parry / phase change)
    if (this.flashT > 0) {
      ctx.globalAlpha = Math.min(1, this.flashT / this.flashMax);
      ctx.fillStyle = PAL.bone;
      ctx.fillRect(0, 0, Riso.W, Riso.H);
      ctx.globalAlpha = 1;
    }
    // boss-death print misfeed tear
    if (this.tearT > 0) this.drawTear(ctx);
  }

  drawTear(ctx) {
    if (!this.tearCanvas) {
      this.tearCanvas = document.createElement('canvas');
      this.tearCanvas.width = Riso.W; this.tearCanvas.height = Riso.H;
    }
    const t = this.tearT / 1.6; // 1 -> 0
    const tc = this.tearCanvas.getContext('2d');
    tc.clearRect(0, 0, Riso.W, Riso.H);
    tc.drawImage(this.canvas, 0, 0);
    ctx.fillStyle = PAL.bone;
    ctx.fillRect(0, 0, Riso.W, Riso.H);
    const strips = 14;
    const sh = Riso.H / strips;
    for (let i = 0; i < strips; i++) {
      const seed = Math.sin(i * 127.1) * 43758.5453;
      const rnd = seed - Math.floor(seed);
      const off = (rnd - 0.5) * 2 * (1 - t) * 160 * (i % 2 === 0 ? 1 : -1.4);
      const skew = (rnd - 0.5) * (1 - t) * 30;
      ctx.drawImage(this.tearCanvas, 0, i * sh, Riso.W, sh, off, i * sh + skew * 0.3, Riso.W, sh + (i % 3 === 0 ? 3 : -2) * (1 - t));
      // torn white gap edges
      if (i % 2 === 1) {
        ctx.fillStyle = PAL.bone;
        ctx.fillRect(0, i * sh - 2 * (1 - t), Riso.W, 3 * (1 - t));
      }
    }
    // ink smears at tear lines
    ctx.fillStyle = PAL.ink;
    ctx.globalAlpha = 0.25 * (1 - t);
    for (let i = 0; i < strips; i += 3) {
      ctx.fillRect(0, i * sh - 1, Riso.W, 2);
    }
    ctx.globalAlpha = 1;
  }
}

window.addEventListener('load', async () => {
  // make sure the display face is in before the first canvas text prints
  try { await document.fonts.ready; } catch (e) { /* older browsers */ }
  new Game(document.getElementById('game'));
});
