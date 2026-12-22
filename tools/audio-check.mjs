// Renders and measures the whole sound of the game in headless Chromium.
//   node tools/audio-check.mjs                 everything
//   node tools/audio-check.mjs sfx bell        only some sections: noop sfx bell music amb stress live
//   node tools/audio-check.mjs music --wav out write the renders as .wav too (then listen)
//   --themes=a,b  --secs=40  --scenes=a,b
import http from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const root = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const argv = process.argv.slice(2), opt = {}, want = [];
for (let i = 0; i < argv.length; i++) { const a = argv[i]; if (a === '--wav') opt.wav = argv[++i]; else if (a.startsWith('--')) { const [k, v] = a.slice(2).split('='); opt[k] = v ?? true; } else want.push(a); }
const run = (s) => !want.length || want.includes(s);
const { chromium } = createRequire('/')(process.env.PLAYWRIGHT || 'playwright');

const MIME = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html' };
const server = http.createServer(async (q, r) => {
  const p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  if (p === '/') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end('<!doctype html><title>audio check</title><button id=go style="width:200px;height:80px">go</button>'); }
  try { const f = normalize(join(root, p)); if (!f.startsWith(normalize(root))) throw 0; const d = await readFile(f); r.writeHead(200, { 'content-type': MIME[extname(f)] || 'application/octet-stream' }); r.end(d); } catch { r.writeHead(404); r.end(); }
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const url = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch(), page = await browser.newPage();
const errors = []; page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => { if (m.type() === 'error' && !/favicon/.test(m.text())) errors.push(m.text()); });
let fails = 0; const bad = (s) => { fails++; console.log('  FAIL', s); }, ok = (c, s) => { if (!c) bad(s); return c; };

async function save(name, chans, sr) {
  if (!opt.wav || !chans) return; await mkdir(opt.wav, { recursive: true });
  const C = chans.map((b64) => { const b = Buffer.from(b64, 'base64'); return new Int16Array(b.buffer, b.byteOffset, b.length >> 1); }), n = C[0].length, c = C.length, b = Buffer.alloc(44 + n * c * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * c * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(c, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * c * 2, 28); b.writeUInt16LE(c * 2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * c * 2, 40);
  for (let i = 0, o = 44; i < n; i++) for (let k = 0; k < c; k++, o += 2) b.writeInt16LE(C[k][i], o);
  await writeFile(join(opt.wav, `${name}.wav`), b);
}

try {
  await page.goto(url);
  // Page side: `take(seconds, script)` renders the real engine offline, stepping update() every 100 ms as the game would.
  await page.evaluate(async (wav) => {
    const M = await import('/src/audio/audio.js'); window.M = M;
    const rng = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const b64 = (f) => { const i = new Int16Array(f.length); for (let k = 0; k < f.length; k++) i[k] = Math.max(-1, Math.min(1, f[k])) * 32767; const u = new Uint8Array(i.buffer); let s = ''; for (let k = 0; k < u.length; k += 32768) s += String.fromCharCode.apply(null, u.subarray(k, k + 32768)); return btoa(s); };
    window.measure = (buf) => {
      const sr = buf.sampleRate; let pk = 0, nan = 0, dc = 0, e = 0, hot = 0; const n = buf.length, win = Math.floor(sr * 0.1), levels = [];
      for (let c = 0; c < buf.numberOfChannels; c++) { const d = buf.getChannelData(c); for (let i = 0; i < n; i++) { const v = d[i]; if (v !== v) nan++; else { const a = Math.abs(v); if (a > pk) pk = a; if (a > 0.93) hot++; dc += v; e += v * v; } } }
      const d = buf.getChannelData(0); for (let i = 0; i + win <= n; i += win) { let s = 0; for (let k = 0; k < win; k++) s += d[i + k] ** 2; levels.push(Math.sqrt(s / win)); }
      const sorted = [...levels].sort((a, b) => a - b), db = (x) => 20 * Math.log10(x + 1e-7);
      return { pk, nan, hot, dc: dc / n / buf.numberOfChannels, rms: db(Math.sqrt(e / n / buf.numberOfChannels)), loud: db(sorted[Math.floor(sorted.length * 0.95)] || 0), mid: db(sorted[sorted.length >> 1] || 0), quiet: sorted.filter((x) => x < 0.0012).length / Math.max(1, levels.length) };
    };
    window.take = async ({ secs, seed = 7, env = null, vol = null, keep = false, sr = 44100 }, script) => {
      const ctx = new OfflineAudioContext(2, Math.ceil(secs * sr), sr), A = new M.GameAudio({ context: ctx, rng: rng(seed) }); let maxV = 0, maxL = 0, err = null, step = 0;
      if (vol) A.setVolumes(vol); if (!A.unlock()) throw A.error || new Error('no unlock');
      const go = (t) => { try { script?.(A, t, step++, ctx); const e = typeof env === 'function' ? env(t) : env; A.update(0.1, e); const s = A.stats(); maxV = Math.max(maxV, s.voices); maxL = Math.max(maxL, s.loops); if (A.error) throw A.error; } catch (x) { err = err || `${x.stack || x}`; } };
      go(0); for (let k = 1; k * 0.1 < secs - 0.01; k++) ctx.suspend(k * 0.1).then(() => { go(k * 0.1); ctx.resume(); });
      const buf = await ctx.startRendering(), m = window.measure(buf); m.maxV = maxV; m.maxL = maxL; m.err = err; window.lastBuf = buf;
      if (wav || keep) { m.ch = [b64(buf.getChannelData(0)), b64(buf.getChannelData(1))]; m.sr = sr; } return m;
    };
  }, !!opt.wav);
  const show = (n, m, extra = '') => console.log(`  ${n.padEnd(22)} peak ${m.pk.toFixed(3)}  rms ${m.rms.toFixed(1).padStart(6)}  loud ${m.loud.toFixed(1).padStart(6)}  mid ${m.mid.toFixed(1).padStart(6)}  silent ${(m.quiet * 100).toFixed(0).padStart(3)}%  voices ${String(m.maxV).padStart(2)}+${m.maxL} ${extra}`);
  const sane = (n, m, floor = 0.004) => { ok(!m.err, `${n}: ${m.err}`); ok(!m.nan, `${n}: ${m.nan} NaN`); ok(m.pk < 0.985, `${n}: clips at ${m.pk}`); ok(m.pk > floor, `${n}: silent (${m.pk})`); ok(m.maxV <= 41, `${n}: ${m.maxV} voices`); ok(Math.abs(m.dc) < 0.004, `${n}: dc ${m.dc}`); };

  if (run('noop')) {
    console.log('no-op safety');
    const r = await page.evaluate(() => {
      const out = [], poke = (A, tag) => { try { A.update(0.016, { x: 0, y: 0 }); A.update(0.016); A.sfx('coin', { x: 1, y: 2 }); A.sfx('nonsense'); A.bell(60, {}); A.bell(NaN); A.peal([60, 62], 0.3); A.music('forest'); A.music('nowhere'); A.music(null); A.setVolumes({ master: 0.4 }); A.suspend(); A.resume(); A.prepare(60); A.stats(); A.silence(); A.dispose(); } catch (e) { out.push(`${tag}: ${e.stack}`); } };
      poke(new M.GameAudio(), 'before unlock'); const a = window.AudioContext, w = window.webkitAudioContext; window.AudioContext = undefined; window.webkitAudioContext = undefined; const B = new M.GameAudio(); if (B.unlock()) out.push('unlocked with no WebAudio'); poke(B, 'no WebAudio'); window.AudioContext = a; window.webkitAudioContext = w; return out;
    });
    ok(!r.length, r.join('\n')); console.log('  done');
  }
  if (run('sfx')) {
    console.log('sfx, each through the full chain, outdoors, no ambience');
    const names = await page.evaluate(() => M.SFX_NAMES);
    for (const n of names) { const m = await page.evaluate(([n]) => take({ secs: 4, vol: { amb: 0 }, env: { x: 0, y: 0, place: 'desert', hour: 12 } }, (A, t, k) => { if (k === 2) A.sfx(n, { x: 20, y: 0 }); }), [n]); sane(n, m, 0.006); show(n, m); await save(`sfx-${n}`, m.ch, m.sr); }
    const far = await page.evaluate(() => take({ secs: 2, vol: { amb: 0 }, env: { x: 0, y: 0, place: 'desert' } }, (A, t, k) => { if (k === 2) A.sfx('hit_wood', { x: 2000, y: 0 }); })); ok(far.pk < 1e-4, 'sound out of range is audible');
  }
  if (run('bell')) {
    console.log('bells');
    for (const [n, note, size, crack, far, secs] of [['hand', 81, 0, 0, 0, 3], ['shop', 76, 0.12, 0, 0, 4], ['parish', 57, 'parish', 0, 0, 10], ['far', 57, 'parish', 0, 0.7, 10], ['great', 45, 'great', 0, 0, 16], ['low', 33, 'low', 0, 0, 22], ['cracked', 61, 'church', 0.8, 0, 6]]) {
      const m = await page.evaluate(async ([note, size, crack, far, secs]) => {
        const m = await take({ secs, vol: { amb: 0 }, env: { x: 0, y: 0, place: 'desert' } }, (A, t, k) => { if (k === 1) A.bell(note, { size, crack, far }); });
        const d = window.lastBuf.getChannelData(0), sr = window.lastBuf.sampleRate, f0 = 440 * 2 ** ((note - 69) / 12);
        const at = (f, t, len = 0.25) => { const i0 = Math.floor((0.1 + t) * sr), n = Math.floor(len * sr); let c = 0, s = 0; for (let i = 0; i < n && i0 + i < d.length; i++) { const w = 0.5 - 0.5 * Math.cos((6.28319 * i) / n), v = d[i0 + i] * w; c += v * Math.cos((6.28319 * f * i) / sr); s += v * Math.sin((6.28319 * f * i) / sr); } return 20 * Math.log10((4 * Math.hypot(c, s)) / n + 1e-7); };
        m.table = [['hum', 0.5], ['prime', 1], ['tierce', 1.195], ['nominal', 2], ['superquint', 3.008]].map(([p, q]) => `${p} ` + [0, 0.5, 1.5, 4, 8, 14].filter((t) => t < secs - 0.6).map((t) => at(f0 * q, t).toFixed(0)).join(' ')); return m;
      }, [note, size, crack, far, secs]);
      sane(n, m, 0.01); show(n, m); console.log('      ' + m.table.join('  |  ')); await save(`bell-${n}`, m.ch, m.sr);
    }
    const p = await page.evaluate(() => take({ secs: 14, vol: { amb: 0 }, env: { x: 0, y: 0, place: 'village' } }, (A, t, k) => { if (k === 1) A.peal([81, 79, 77, 76, 74, 72, 71, 69], 0.24, { size: 'parish', rounds: 5, hunt: true, x: 300, y: -200 }); })); sane('peal', p); show('peal of eight', p); await save('bell-peal', p.ch, p.sr);
  }
  if (run('music')) {
    console.log('music, alone');
    const secs = +(opt.secs || 60), list = opt.themes ? opt.themes.split(',') : await page.evaluate(() => M.THEMES);
    for (const n of list) { const m = await page.evaluate(([n, secs]) => take({ secs, seed: 11, vol: { amb: 0 }, env: { x: 0, y: 0, place: 'desert' } }, (A, t, k) => { if (k === 0) A.music(n); }), [n, secs]); sane(n, m, 0.02); show(n, m); await save(`music-${n}`, m.ch, m.sr); }
  }
  const SCENES = {
    'spring dawn wood': { place: 'forest', hour: 5.3, season: 'spring', tree: 0.9, wind: 0.15 }, 'summer noon meadow': { place: 'meadow', hour: 12.5, season: 'summer', tree: 0.1, wind: 0.25 }, 'summer night meadow': { place: 'meadow', hour: 23.5, season: 'summer', wind: 0.1 },
    'village morning': { place: 'village', hour: 9, people: 0.8, season: 'spring', wind: 0.2, sources: [{ kind: 'wheel', x: 120, y: 30 }, { kind: 'river', x: 90, y: 60 }, { kind: 'forge', x: -110, y: 0 }] }, 'city day': { place: 'city', hour: 14, people: 1 }, 'coast gale': { place: 'coast', hour: 15, wind: 0.9, weather: 'wind', sources: [{ kind: 'sea', x: 0, y: 160 }] },
    'wetland dusk': { place: 'wetland', hour: 20.4, season: 'summer', wetness: 0.4 }, mountain: { place: 'mountain', hour: 13, wind: 0.6 }, 'desert sandstorm': { place: 'desert', hour: 13, weather: 'sand', wind: 0.9 }, blizzard: { place: 'snow', hour: 22, season: 'winter', weather: 'blizzard', wind: 1 }, 'jungle day': { place: 'jungle', hour: 8, tree: 1 }, 'ash flats': { place: 'ash', hour: 12, wind: 0.4 },
    'forest storm': { place: 'forest', hour: 17, weather: 'storm', wind: 0.8, tree: 0.8, wetness: 1 }, 'after rain': { place: 'forest', hour: 11, tree: 0.8, wetness: 0.9 }, 'fog meadow': { place: 'meadow', hour: 7, weather: 'fog', season: 'autumn' }, cave: { place: 'cave', hour: 12 }, deep: { place: 'deep', hour: 12, sources: [{ kind: 'machine', x: -80, y: 0 }] }, nether: { place: 'nether', hour: 19, people: 0.7, sources: [{ kind: 'fire', x: 50, y: 0 }] },
    'inn, rain': { place: 'interior', amb: 'hearth', hour: 21, people: 0.8, weather: 'rain', wind: 0.4, sources: [{ kind: 'fiddle', x: 60, y: -20 }] }, church: { place: 'interior', amb: 'church', hour: 10, people: 0.5 }, cellar: { place: 'interior', amb: 'cellar', hour: 10 }, mill: { place: 'interior', amb: 'mill', hour: 10 }, smithy: { place: 'interior', amb: 'smithy', hour: 10 }, ship: { place: 'interior', amb: 'ship', hour: 3, wind: 0.5 }, 'post office': { place: 'interior', amb: 'post', hour: 11 },
    'hushling near': { place: 'forest', hour: 9, tree: 0.9, season: 'spring', wind: 0.4, hush: 1 },
  };
  if (run('amb')) {
    console.log('ambience');
    const secs = +(opt.secs || 24);
    for (const [n, e] of Object.entries(SCENES)) { if (opt.scenes && !opt.scenes.split(',').some((s) => n.includes(s))) continue; const m = await page.evaluate(([e, secs]) => take({ secs, seed: 5, env: { x: 0, y: 0, ...e } }, null), [e, secs]); sane(n, m, n.startsWith('hush') ? 0.0005 : 0.003); show(n, m); await save(`amb-${n.replace(/\W+/g, '-')}`, m.ch, m.sr); }
  }
  if (run('stress')) {
    console.log('everything at once');
    const m = await page.evaluate((e) => take({ secs: 24, env: (t) => ({ ...e, x: t * 60, y: 0, sources: ['river', 'fire', 'forge', 'wheel', 'sea', 'crowd', 'bees', 'machine'].map((kind, i) => ({ kind, x: t * 60 + i * 20 - 80, y: 30 })) }) }, (A, t, k) => { if (k === 0) A.music('danger'); const N = M.SFX_NAMES; for (let i = 0; i < 5; i++) A.sfx(N[(k * 5 + i) % N.length], { x: t * 60 + 30, y: 0 }); if (k % 4 === 0) A.bell(45 + (k % 24), { size: (k % 11) / 10 }); }), { place: 'village', hour: 5.5, weather: 'storm', wind: 1, tree: 1, people: 1, season: 'spring', wetness: 1 });
    sane('stress', m); show('stress', m, `samples over 0.93: ${m.hot}`); ok(m.hot < 4410, 'sustained saturation'); await save('stress', m.ch, m.sr);
  }
  if (run('live')) {
    console.log('live context: worker, node leaks, cost of update()');
    const cdp = await page.context().newCDPSession(page), nodes = new Map(); let made = 0;
    cdp.on('WebAudio.audioNodeCreated', (e) => { nodes.set(e.node.nodeId, e.node.nodeType); made++; }); cdp.on('WebAudio.audioNodeWillBeDestroyed', (e) => nodes.delete(e.nodeId)); await cdp.send('WebAudio.enable');
    const gc = async () => { for (let i = 0; i < 3; i++) { await cdp.send('HeapProfiler.collectGarbage'); await page.waitForTimeout(150); } };
    await page.evaluate(() => { document.querySelector('#go').onclick = () => { window.A = window.A || new M.GameAudio(); window.A.unlock(); }; });
    await page.click('#go');
    await page.evaluate(() => {
      window.env = { x: 0, y: 0, hour: 9, season: 'spring', place: 'village', weather: 'clear', wind: 0.3, tree: 0.3, people: 0.8, hush: 0, danger: 0, wetness: 0, sources: [] }; window.cost = []; window.peak = 0; let last = performance.now(); window.pump = true;
      const an = A.context.createAnalyser(); an.fftSize = 2048; A.E.ceil.connect(an); const buf = new Float32Array(2048); window.liveNaN = 0;
      const f = () => { if (!window.pump) return; const n = performance.now(); A.update((n - last) / 1000, window.env); window.cost.push(performance.now() - n); last = n; an.getFloatTimeDomainData(buf); for (let i = 0; i < 2048; i++) { if (buf[i] !== buf[i]) window.liveNaN++; else if (Math.abs(buf[i]) > window.peak) window.peak = Math.abs(buf[i]); } requestAnimationFrame(f); }; f();
    });
    await page.waitForFunction(() => A.stats().pending === 0, null, { timeout: 60000 }); // prewarm finished
    let s = await page.evaluate(() => A.stats()); console.log(`  prewarm: worker ${s.worker}, ${s.buffers} buffers, ${(s.bytes / 1e6).toFixed(1)} MB, context ${s.state}`); ok(s.worker, 'worker did not start'); ok(s.state === 'running', 'context not running');
    await page.waitForTimeout(1500); await gc(); await page.evaluate(() => { A.silence(); }); await page.waitForTimeout(400);
    await page.evaluate(() => { window.pump = false; }); await page.waitForTimeout(4000); await gc(); const base = nodes.size;
    await page.evaluate(async () => {
      let last = performance.now(); window.pump = true; const f = () => { if (!window.pump) return; const n = performance.now(); A.update((n - last) / 1000, window.env); window.cost.push(performance.now() - n); last = n; requestAnimationFrame(f); }; f();
      const N = M.SFX_NAMES, wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const tour = [['forest', 'forest'], ['interior', 'tavern'], ['cave', 'cave'], ['coast', 'mire'], ['nether', 'nether'], ['snow', 'danger']];
      for (let i = 0; i < tour.length; i++) { window.env = { ...window.env, place: tour[i][0], amb: i === 1 ? 'hearth' : '', sources: [{ kind: i % 2 ? 'fiddle' : 'river', x: 40, y: 10 }, { kind: 'fire', x: -60, y: 0 }], weather: i === 3 ? 'storm' : 'clear' }; A.music(tour[i][1]); for (let k = 0; k < 14; k++) { A.sfx(N[(i * 14 + k) % N.length], { x: k * 10, y: 0 }); if (k % 5 === 0) A.bell(57 + k, { size: 0.3 }); await wait(160); } }
      window.maxCount = A.stats();
    });
    const top = nodes.size; await page.evaluate(() => { A.silence(); window.pump = false; }); await page.waitForTimeout(5000); await gc();
    s = await page.evaluate(() => ({ ...A.stats(), cost: window.cost.slice().sort((a, b) => a - b), peak: window.peak, nan: window.liveNaN }));
    const mean = s.cost.reduce((a, b) => a + b, 0) / s.cost.length, p99 = s.cost[Math.floor(s.cost.length * 0.99)];
    console.log(`  nodes: ${base} at rest, ${top} while busy, ${nodes.size} after silence (${made} created in all). voices held: ${s.held}`); if (nodes.size > base + 12) { const c = {}; for (const t of nodes.values()) c[t] = (c[t] || 0) + 1; console.log('   ', c); }
    console.log(`  update(): mean ${mean.toFixed(3)} ms, p99 ${p99.toFixed(2)} ms, worst ${s.cost[s.cost.length - 1].toFixed(1)} ms over ${s.cost.length} frames. live peak ${s.peak.toFixed(2)}`);
    ok(s.held === 0, `${s.held} voices never ended`); ok(nodes.size <= base + 12, 'nodes leaked'); ok(!s.nan, 'NaN in live output'); ok(mean < 0.5, 'update too slow'); ok(s.peak > 0.01, 'live output silent');
    const z = await page.evaluate(async () => { A.suspend(); await new Promise((r) => setTimeout(r, 200)); const a = A.context.state; A.resume(); await new Promise((r) => setTimeout(r, 200)); return [a, A.context.state]; }); ok(z[0] === 'suspended' && z[1] === 'running', `suspend/resume: ${z}`);
    await page.evaluate(() => A.dispose());
    const slow = await page.evaluate(async () => { // no worker: single-file builds, file://
      const B = new M.GameAudio({ worker: false }); B.unlock(); for (let i = 0; i < 60; i++) { B.update(0.05, { x: 0, y: 0, place: 'cave' }); if (i === 5) { B.sfx('thunder'); B.sfx('coin'); B.bell(60, { size: 'church' }); } await new Promise((r) => setTimeout(r, 20)); }
      const C = new M.GameAudio({ worker: '/nowhere.js' }); C.unlock(); await new Promise((r) => setTimeout(r, 1200)); const s = B.stats(), c = C.stats(), sleep = new M.GameAudio(); sleep.unlock(); sleep.suspend(); await new Promise((r) => setTimeout(r, 200)); for (let i = 0; i < 30; i++) { sleep.sfx('coin'); sleep.bell(60 + i); await new Promise((r) => setTimeout(r, 5)); } const h = sleep.stats().held; for (const x of [B, C, sleep]) x.dispose(); return [s.buffers, s.held, c.buffers, h];
    });
    console.log(`  without a worker: ${slow[0]} buffers, ${slow[1]} voices; with a broken one: ${slow[2]} buffers; held while asleep: ${slow[3]}`); ok(slow[0] > 10 && slow[1] > 0 && slow[2] > 5, 'fallback rendering failed'); ok(slow[3] === 0, 'sounds pile up while suspended');
    for (let i = errors.length - 1; i >= 0; i--) if (/404/.test(errors[i])) errors.splice(i, 1);
  }
  ok(!errors.length, `page errors:\n${errors.slice(0, 8).join('\n')}`);
} catch (e) { bad(e.stack || e); } finally { await browser.close(); server.close(); }
console.log(fails ? `\n${fails} problem(s)` : '\nall sound'); process.exitCode = fails ? 1 : 0;
