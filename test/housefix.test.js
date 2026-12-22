// House fixes from the shell check (design/interiors-pass-plan.md, "House fixes from the shell
// check"): no door with another building within 1.5 m in front of it, no window with one within
// 0.6 m, and a window on every front wall of 4 m or more. Checked on every house DNA file.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { toWorld, pointInPoly } from '../src/engine/housedna.js';
import { fixFront, fixClose, worldBlocks, frontWall } from '../src/engine/housefix.js';

const DIR = new URL('../game/interiors/dna/', import.meta.url);
const PLACES = new URL('../game/interiors/places/', import.meta.url);
const read = (u, f) => JSON.parse(fs.readFileSync(new URL(f, u), 'utf8'));
const dnas = fs.readdirSync(DIR).filter((f) => /^[0-9a-f]{12}\.json$/.test(f)).sort().map((f) => read(DIR, f));
const places = fs.existsSync(PLACES) ? fs.readdirSync(PLACES).filter((f) => /^[0-9a-f]{12}\.json$/.test(f)).sort().map((f) => read(PLACES, f)) : [];
const all = [...dnas, ...places].map((d) => ({ id: d.id, polys: worldBlocks(d) }));

// the point d m out from the middle of an outside window or door (map coordinates)
function out(d, o, dist, along = 0) {
  const fp = [d.exterior.footprint];
  const poly = fp[0], a = poly[o.wall], b = poly[(o.wall + 1) % poly.length];
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
  const t = o.at + along;
  let nx = uz, nz = -ux; // outward if the footprint is clockwise; checked below
  const px = a[0] + ux * t, pz = a[1] + uz * t;
  if (pointInPoly(poly, px + nx * 0.05, pz + nz * 0.05)) { nx = -nx; nz = -nz; }
  return toWorld(d.place, px + nx * dist, pz + nz * dist);
}
const blocked = (d, p) => all.some((q) => q.id !== d.id && q.polys.some((poly) => pointInPoly(poly, p[0], p[1])));

test('no window has another building within 0.6 m in front of it', () => {
  const bad = [];
  for (const d of dnas) {
    for (const w of d.exterior.windows) {
      if ([0.3, 0.6].some((k) => blocked(d, out(d, w, k)))) bad.push(`${d.id} window on wall ${w.wall} at ${w.at}`);
    }
  }
  assert.deepEqual(bad, []);
});

test('no back, side or patio door has another building within 1.5 m in front of it', () => {
  const bad = [];
  for (const d of dnas) {
    for (const o of d.exterior.doors.filter((q) => !['front', 'garage'].includes(q.kind))) {
      if ([0.3, 0.75, 1.5].some((k) => [-0.3, 0, 0.3].some((s) => blocked(d, out(d, o, k, s * o.w))))) bad.push(`${d.id} ${o.kind} door`);
    }
  }
  assert.deepEqual(bad, []);
});

test('a front wall of 4 m or more has a window', () => {
  const bad = [];
  for (const d of dnas) {
    const fw = frontWall(d);
    if (fw.len >= 4 && !d.exterior.windows.some((w) => w.wall === fw.i)) bad.push(`${d.id} (${fw.len.toFixed(1)} m)`);
  }
  assert.deepEqual(bad, []);
});

test('every outside window and door keeps its plan window or door; a fixed file stays the same', () => {
  for (const d of dnas) {
    const plan = d.plan.floors.flatMap((f) => f.windows || []);
    assert.equal(plan.length, d.exterior.windows.length, `${d.id}: windows`);
    assert.equal(d.plan.floors[0].doors.filter((o) => o.a === 'out').length, d.exterior.doors.length, `${d.id}: doors`);
    const c = structuredClone(d);
    const others = all.filter((q) => q.id !== d.id);
    fixClose(c, others);
    fixFront(c, others);
    assert.equal(JSON.stringify(c), JSON.stringify(d), `${d.id}: the fix changes a fixed file`);
  }
});
