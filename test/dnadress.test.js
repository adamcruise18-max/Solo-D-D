// Insides from the house DNA plans (design/interiors-pass-plan.md, "Houses from their DNA plans").
// Every DNA file in game/interiors/dna (ring 1 and the ring 2 batches) is dressed and checked.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { dressDna } from '../tools/interiors/dnadress.mjs';

const DIR = new URL('../game/interiors/dna/', import.meta.url);
const dnas = fs.readdirSync(DIR).filter((f) => /^[0-9a-f]{12}\.json$/.test(f)).sort()
  .map((f) => JSON.parse(fs.readFileSync(new URL(f, DIR), 'utf8')));
const lays = dnas.map((d) => dressDna(d));

// plan box of a part at its real turn: [x1, z1, x2, z2]
function foot(p) {
  const c = Math.abs(Math.cos(p.rot || 0)), s = Math.abs(Math.sin(p.rot || 0));
  const hw = (p.w / 2) * c + (p.d / 2) * s, hd = (p.w / 2) * s + (p.d / 2) * c;
  return [p.x - hw, p.z - hd, p.x + hw, p.z + hd];
}
const hit = (a, b, m = 0.01) => a[0] < b[2] - m && b[0] < a[2] - m && a[1] < b[3] - m && b[1] < a[3] - m;
const rooms = (d) => d.plan.floors.flatMap((f) => f.rooms.map((r) => ({ ...r, level: f.level, y: f.y })));
const furn = (lay) => lay.parts.filter((p) => p.group === 'fixture');
const standing = (lay) => lay.parts.filter((p) => p.group === 'prop' && p.y === (p.base ?? 0) && !['rug', 'clothes_pile', 'magazine', 'old_phone', 'paper_scatter', 'mail_pile'].includes(p.kind));

test('same DNA, same layout', () => {
  assert.equal(JSON.stringify(dressDna(dnas[0])), JSON.stringify(lays[0]));
  assert.ok(dnas.length >= 44, 'ring 1 has 44 DNA houses; ring 2 batches add more');
});

test('the layout keeps the DNA rooms, floors and footprint', () => {
  dnas.forEach((d, i) => {
    const lay = lays[i];
    assert.equal(lay.key, `b:${d.id}`);
    assert.equal(lay.door, d.id);
    assert.deepEqual(lay.footprint, d.exterior.footprint);
    assert.equal(lay.floors.length, d.plan.floors.length);
    assert.deepEqual(lay.rooms.map((r) => r.label).sort(), rooms(d).map((r) => r.name).sort(), d.id);
    for (const n of d.search_rooms) assert.ok(lay.rooms.some((r) => r.label === n), `${d.id} no room ${n}`);
    assert.ok(lay.parts.some((p) => p.kind === 'floor' && p.poly), `${d.id} no floor`);
    // a pane of glass in every window of the DNA
    assert.equal(lay.parts.filter((p) => p.kind === 'glass').length, d.exterior.windows.length, d.id);
    assert.equal(lay.parts.filter((p) => p.kind === 'door' && p.group === 'shell').length, d.exterior.doors.length, d.id);
  });
});

test('furniture stands in its room, clear of walls, doors, windows and other furniture', () => {
  dnas.forEach((d, i) => {
    const lay = lays[i];
    const byName = Object.fromEntries(rooms(d).map((r) => [r.name, r]));
    const F = furn(lay);
    for (const p of [...F, ...standing(lay)]) {
      const r = byName[p.room];
      assert.ok(r, `${d.id} ${p.kind} in no room`);
      const f = foot(p), [x1, z1, x2, z2] = r.rect;
      assert.ok(f[0] >= x1 + 0.04 && f[2] <= x2 - 0.04 && f[1] >= z1 + 0.04 && f[3] <= z2 - 0.04, `${d.id} ${p.kind} out of ${r.name}`);
      assert.ok(Math.abs((p.base ?? 0) - r.y) < 1e-6, `${d.id} ${p.kind} on the wrong floor`);
    }
    F.forEach((a, k) => F.slice(k + 1).forEach((b) => {
      const stacked = Math.abs(b.y - (a.y + a.h)) < 1e-6 || Math.abs(a.y - (b.y + b.h)) < 1e-6; // a dryer on the washer
      if (a.base === b.base && !stacked) assert.ok(!hit(foot(a), foot(b)), `${d.id} ${a.kind} in ${b.kind}`);
    }));
    // door gaps: 0.9 m into each room (0.55 m for a key piece that fits nowhere else: bed,
    // fridge, counter, sofa, desk, toilet, sink, washer, dryer); the front door: 1.6 m wide, 2 m deep
    const KEY = ['bed', 'fridge', 'counter', 'sofa', 'desk', 'table', 'toilet', 'sink', 'washer', 'dryer'];
    for (const fl of d.plan.floors) {
      for (const o of fl.doors) {
        const h = o.w / 2;
        for (const p of [...F, ...standing(lay)].filter((q) => q.base === fl.y)) {
          const z = KEY.includes(p.kind) ? 0.55 : 0.9;
          const zone = o.wall === 'z' ? [o.x - h, o.z - z, o.x + h, o.z + z] : [o.x - z, o.z - h, o.x + z, o.z + h];
          assert.ok(!hit(foot(p), zone), `${d.id} ${p.kind} blocks a door of ${o.a}/${o.b}`);
        }
      }
    }
    const ex = d.arch.entrance.x;
    for (const p of [...F, ...standing(lay)].filter((q) => q.base === 0)) assert.ok(!hit(foot(p), [ex - 0.8, -2, ex + 0.8, 0], 0), `${d.id} ${p.kind} blocks the front door`);
    // tall pieces do not stand across a window
    for (const fl of d.plan.floors) {
      for (const w of fl.windows) {
        const band = w.wall === 'z' ? [w.x - w.w / 2, w.z - 0.7, w.x + w.w / 2, w.z + 0.7] : [w.x - 0.7, w.z - w.w / 2, w.x + 0.7, w.z + w.w / 2];
        for (const p of F.filter((q) => q.base === fl.y && q.h > w.sill + 0.1)) assert.ok(!hit(foot(p), band), `${d.id} ${p.kind} in front of a window`);
      }
    }
  });
});

test('each room kind gets its furniture', () => {
  // toilet, sink (vanity), washer and dryer: the library models made for this (2026-12-22)
  const NEED = { bedroom: ['bed'], kitchen: ['counter', 'fridge'], bathroom: ['toilet', 'sink'], half_bath: ['toilet', 'sink'], laundry: ['washer', 'dryer'], living: ['sofa'], garage: ['rack', 'bench'], office: ['desk'], dining: ['table'] };
  const ANY = { garage: true };
  dnas.forEach((d, i) => {
    const F = furn(lays[i]);
    for (const r of rooms(d)) {
      const need = NEED[r.kind];
      if (!need) continue;
      const kinds = F.filter((p) => p.room === r.name).map((p) => p.kind);
      if (ANY[r.kind]) assert.ok(need.some((k) => kinds.includes(k)), `${d.id} ${r.name}: no ${need.join(' or ')}`);
      else for (const k of need) assert.ok(kinds.includes(k), `${d.id} ${r.name}: no ${k}`);
    }
  });
});

test('no two walls overlap (two faces in one plane flicker in the game and show black in renders)', () => {
  lays.forEach((lay, i) => {
    const B = lay.parts.filter((p) => p.kind === 'wall').map((p) => [p.x - p.w / 2, p.x + p.w / 2, p.y, p.y + p.h, p.z - p.d / 2, p.z + p.d / 2]);
    for (let a = 0; a < B.length; a++) {
      for (let b = a + 1; b < B.length; b++) {
        const ov = [0, 2, 4].every((k) => Math.min(B[a][k + 1], B[b][k + 1]) - Math.max(B[a][k], B[b][k]) > 0.002);
        assert.ok(!ov, `${dnas[i].id}: walls ${a} and ${b} overlap`);
      }
    }
  });
});

test('stairs: steps climb from the lower floor to the upper floor', () => {
  let n = 0;
  dnas.forEach((d, i) => {
    if (d.plan.floors.length < 2) return;
    n++;
    const st = d.plan.stairs[0];
    const steps = lays[i].parts.filter((p) => p.kind === 'step');
    const risers = Math.ceil(st.rise / 0.19 - 1e-9);
    assert.equal(steps.length, risers - 1, d.id);
    const tops = steps.map((p) => p.y + p.h);
    for (let k = 1; k < tops.length; k++) assert.ok(tops[k] > tops[k - 1], `${d.id} steps go down`);
    assert.ok(Math.abs(st.rise - tops.at(-1) - st.rise / risers) < 0.01, `${d.id} the last step is not one riser under the upper floor`);
    // no floor and no ceiling over the flight between the floors
    const [x1, z1, x2, z2] = d.plan.floors[0].rooms.find((r) => r.id === st.rooms[0]).rect;
    const slab = lays[i].parts.filter((p) => (p.kind === 'ceiling' || p.kind === 'floor') && !p.poly && p.y > 0.5 && p.y < st.rise + 0.5);
    for (const p of slab) assert.ok(!hit(foot(p), [x1, z1, x2, z2], 0.05), `${d.id} a ${p.kind} over the stairs`);
  });
  assert.ok(n >= 4);
});

test('upright dining chairs stand round the tables and face them', () => {
  let n = 0;
  lays.forEach((lay) => {
    const tables = lay.parts.filter((p) => p.kind === 'table');
    for (const c of lay.parts.filter((p) => p.kind === 'dining_chair')) {
      n++;
      assert.equal(c.model, 'props/dining_chair');
      const t = tables.find((q) => q.base === c.base && Math.hypot(q.x - c.x, q.z - c.z) < Math.max(q.w, q.d) / 2 + 0.6);
      assert.ok(t, `${lay.door}: a dining chair with no table`);
      // the chair front (+z of the model) points at the table: (sin rot, cos rot)
      const fx = Math.sin(c.rot), fz = Math.cos(c.rot), tx = t.x - c.x, tz = t.z - c.z;
      assert.ok((fx * tx + fz * tz) / Math.hypot(tx, tz) > 0.99, `${lay.door}: a chair looks away from its table`);
    }
  });
  assert.ok(n > 40, `only ${n} dining chairs`);
});
