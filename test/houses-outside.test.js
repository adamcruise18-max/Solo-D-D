// Outside blocks of non-house buildings from the map. Spec: tools/houses/README.md "Outside files from the map".
import test from 'node:test';
import assert from 'node:assert/strict';
import { outsideFor, partOf, ringOutsides } from '../tools/houses/outside.mjs';
import { planToWorld, edge, buildShell } from '../tools/houses/shell.mjs';

// A 20 x 10 m shop in cell 0,0 (dm, cell-local), front along z = 100 m (south side), door 0.7 m out.
const rect = (x0, z0, x1, z1) => [x0, z0, x1, z0, x1, z1, x0, z1];
const shopRec = [2, 0, 74, 0, 0, 0, rect(1000, 900, 1200, 1000), [1100, 950, 100, 50, 0], null, -1, 'shop1'];
const shopDoor = { id: 'shop1', kind: 2, x: 104, z: 100.7, nx: 0, nz: 1 };
const close = (a, b, e = 1e-6) => Math.abs(a - b) < e;
const blocks = (o) => [o.exterior, ...(o.exterior.annexes ?? [])];

test('outside: the main door is the plan origin on its wall, plan +z points out', () => {
  const o = outsideFor([shopDoor], [shopRec], [0, 0]);
  assert.equal(o.exterior.use, 'shop');
  assert.ok(close(o.place.x, 104, 1e-3) && close(o.place.z, 100, 1e-3), 'door moved onto the wall');
  const [ox, oz] = planToWorld(o.place, 0, 1);
  assert.ok(close(ox, 104, 1e-3) && close(oz, 101, 1e-3), 'plan +z is outward');
  const front = o.exterior.doors.find((d) => d.map === 0);
  const { A, a } = edge(o.exterior.footprint, front.wall);
  assert.ok(close(A[0] + a[0] * front.at, 0, 0.01) && close(A[1] + a[1] * front.at, 0, 0.01), 'main door at the plan origin');
  assert.equal(front.kind, 'glass');
});

test('outside: heights follow the street builder (flat: parapet top = h; gable: eave = h - rise)', () => {
  const o = outsideFor([shopDoor], [shopRec], [0, 0]);
  const e = o.exterior;
  assert.ok(close(e.foundation_h + e.stories * e.floor_h + e.roof.parapet_m, 7.4, 0.02));
  assert.equal(e.roof.type, 'flat');
  assert.equal(e.stories, 2);
  const port = [4, 1, 46, 17, 0, 0, rect(0, 0, 120, 70), [60, 35, 60, 35, 0], null, -1, 'p1'];
  const p = outsideFor([{ id: 'p1', kind: 4, x: 6, z: 7.5, nx: 0, nz: 1 }], [port], [0, 0]).exterior;
  assert.equal(p.use, 'portable');
  assert.ok(close(p.foundation_h + p.stories * p.floor_h, 4.6 - 1.7, 0.02), 'eave = h - rise');
  assert.ok(close(p.roof.pitch_deg, (Math.atan(1.7 / 3.5) * 180) / Math.PI, 0.1));
  assert.ok(close(p.roof.ridge_deg % 180, 0, 0.5) || close(p.roof.ridge_deg % 180, 180, 0.5), 'ridge along the long side (plan x here)');
});

test('outside: openings fit their walls and do not overlap; a shop gets a back door', () => {
  const o = outsideFor([shopDoor], [shopRec], [0, 0]);
  checkOpenings(o);
  const back = o.exterior.doors.find((d) => d.kind === 'service');
  assert.ok(back && back.map === undefined, 'service door at the back');
  assert.ok(o.exterior.windows.some((w) => w.style === 'storefront'));
  assert.ok(o.exterior.sign && o.exterior.awning, 'sign and awning');
});

test('outside: no windows on a part thinner than 1.3 m', () => {
  // civic 20 x 12 m with a 10 m long, 0.8 m thin tail to the east (dm, cell-local)
  const fp = [0, 0, 300, 0, 300, 8, 200, 8, 200, 120, 0, 120];
  const rec = [5, 0, 74, 0, 0, 0, fp, [100, 60, 100, 60, 0], null, -1, 'c1'];
  const o = outsideFor([{ id: 'c1', kind: 5, x: 10, z: 12.7, nx: 0, nz: 1 }], [rec], [0, 0]);
  const at = (w) => { const { A, a } = edge(o.exterior.footprint, w.wall); return planToWorld(o.place, A[0] + a[0] * w.at, A[1] + a[1] * w.at); };
  const xs = o.exterior.windows.map((w) => at(w)[0]);
  assert.ok(xs.length > 0);
  assert.ok(xs.every((x) => x < 20.1), `no window over the tail: ${xs.filter((x) => x >= 20.1).map((x) => x.toFixed(1))}`);
  assert.ok(o.exterior.windows.some((w) => at(w)[1] < 0.5), 'the north wall keeps its windows over the main block');
});

function checkOpenings(o) {
  for (const b of blocks(o)) {
    const fh = b.foundation_h, top = fh + b.stories * b.floor_h;
    const spans = b.footprint.map(() => []);
    for (const d of b.doors) spans[d.wall].push({ s0: d.at - d.w / 2, s1: d.at + d.w / 2, y0: 0, y1: fh + d.h, what: 'door' });
    for (const w of b.windows) { const y0 = fh + w.floor * b.floor_h + w.sill; spans[w.wall].push({ s0: w.at - w.w / 2, s1: w.at + w.w / 2, y0, y1: y0 + w.h, what: 'window' }); }
    spans.forEach((list, i) => {
      const { L } = edge(b.footprint, i);
      for (const h of list) {
        assert.ok(h.s0 >= 0.3 - 1e-6 && h.s1 <= L - 0.3 + 1e-6, `${h.what} inside wall ${i}`);
        assert.ok(h.y1 <= top + 1e-6, `${h.what} under the wall top`);
      }
      for (let p = 0; p < list.length; p++) for (let q = p + 1; q < list.length; q++) {
        const A = list[p], B = list[q];
        const apart = A.s1 <= B.s0 + 1e-6 || B.s1 <= A.s0 + 1e-6 || A.y1 <= B.y0 + 1e-6 || B.y1 <= A.y0 + 1e-6;
        assert.ok(apart, `wall ${i}: ${A.what} and ${B.what} overlap`);
      }
    });
  }
}

test('outside: two records with one id (the school): annex, second door on the annex', () => {
  const wing = [4, 0, 73, 0, 0, 0, rect(0, 0, 140, 300), [70, 150, 150, 70, 1571], null, -1, 's1'];
  const main = [4, 0, 73, 0, 0, 0, rect(140, -200, 1000, 500), [570, 150, 430, 350, 0], null, -1, 's1'];
  const doors = [{ id: 's1', kind: 4, x: 7, z: 30.7, nx: 0, nz: 1 }, { id: 's1', kind: 4, x: 100.6, z: 20, nx: 1, nz: 0 }];
  const o = outsideFor(doors, [wing, main], [0, 0]);
  assert.equal(o.exterior.use, 'school');
  assert.equal(o.exterior.annexes.length, 1);
  const d2 = o.exterior.annexes[0].doors.find((d) => d.map === 1);
  assert.ok(d2 && d2.kind === 'double', 'second door on the annex');
  checkOpenings(o);
  // no window looks into the other block
  const inside = (fp, x, z) => { let c = false; for (let i = 0, j = fp.length - 1; i < fp.length; j = i++) { const [xi, zi] = fp[i], [xj, zj] = fp[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; } return c; };
  const bs = blocks(o);
  bs.forEach((b, k) => b.windows.forEach((w) => {
    const { A, a, n } = edge(b.footprint, w.wall);
    const x = A[0] + a[0] * w.at + n[0] * 0.5, z = A[1] + a[1] * w.at + n[1] * 0.5;
    assert.ok(!bs.some((q, j) => j !== k && inside(q.footprint, x, z)), 'window into the other block');
  }));
  assert.ok(buildShell(o.exterior).meshes().length > 3, 'the shell builds');
});

test('outside: a building inside another one is a part of it', () => {
  const sq = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  const at = (id, fp) => ({ id, place: { x: 0, z: 0, yaw_deg: 0 }, exterior: { footprint: fp } });
  const parts = partOf([at('big', sq(0, -20, 20, 0)), at('small', sq(0, -5, 5, 0)), at('apart', sq(30, -5, 35, 0))]);
  assert.deepEqual([...parts], [['small', 'big']]);
});

test('outside: the 13 non-house buildings of ring 2 (real map data)', () => {
  const list = ringOutsides(2);
  assert.equal(list.length, 13);
  const parts = list.filter((o) => o.part_of);
  assert.deepEqual(parts.map((o) => [o.id, o.part_of]), [['ffb83588570c', 'd31774cd9243']]);
  assert.ok(!parts[0].exterior, 'a part has no shell of its own');
  const shells = list.filter((o) => o.exterior);
  const uses = shells.map((o) => o.exterior.use).sort().join(',');
  assert.equal(uses, 'civic,portable,portable,portable,portable,portable,school,shop,shop,shop,shop,shop');
  for (const o of shells) { checkOpenings(o); assert.ok(buildShell(o.exterior).meshes().length > 3, o.id); }
});
