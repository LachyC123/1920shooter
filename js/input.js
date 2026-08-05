// Unified input: keyboard+mouse, touch dual virtual sticks, and gamepad.
// Produces: move (-1..1), aim vector (world-space handled by game), and
// edge-triggered actions for jump / dash / parry / reload.

class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.moveX = 0;
    this.jump = false; this.jumpHeld = false;
    this.dash = false;
    this.parry = false;
    this.reload = false;
    this.interact = false;
    this.shoot = false;
    // aim: either absolute screen point (mouse/touch) or a stick vector
    this.aimScreenX = Riso.W / 2; this.aimScreenY = Riso.H / 2;
    this.aimVec = null; // {x,y} normalized, when using right stick
    this.usingTouch = false;
    this.keys = {};
    this.touch = {
      moveId: null, moveBaseX: 0, moveBaseY: 0, moveDX: 0, moveDY: 0,
      aimId: null, aimBaseX: 0, aimBaseY: 0, aimDX: 0, aimDY: 0
    };
    this.padIndex = null;
    this._prevPad = {};
    this.bindKeyboard();
    this.bindMouse();
    this.bindTouch();
    window.addEventListener('gamepadconnected', e => { this.padIndex = e.gamepad.index; });
  }

  bindKeyboard() {
    window.addEventListener('keydown', e => {
      const k = e.key.toLowerCase();
      if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
      if (this.keys[k]) return;
      this.keys[k] = true;
      if (k === 'w' || k === 'arrowup' || k === ' ') this.jump = true;
      if (k === 'shift') this.dash = true;
      if (k === 'f' || k === 'q') this.parry = true;
      if (k === 'r') this.reload = true;
      if (k === 'e' || k === 's' || k === 'arrowdown') this.interact = true;
    });
    window.addEventListener('keyup', e => { this.keys[e.key.toLowerCase()] = false; });
    window.addEventListener('blur', () => { this.keys = {}; this.shoot = false; });
  }

  bindMouse() {
    const toDesign = (cx, cy) => {
      const r = this.canvas.getBoundingClientRect();
      return {
        x: (cx - r.left) / r.width * Riso.W,
        y: (cy - r.top) / r.height * Riso.H
      };
    };
    window.addEventListener('mousemove', e => {
      const p = toDesign(e.clientX, e.clientY);
      this.aimScreenX = p.x; this.aimScreenY = p.y;
      this.aimVec = null;
      this.usingTouch = false;
    });
    this.canvas.addEventListener('mousedown', e => {
      if (e.button === 0) this.shoot = true;
      if (e.button === 2) this.parry = true;
      e.preventDefault();
    });
    window.addEventListener('mouseup', e => { if (e.button === 0) this.shoot = false; });
    this.canvas.addEventListener('contextmenu', e => e.preventDefault());
  }

  bindTouch() {
    const el = document.getElementById('touchLayer');
    if (!el) return;
    const stickL = document.getElementById('stickL');
    const stickR = document.getElementById('stickR');
    const nubL = stickL.querySelector('.nub');
    const nubR = stickR.querySelector('.nub');
    const RADIUS = 52;

    const bindBtn = (id, prop) => {
      const b = document.getElementById(id);
      if (!b) return;
      b.addEventListener('touchstart', e => {
        e.preventDefault(); e.stopPropagation();
        this[prop] = true;
        this.usingTouch = true;
        b.classList.add('pressed');
      }, { passive: false });
      b.addEventListener('touchend', e => {
        e.preventDefault(); e.stopPropagation();
        if (prop === 'jumpHeld') this.jumpHeld = false;
        b.classList.remove('pressed');
      }, { passive: false });
    };
    bindBtn('btnJump', 'jump');
    bindBtn('btnDash', 'dash');
    bindBtn('btnParry', 'parry');
    bindBtn('btnReload', 'reload');
    bindBtn('btnInteract', 'interact');

    el.addEventListener('touchstart', e => {
      e.preventDefault();
      this.usingTouch = true;
      document.body.classList.add('touch-mode');
      for (const t of e.changedTouches) {
        const x = t.clientX, y = t.clientY;
        if (x < window.innerWidth / 2 && this.touch.moveId === null) {
          this.touch.moveId = t.identifier;
          this.touch.moveBaseX = x; this.touch.moveBaseY = y;
          stickL.style.left = (x - 60) + 'px'; stickL.style.top = (y - 60) + 'px';
          stickL.classList.add('live');
        } else if (this.touch.aimId === null) {
          this.touch.aimId = t.identifier;
          this.touch.aimBaseX = x; this.touch.aimBaseY = y;
          stickR.style.left = (x - 60) + 'px'; stickR.style.top = (y - 60) + 'px';
          stickR.classList.add('live');
        }
      }
    }, { passive: false });

    el.addEventListener('touchmove', e => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier === this.touch.moveId) {
          let dx = t.clientX - this.touch.moveBaseX;
          let dy = t.clientY - this.touch.moveBaseY;
          const m = Math.hypot(dx, dy);
          if (m > RADIUS) { dx = dx / m * RADIUS; dy = dy / m * RADIUS; }
          this.touch.moveDX = dx / RADIUS; this.touch.moveDY = dy / RADIUS;
          nubL.style.transform = `translate(${dx}px,${dy}px)`;
        } else if (t.identifier === this.touch.aimId) {
          let dx = t.clientX - this.touch.aimBaseX;
          let dy = t.clientY - this.touch.aimBaseY;
          const m = Math.hypot(dx, dy);
          if (m > RADIUS) { dx = dx / m * RADIUS; dy = dy / m * RADIUS; }
          this.touch.aimDX = dx / RADIUS; this.touch.aimDY = dy / RADIUS;
          nubR.style.transform = `translate(${dx}px,${dy}px)`;
        }
      }
    }, { passive: false });

    const endTouch = e => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier === this.touch.moveId) {
          this.touch.moveId = null;
          this.touch.moveDX = 0; this.touch.moveDY = 0;
          nubL.style.transform = 'translate(0,0)';
          stickL.classList.remove('live');
        } else if (t.identifier === this.touch.aimId) {
          this.touch.aimId = null;
          this.touch.aimDX = 0; this.touch.aimDY = 0;
          nubR.style.transform = 'translate(0,0)';
          stickR.classList.remove('live');
        }
      }
    };
    el.addEventListener('touchend', endTouch, { passive: false });
    el.addEventListener('touchcancel', endTouch, { passive: false });
  }

  pollPad() {
    if (this.padIndex === null) return;
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const gp = pads[this.padIndex];
    if (!gp) return;
    const dz = v => Math.abs(v) < 0.18 ? 0 : v;
    const lx = dz(gp.axes[0] || 0);
    const rx = dz(gp.axes[2] || 0), ry = dz(gp.axes[3] || 0);
    if (lx !== 0) { this._padMove = lx; } else this._padMove = 0;
    if (rx !== 0 || ry !== 0) {
      this.aimVec = { x: rx, y: ry };
      this.usingTouch = false;
    }
    const btn = i => gp.buttons[i] && gp.buttons[i].pressed;
    const edge = (i, prop) => {
      const now = btn(i);
      if (now && !this._prevPad[i]) this[prop] = true;
      this._prevPad[i] = now;
    };
    edge(0, 'jump');     // A
    edge(1, 'dash');     // B
    edge(2, 'reload');   // X
    edge(5, 'parry');    // RB
    edge(4, 'dash');     // LB
    edge(3, 'interact'); // Y
    this.shoot = this.shoot || (gp.buttons[7] && gp.buttons[7].value > 0.4); // RT
    if (this._rtWas && !(gp.buttons[7] && gp.buttons[7].value > 0.4)) this.shoot = false;
    this._rtWas = gp.buttons[7] && gp.buttons[7].value > 0.4;
  }

  // Called by game each frame BEFORE update to resolve continuous state.
  frame() {
    this.pollPad();
    let mx = 0;
    if (this.keys['a'] || this.keys['arrowleft']) mx -= 1;
    if (this.keys['d'] || this.keys['arrowright']) mx += 1;
    if (this._padMove) mx = this._padMove;
    if (this.touch.moveId !== null) {
      mx = Math.abs(this.touch.moveDX) > 0.25 ? this.touch.moveDX : 0;
      // push up on move stick = jump
      if (this.touch.moveDY < -0.72 && !this._touchJumped) { this.jump = true; this._touchJumped = true; }
      if (this.touch.moveDY > -0.5) this._touchJumped = false;
    }
    this.moveX = Math.max(-1, Math.min(1, mx));
    this.jumpHeld = !!(this.keys['w'] || this.keys['arrowup'] || this.keys[' ']);

    // touch aim: right stick vector; deflection past threshold = fire
    if (this.touch.aimId !== null) {
      const m = Math.hypot(this.touch.aimDX, this.touch.aimDY);
      if (m > 0.12) {
        this.aimVec = { x: this.touch.aimDX / (m || 1), y: this.touch.aimDY / (m || 1) };
        this.shoot = m > 0.55;
      }
    } else if (this.usingTouch) {
      this.shoot = false;
    }
  }

  // Consume the edge-triggered actions at end of game update.
  lateFrame() {
    this.jump = false; this.dash = false; this.parry = false;
    this.reload = false; this.interact = false;
  }
}
