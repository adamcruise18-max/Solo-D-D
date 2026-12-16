// House DNA files for the houses round home (design/house-generation.md, schema
// design/house-dna-schema.md). Same input, same files.
//   node tools/interiors/dna.mjs [--ring 1] [--doors /mnt/project-files/blender/streets/doors.json]
// Writes game/interiors/dna/<door id>.json, neighbourhoods.json and variety.json.
// Ring 0 (home) keeps its fixed plan (home projects need it) and gets no DNA file yet.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { generateAreaFull } from '../../src/engine/housedna.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const ring = Number(opt('--ring', 1));
const doorsFile = opt('--doors', '/mnt/project-files/blender/streets/doors.json');
const OUT = path.join(ROOT, 'game/interiors/dna');

// Write to a temp file, then rename: a reader never sees half a file.
function writeAtomic(file, text) {
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, text);
  fs.renameSync(tmp, file);
}

const doors = JSON.parse(fs.readFileSync(doorsFile, 'utf8'));
const byId = new Map(doors.map((d) => [d.id, d]));
const order = JSON.parse(fs.readFileSync(path.join(ROOT, 'game/interiors/order.json'), 'utf8'));
const cells = {};
const houses = [];
for (const o of order.filter((q) => q.ring >= 1 && q.ring <= ring)) {
  const d = byId.get(o.id);
  if (!d || d.placeId) continue;   // places with a placeId use the rules' own plans
  const [cx, cz] = d.cell.split(',').map(Number);
  cells[d.cell] ??= JSON.parse(fs.readFileSync(path.join(ROOT, `docs/data/streets/${cx}_${cz}.json`), 'utf8'));
  houses.push({ door: { id: d.id, x: d.x, z: d.z, nx: d.nx, nz: d.nz, kind: d.kind, street: d.street, cell: d.cell, bi: d.bi, ring: o.ring }, building: cells[d.cell].b[d.bi] });
}
const res = generateAreaFull(houses);
fs.mkdirSync(OUT, { recursive: true });
for (const d of res.houses) writeAtomic(path.join(OUT, `${d.id}.json`), `${JSON.stringify(d, null, 1)}\n`);
writeAtomic(path.join(OUT, 'neighbourhoods.json'), `${JSON.stringify(res.neighbourhoods, null, 1)}\n`);
writeAtomic(path.join(OUT, 'variety.json'), `${JSON.stringify(res.variety, null, 1)}\n`);
const bad = res.houses.filter((d) => !d.validation.ok);
const styles = {};
for (const d of res.houses) styles[d.arch.style] = (styles[d.arch.style] ?? 0) + 1;
console.log(`house DNA: ${res.houses.length} houses (ring 1..${ring}), ${Object.keys(res.neighbourhoods).length} streets, ${bad.length} failed checks`);
console.log(`styles: ${Object.entries(styles).map(([k, v]) => `${k} ${v}`).join(', ')}`);
console.log(`highest look score: ${Math.max(...res.houses.map((d) => d.scores.max_similarity))} (limit 0.85)`);
if (bad.length) { for (const d of bad) console.log(`  ${d.id}: ${d.validation.errors.join('; ')}`); process.exitCode = 1; }
