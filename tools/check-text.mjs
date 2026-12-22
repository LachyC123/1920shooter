// Checks every written line in the game: length, characters, cast, conditions, places, items, flags, duplicates.
//   node tools/check-text.mjs            errors only, exit 1 if any
//   node tools/check-text.mjs --report   also counts, plus the flags and items the game itself has to provide
import { TALK, QUESTS, GENERIC, QUEST_ITEMS } from '../src/data/dialogue.js';
import { BOOKS, NOTICES, SIGNS } from '../src/data/books.js';
import { RUMOURS } from '../src/data/rumours.js';
import { PLACES, REGIONS, DEEDS } from '../src/data/journal.js';
import { EXAMINE } from '../src/data/examine.js';
import { NAMES } from '../src/data/names.js';

const words = (s) => s.trim().split(/\s+/);
const CAST = words(`hesper maudlin perrin sill quarrie corrow tib ansel yarrow ambrose wren garrick nell pip dot tansy joss stott peg
  gill bartle ida luce wilmot cass rook ebb flo lichen orla tam marl jory dainty ember plumb damp tallow echo osric wray tenant
  fenn averil quill mags cinder ilse corvin petra hob odalys`);
const POIS = words(`much_tolling little_tolling wheat_chimney hushwood standing_stones logging_camp charcoal_camp rook_cabin lightning_oak
  hollow_tree hallow_castle old_patience ship_on_hill stillmere priory swallow abandoned_well toll_camp windmill pellow_orchard hobday_farm
  sheepfold watchtower crossroads hidden_shrine sunk_lane nether_tolling underlull low_bell carillon_gate drowned_cellar mushroom_farm ossuary
  castle_dungeon third_stair mine_deep old_roofs heron_pool mossback_hollow meteor_pit under_post second_swallow the_queue last_stair
  great_evergreen great_drowned great_ironspine great_golden great_shattered great_ashen great_mire great_imperial great_frozen great_verdant great_silent`);
const REGION_IDS = words(`amberlow evergreen drowned ironspine golden shattered ashen mire imperial frozen verdant silent glass_steppe pale_orchard
  rustmoor chime_barrens salt_road inkwood cinder_downs hollow_hills long_shallows kings_waste moth_country last_acre`);
const FOLK = words('farmer merchant guard sailor miner noble monk child innkeeper hunter nomad northerner islander undertenant scholar beggar');
const PLAIN = new Set(words(`morning day dusk night rain snow fog clear spring summer autumn winter festival hurt rich bellrung
  letter1 letter2 letter3 letter4 letter5 letter6 letter7`));
const GAME_FLAGS = new Set(['instrument', 'lowbell_rung', ...POIS.filter((p) => p.startsWith('great_'))]); // flags dialogue may test that only game code sets
const LIM = { page: 170, q: 44, bark: 60, book: 260, examine: 110, title: 46, journal: 260 };

let ITEMS = {}; try { ({ ITEMS } = await import('../src/data/items.js')); } catch { /* being rewritten; fall back to quest items only */ }

const errs = [], seen = new Map(), used = { flag: new Map(), item: new Map(), met: new Set(), found: new Set() }, set = new Set(), given = new Set();
const bad = (where, msg) => errs.push(`${where}: ${msg}`);
const note = (m, k, w) => { if (!m.has(k)) m.set(k, []); m.get(k).push(w); };
let lines = 0, chars = 0;

function text(s, max, where, dup = true) {
  if (typeof s !== 'string' || !s.trim()) return bad(where, 'empty or not a string');
  lines++; chars += s.length;
  if (s.length > max) bad(where, `${s.length} > ${max}: "${s.slice(0, 50)}..."`);
  const odd = s.match(/[^\x20-\x7e\u00a3]/); if (odd) bad(where, `character ${JSON.stringify(odd[0])} in "${s.slice(0, 50)}"`);
  if (/ {2}|^ | $/.test(s)) bad(where, `stray space in "${s.slice(0, 50)}"`);
  if (!dup) return;
  const k = s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  if (k.length < 9) return; // "Hm." may recur
  if (seen.has(k)) bad(where, `duplicate of ${seen.get(k)}: "${s.slice(0, 50)}"`); else seen.set(k, where);
}
function cond(c, where) {
  if (c === undefined) return;
  if (typeof c !== 'string' || !c.trim() || /[()]/.test(c)) return bad(where, `bad condition "${c}"`);
  for (const alt of c.split('|')) for (const raw of alt.split('&')) {
    const t = raw.trim().replace(/^!/, ''), m = t.match(/^(met|found|has|flag|friend):([a-z0-9_]+)$/);
    if (PLAIN.has(t)) continue;
    if (!m) { bad(where, `cannot parse "${raw.trim()}" in "${c}"`); continue; }
    if ((m[1] === 'met' || m[1] === 'friend') && !CAST.includes(m[2])) bad(where, `unknown person ${m[2]}`);
    if (m[1] === 'found') { if (!POIS.includes(m[2])) bad(where, `unknown place ${m[2]}`); used.found.add(m[2]); }
    if (m[1] === 'flag') note(used.flag, m[2], where);
    if (m[1] === 'has') note(used.item, m[2], where);
  }
}
function items(l, where, give) {
  if (l === undefined) return;
  if (!Array.isArray(l)) return bad(where, 'give/take must be a list');
  for (const e of l) {
    if (!Array.isArray(e) || e.length !== 2 || !/^[a-z][a-z0-9]*(_[a-z0-9]+)*$/.test(e[0]) || !(e[1] > 0 && Number.isInteger(e[1]))) { bad(where, `bad item ${JSON.stringify(e)}`); continue; }
    if (!ITEMS[e[0]] && !QUEST_ITEMS[e[0]]) bad(where, `item ${e[0]} is in neither ITEMS nor QUEST_ITEMS`);
    if (give) given.add(e[0]); else note(used.item, e[0], where);
  }
}
const either = (e, max, where) => { if (typeof e === 'string') text(e, max, where); else { cond(e.if, where); text(e.t, max, where); } };

// ---- people
for (const id of CAST) if (!TALK[id]) bad('TALK', `nobody called ${id}`);
let topics = 0, hellos = 0, barks = 0, gossip = 0;
for (const [id, n] of Object.entries(TALK)) {
  if (!CAST.includes(id)) bad('TALK', `${id} is not in the cast`);
  const w = `TALK.${id}`; for (const k in n) if (!['hello', 'topics', 'barks', 'gossip'].includes(k)) bad(w, `odd key ${k}`);
  if (!(n.hello?.length >= 6 && n.hello.length <= 12)) bad(w, `${n.hello?.length} hellos`);
  if (!n.hello.some((h) => h.if === `!met:${id}`)) bad(w, 'no first meeting');
  if (!n.hello.some((h) => !h.if)) bad(w, 'no unconditional hello');
  if (!(n.topics?.length >= 3 && n.topics.length <= 14)) bad(w, `${n.topics?.length} topics`);
  if (!(n.barks?.length >= 3)) bad(w, 'too few barks'); if (!n.gossip?.length) bad(w, 'no gossip');
  n.hello.forEach((h, i) => { hellos++; cond(h.if, `${w}.hello[${i}]`); text(h.t, LIM.page, `${w}.hello[${i}]`); });
  const ids = new Set();
  n.topics.forEach((t) => {
    const p = `${w}.${t.id}`; topics++; if (ids.has(t.id)) bad(p, 'topic id used twice'); ids.add(t.id);
    for (const k in t) if (!['id', 'q', 't', 'if', 'once', 'set', 'give', 'take', 'deliver', 'friend', 'reveal', 'shop', 'room', 'board'].includes(k)) bad(p, `odd key ${k}`);
    text(t.q, LIM.q, p + '.q', false); cond(t.if, p); items(t.give, p, true); items(t.take, p, false);
    if (!Array.isArray(t.t) || !t.t.length) bad(p, 'says nothing'); else t.t.forEach((s, i) => text(s, LIM.page, `${p}[${i}]`));
    (t.set || []).forEach((f) => { if (!/^[a-z][a-z0-9_]*$/.test(f)) bad(p, `bad flag ${f}`); set.add(f); });
    if (t.deliver !== undefined && !(t.deliver >= 1 && t.deliver <= 7)) bad(p, 'delivers what?');
    if (t.reveal && !POIS.includes(t.reveal)) bad(p, `reveals unknown place ${t.reveal}`);
    if (t.give && !t.once && !/!has:|!flag:/.test(t.if || '')) bad(p, 'gives something without end');
  });
  n.barks.forEach((b, i) => { barks++; either(b, LIM.bark, `${w}.barks[${i}]`); });
  n.gossip.forEach((g, i) => { gossip++; either(g, LIM.page, `${w}.gossip[${i}]`); });
}
for (const [id, q] of Object.entries(QUESTS)) {
  const w = `QUESTS.${id}`; text(q.title, LIM.title, w); if (!CAST.includes(q.npc)) bad(w, `unknown npc ${q.npc}`); if (!(q.xp > 0)) bad(w, 'no xp');
  if (!q.done) bad(w, 'cannot be finished'); cond(q.done, w); items(q.reward, w, true); if (!(q.steps?.length >= 2)) bad(w, 'too few steps');
  q.steps.forEach((s, i) => { if (!s.if) bad(w, 'step without a condition'); cond(s.if, `${w}[${i}]`); text(s.t, LIM.journal, `${w}[${i}]`); });
}
for (const k of FOLK) if (!(GENERIC[k]?.length >= 12)) bad('GENERIC', `${k} has ${GENERIC[k]?.length} lines`);
for (const [k, l] of Object.entries(GENERIC)) l.forEach((e, i) => either(e, LIM.page, `GENERIC.${k}[${i}]`));
for (const [k, q] of Object.entries(QUEST_ITEMS)) {
  if (ITEMS[k] && ITEMS[k].name !== q.name && ITEMS[k].desc !== q.desc) bad('QUEST_ITEMS', `${k} already exists in ITEMS as "${ITEMS[k].name}"`);
  text(q.name, LIM.title, `QUEST_ITEMS.${k}`, false); text(q.desc, LIM.page, `QUEST_ITEMS.${k}.desc`);
  if (q.at && !POIS.includes(q.at)) bad('QUEST_ITEMS', `${k} at unknown place ${q.at}`);
  if ((q.kind === 'letter' || q.kind === 'book') && !BOOKS[k]) bad('QUEST_ITEMS', `${k} has no text in BOOKS`);
}
// ---- things to read
for (let i = 1; i <= 7; i++) if (!BOOKS[`letter_${i}`]) bad('BOOKS', `letter_${i} is missing`);
for (const [k, b] of Object.entries(BOOKS)) {
  const w = `BOOKS.${k}`; text(b.title, LIM.title, w, false); if (b.by) text(b.by, 60, w + '.by', false); if (!b.pages?.length) bad(w, 'blank');
  (b.pages || []).forEach((p, i) => text(p, LIM.book, `${w}[${i}]`)); if (b.journal) text(b.journal, LIM.journal, w + '.journal');
}
NOTICES.forEach((n, i) => either(n, LIM.page, `NOTICES[${i}]`));
for (const [k, s] of Object.entries(SIGNS)) if (k === 'graves') s.forEach((g, i) => text(g, LIM.page, `SIGNS.graves[${i}]`)); else text(s, LIM.page, `SIGNS.${k}`, false);
if (!(SIGNS.graves?.length >= 40)) bad('SIGNS', 'too few graves'); if (NOTICES.length < 20) bad('NOTICES', 'too few'); if (Object.keys(BOOKS).length < 45) bad('BOOKS', 'too few');
RUMOURS.forEach((r, i) => { const w = `RUMOURS[${i}]`; cond(r.if, w); text(r.t, LIM.page, w); if (r.poi && !POIS.includes(r.poi)) bad(w, `unknown place ${r.poi}`); if (r.region && !REGION_IDS.includes(r.region)) bad(w, `unknown region ${r.region}`); });
if (RUMOURS.length < 80) bad('RUMOURS', `only ${RUMOURS.length}`);
// ---- what the player writes
for (const p of POIS) if (!PLACES[p]) bad('PLACES', `${p} is missing`); for (const p in PLACES) { if (!POIS.includes(p)) bad('PLACES', `${p} is not a place`); text(PLACES[p].title, LIM.title, `PLACES.${p}`, false); text(PLACES[p].t, LIM.journal, `PLACES.${p}.t`); }
for (const r of REGION_IDS) if (!REGIONS[r]) bad('REGIONS', `${r} is missing`); for (const r in REGIONS) { if (!REGION_IDS.includes(r)) bad('REGIONS', `${r} is not a region`); text(REGIONS[r].title, LIM.title, `REGIONS.${r}`, false); text(REGIONS[r].sub, 60, `REGIONS.${r}.sub`); text(REGIONS[r].t, LIM.journal, `REGIONS.${r}.t`); }
for (const d in DEEDS) text(DEEDS[d], LIM.journal, `DEEDS.${d}`);
for (const [k, l] of Object.entries(EXAMINE)) { if (!Array.isArray(l) || l.length < 1 || l.length > 10) bad('EXAMINE', `${k} has ${l?.length} lines`); else l.forEach((s, i) => text(s, LIM.examine, `EXAMINE.${k}[${i}]`)); }
if (Object.keys(EXAMINE).length < 120) bad('EXAMINE', `only ${Object.keys(EXAMINE).length} props`);
// ---- names
const name = (s, w) => { if (typeof s !== 'string' || !/^[A-Za-z][A-Za-z' -]*$/.test(s)) bad(w, `odd name ${JSON.stringify(s)}`); };
const uniq = (l, w) => { l.forEach((s) => name(s, w)); const d = l.filter((s, i) => l.indexOf(s) !== i); if (d.length) bad(w, `repeats ${d.join(', ')}`); };
if (NAMES.first.length < 120 || NAMES.last.length < 120) bad('NAMES', 'too few people'); uniq(NAMES.first, 'NAMES.first'); uniq(NAMES.last, 'NAMES.last');
for (const r of REGION_IDS) { const p = NAMES.place[r]; if (!p) { bad('NAMES.place', `${r} is missing`); continue; } uniq(p.a, `NAMES.place.${r}.a`); uniq(p.b, `NAMES.place.${r}.b`); if (p.a.length < 8 || p.b.length < 6) bad('NAMES.place', `${r} is thin`); }
uniq(NAMES.tavern.a, 'NAMES.tavern.a'); uniq(NAMES.tavern.b, 'NAMES.tavern.b'); NAMES.ship.forEach((s) => text(s, 40, 'NAMES.ship')); NAMES.book.forEach((s) => text(s, 80, 'NAMES.book'));
// ---- does everything join up?
for (const [f, w] of used.flag) if (!set.has(f) && !GAME_FLAGS.has(f)) bad(w[0], `flag ${f} is tested but nothing sets it`);
const world = [];
for (const [i, w] of used.item) if (!given.has(i)) { if (QUEST_ITEMS[i]?.at || ITEMS[i]) world.push(i); else bad(w[0], `item ${i} is wanted but nobody gives it and the world does not place it`); }
const unread = [...set].filter((f) => !used.flag.has(f));

if (errs.length) { console.log(errs.join('\n')); console.log(`\n${errs.length} problems`); process.exitCode = 1; } else console.log('text ok');
if (process.argv.includes('--report')) {
  const n = (o) => Object.keys(o).length;
  console.log(`people ${n(TALK)}, hellos ${hellos}, topics ${topics}, barks ${barks}, gossip ${gossip}, quests ${n(QUESTS)}, passers-by lines ${Object.values(GENERIC).flat().length}`);
  console.log(`books ${n(BOOKS)}, notices ${NOTICES.length}, signs ${n(SIGNS) - 1}, graves ${SIGNS.graves.length}, rumours ${RUMOURS.length}, places ${n(PLACES)}, regions ${n(REGIONS)}, deeds ${n(DEEDS)}`);
  console.log(`props ${n(EXAMINE)} (${Object.values(EXAMINE).flat().length} lines), first names ${NAMES.first.length}, last names ${NAMES.last.length}`);
  console.log(`${lines} lines, ${chars} characters`);
  console.log(`items the world must place: ${world.join(', ')}; also ${Object.entries(QUEST_ITEMS).filter(([k, q]) => q.at && !world.includes(k)).map(([k, q]) => `${k}@${q.at}`).join(', ')}`);
  console.log(`flags set but never tested: ${unread.join(', ') || 'none'}`);
  console.log(`far-region rumours: ${RUMOURS.filter((r) => r.region && r.region !== 'amberlow').length}; places with a rumour: ${new Set(RUMOURS.map((r) => r.poi).filter(Boolean)).size}/${POIS.length}`);
}
