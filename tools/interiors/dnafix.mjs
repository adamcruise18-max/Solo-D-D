// House fixes from the shell check (design/interiors-pass-plan.md, "House fixes from the shell
// check"): windows and doors that face another building close by, and front walls with no window.
//   node tools/interiors/dnafix.mjs [--dry]
// Reads every house DNA file (game/interiors/dna) and every place file (game/interiors/places)
// for the buildings round each house, fixes the houses and writes the changed DNA files. The
// outside of a changed house changes: give the printed ids to the shell and yard threads, and run
// node tools/interiors/layout.mjs for the insides. A fixed file does not change again.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fixFront, fixClose, worldBlocks } from '../../src/engine/housefix.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const DNA = path.join(ROOT, 'game/interiors/dna');
const PLACES = path.join(ROOT, 'game/interiors/places');
const dry = process.argv.includes('--dry');
const list = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /^[0-9a-f]{12}\.json$/.test(f)).sort() : []);
const houses = list(DNA).map((f) => JSON.parse(fs.readFileSync(path.join(DNA, f), 'utf8'))).filter((d) => d.schema === 'house-dna/1');
const places = list(PLACES).map((f) => JSON.parse(fs.readFileSync(path.join(PLACES, f), 'utf8')));
const all = [...houses, ...places].map((d) => ({ id: d.id, polys: worldBlocks(d) }));

const changed = [];
const kept = [];
for (const d of houses) {
  const before = JSON.stringify(d);
  const others = all.filter((q) => q.id !== d.id);
  const c = fixClose(d, others);
  const f = fixFront(d, others);
  if (c.kept.length) kept.push(`${d.id}: ${c.kept.join(', ')} door faces a building close by (left as it is)`);
  if (JSON.stringify(d) === before) continue;
  changed.push(`${d.id} (cell ${d.cell}): ${[c.windows && `${c.windows} window(s) out`, c.moved && `${c.moved} door(s) moved`, c.removed && `${c.removed} door(s) out`, f && `${f} front window(s) in`].filter(Boolean).join(', ')}`);
  if (!dry) {
    const file = path.join(DNA, `${d.id}.json`);
    fs.writeFileSync(`${file}.tmp`, `${JSON.stringify(d, null, 1)}\n`);
    fs.renameSync(`${file}.tmp`, file);
  }
}
console.log(changed.join('\n'));
if (kept.length) console.log(kept.join('\n'));
console.log(`${changed.length} houses changed${dry ? ' (dry run: no file written)' : ''}`);
