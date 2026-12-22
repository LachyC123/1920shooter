import { hash2f } from '../core/rng.js';
import { SEA } from './macro.js';
// Vertical connections. Layers share x,y, so walking underground really does carry you across the map.
export const NZ = 4; // surface plus three depths
export function caveNode(gen, z, cx, cy) { return [cx * 32 + 9 + hash2f(cx, cy, gen.seed + 1000 + z) * 14, cy * 32 + 10 + hash2f(cx, cy, gen.seed + 1010 + z) * 13]; }
export function linkAt(gen, z, cx, cy) { // is there a way from layer z down to z+1 in this chunk?
  if (z >= NZ - 1 || gen.inAmber(cx, cy)) return null; const e = gen.m.elev[gen.m.i(cx, cy)]; if (z === 0 && (e < SEA + 0.02 || gen.m.lake[gen.m.i(cx, cy)])) return null;
  if (hash2f(cx, cy, gen.seed + 1020 + z) > [0.14, 0.11, 0.09][z] + (z === 0 ? Math.max(0, e - 0.5) * 0.35 : 0)) return null; const [x, y] = caveNode(gen, z + 1, cx, cy), h = hash2f(cx, cy, gen.seed + 1030 + z);
  return { x, y, kind: z === 0 ? (e > 0.5 || h < 0.45 ? 'cave_mouth' : h < 0.7 ? 'well' : h < 0.88 ? 'stairs' : 'hatch') : h < 0.5 ? 'stairs' : 'hatch' };
}
