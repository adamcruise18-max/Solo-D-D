// The layouts turn each library model by its FRONT entry (tools/interiors/dnadress.mjs). This test
// finds a model file that was turned in the library: its signature no longer matches the one in
// tools/interiors/fronts.json (recorded when FRONT was checked by eye). Skips when the library is
// not here (GitHub CI); LL_ASSETS can point at it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { FRONT } from '../tools/interiors/dnadress.mjs';
import { LIBRARY, FILE, signature } from '../tools/interiors/modelfront.mjs';

const REC = JSON.parse(fs.readFileSync(FILE, 'utf8'));
const here = fs.existsSync(path.join(LIBRARY, 'fixtures'));

test('every model in the FRONT table has a recorded signature with the same front', () => {
  for (const [k, f] of Object.entries(FRONT)) {
    if (!REC[k]) continue; // not in the library when recorded
    assert.equal(REC[k].front, f, `${k}: FRONT says ${f}, fronts.json says ${REC[k].front}: check the model, then run modelfront.mjs --write`);
  }
});

test('the library models face the way the FRONT table says (no file turned)', { skip: !here && 'no model library here' }, () => {
  const bad = [];
  for (const [k, r] of Object.entries(REC)) {
    const file = path.join(LIBRARY, `${r.model}.glb`);
    if (!fs.existsSync(file)) { bad.push(`${k}: no file`); continue; }
    const s = signature(file);
    // a turn of 90 degrees swaps the x and z sizes (if the model is not square)
    if (s.size.some((v, i) => Math.abs(v - r.size[i]) > 0.01)) bad.push(`${k}: size ${s.size} was ${r.size}`);
    // the tall back (a seat back, a tank) stays on its side
    for (const i of [0, 1]) if (Math.abs(r.top[i]) >= 0.05 && Math.sign(s.top[i]) !== Math.sign(r.top[i])) bad.push(`${k}: tall part moved (${s.top} was ${r.top})`);
    // the detailed face (doors, handles) stays on its side
    for (const [a, b] of [['+x', '-x'], ['+z', '-z']]) {
      const [p, q] = [r.sides[a], r.sides[b]];
      if (Math.max(p, q) >= 1.3 * Math.min(p, q) && Math.sign(s.sides[a] - s.sides[b]) !== Math.sign(p - q)) bad.push(`${k}: detailed side moved (${a}/${b} ${s.sides[a]}/${s.sides[b]} was ${p}/${q})`);
    }
  }
  assert.deepEqual(bad, [], 'a model file was turned or changed: check it, fix FRONT, then run node tools/interiors/modelfront.mjs --write');
});
