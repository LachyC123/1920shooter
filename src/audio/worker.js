// Renders assets off the main thread so that a first sheep never costs a frame.
import { renderAsset } from './render.js';
self.onmessage = (e) => {
  const { id, kind, name, v, seed, rate } = e.data;
  try { const { ch, sr } = renderAsset(kind, name, v, seed, rate); self.postMessage({ id, ch, sr }, ch.map((c) => c.buffer)); }
  catch (err) { self.postMessage({ id, err: String(err) }); }
};
self.postMessage({ id: -1 });
