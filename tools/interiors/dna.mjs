// House DNA files for the houses round home (design/house-generation.md, schema
// design/house-dna-schema.md). Same input, same files.
//   node tools/interiors/dna.mjs [--ring 2] [--cell <cx,cz>]... [--remake <id,id...>] [--revise] [--doors /mnt/project-files/blender/streets/doors.json]
// Makes DNA for the house doors (map kind 0 or 3, no place id) of rings 1..ring that have no
// DNA file yet, in the cells given (all cells when there is no --cell). A door that has a DNA
// file is frozen: the run does not change it, but new houses are scored against it and keep
// its street's neighbourhood (design/interiors-pass-plan.md, "Ring 2"). Ring 2 goes in
// batches by cell, nearest first; the same batches in the same order give the same files.
// --remake: make these houses again (a plan the dress step cannot furnish); tell the shell and
// yard threads, because their outside can change.
// --revise: bring the rooms of every DNA file up to the current room rules (reviseRooms: room
// kinds and names only, no change outside), then stop.
// Writes game/interiors/dna/<door id>.json, neighbourhoods.json and variety.json.
// Ring 0 (home) keeps its fixed plan (home projects need it) and gets no DNA file yet.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { generateAreaFull, reviseRooms } from '../../src/engine/housedna.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const ring = Number(opt('--ring', 2));
const only = args.flatMap((a, i) => (a === '--cell' ? [args[i + 1]] : []));
const HOUSE_KINDS = [0, 3];
const remake = opt('--remake', '').split(',').filter(Boolean);
const doorsFile = opt('--doors', '/mnt/project-files/blender/streets/doors.json');
const OUT = path.join(ROOT, 'game/interiors/dna');

// Write to a temp file, then rename: a reader never sees half a file.
function writeAtomic(file, text) {
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, text);
  fs.renameSync(tmp, file);
}

const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const doors = readJson(doorsFile);
const byId = new Map(doors.map((d) => [d.id, d]));
const order = readJson(path.join(ROOT, 'game/interiors/order.json'));
fs.mkdirSync(OUT, { recursive: true });
// every house that has DNA already: frozen, in id order (the folder order is not fixed)
const frozen = fs.readdirSync(OUT).filter((f) => /^[0-9a-f]+\.json$/.test(f)).sort()
  .map((f) => readJson(path.join(OUT, f))).filter((d) => d.schema === 'house-dna/1' && !remake.includes(d.id));
if (args.includes('--revise')) {
  const changed = frozen.filter((d) => reviseRooms(d));
  for (const d of changed) writeAtomic(path.join(OUT, `${d.id}.json`), `${JSON.stringify(d, null, 1)}\n`);
  console.log(`revised rooms: ${changed.length} of ${frozen.length} DNA files changed`);
  process.exit(0);
}
const have = new Set(frozen.map((d) => d.id));
const at = (f, d) => (fs.existsSync(path.join(OUT, f)) ? readJson(path.join(OUT, f)) : d);
const cells = {};
const houses = [];
const seen = new Set();
for (const o of order.filter((q) => q.ring >= 1 && q.ring <= ring)) {
  const d = byId.get(o.id);
  if (!d || d.placeId || !HOUSE_KINDS.includes(d.kind) || have.has(d.id) || seen.has(d.id)) continue;
  if (only.length ? !only.includes(d.cell) && !remake.includes(d.id) : remake.length && !remake.includes(d.id)) continue;
  seen.add(d.id);
  const [cx, cz] = d.cell.split(',').map(Number);
  cells[d.cell] ??= readJson(path.join(ROOT, `docs/data/streets/${cx}_${cz}.json`));
  houses.push({ door: { id: d.id, x: d.x, z: d.z, nx: d.nx, nz: d.nz, kind: d.kind, street: d.street, cell: d.cell, bi: d.bi, ring: o.ring }, building: cells[d.cell].b[d.bi] });
}
const variety0 = at('variety.json', { regenerated: [] });
const res = generateAreaFull(houses, { frozen, neighbourhoods: at('neighbourhoods.json', {}) });
res.variety.regenerated = [...variety0.regenerated, ...res.variety.regenerated];
for (const d of res.houses) writeAtomic(path.join(OUT, `${d.id}.json`), `${JSON.stringify(d, null, 1)}\n`);
writeAtomic(path.join(OUT, 'neighbourhoods.json'), `${JSON.stringify(res.neighbourhoods, null, 1)}\n`);
writeAtomic(path.join(OUT, 'variety.json'), `${JSON.stringify(res.variety, null, 1)}\n`);
console.log(`frozen: ${frozen.length} houses with DNA already`);
const bad = res.houses.filter((d) => !d.validation.ok);
const styles = {};
for (const d of res.houses) styles[d.arch.style] = (styles[d.arch.style] ?? 0) + 1;
console.log(`house DNA: ${res.houses.length} new houses (ring 1..${ring}${only.length ? `, cells ${only.join(' ')}` : ''}), ${Object.keys(res.neighbourhoods).length} streets, ${bad.length} failed checks`);
console.log(`styles: ${Object.entries(styles).map(([k, v]) => `${k} ${v}`).join(', ')}`);
if (res.houses.length) console.log(`highest look score: ${Math.max(...res.houses.map((d) => d.scores.max_similarity))} (limit 0.85)`);
if (bad.length) { for (const d of bad) console.log(`  ${d.id}: ${d.validation.errors.join('; ')}`); process.exitCode = 1; }
