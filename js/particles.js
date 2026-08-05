// Print-media particle system. Everything is ink on paper: halftone
// starbursts, tumbling ochre casings, cyan ink-blood that bleeds into blots,
// black halftone smoke, concentric explosion rings, torn-paper shrapnel,
// and ambient paper dust / ash. Object-pooled; comfortably holds 400+ live
// particles with zero allocation during play.

const P_CAP = 1600;

class ParticleSystem {
  constructor() {
    this.pool = new Array(P_CAP);
    for (let i = 0; i < P_CAP; i++) {
      this.pool[i] = {
        active: false, type: 0, ink: 'ink',
        x: 0, y: 0, vx: 0, vy: 0,
        rot: 0, rotV: 0, r: 0, r2: 0,
        life: 0, maxLife: 0, seed: 0,
        w: 0, h: 0, bounce: 0, phase: 0
      };
    }
    this.count = 0;
    this.cursor = 0;
    this.groundY = 620;
    this.ambientTimer = 0;
  }

  alloc() {
    // ring search from cursor; recycle the oldest-ish slot if full
    for (let n = 0; n < P_CAP; n++) {
      const i = (this.cursor + n) % P_CAP;
      if (!this.pool[i].active) {
        this.cursor = (i + 1) % P_CAP;
        const p = this.pool[i];
        p.active = true;
        this.count++;
        return p;
      }
    }
    const p = this.pool[this.cursor];
    this.cursor = (this.cursor + 1) % P_CAP;
    return p;
  }

  // ---- spawners ------------------------------------------------------------

  // Hard red halftone starburst, 2 frames.
  muzzleFlash(x, y, dir, big) {
    const p = this.alloc();
    p.type = 'star'; p.ink = 'blood';
    p.x = x; p.y = y; p.r = big ? 26 : 17;
    p.rot = dir;
    p.life = p.maxLife = 2 / 60;
    // sparks of unburnt powder
    const n = big ? 7 : 4;
    for (let i = 0; i < n; i++) {
      const s = this.alloc();
      s.type = 'spark';
      s.ink = Math.random() < 0.55 ? 'blood' : 'ochre';
      s.x = x; s.y = y;
      const a = dir + (Math.random() - 0.5) * 0.7;
      const sp = 320 + Math.random() * 260;
      s.vx = Math.cos(a) * sp; s.vy = Math.sin(a) * sp;
      s.life = s.maxLife = 0.1 + Math.random() * 0.12;
      s.r = 2 + Math.random() * 1.5;
    }
    this.smoke(x + Math.cos(dir) * 10, y + Math.sin(dir) * 10, Math.cos(dir) * 40, -30, 2);
  }

  // Tiny ochre rectangle, tumbles, bounces off the floor.
  casing(x, y, dir) {
    const p = this.alloc();
    p.type = 'casing'; p.ink = 'ochre';
    p.x = x; p.y = y;
    p.vx = -Math.cos(dir) * (60 + Math.random() * 70) + (Math.random() - 0.5) * 50;
    p.vy = -200 - Math.random() * 90;
    p.rot = Math.random() * Math.PI;
    p.rotV = (Math.random() - 0.5) * 26;
    p.bounce = 2 + ((Math.random() * 2) | 0);
    p.life = p.maxLife = 2.4;
    p.w = 7; p.h = 3;
  }

  // Cyan ink: arc spray droplets + an expanding halftone blot that dries.
  blood(x, y, dir, amount) {
    const n = amount || 10;
    for (let i = 0; i < n; i++) {
      const p = this.alloc();
      p.type = 'drop'; p.ink = 'cyan';
      p.x = x; p.y = y;
      const a = dir + (Math.random() - 0.5) * 1.5;
      const sp = 130 + Math.random() * 260;
      p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp - 60;
      p.life = p.maxLife = 0.5 + Math.random() * 0.4;
      p.r = 1.6 + Math.random() * 2.2;
    }
    const b = this.alloc();
    b.type = 'blot'; b.ink = 'cyan';
    b.x = x; b.y = y;
    b.r = 3; b.r2 = 14 + Math.random() * 14 + n; // target radius
    b.life = b.maxLife = 3.2 + Math.random() * 1.6;
    b.seed = Math.random() * 100;
  }

  // A cyan blot that lands where a droplet dies (small floor stain)
  stain(x, y, r) {
    const b = this.alloc();
    b.type = 'blot'; b.ink = 'cyan';
    b.x = x; b.y = y;
    b.r = 1; b.r2 = r;
    b.life = b.maxLife = 2 + Math.random() * 2;
    b.seed = Math.random() * 100;
  }

  smoke(x, y, vx, vy, n, ink) {
    for (let i = 0; i < (n || 3); i++) {
      const p = this.alloc();
      p.type = 'smoke'; p.ink = ink || 'ink';
      p.x = x + (Math.random() - 0.5) * 6;
      p.y = y + (Math.random() - 0.5) * 6;
      p.vx = (vx || 0) + (Math.random() - 0.5) * 30;
      p.vy = (vy || -30) - Math.random() * 26;
      p.r = 5 + Math.random() * 6;
      p.life = p.maxLife = 0.7 + Math.random() * 0.6;
      p.seed = Math.random() * 100;
    }
  }

  // Concentric ink rings + torn paper shrapnel.
  explosion(x, y, scale, ink) {
    const s = scale || 1;
    for (let i = 0; i < 3; i++) {
      const p = this.alloc();
      p.type = 'ring';
      p.ink = i === 1 ? (ink || 'blood') : 'ink';
      p.x = x; p.y = y;
      p.r = 4 + i * 8;
      p.r2 = (60 + i * 34) * s;
      p.life = p.maxLife = 0.34 + i * 0.1;
      p.w = 5 - i;
    }
    const shreds = Math.round(10 * s);
    for (let i = 0; i < shreds; i++) {
      const p = this.alloc();
      p.type = 'shred';
      p.ink = Math.random() < 0.6 ? 'bone' : (Math.random() < 0.5 ? 'ink' : 'ochre');
      p.x = x; p.y = y;
      const a = Math.random() * Math.PI * 2;
      const sp = 160 + Math.random() * 320 * s;
      p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp - 120;
      p.rot = Math.random() * Math.PI * 2;
      p.rotV = (Math.random() - 0.5) * 18;
      p.w = 4 + Math.random() * 8; p.h = 2 + Math.random() * 5;
      p.life = p.maxLife = 0.8 + Math.random() * 0.8;
      p.bounce = 1;
    }
    this.smoke(x, y, 0, -50, Math.round(6 * s));
  }

  // White parry shock: star + expanding radial ring in bone/cyan.
  parryShock(x, y) {
    const st = this.alloc();
    st.type = 'star'; st.ink = 'bone';
    st.x = x; st.y = y; st.r = 34; st.rot = Math.random();
    st.life = st.maxLife = 3 / 60;
    for (let i = 0; i < 2; i++) {
      const p = this.alloc();
      p.type = 'ring'; p.ink = i === 0 ? 'bone' : 'cyan';
      p.x = x; p.y = y;
      p.r = 6; p.r2 = 70 + i * 40;
      p.life = p.maxLife = 0.3 + i * 0.08;
      p.w = 5;
    }
    for (let i = 0; i < 14; i++) {
      const p = this.alloc();
      p.type = 'spark'; p.ink = i % 3 === 0 ? 'cyan' : 'bone';
      p.x = x; p.y = y;
      const a = (i / 14) * Math.PI * 2;
      p.vx = Math.cos(a) * 260; p.vy = Math.sin(a) * 260;
      p.life = p.maxLife = 0.22;
      p.r = 2.4;
    }
  }

  // Dash ghost: a hard-edged block silhouette left behind.
  dashGhost(x, y, w, h, facing) {
    const p = this.alloc();
    p.type = 'ghost'; p.ink = 'cyan';
    p.x = x; p.y = y; p.w = w; p.h = h;
    p.rot = facing;
    p.life = p.maxLife = 0.26;
  }

  hitSpark(x, y, ink) {
    for (let i = 0; i < 5; i++) {
      const p = this.alloc();
      p.type = 'spark'; p.ink = ink || 'blood';
      p.x = x; p.y = y;
      const a = Math.random() * Math.PI * 2;
      const sp = 120 + Math.random() * 200;
      p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp;
      p.life = p.maxLife = 0.14 + Math.random() * 0.1;
      p.r = 2;
    }
  }

  // Ambient paper dust and ash, spawned inside the camera view.
  ambient(dt, camX, camY) {
    this.ambientTimer -= dt;
    if (this.ambientTimer > 0) return;
    this.ambientTimer = 0.05;
    for (let i = 0; i < 2; i++) {
      const p = this.alloc();
      const ash = Math.random() < 0.35;
      p.type = ash ? 'ash' : 'dust';
      p.ink = ash ? 'ink' : 'ochre';
      p.x = camX + Math.random() * Riso.W;
      p.y = camY + Math.random() * Riso.H;
      p.vx = (Math.random() - 0.5) * 18 - 6;
      p.vy = ash ? 8 + Math.random() * 14 : (Math.random() - 0.5) * 10;
      p.r = ash ? 1.6 + Math.random() * 1.8 : 0.9 + Math.random() * 1.2;
      p.life = p.maxLife = 3 + Math.random() * 4;
      p.seed = Math.random() * 100;
      p.phase = Math.random() * Math.PI * 2;
    }
  }

  // ---- sim -----------------------------------------------------------------
  update(dt, groundY) {
    this.groundY = groundY;
    let live = 0;
    for (let i = 0; i < P_CAP; i++) {
      const p = this.pool[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) { p.active = false; this.count--; continue; }
      live++;
      switch (p.type) {
        case 'spark':
          p.x += p.vx * dt; p.y += p.vy * dt;
          p.vy += 500 * dt; p.vx *= 0.95;
          break;
        case 'drop':
          p.x += p.vx * dt; p.y += p.vy * dt;
          p.vy += 900 * dt;
          if (p.y >= groundY - 1) {
            p.active = false; this.count--;
            this.stain(p.x, groundY - 1, 3 + Math.random() * 5);
          }
          break;
        case 'casing':
          p.x += p.vx * dt; p.y += p.vy * dt;
          p.vy += 1300 * dt;
          p.rot += p.rotV * dt;
          if (p.y >= groundY - 2 && p.vy > 0) {
            if (p.bounce > 0) {
              p.bounce--;
              p.y = groundY - 2;
              p.vy *= -0.42; p.vx *= 0.6; p.rotV *= 0.6;
            } else { p.vy = 0; p.vx = 0; p.rotV = 0; p.y = groundY - 2; }
          }
          break;
        case 'shred':
          p.x += p.vx * dt; p.y += p.vy * dt;
          p.vy += 700 * dt; p.vx *= 0.985;
          p.rot += p.rotV * dt;
          if (p.y >= groundY - 2 && p.vy > 0 && p.bounce > 0) {
            p.bounce--; p.vy *= -0.3; p.rotV *= 0.5; p.y = groundY - 2;
          }
          break;
        case 'smoke':
          p.x += p.vx * dt; p.y += p.vy * dt;
          p.vx *= 0.99;
          p.r += 26 * dt;
          break;
        case 'ring':
          p.r += (p.r2 - p.r) * Math.min(1, dt * 9);
          break;
        case 'blot': {
          // bleed outward fast, then dry (handled in draw via life fraction)
          const bleed = p.life / p.maxLife > 0.55 ? 9 : 0.6;
          p.r += (p.r2 - p.r) * Math.min(1, dt * bleed * 0.5);
          break;
        }
        case 'dust':
          p.phase += dt * 1.7;
          p.x += (p.vx + Math.sin(p.phase) * 9) * dt;
          p.y += (p.vy + Math.cos(p.phase * 0.7) * 5) * dt;
          break;
        case 'ash':
          p.phase += dt * 2.2;
          p.x += (p.vx + Math.sin(p.phase) * 14) * dt;
          p.y += p.vy * dt;
          break;
        case 'ghost':
        case 'star':
          break;
      }
    }
    return live;
  }

  // ---- print ---------------------------------------------------------------
  draw() {
    for (let i = 0; i < P_CAP; i++) {
      const p = this.pool[i];
      if (!p.active) continue;
      const t = p.life / p.maxLife;
      const c = Riso.L(p.ink);
      switch (p.type) {
        case 'spark':
          c.fillStyle = PAL[p.ink];
          c.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
          break;
        case 'drop':
          c.fillStyle = PAL[p.ink];
          c.beginPath(); c.arc(p.x, p.y, p.r, 0, Math.PI * 2); c.fill();
          break;
        case 'casing':
          c.save();
          c.translate(p.x, p.y);
          c.rotate(p.rot);
          c.fillStyle = PAL.ochre;
          c.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
          c.restore();
          // rim mark in ink layer
          {
            const ci = Riso.L('ink');
            ci.save();
            ci.translate(p.x, p.y); ci.rotate(p.rot);
            ci.fillStyle = PAL.ink;
            ci.fillRect(p.w / 2 - 1.6, -p.h / 2, 1.6, p.h);
            ci.restore();
          }
          break;
        case 'shred':
          c.save();
          c.translate(p.x, p.y);
          c.rotate(p.rot);
          c.globalAlpha = Math.min(1, t * 2);
          c.fillStyle = PAL[p.ink];
          // torn quadrilateral
          c.beginPath();
          c.moveTo(-p.w / 2, -p.h / 2);
          c.lineTo(p.w / 2, -p.h / 2 + 1);
          c.lineTo(p.w / 2 - 1, p.h / 2);
          c.lineTo(-p.w / 2 + 1.5, p.h / 2 - 1);
          c.closePath();
          c.fill();
          c.globalAlpha = 1;
          c.restore();
          break;
        case 'smoke': {
          // cloud of discrete halftone dots that thins as it dies
          c.fillStyle = PAL[p.ink];
          const dots = Math.max(2, Math.round(9 * t));
          for (let d = 0; d < dots; d++) {
            const a = p.seed + d * 2.399; // golden angle scatter
            const rr = p.r * (0.2 + ((d * 37 + p.seed * 13) % 10) / 12);
            const dr = Math.max(0.8, 2.6 * t + (d % 3) * 0.5);
            c.beginPath();
            c.arc(p.x + Math.cos(a) * rr, p.y + Math.sin(a) * rr * 0.8, dr, 0, Math.PI * 2);
            c.fill();
          }
          break;
        }
        case 'ring':
          c.strokeStyle = PAL[p.ink];
          c.globalAlpha = Math.max(0, t);
          c.lineWidth = p.w || 4;
          c.beginPath(); c.arc(p.x, p.y, p.r, 0, Math.PI * 2); c.stroke();
          c.globalAlpha = 1;
          break;
        case 'blot': {
          // expanding halftone blot: dense centre, dotted fringe; dries out
          const dry = t < 0.4 ? t / 0.4 : 1;
          c.globalAlpha = 0.85 * dry;
          c.fillStyle = Riso.pat(p.ink, 0.85, 'dot');
          c.beginPath();
          // wobbly blob boundary
          const arms = 9;
          for (let d = 0; d <= arms; d++) {
            const a = (d / arms) * Math.PI * 2;
            const rr = p.r * (0.8 + 0.3 * Math.sin(p.seed + d * 2.7));
            const px = p.x + Math.cos(a) * rr, py = p.y + Math.sin(a) * rr * 0.8;
            if (d === 0) c.moveTo(px, py); else c.lineTo(px, py);
          }
          c.closePath();
          c.fill();
          // fringe dots
          c.fillStyle = PAL[p.ink];
          for (let d = 0; d < 7; d++) {
            const a = p.seed * 3 + d * 0.9;
            const rr = p.r * (1.05 + (d % 3) * 0.14);
            c.beginPath();
            c.arc(p.x + Math.cos(a) * rr, p.y + Math.sin(a) * rr * 0.8, 1.3 + (d % 2), 0, Math.PI * 2);
            c.fill();
          }
          c.globalAlpha = 1;
          break;
        }
        case 'star':
          Riso.star(p.ink, 0.97, p.x, p.y, p.r, 8, p.rot);
          Riso.star(p.ink, 0.97, p.x, p.y, p.r * 0.5, 4, p.rot + 0.4);
          break;
        case 'ghost':
          c.globalAlpha = 0.5 * t;
          c.fillStyle = Riso.pat('cyan', 0.6, 'hatch');
          c.fillRect(p.x, p.y, p.w, p.h);
          c.globalAlpha = 1;
          break;
        case 'dust':
          c.globalAlpha = 0.4 * Math.min(1, t * 3);
          c.fillStyle = PAL[p.ink];
          c.fillRect(p.x, p.y, p.r, p.r);
          c.globalAlpha = 1;
          break;
        case 'ash':
          c.globalAlpha = 0.55 * Math.min(1, t * 3);
          c.fillStyle = PAL[p.ink];
          c.save();
          c.translate(p.x, p.y);
          c.rotate(p.phase);
          c.fillRect(-p.r, -p.r * 0.5, p.r * 2, p.r);
          c.restore();
          c.globalAlpha = 1;
          break;
      }
    }
  }
}
