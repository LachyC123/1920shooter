import * as SH from './shaders.js';
import { P } from '../art/palettes.js';
import { hash2f } from '../core/rng.js';

export const PAGE = 2048;
const PALS = [P.water, P.murk, P.tropic, P.ice, ['#0c1c36', '#10294a', '#173a5e', '#205072', '#2f6c88', '#5a9aa6', '#a5d2c8', '#eef9ea'], P.lava, ['#0b1426', '#10233a', '#16364e', '#1e5061', '#2f7478', '#59a596', '#a3d8b9', '#e2f7d8'], P.murk];
const hx = (s) => { const n = parseInt(s.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
export const BIT = { FLIP: 1, LIT: 2, OCC: 4, FLASH: 8, GLOW: 16, FADE: 32 };
const STR = 17; // floats per sprite instance

export class Renderer {
  constructor(canvas) {
    this.cv = canvas;
    const gl = (this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false }));
    if (!gl) throw new Error('WebGL2 is not available in this browser.');
    this.layers = 7; this.cap = 6000;
    this.prog = { spr: this.mk(SH.SPRITE_VS, SH.SPRITE_FS), grd: this.mk(SH.GROUND_VS, SH.GROUND_FS), lit: this.mk(SH.LIGHT_VS, SH.LIGHT_FS), post: this.mk(SH.POST_VS, SH.POST_FS) };
    const quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    // sprite VAO
    this.buf = new Float32Array(this.cap * STR); this.u8 = new Uint8Array(this.buf.buffer);
    this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.ibo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.ibo); gl.bufferData(gl.ARRAY_BUFFER, this.buf.byteLength, gl.DYNAMIC_DRAW);
    const at = (i, n, off) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, STR * 4, off * 4); gl.vertexAttribDivisor(i, 1); };
    at(1, 4, 0); at(2, 4, 4); at(3, 4, 8); at(4, 4, 12); at(5, 1, 16);
    this.lbuf = new Float32Array(400 * 8); this.lvao = gl.createVertexArray(); gl.bindVertexArray(this.lvao); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.libo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.libo); gl.bufferData(gl.ARRAY_BUFFER, this.lbuf.byteLength, gl.DYNAMIC_DRAW);
    for (const [i, o] of [[1, 0], [2, 4]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, o * 4); gl.vertexAttribDivisor(i, 1); }
    this.qvao = gl.createVertexArray(); gl.bindVertexArray(this.qvao); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
    // textures
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    this.atlasTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.atlasTex); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA8, PAGE, PAGE, this.layers); this.nearest(gl.TEXTURE_2D_ARRAY);
    const nz = new Uint8Array(256 * 256); { const f = (x, y, p, s) => { const w = 256 / p, xi = Math.floor(x / p), yi = Math.floor(y / p), fx = x / p - xi, fy = y / p - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), h = (a, b) => hash2f(a % w, b % w, s); return (h(xi, yi) * (1 - u) + h(xi + 1, yi) * u) * (1 - v) + (h(xi, yi + 1) * (1 - u) + h(xi + 1, yi + 1) * u) * v; }; for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) nz[y * 256 + x] = Math.max(0, Math.min(255, ((f(x, y, 32, 1) * 0.42 + f(x, y, 16, 2) * 0.32 + f(x, y, 8, 3) * 0.26 - 0.5) * 1.55 + 0.5) * 255)); }
    this.noiseTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.noiseTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 256, 256, 0, gl.RED, gl.UNSIGNED_BYTE, nz); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    const pd = new Uint8Array(8 * 8 * 4); PALS.forEach((pal, y) => { for (let x = 0; x < 8; x++) { const c = pal[Math.min(x, pal.length - 1)], v = typeof c === 'string' ? hx(c) : [c & 255, (c >> 8) & 255, (c >> 16) & 255]; pd.set([...v, 255], (y * 8 + x) * 4); } });
    this.palTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.palTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 8, 8, 0, gl.RGBA, gl.UNSIGNED_BYTE, pd); this.nearest(gl.TEXTURE_2D);
    this.fbo = {}; this.items = []; this.nItems = 0; this.flats = []; this.nFlats = 0; this.overs = []; this.nOvers = 0; this.lights = 0; this.grounds = [];
    this.stats = { sprites: 0, lights: 0 };
    // packer
    this.pages = Array.from({ length: this.layers }, () => ({ shelves: [], y: 0, cpu: null })); this.staticLayers = 0; this.dyn = null;
    this.resize();
  }
  nearest(t) { const gl = this.gl; for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(t, p, gl.NEAREST); for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(t, p, gl.CLAMP_TO_EDGE); }
  mk(vs, fs) {
    const gl = this.gl, p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); }
    return { p, u };
  }
  target(name, w, h) {
    const gl = this.gl, o = this.fbo[name] || (this.fbo[name] = { tex: gl.createTexture(), fb: gl.createFramebuffer() });
    gl.bindTexture(gl.TEXTURE_2D, o.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); this.nearest(gl.TEXTURE_2D);
    gl.bindFramebuffer(gl.FRAMEBUFFER, o.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, o.tex, 0); o.w = w; o.h = h; return o;
  }
  resize(force = 0) {
    const dpr = window.devicePixelRatio || 1, W = Math.max(320, Math.round(window.innerWidth * dpr)), H = Math.max(200, Math.round(window.innerHeight * dpr));
    this.cv.width = W; this.cv.height = H; this.zoom = force || this.zoom || 0;
    this.scale = Math.max(1, this.zoom || Math.round(Math.max(H / 350, W / 640))); this.W = W; this.H = H;
    this.vw = Math.ceil(W / this.scale) + 2; this.vh = Math.ceil(H / this.scale) + 2;
    for (const n of ['scene', 'light', 'refl', 'shad']) this.target(n, this.vw, this.vh);
  }
  // ---- atlas
  alloc(page, w, h) {
    const p = this.pages[page]; let best = null;
    for (const s of p.shelves) if (s.h >= h && s.h <= h * 1.35 + 4 && s.x + w <= PAGE && (!best || s.h < best.h)) best = s;
    if (!best) { if (p.y + h > PAGE) { for (const s of p.shelves) if (s.h >= h && s.x + w <= PAGE && (!best || s.h < best.h)) best = s; if (!best) return null; } else { best = { x: 0, y: p.y, h }; p.y += h; p.shelves.push(best); } }
    const r = { x: best.x, y: best.y }; best.x += w; return r;
  }
  // Pack a sprite record ({px, ax, ay, ...}) into the static atlas during boot. Returns a light draw handle.
  pack(px, ax, ay) {
    const b = px.bounds() || { x: 0, y: 0, w: 1, h: 1 }; let l = this.staticLayers, a = null;
    while (l < this.layers && !(a = this.alloc(l, b.w + 1, b.h + 1))) l++;
    if (!a) throw new Error('sprite atlas is full'); this.staticLayers = l;
    const pg = this.pages[l]; pg.cpu ||= new Uint32Array(PAGE * PAGE); for (let y = 0; y < b.h; y++) pg.cpu.set(px.d.subarray((b.y + y) * px.w + b.x, (b.y + y) * px.w + b.x + b.w), (a.y + y) * PAGE + a.x); pg.dirty = true;
    return { l, u: a.x, v: a.y, w: b.w, h: b.h, ox: b.x - ax, oy: b.y - ay };
  }
  flushStatic() {
    const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.atlasTex);
    this.pages.forEach((p, l) => { if (p.cpu && p.dirty) { gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, l, PAGE, PAGE, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(p.cpu.buffer)); p.dirty = false; } });
  }
  sealStatic() { this.flushStatic(); this.pages.forEach((p) => (p.cpu = null)); this.dynFirst = this.staticLayers + 1; if (this.dynFirst > this.layers - 2) this.dynFirst = this.layers - 2; this.dyn = this.dynFirst; this.gen = new Uint32Array(this.layers).fill(1); }
  // Dynamic sprites (buildings, people) live in a ring of pages. When a page is reused its generation changes
  // and owners must call packDyn again; `alive(h)` tells them.
  packDyn(px, ax, ay) {
    const b = px.bounds() || { x: 0, y: 0, w: 1, h: 1 }; let a = this.alloc(this.dyn, b.w + 1, b.h + 1);
    if (!a) { this.dyn = this.dyn + 1 >= this.layers ? this.dynFirst : this.dyn + 1; this.pages[this.dyn] = { shelves: [], y: 0 }; this.gen[this.dyn]++; a = this.alloc(this.dyn, b.w + 1, b.h + 1); }
    const gl = this.gl, o = new Uint32Array(b.w * b.h); for (let y = 0; y < b.h; y++) o.set(px.d.subarray((b.y + y) * px.w + b.x, (b.y + y) * px.w + b.x + b.w), y * b.w);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.atlasTex); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, a.x, a.y, this.dyn, b.w, b.h, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(o.buffer));
    return { l: this.dyn, u: a.x, v: a.y, w: b.w, h: b.h, ox: b.x - ax, oy: b.y - ay, gen: this.gen[this.dyn] };
  }
  alive(h) { return h && (h.gen === undefined || this.gen[h.l] === h.gen); }
  // ---- ground chunk textures
  groundTex(rgba, size) { const gl = this.gl, t = (this.freeTex ||= []).pop() || gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(rgba.buffer)); this.nearest(gl.TEXTURE_2D); return t; }
  dropTex(t) { if (t) (this.freeTex ||= []).push(t); }

  // ---- frame
  begin(cam) { // cam: world px of the top-left corner (float)
    this.cx = Math.floor(cam.x); this.cy = Math.floor(cam.y); this.fx = cam.x - this.cx; this.fy = cam.y - this.cy;
    this.nItems = this.nFlats = this.nOvers = this.lights = 0; this.grounds.length = 0;
  }
  slot(list, n) { return list[n] || (list[n] = { h: null, x: 0, y: 0, sy: 0, bits: 0, sway: 0, ph: 0, clip: 0, r: 1, g: 1, b: 1, a: 1, refl: false, sh: 0, shW: 0 }); }
  vis(h, x, y, m = 0) { const sx = x - this.cx + h.ox, sy = y - this.cy + h.oy; return sx < this.vw + 6 + m && sy < this.vh + 6 + m && sx + h.w > -6 - m && sy + h.h > -6 - m; }
  put(o, h, x, y, sy, bits, sway, ph) { o.h = h; o.x = x; o.y = y; o.sy = sy; o.bits = bits; o.sway = sway; o.ph = ph; o.clip = 0; o.r = o.g = o.b = o.a = 1; o.refl = false; o.sh = 0; return o; }
  sprite(h, x, y, bits = 0, sway = 0, ph = 0, sy = y) { return this.put(this.slot(this.items, this.nItems++), h, x, y, sy, bits, sway, ph); }
  flat(h, x, y, bits = 0) { return this.put(this.slot(this.flats, this.nFlats++), h, x, y, y, bits, 0, 0); }
  over(h, x, y, bits = 0) { return this.put(this.slot(this.overs, this.nOvers++), h, x, y, y, bits, 0, 0); }
  light(x, y, r, cr, cg, cb, k = 1, ry = r) { if (this.lights >= 400) return; const sx = x - this.cx, sy = y - this.cy; if (sx < -r || sy < -ry || sx > this.vw + r || sy > this.vh + ry) return; this.lbuf.set([Math.round(sx), Math.round(sy), r, ry, cr, cg, cb, k], this.lights++ * 8); }
  ground(tex, x, y) { this.grounds.push(tex, x, y); }
  write(list, n, filter) {
    const b = this.buf; let c = 0;
    for (let i = 0; i < n && c < this.cap; i++) { const o = list[i]; if (filter && !filter(o)) continue; const h = o.h, k = c * STR;
      b[k] = Math.round(o.x) - this.cx; b[k + 1] = Math.round(o.y) - this.cy; b[k + 2] = h.w; b[k + 3] = h.h - o.clip; b[k + 4] = h.u; b[k + 5] = h.v; b[k + 6] = h.l; b[k + 7] = h.oy; b[k + 8] = o.bits & 1 ? -h.ox - h.w + 1 : h.ox; b[k + 9] = o.sway; b[k + 10] = o.ph; b[k + 11] = o.clip; b[k + 12] = o.r; b[k + 13] = o.g; b[k + 14] = o.b; b[k + 15] = o.a; b[k + 16] = o.bits; c++; }
    return c;
  }
  draw(n) { if (!n) return; const gl = this.gl; gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.ibo); gl.bufferData(gl.ARRAY_BUFFER, this.buf.byteLength, gl.DYNAMIC_DRAW); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.buf, 0, n * STR); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); }
  bindSprite(mode, e) { const gl = this.gl, { p, u } = this.prog.spr; gl.useProgram(p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.atlasTex); gl.uniform1i(u.atlas, 0); gl.uniform2f(u.view, this.vw, this.vh); gl.uniform1i(u.mode, mode); gl.uniform1f(u.time, e.time % 3600); gl.uniform1f(u.night, e.night); gl.uniform1f(u.wind, e.wind); gl.uniform3f(u.sun, e.sunX, e.sunY, 0); gl.uniform4f(u.player, e.px - this.cx, e.py - this.cy, e.pr, 0); }
  end(e) {
    const gl = this.gl, F = this.fbo, view = [this.vw, this.vh]; gl.viewport(0, 0, this.vw, this.vh); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    const srt = this.items.slice(0, this.nItems).sort((a, b) => a.sy - b.sy || a.x - b.x); this.stats.sprites = srt.length;
    const to = (n, r = 0, g = 0, b = 0, a = 0) => { gl.bindFramebuffer(gl.FRAMEBUFFER, F[n].fb); gl.clearColor(r, g, b, a); gl.clear(gl.COLOR_BUFFER_BIT); };
    to('refl'); if (e.refl !== false) { this.bindSprite(2, e); this.draw(this.write(srt, srt.length, (o) => o.refl)); }
    to('shad'); if (e.shade > 0) { this.bindSprite(1, e); this.draw(this.write(srt, srt.length, (o) => o.sh)); }
    to('scene', 0.06, 0.043, 0.078, 1);
    { const { p, u } = this.prog.grd; gl.useProgram(p); gl.bindVertexArray(this.qvao); ['tex', 'refl', 'shad', 'noise', 'pal'].forEach((n, i) => { gl.uniform1i(u[n], i); gl.activeTexture(gl.TEXTURE0 + i); if (i) gl.bindTexture(gl.TEXTURE_2D, [0, F.refl.tex, F.shad.tex, this.noiseTex, this.palTex][i]); });
      gl.uniform2f(u.view, ...view); gl.uniform2f(u.world, this.cx & 65535, this.cy & 65535); gl.uniform1f(u.time, e.time % 3600); gl.uniform1f(u.wind, e.wind); gl.uniform1f(u.night, e.night); gl.uniform1f(u.rain, e.rain); gl.uniform1f(u.shadeK, e.shade); gl.uniform3f(u.sky, ...e.sky); gl.uniform3f(u.shadowTint, ...(e.shadowTint || [0.56, 0.54, 0.74])); gl.activeTexture(gl.TEXTURE0);
      for (let i = 0; i < this.grounds.length; i += 3) { gl.bindTexture(gl.TEXTURE_2D, this.grounds[i]); gl.uniform4f(u.rect, this.grounds[i + 1] - this.cx, this.grounds[i + 2] - this.cy, 512, 512); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } }
    this.bindSprite(0, e); this.draw(this.write(this.flats, this.nFlats)); this.draw(this.write(srt, srt.length)); this.draw(this.write(this.overs, this.nOvers));
    to('light', ...e.ambient, 1); if (this.lights) { const { p, u } = this.prog.lit; gl.useProgram(p); gl.uniform2f(u.view, ...view); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.bindVertexArray(this.lvao); gl.bindBuffer(gl.ARRAY_BUFFER, this.libo); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.lbuf, 0, this.lights * 8); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.lights); gl.disable(gl.BLEND); } this.stats.lights = this.lights;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.W, this.H);
    { const { p, u } = this.prog.post; gl.useProgram(p); gl.bindVertexArray(this.qvao); ['scene', 'light', 'noise'].forEach((n, i) => { gl.uniform1i(u[n], i); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, [F.scene.tex, F.light.tex, this.noiseTex][i]); });
      gl.uniform2f(u.view, ...view); gl.uniform2f(u.world, this.cx & 65535, this.cy & 65535); gl.uniform2f(u.frac, this.fx, this.fy); gl.uniform2f(u.outSize, this.W, this.H); gl.uniform1f(u.scale, this.scale); gl.uniform1f(u.time, e.time % 3600);
      gl.uniform1f(u.cloud, e.cloud); gl.uniform1f(u.sat, e.sat); gl.uniform1f(u.contrast, e.contrast); gl.uniform1f(u.vig, e.vig); gl.uniform1f(u.shaft, e.shaft); gl.uniform1f(u.flash, e.flash || 0); gl.uniform1f(u.fade, e.fade || 0); gl.uniform1f(u.wipe, e.wipe ?? 2); gl.uniform2f(u.wipeC, e.px - this.cx, e.py - this.cy - 12);
      gl.uniform3f(u.fogCol, ...e.fogCol); gl.uniform2f(u.fog, ...e.fog); gl.uniform3f(u.lift, ...e.lift); gl.uniform3f(u.gain, ...e.gain); gl.uniform3f(u.shaftCol, ...e.shaftCol); gl.uniform2f(u.windv, 1, 0.35); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    gl.bindVertexArray(null);
  }
}
