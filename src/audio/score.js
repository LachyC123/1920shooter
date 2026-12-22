// The music, written out.
//
// One idea runs under all of it: the change 5-3-4-2-1. Five bells, falling, in the order a ringer would call them,
// and also a lullaby, because that is what the Carillon was for. Every region bends it according to its own bell:
//   Amberlow (A) has it whole.              Nether Tolling has it on a music box, in the major, and has never lost it.
//   Frozen North: stops before the last note, as its bell did.       Shattered Isles: two players drift apart on it.
//   Ashen Frontier: one bell that will not stop.                     Imperial Heartland: correct, brisk, slightly flat.
//   The Mire has no bell, so nothing struck is allowed there at all: voices only.
//   Verdant Depths' bell is an F nobody has ever rung: the piece leans on F throughout and never plays one.
//
// Notation is ABC: C-B is the octave from middle C, c-b above, ' and , shift, digits are lengths in eighths, _ ^ = accidentals.

const SIG = { '-2': 'BE', '-1': 'B', 0: '', 1: 'F', 2: 'FC', 3: 'FCG', 4: 'FCGD', 5: 'FCGDA' };
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

export function parse(abc, sig = 0) {
  const notes = [], bars = []; let t = 0, start = 0;
  const re = /([_^=]?)([A-Ga-gz])([,']*)(\d*)|\|/g; let m;
  while ((m = re.exec(abc))) {
    if (m[0] === '|') { bars.push(t - start); start = t; continue; }
    const d = m[4] ? +m[4] : 1, L = m[2];
    if (L !== 'z') {
      const U = L.toUpperCase(); let p = 60 + PC[U] + (L === U ? 0 : 12);
      if (m[1] === '^') p++; else if (m[1] === '_') p--; else if (m[1] !== '=' && SIG[sig].includes(U)) p += sig < 0 ? -1 : 1;
      for (const c of m[3]) p += c === ',' ? -12 : 12;
      notes.push({ t, d, p });
    }
    t += d;
  }
  if (t > start) bars.push(t - start);
  return { notes, bars, len: t };
}
export function chords(str) {
  return str.split('|').map((bar) => bar.trim().split(/\s+/).filter(Boolean).map((c) => {
    const m = /^([A-G])([#b]?)(m?)(5?)$/.exec(c), r = PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
    return { r, third: m[4] ? 12 : m[3] ? 3 : 4 };
  }));
}

// m: eighths per bar, k: key signature, a: tune, h: harmony, j: felt in dotted quarters (jig time), s: speed factor.
export const TUNES = {
  // --- title and Amberlow
  settles1: { m: 6, k: 1, a: 'e4c2|d4B2|A6|z6|e4c2|d4B2|A4E2|A6|', h: 'Am|G|Am|Am|Am|G|C|Am' },
  settles2: { m: 6, k: 1, a: 'e4g2|f4d2|e4c2|B6|a4g2|e4d2|c4d2|e6|', h: 'C|D|Am|G|Am|Em|D|Em' },
  settles3: { m: 6, k: 1, a: 'g4e2|d4B2|A3Bc2|d2B2G2|e4c2|d4B2|A6|z6|', h: 'C|G|Am|G|Am|G|Am|Am' },
  doorsill: { m: 8, k: 2, a: 'A2cd e2dc|B2GB A4|A2cd e2fg|a2e2 e4|f2ed e2cA|B2cB G4|A2cd e2dB|A6z2|', h: 'A|G A|A|A|D A|G|A G|A' },
  inches: { m: 6, k: 1, a: 'A2B2c2|d4c2|B2G2B2|A4E2|A2B2c2|e4d2|c2B2G2|A6|', h: 'Am|D|G|Am|Am|Em|G|Am' },
  bartle: { m: 6, j: 1, s: 1.45, k: 2, a: 'A2df2e|d2BA3|B2de2d|f3e3|A2df2a|g2ed2B|A2df2e|d6|', h: 'D|G D|G Em|D A|D|G|D A|D' },
  postroad: { m: 8, k: 1, a: 'G2Bd g2fe|d2BA G4|E2GB e2dB|A6z2|G2Bd g2fe|d2ef g4|e2dB A2GA|G6z2|', h: 'G|G|Em|D|G|G C|C D|G' },
  lamplow1: { m: 6, k: 1, a: 'e4c2|d4B2|A6|z6|A4c2|B4G2|E6|z6|', h: 'Am|G|Am|Am|Am|Em|Em|Em' },
  lamplow2: { m: 6, k: 1, a: 'c4d2|e4g2|f4d2|e6|d4c2|B4G2|A6|z6|', h: 'C|Em|D|Em|G|Em|Am|Am' },
  market1: { m: 6, j: 1, k: 2, a: 'd2AF2A|d2ef2d|e2cA2c|d3z3|f2ga2f|g2ec2e|d2fe2c|d6|', h: 'D|D|A|D|D|A|D A|D' },
  market2: { m: 6, j: 1, k: 2, a: 'a2fd2f|g2fe3|f2dB2d|c2BA3|B2cd2e|f2ga2f|e2dc2e|d6|', h: 'D|Em|Bm|A|G|D|A|D' },
  tithe: { m: 8, k: 2, a: 'F2A2B2A2|d4A4|B2d2A2F2|E6z2|F2A2B2A2|d4f4|e2d2B2c2|d6z2|', h: 'D|D|G D|A|D|D|G A|D' },
  // --- Sill Fenwick's sets, for the taproom
  chimney1: { m: 8, k: 2, a: 'd2AdFAdA|BcdBAFDF|G2BGDGBd|cBAGFDEF|d2AdFAdA|BcdBAFDF|GABcdBAG|FDECD4|', h: 'D|G D|G|A D|D|G D|G|D' },
  chimney2: { m: 8, k: 2, a: 'f2dfafdf|g2egbgeg|f2dfafdf|egfecABc|d2fdAdfa|gfedBcdB|AFDFGBAG|FDECD4|', h: 'D|Em|D|A|D|G|D G|D' },
  michaelmas1: { m: 8, k: 1, a: 'A2eAcAeA|B2GBdBGB|A2eAcdec|BGdGBAA2|A2eAcAeg|fdBdgdBd|c2ecBAGB|AcBGA4|', h: 'Am|G|Am|G Am|Am|Bm G|C G|Am' },
  michaelmas2: { m: 8, k: 1, a: 'a2eacdea|g2dgBdgb|a2eacdec|dBGBA2ef|g2gedega|bgdBGABd|c2ecBAGB|AcBGA4|', h: 'Am|G|Am|G Am|C|G|C G|Am' },
  mind1: { m: 6, j: 1, k: 1, a: 'G2Bd2B|c2AF2A|G2BdBG|A2FD3|G2Bd2g|f2dc2A|BdBAcA|G6|', h: 'G|D|G|D|G|D|G D|G' },
  mind2: { m: 6, j: 1, k: 1, a: 'g2dB2d|e2cA2c|d2BG2B|A2FD2F|g2dB2d|e2fg2e|dBGAcF|G6|', h: 'G|C|G|D|G|C|G D|G' },
  // --- elsewhere
  ever1: { m: 6, k: 0, a: 'd4A2|c4A2|G2A2c2|A6|d4f2|e4c2|d6|z6|', h: 'Dm|Am|C|Am|Dm|Am|Dm|Dm' },
  ever2: { m: 6, k: 0, a: 'f4e2|d4A2|c2d2e2|d6|A2c2d2|f4d2|e2c2G2|A6|', h: 'Dm|Dm|C|Dm|Am|Dm|C|Am' },
  ever3: { m: 10, k: 0, a: 'A2d2e4d2|c2A2G4A2|A2d2f4e2|d8z2|f2e2d4A2|c2d2A4G2|F2G2A4c2|d8z2|', h: 'Dm|C|Dm|Dm|Dm|Am|F|Dm' },
  pavane1: { m: 8, k: -1, a: 'd4d2e2|f4e2d2|^c4A4|d8|f4f2g2|a4g2f2|e4c4|f8|', h: 'Dm|Dm|A|Dm|F|F|C|F' },
  pavane2: { m: 8, k: -1, a: 'a4g2f2|e2d2^c4|d4e2f2|g2f2e4|a4f4|g4e4|d8|z8|', h: 'F|A|Dm|C|Dm|C|Dm|Dm' },
  nether1: { m: 6, k: 3, a: 'e4c2|d4B2|A2c2e2|a6|f4a2|e4c2|d2c2B2|e6|', h: 'A|E|A|A|D|A|Bm|E' },
  nether2: { m: 6, k: 3, a: 'e4c2|d4B2|c2A2F2|A6|d4f2|e4A2|B4c2|A6|', h: 'A|E|F#m|D|D|A|E|A' },
  nether3: { m: 6, k: 3, a: 'A2c2f2|e4c2|d2f2b2|a6|g2f2e2|f2e2d2|c2B2A2|B6|', h: 'F#m|A|Bm|D|E|D|A|E' },
  odd1: { m: 6, k: 0, a: 'A4B2|^d4c2|e6|z6|e4^d2|B4c2|^G6|z6|', h: 'A5|A5|A5|A5|E5|E5|E5|E5' },
  odd2: { m: 6, k: 0, a: 'c4e2|^d4B2|^f6|z6|g4e2|^d4c2|B6|z6|', h: 'A5|B5|B5|B5|E5|A5|E5|E5' },
  mount1: { m: 8, k: 4, a: 'E4B4|e6z2|g4f2e2|B8|E4B4|e4g4|f2e2c2B2|e8|', h: 'E5|E5|E|B|E5|C#m|A|E5' },
  mount2: { m: 8, k: 4, a: 'b4g4|a4f4|g2f2e4|f8|e4c2B2|c4e4|f4B4|e8|', h: 'E|B|E|B|A|A|B|E5' },
  well1: { m: 8, k: 0, a: 'E3F^G2A2|B4A2^G2|F2E2F2^G2|E8|e3dc2B2|A2B2c2A2|B2A2^G2F2|E8|', h: 'E5|E5|E5|E5|A5|A5|E5|E5' },
  well2: { m: 8, k: 0, a: 'B3cd2c2|B2A2^G2A2|B2A2^G2F2|E4z4|^G2A2B2c2|d2c2B2A2|^G2F2E2F2|E8|', h: 'E5|E5|E5|E5|E5|A5|E5|E5' },
  coast1: { m: 6, k: 0, a: 'G2Bd2B|c2AF3|G2Bd2f|d6|f2dc2A|B2GF2D|G2AB2c|G6|', h: 'G|F|G|Dm|F|G Dm|G|G' },
  coast2: { m: 6, k: 0, a: 'd3B2c|d2gf2d|c2de2c|d6|g2fd2B|c2AF2A|G2BA2F|G6|', h: 'G|G|C|G|G|F|G F|G' },
  frozen1: { m: 6, k: 2, a: 'f4d2|e4c2|z6|z6|f4d2|e4c2|d6|z6|', h: 'D|A|A|F#m|D|A|D|D' },
  frozen2: { m: 6, k: 2, a: 'd4e2|f6|a4f2|e6|z6|c4e2|f6|z6|', h: 'D|D|D|A|A|F#m|F#m|F#m' },
  mire1: { m: 6, k: 1, a: 'E4G2|A4G2|E6|z6|G4A2|B4A2|G4E2|D6|', h: 'E5|E5|E5|E5|G|G|E5|D5' },
  mire2: { m: 6, k: 1, a: 'E4G2|A4B2|G4D2|E6|e4d2|B4A2|G4A2|E6|', h: 'E5|E5|G|E5|E5|G|E5|E5' },
  replica1: { m: 8, k: 0, a: 'g4e4|f4d4|c8|c8|e4f4|g4a4|g4f4|e8|', h: 'C|G|C|C|C|F|G|C' },
  replica2: { m: 8, k: 0, a: 'c2G2c2d2|e4d2c2|d2c2B2A2|G8|c2d2e2f2|g4e4|d4B4|c8|', h: 'C|C|G|G|C|C|G|C' },
  year1: { m: 8, k: -1, a: 'd8|c8|B8|A8|f8|e4d4|c8|d8|', h: 'D5|D5|D5|D5|D5|D5|D5|D5' },
  year2: { m: 8, k: -1, a: 'a4f4|g4e4|d8|z8|A4F4|G4E4|D8|z8|', h: 'D5|D5|D5|D5|D5|D5|D5|D5' },
  shards1: { m: 8, k: 0, a: 'c2e2g2a2|g2e2d2e2|c2e2g2a2|g8|a2g2e2d2|e2g2d2c2|A2c2d2e2|c8|', h: 'C|Am|C|C|F|C|Am|C' },
  shards2: { m: 8, k: 0, a: 'g4e4|f4d4|c8|z8|g2e2c2e2|a2g2e2d2|c2d2e2g2|c8|', h: 'C|Dm|C|C|C|Am|C|C' },
  unrung1: { m: 6, k: 0, a: 'A2ce2c|d2BG3|A2ce2g|e6|g2ed2B|c2AG2E|A2Bc2e|d6|', h: 'Am|G|Am|C|Em|Am|Am|G' },
  unrung2: { m: 6, k: 0, a: 'e2gb2g|a2ge3|c2eg2e|d6|e2dB2G|A2Be2d|c2BG2B|A6|', h: 'Em|Am|C|G|Em|Am|C|Am' },
  drums: { m: 6, k: -2, a: 'D2DE2D|F2ED3|D2DE2D|C2DD3|D2DE2D|F2GA3|G2FE2C|D6|', h: 'D5|D5|D5|D5|D5|D5|C5|D5' },
  stabs: { m: 6, k: -2, a: 'A6|B6|A6|G6|A6|c6|B6|A6|', h: 'D5|D5|D5|D5|D5|D5|C5|D5' },
};

// How each place plays. bpm counts quarters. tr transposes (region's own bell note). lead: instruments taken in turn; the
// first is struck or plucked where possible. comp: [instrument, pattern, level, lowest root]. drone: [line, notes, level].
// rest: silence between pieces in seconds. rub: how much phrase ends slow. toll: [instrument, midi, level, every n bars].
export const SCORE = {
  title: { bpm: 66, tunes: [['settles1', 'settles2', 'settles3']], lead: ['harp', 'reed', 'flute'], comp: ['harp', 'arp', 0.42, 45], drone: ['viol', [45, 52], 0.3], toll: ['churchbell', 57, 0.3, 8], rest: [12, 22], rub: 0.1, vol: 1, wait: [0.6, 1.2] },
  amberlow_day: { bpm: 86, tunes: [['doorsill', 'doorsill', 'postroad'], ['inches', 'inches'], ['bartle', 'bartle'], ['postroad', 'doorsill', 'postroad']], lead: ['harp', 'reed', 'flute'], comp: ['lute', 'arp', 0.3, 45], bass: 0.4, rest: [70, 150], rub: 0.06, vol: 0.85 },
  amberlow_night: { bpm: 56, tunes: [['lamplow1', 'lamplow2'], ['lamplow2', 'lamplow1'], ['settles1', 'lamplow2']], lead: ['harp', 'flute'], comp: ['harp', 'sparse', 0.3, 45], drone: ['viol', [45, 52], 0.16], rest: [90, 180], rub: 0.12, vol: 0.7 },
  village: { bpm: 112, tunes: [['market1', 'market2', 'market1'], ['tithe', 'tithe'], ['market2', 'market1']], lead: ['dulcimer', 'reed', 'lute'], comp: ['lute', 'boom', 0.3, 45], bass: 0.4, perc: 'soft', rest: [55, 110], rub: 0.04, vol: 0.7 },
  tavern: { bpm: 196, tunes: [['chimney1', 'chimney1', 'chimney2', 'chimney2', 'chimney1', 'chimney2'], ['michaelmas1', 'michaelmas1', 'michaelmas2', 'michaelmas2', 'michaelmas1'], ['mind1', 'mind1', 'mind2', 'mind2', 'mind1', 'mind2']], lead: ['fiddle'], comp: ['lute', 'boom', 0.32, 38], bass: 0.4, perc: 'stomp', rest: [6, 13], rub: 0.015, vol: 0.8, wait: [0.5, 1.5], lilt: 0.1, dry: 1 },
  forest: { bpm: 62, tunes: [['ever1', 'ever2'], ['ever3', 'ever3'], ['ever2', 'ever1']], lead: ['flute', 'harp'], comp: ['harp', 'sparse', 0.34, 38], drone: ['viol', [38, 45], 0.22], rest: [80, 170], rub: 0.1, vol: 0.75 },
  castle: { bpm: 63, tunes: [['pavane1', 'pavane2'], ['pavane2', 'pavane1', 'pavane2']], lead: ['lute', 'reed'], comp: ['lute', 'roll', 0.4, 38], drone: ['viol', [38, 45], 0.24], toll: ['churchbell', 62, 0.14, 8], perc: 'march', rest: [70, 140], rub: 0.09, vol: 0.75 },
  cave: { bpm: 50, scatter: { pool: [57, 60, 62, 64, 67, 69, 72, 76], inst: ['glass', 'harp'], gap: [2.4, 7], len: [60, 100], motif: 'Am' }, drone: ['viol', [33, 40], 0.2], toll: ['underbell', 45, 0.5, 9], rest: [60, 130], vol: 0.7 },
  nether: { bpm: 72, tunes: [['nether1', 'nether2'], ['nether3', 'nether2'], ['nether1', 'nether3', 'nether2']], lead: ['musicbox'], comp: ['harp', 'boom', 0.3, 45], tr: 0, oct: 12, rest: [40, 90], rub: 0.07, vol: 0.85, warm: 1 },
  mystery: { bpm: 54, tunes: [['odd1', 'odd2'], ['odd2', 'odd1']], lead: ['glass', 'flute'], comp: ['glass', 'sparse', 0.3, 57], drone: ['viol', [40, 47], 0.24], rest: [50, 110], rub: 0.14, vol: 0.7 },
  danger: { bpm: 126, tunes: [['drums', 'drums', 'drums', 'drums']], lead: ['viollow'], oct: -12, over: ['horn', 'stabs', 0.3], perc: 'war', comp: ['oud', 'pulse', 0.3, 38], rest: [0.4, 1.2], rub: 0, vol: 0.95, wait: [0.05, 0.2] },
  mountain: { bpm: 56, tunes: [['mount1', 'mount2'], ['mount2', 'mount1']], lead: ['horn'], comp: ['harp', 'sparse', 0.36, 40], oct: -12, echo: 0.35, drone: ['viol', [40, 47], 0.2], rest: [80, 170], rub: 0.12, vol: 0.8 },
  desert: { bpm: 66, tr: 4, tunes: [['well1', 'well2'], ['well2', 'well1']], lead: ['oud'], oct: -12, comp: ['oud', 'sparse', 0.3, 40], drone: ['viol', [40, 47], 0.22], perc: 'sand', grace: 0.4, rest: [70, 150], rub: 0.06, vol: 0.8 },
  coast: { bpm: 68, tr: 3, tunes: [['coast1', 'coast2'], ['coast2', 'coast1']], lead: ['reed', 'harp'], comp: ['harp', 'arp', 0.34, 43], drone: ['viol', [43, 50], 0.14], rest: [70, 150], rub: 0.09, vol: 0.75 },
  snow: { bpm: 44, tunes: [['frozen1', 'frozen2', 'frozen1']], lead: ['glass', 'flute'], comp: ['harp', 'sparse', 0.24, 42], drone: ['viol', [42, 54], 0.14], rest: [90, 190], rub: 0.16, vol: 0.7 },
  mire: { bpm: 52, tunes: [['mire1', 'mire2'], ['mire2', 'mire1', 'mire2']], lead: ['voice'], organum: 0.6, oct: 0, drone: ['voicelow', [40], 0.34], rest: [50, 110], rub: 0.14, vol: 0.8 },
  imperial: { bpm: 92, tunes: [['replica1', 'replica2'], ['replica2', 'replica1']], lead: ['lute', 'horn'], comp: ['dulcimer', 'alberti', 0.26, 48], bass: 0.35, perc: 'march', toll: ['churchbell', 60, 0.2, 8], flat: -16, stiff: 1, rest: [60, 120], rub: 0, vol: 0.75 },
  ash: { bpm: 60, tr: 1, tunes: [['year1', 'year2'], ['year2', 'year1']], lead: ['viollow'], oct: -12, comp: null, drone: ['viol', [38, 45], 0.26], toll: ['churchbell', 50, 0.3, 1], perc: 'slow', rest: [60, 120], rub: 0, vol: 0.8 },
  isles: { bpm: 74, tr: 1, tunes: [['shards1', 'shards2'], ['shards2', 'shards1']], lead: ['kalimba'], phase: ['marimba', 1.021, 0.7], comp: ['kalimba', 'sparse', 0.3, 48], rest: [60, 130], rub: 0, vol: 0.8 },
  jungle: { bpm: 84, tunes: [['unrung1', 'unrung2'], ['unrung2', 'unrung1', 'unrung2']], lead: ['marimba', 'flute'], comp: ['kalimba', 'poly', 0.34, 45], drone: ['voicelow', [45, 52], 0.12], perc: 'sand', never: 5, rest: [60, 130], rub: 0.03, vol: 0.8 },
};
export const THEMES = Object.keys(SCORE);
export const LINES = new Set(['fiddle', 'reed', 'flute', 'horn', 'voice', 'voicelow', 'viol', 'viollow']);
