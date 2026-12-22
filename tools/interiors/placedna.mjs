// Place DNA files for the buildings that are not houses: shops, the school, portables and civic
// buildings (design/interiors-pass-plan.md, "Shops, the school and civic buildings").
//   node tools/interiors/placedna.mjs [--from <dir>] [--ids <id,id...>]
// Reads the outside files (outside/1, white-box thread) from game/interiors/outside/ (or --from)
// and writes game/interiors/places/<door id>.json (place-dna/1). The outside is fixed: the plan
// fits it. Same outside, same file. An outside file that is part of another building
// (part_of) gets no plan of its own: its door opens into that building (see order.json).
// Writes game/interiors/places/parts.json: { <door id>: <id of the building it opens into> }.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { planPlace } from '../../src/engine/placedna.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const FROM = path.resolve(opt('--from', path.join(ROOT, 'game/interiors/outside')));
const ids = opt('--ids', '').split(',').filter(Boolean);
const OUT = path.join(ROOT, 'game/interiors/places');

// Write to a temp file, then rename: a reader never sees half a file.
function writeAtomic(file, text) {
  fs.writeFileSync(`${file}.tmp`, text);
  fs.renameSync(`${file}.tmp`, file);
}

if (!fs.existsSync(FROM)) {
  console.error(`no outside files in ${FROM} (they come with the white-box PR; use --from <dir>)`);
  process.exit(1);
}
fs.mkdirSync(OUT, { recursive: true });
const parts = {};
const made = [];
const bad = [];
for (const f of fs.readdirSync(FROM).filter((x) => /^[0-9a-f]{12}\.json$/.test(x)).sort()) {
  const o = JSON.parse(fs.readFileSync(path.join(FROM, f), 'utf8'));
  if (o.part_of) { parts[o.id] = o.part_of; continue; }
  if (!o.exterior || (ids.length && !ids.includes(o.id))) continue;
  const d = planPlace(o);
  writeAtomic(path.join(OUT, `${d.id}.json`), `${JSON.stringify(d, null, 1)}\n`);
  const rooms = d.plan.floors.reduce((s, q) => s + q.rooms.length, 0);
  made.push(`${d.id} ${d.use}: ${d.plan.floors.length} floor(s), ${rooms} rooms, ${d.plan.stairs.length} stair(s)`);
  if (d.validation.problems.length) bad.push(`${d.id}: ${d.validation.problems.join('; ')}`);
}
writeAtomic(path.join(OUT, 'parts.json'), `${JSON.stringify(parts, null, 1)}\n`);
console.log(made.join('\n'));
console.log(`${made.length} place DNA files, ${Object.keys(parts).length} doors that open into another building`);
if (bad.length) { console.log(`problems:\n${bad.join('\n')}`); process.exitCode = 1; }
