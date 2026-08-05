// The riso print engine. Every visible mark in the game is drawn into one of
// five per-ink offscreen layers, then the layers are pressed onto the paper
// with multiply blending and a per-frame misregistration jitter — like a
// duplicator whose drums have slipped. Fills are halftone dots or diagonal
// hatch, never solid, never gradient.

const Riso = {
  W: 1280,
  H: 720,
  layers: {},      // ink name -> {canvas, ctx}
  jitter: {},      // ink name -> {x, y, tx, ty}
  jitterClock: 0,
  pats: {},        // pattern cache
  grainCanvas: null,
  vignetteCanvas: null,
  paperCanvas: null,
  blots: [],       // active edge ink-blot artifacts
  blotStamps: [],  // pre-baked blot shapes
  blotTimer: 2,

  init() {
    for (const ink of ALL_INKS) {
      const c = document.createElement('canvas');
      c.width = this.W; c.height = this.H;
      this.layers[ink] = { canvas: c, ctx: c.getContext('2d') };
      this.jitter[ink] = { x: 0, y: 0, tx: 0, ty: 0 };
    }
    this.bakePaper();
    this.bakeGrain();
    this.bakeVignette();
    this.bakeBlots();
    this.bakeWear();
    this.wearDrift = { ink: 0, blood: 300, cyan: 700, ochre: 1000, bone: 500 };
    this.pressPhase = Math.random() * 9;
  },

  // Each ink gets its own screen angle, like a real colour separation —
  // identical grid angles across plates is a dead giveaway of digital work.
  screenAngle: { ink: 0, blood: -0.42, cyan: 0.35, ochre: -0.79, bone: 0.18 },

  // ---- pattern factory -----------------------------------------------------
  // Halftone: 45-degree rotated dot grid. Density 0..1 maps to dot coverage;
  // darker value = larger dots, per classic screen printing.
  pat(ink, density, kind) {
    kind = kind || 'dot';
    const d = Math.max(0.06, Math.min(0.97, density));
    const key = ink + '|' + kind + '|' + d.toFixed(2);
    if (this.pats[key]) return this.pats[key];
    const s = kind === 'dot' ? 8 : 7;
    const c = document.createElement('canvas');
    c.width = s; c.height = s;
    const x = c.getContext('2d');
    x.fillStyle = PAL[ink];
    if (kind === 'dot') {
      // two dots per tile => rotated grid. coverage = 2*pi*r^2 / s^2
      const r = Math.sqrt((d * s * s) / (2 * Math.PI));
      x.beginPath(); x.arc(s * 0.25, s * 0.25, r, 0, Math.PI * 2); x.fill();
      x.beginPath(); x.arc(s * 0.75, s * 0.75, r, 0, Math.PI * 2); x.fill();
      // wrap edges so the tile repeats cleanly
      x.beginPath(); x.arc(s * 0.75 - s, s * 0.75, r, 0, Math.PI * 2); x.fill();
      x.beginPath(); x.arc(s * 0.75, s * 0.75 - s, r, 0, Math.PI * 2); x.fill();
      x.beginPath(); x.arc(s * 0.25 + s, s * 0.25, r, 0, Math.PI * 2); x.fill();
      x.beginPath(); x.arc(s * 0.25, s * 0.25 + s, r, 0, Math.PI * 2); x.fill();
    } else {
      // diagonal hatch at 45 degrees
      const lw = Math.max(0.8, d * s * 0.9);
      x.lineWidth = lw;
      x.strokeStyle = PAL[ink];
      x.beginPath();
      x.moveTo(-s * 0.5, s * 1.5); x.lineTo(s * 1.5, -s * 0.5);
      x.moveTo(-s * 0.5, s * 0.5); x.lineTo(s * 0.5, -s * 0.5);
      x.moveTo(s * 0.5, s * 1.5); x.lineTo(s * 1.5, s * 0.5);
      x.stroke();
    }
    const p = this.layers.ink.ctx.createPattern(c, 'repeat');
    if (p.setTransform && typeof DOMMatrix !== 'undefined') {
      p.setTransform(new DOMMatrix().rotate(this.screenAngle[ink] * 180 / Math.PI));
    }
    this.pats[key] = p;
    return p;
  },

  L(ink) { return this.layers[ink].ctx; },

  // ---- frame lifecycle -----------------------------------------------------
  beginFrame(dt, camX, camY) {
    // Misregistration drifts: retarget every ~70ms, ease toward target so the
    // page feels loose in the machine rather than strobing.
    this.jitterClock -= dt;
    if (this.jitterClock <= 0) {
      this.jitterClock = 0.05 + Math.random() * 0.05;
      for (const ink of ALL_INKS) {
        const a = Math.random() * Math.PI * 2;
        const m = 1 + Math.random() * 1.4; // 1..2.4px throw
        this.jitter[ink].tx = Math.cos(a) * m;
        this.jitter[ink].ty = Math.sin(a) * m;
      }
      // ink stays truest to the plate — it's the key layer
      this.jitter.ink.tx *= 0.4;
      this.jitter.ink.ty *= 0.4;
    }
    for (const ink of ALL_INKS) {
      this.wearDrift[ink] += dt * (2 + this.screenAngle[ink] * 3);
      const j = this.jitter[ink];
      j.x += (j.tx - j.x) * Math.min(1, dt * 22);
      j.y += (j.ty - j.y) * Math.min(1, dt * 22);
      const c = this.layers[ink].ctx;
      if (this._clipped) c.restore();
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, this.W, this.H);
      c.save();
      c.setTransform(1, 0, 0, 1, -camX, -camY);
      // clip to the viewport so world-wide fills only rasterize on-screen
      c.beginPath();
      c.rect(camX - 8, camY - 8, this.W + 16, this.H + 16);
      c.clip();
    }
    this._clipped = true;
  },

  // Composite all ink layers onto the display canvas.
  compose(ctx) {
    this.pressPhase += 0.008;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    // paper
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(this.paperCanvas, 0, 0);
    // spot inks, multiply, jittered, each pass at slightly uneven pressure
    let n = 0;
    for (const ink of PRINT_ORDER) {
      const j = this.jitter[ink];
      ctx.globalCompositeOperation = 'multiply';
      ctx.globalAlpha = 0.9 + Math.sin(this.pressPhase * (1.1 + n * 0.37) + n * 2.4) * 0.06;
      ctx.drawImage(this.layers[ink].canvas, Math.round(j.x), Math.round(j.y));
      n++;
    }
    ctx.globalAlpha = 1;
    // bone knockout ink prints on top, opaque
    ctx.globalCompositeOperation = 'source-over';
    const jb = this.jitter.bone;
    ctx.drawImage(this.layers.bone.canvas, Math.round(jb.x), Math.round(jb.y));
    // roller-wear streaks: bands of paper-coloured skip specks along the
    // feed direction, drifting slowly as the drum turns
    const off = (this.wearDrift.ink * 3) % this.W;
    ctx.globalAlpha = 0.55;
    ctx.drawImage(this.wearBoneCanvas, off - this.W, 0);
    ctx.drawImage(this.wearBoneCanvas, off, 0);
    ctx.globalAlpha = 1;
    // edge blots under the grain
    this.drawBlots(ctx);
    // paper grain + fibre speckle
    ctx.globalAlpha = 0.5;
    ctx.drawImage(this.grainCanvas, 0, 0, this.W, this.H);
    ctx.globalAlpha = 1;
    // halftone vignette
    ctx.drawImage(this.vignetteCanvas, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
  },

  // ---- convenience draw helpers (all take world coords) --------------------
  rect(ink, density, x, y, w, h, kind) {
    const c = this.L(ink);
    c.fillStyle = this.pat(ink, density, kind);
    c.fillRect(x, y, w, h);
  },

  solidRect(ink, x, y, w, h) {
    // "solid" still prints as a very dense screen — 95% coverage dot
    this.rect(ink, 0.95, x, y, w, h);
  },

  poly(ink, density, pts, kind) {
    const c = this.L(ink);
    c.fillStyle = this.pat(ink, density, kind);
    c.beginPath();
    c.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
    c.closePath();
    c.fill();
  },

  circle(ink, density, x, y, r, kind) {
    const c = this.L(ink);
    c.fillStyle = this.pat(ink, density, kind);
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  },

  ring(ink, density, x, y, r, lw) {
    const c = this.L(ink);
    c.strokeStyle = this.pat(ink, Math.max(0.5, density), 'dot');
    c.lineWidth = lw;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.stroke();
  },

  line(ink, x1, y1, x2, y2, lw, dash) {
    const c = this.L(ink);
    c.strokeStyle = PAL[ink];
    c.lineWidth = lw;
    if (dash) c.setLineDash(dash);
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
    if (dash) c.setLineDash([]);
  },

  star(ink, density, x, y, r, points, rot) {
    const c = this.L(ink);
    c.fillStyle = this.pat(ink, density == null ? 0.9 : density, 'dot');
    c.save();
    c.translate(x, y);
    c.rotate(rot || 0);
    c.beginPath();
    const n = points || 8;
    for (let i = 0; i < n * 2; i++) {
      const rr = i % 2 === 0 ? r : r * 0.42;
      const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2;
      if (i === 0) c.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    c.closePath();
    c.fill();
    c.restore();
  },

  text(ink, density, str, x, y, size, opts) {
    const c = this.L(ink);
    const o = opts || {};
    c.save();
    c.translate(x, y);
    if (o.rot) c.rotate(o.rot);
    c.font = '700 ' + size + 'px "Oswald","Arial Narrow Bold",Impact,sans-serif';
    c.textAlign = o.align || 'left';
    c.textBaseline = o.baseline || 'alphabetic';
    c.fillStyle = density >= 0.99 ? PAL[ink] : this.pat(ink, density, 'dot');
    c.fillText(str, 0, 0);
    c.restore();
  },

  // ---- baked textures ------------------------------------------------------
  bakePaper() {
    const c = document.createElement('canvas');
    c.width = this.W; c.height = this.H;
    const x = c.getContext('2d');
    x.fillStyle = PAL.bone;
    x.fillRect(0, 0, this.W, this.H);
    // long fibre strokes
    x.strokeStyle = 'rgba(120,105,80,0.10)';
    for (let i = 0; i < 420; i++) {
      const px = Math.random() * this.W, py = Math.random() * this.H;
      const a = Math.random() * Math.PI, l = 4 + Math.random() * 14;
      x.lineWidth = 0.6 + Math.random() * 0.7;
      x.beginPath();
      x.moveTo(px, py);
      x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l);
      x.stroke();
    }
    // mottle
    for (let i = 0; i < 900; i++) {
      x.fillStyle = Math.random() < 0.5 ? 'rgba(140,120,90,0.05)' : 'rgba(255,250,235,0.06)';
      const r = 1 + Math.random() * 3;
      x.beginPath();
      x.arc(Math.random() * this.W, Math.random() * this.H, r, 0, Math.PI * 2);
      x.fill();
    }
    this.paperCanvas = c;
  },

  bakeGrain() {
    const s = 280;
    const c = document.createElement('canvas');
    c.width = s; c.height = s;
    const x = c.getContext('2d');
    const img = x.createImageData(s, s);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = 200 + (Math.random() * 45) | 0;
      img.data[i] = v; img.data[i + 1] = v - 8; img.data[i + 2] = v - 22;
      img.data[i + 3] = Math.random() < 0.05 ? 46 : (Math.random() < 0.02 ? 24 : 0);
    }
    x.putImageData(img, 0, 0);
    // tile it over a full-screen canvas once
    const full = document.createElement('canvas');
    full.width = this.W; full.height = this.H;
    const fx = full.getContext('2d');
    fx.fillStyle = fx.createPattern(c, 'repeat');
    fx.fillRect(0, 0, this.W, this.H);
    this.grainCanvas = full;
  },

  bakeVignette() {
    // no gradients allowed: the vignette is built from ink halftone dots
    // whose radius grows toward the page corners.
    const c = document.createElement('canvas');
    c.width = this.W; c.height = this.H;
    const x = c.getContext('2d');
    x.fillStyle = PAL.ink;
    x.globalAlpha = 0.16;
    const step = 9;
    const cx = this.W / 2, cy = this.H / 2;
    const maxD = Math.hypot(cx, cy);
    for (let gy = step / 2; gy < this.H; gy += step) {
      for (let gx = step / 2; gx < this.W; gx += step) {
        const d = Math.hypot(gx - cx, gy - cy) / maxD; // 0 centre, 1 corner
        const t = Math.max(0, d - 0.62) / 0.38;
        if (t <= 0) continue;
        const r = t * t * step * 0.52;
        if (r < 0.4) continue;
        x.beginPath();
        x.arc(gx + ((gy / step) % 2) * step * 0.5, gy, r, 0, Math.PI * 2);
        x.fill();
      }
    }
    this.vignetteCanvas = c;
  },

  bakeWear() {
    // sparse vertical bands of tiny erase-specks; alpha-only mask
    const c = document.createElement('canvas');
    c.width = this.W; c.height = this.H;
    const x = c.getContext('2d');
    x.fillStyle = '#000';
    for (let b = 0; b < 9; b++) {
      const bx = Math.random() * this.W;
      const bw = 14 + Math.random() * 50;
      const dens = 0.12 + Math.random() * 0.25;
      const count = (bw * this.H * dens) / 14;
      for (let i = 0; i < count; i++) {
        const px = bx + (Math.random() + Math.random() - 1) * bw * 0.5;
        const py = Math.random() * this.H;
        x.globalAlpha = 0.3 + Math.random() * 0.6;
        x.fillRect(px, py, 1 + Math.random() * 3, 1 + Math.random() * 5);
      }
    }
    x.globalAlpha = 1;
    // colorize to paper bone once, so composing costs a single draw
    x.globalCompositeOperation = 'source-in';
    x.fillStyle = PAL.bone;
    x.fillRect(0, 0, this.W, this.H);
    this.wearBoneCanvas = c;
  },

  bakeBlots() {
    for (let n = 0; n < 6; n++) {
      const s = 90;
      const c = document.createElement('canvas');
      c.width = s; c.height = s;
      const x = c.getContext('2d');
      x.fillStyle = PAL.ink;
      // blobby polygon
      x.beginPath();
      const arms = 8 + (Math.random() * 5) | 0;
      for (let i = 0; i <= arms; i++) {
        const a = (i / arms) * Math.PI * 2;
        const r = s * (0.18 + Math.random() * 0.22);
        const px = s / 2 + Math.cos(a) * r, py = s / 2 + Math.sin(a) * r;
        if (i === 0) x.moveTo(px, py); else x.lineTo(px, py);
      }
      x.closePath();
      x.fill();
      // satellite spatter
      for (let i = 0; i < 10; i++) {
        const a = Math.random() * Math.PI * 2, d = s * (0.3 + Math.random() * 0.2);
        x.beginPath();
        x.arc(s / 2 + Math.cos(a) * d, s / 2 + Math.sin(a) * d, 1 + Math.random() * 2.6, 0, Math.PI * 2);
        x.fill();
      }
      this.blotStamps.push(c);
    }
  },

  updateBlots(dt) {
    this.blotTimer -= dt;
    if (this.blotTimer <= 0 && this.blots.length < 3) {
      this.blotTimer = 4 + Math.random() * 8;
      const edge = (Math.random() * 4) | 0;
      const m = 30;
      let bx, by;
      if (edge === 0) { bx = Math.random() * this.W; by = Math.random() * m; }
      else if (edge === 1) { bx = Math.random() * this.W; by = this.H - Math.random() * m; }
      else if (edge === 2) { bx = Math.random() * m; by = Math.random() * this.H; }
      else { bx = this.W - Math.random() * m; by = Math.random() * this.H; }
      this.blots.push({
        x: bx, y: by,
        stamp: this.blotStamps[(Math.random() * this.blotStamps.length) | 0],
        life: 5 + Math.random() * 4, maxLife: 9,
        scale: 0.5 + Math.random() * 1.1,
        rot: Math.random() * Math.PI * 2
      });
    }
    for (let i = this.blots.length - 1; i >= 0; i--) {
      const b = this.blots[i];
      b.life -= dt;
      if (b.life <= 0) this.blots.splice(i, 1);
    }
  },

  drawBlots(ctx) {
    for (const b of this.blots) {
      const t = Math.min(1, b.life / 1.5);
      ctx.save();
      ctx.globalAlpha = 0.5 * t;
      ctx.translate(b.x, b.y);
      ctx.rotate(b.rot);
      ctx.scale(b.scale, b.scale);
      ctx.drawImage(b.stamp, -45, -45);
      ctx.restore();
    }
  }
};
