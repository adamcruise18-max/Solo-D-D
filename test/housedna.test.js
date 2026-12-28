// House DNA and floor plans (design/house-generation.md, schema design/house-dna-schema.md).
// Real footprints from the street cells: test/fixtures/houses-ring1.json (home + ring 1).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { footprintOf, toWorld, generateArea, generateAreaFull, similarity, validate, pointInPoly, reviseRooms } from '../src/engine/housedna.js';
import { STYLES, MATERIALS, ROOFS } from '../src/data/housegen.js';

const FIX = JSON.parse(fs.readFileSync(new URL('./fixtures/houses-ring1.json', import.meta.url), 'utf8'));
const houses = FIX.houses.filter((h) => h.door.ring === 1);
const all = generateArea(houses);
const byId = Object.fromEntries(all.map((d) => [d.id, d]));

test('same input, same houses (deterministic seeds)', () => {
  const again = generateArea(houses);
  assert.equal(JSON.stringify(again), JSON.stringify(all));
});

test('every ring 1 house has DNA in the house-dna/1 shape', () => {
  assert.equal(all.length, 44);
  for (const d of all) {
    assert.equal(d.schema, 'house-dna/1');
    assert.ok(STYLES[d.arch.style], d.arch.style);
    assert.ok(ROOFS[d.arch.roof.type], d.arch.roof.type);
    assert.ok(MATERIALS[d.arch.materials.primary], d.arch.materials.primary);
    for (const k of ['style', 'era', 'garage', 'roof', 'materials', 'stories', 'size']) assert.ok(d.arch.reasons[k], `${d.id} no reason for ${k}`);
    assert.ok(d.search_rooms.length >= 3 && d.search_rooms.length <= 12, `${d.id} ${d.search_rooms.length} rooms`);
    assert.equal(new Set(d.search_rooms).size, d.search_rooms.length, `${d.id} room names repeat`);
    assert.ok(d.place && d.exterior && d.plan && d.scores && d.validation);
  }
});

test('the footprint is the real building, placed back on the map', () => {
  for (const h of houses) {
    const d = byId[h.door.id];
    const fp = footprintOf(h.building, h.door, FIX);
    // footprint corners in the local frame go back to the real polygon corners
    const real = fp.world;
    d.exterior.footprint.forEach(([x, z], i) => {
      const [wx, wz] = toWorld(d.place, x, z);
      assert.ok(Math.hypot(wx - real[i][0], wz - real[i][1]) < 0.02, `${d.id} corner ${i}`);
    });
    // counter-clockwise seen from above (y up): signed area in (x, z) is negative
    let s = 0;
    const p = d.exterior.footprint;
    for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; }
    assert.ok(s < 0, `${d.id} winding`);
  }
});

test('every plan passes validation: rooms inside, reachable, windows on outside walls', () => {
  for (const d of all) {
    const v = validate(d);
    assert.deepEqual(v.errors, [], d.id);
    assert.ok(d.validation.ok);
    const poly = d.exterior.footprint;
    for (const f of d.plan.floors) {
      for (const r of f.rooms) {
        const [x1, z1, x2, z2] = r.rect;
        assert.ok(x2 - x1 >= 0.9 && z2 - z1 >= 0.9, `${d.id} ${r.name} too small`);
        // corners and points along every side: a side can cross a notch of an L or U footprint
        const pts = [];
        for (let i = 0; i <= 8; i++) {
          const t = i / 8, x = x1 + 0.05 + t * (x2 - x1 - 0.1), z = z1 + 0.05 + t * (z2 - z1 - 0.1);
          pts.push([x, z1 + 0.05], [x, z2 - 0.05], [x1 + 0.05, z], [x2 - 0.05, z]);
        }
        for (const [x, z] of pts) {
          assert.ok(pointInPoly(poly, x, z), `${d.id} ${r.name} outside the footprint`);
        }
      }
      for (const r of f.rooms.filter((q) => q.kind === 'bedroom')) {
        assert.ok(f.windows.some((w) => w.room === r.id), `${d.id} ${r.name} has no window`);
      }
    }
    // exterior openings sit on a real edge, inside its length
    for (const o of [...d.exterior.windows, ...d.exterior.doors]) {
      const a = poly[o.wall], b = poly[(o.wall + 1) % poly.length];
      assert.ok(a && o.at - o.w / 2 >= -0.01 && o.at + o.w / 2 <= Math.hypot(b[0] - a[0], b[1] - a[1]) + 0.01, `${d.id} opening off its wall`);
    }
    assert.ok(d.exterior.doors.some((o) => o.kind === 'front'), `${d.id} no front door`);
  }
});

test('houses differ: plans, styles and the variation score', () => {
  const sig = new Set(all.map((d) => d.plan.floors.map((f) => f.rooms.map((r) => `${r.kind}:${r.rect.map((v) => Math.round(v)).join(',')}`).join('|')).join('/')));
  assert.ok(sig.size >= 42, `only ${sig.size} different plans`);
  assert.ok(new Set(all.map((d) => d.arch.style)).size >= 3, 'fewer than 3 styles');
  assert.ok(new Set(all.map((d) => d.search_rooms.length)).size >= 3, 'room counts do not vary');
  for (const d of all) {
    assert.ok(d.scores.nearest.length >= 10, `${d.id} compared with ${d.scores.nearest.length}`);
    assert.ok(d.scores.max_similarity <= 0.85 || d.validation.similarity_exception, `${d.id} ${d.scores.max_similarity}`);
  }
  const a = all[0];
  assert.equal(similarity(a, a).score, 1);
  const w = similarity(a, all[1]).by_part;
  for (const k of ['silhouette', 'roof', 'openings', 'details', 'materials', 'proportions', 'colours']) assert.ok(w[k] >= 0 && w[k] <= 1, k);
});

test('the bigger the house, the more bedrooms (size drives the program)', () => {
  const beds = (d) => d.plan.floors.flatMap((f) => f.rooms).filter((r) => r.kind === 'bedroom').length;
  const small = all.filter((d) => d.arch.floor_area_m2 < 90);
  const big = all.filter((d) => d.arch.floor_area_m2 > 230);
  assert.ok(small.length && big.length);
  const avg = (l) => l.reduce((s, d) => s + beds(d), 0) / l.length;
  assert.ok(avg(big) > avg(small), `${avg(big)} vs ${avg(small)}`);
  for (const d of small) assert.ok(beds(d) <= 2, `${d.id} small house with ${beds(d)} bedrooms`);
});

test('stairs go from a room on the lower floor up to the upper hall (a straight flight fits)', () => {
  let n = 0;
  for (const d of all.filter((q) => q.plan.floors.length > 1)) {
    n++;
    const st = d.plan.stairs[0];
    assert.ok(st && ['+x', '-x', '+z', '-z'].includes(st.up), `${d.id} no way up`);
    const [f0, f1] = d.plan.floors;
    const s0 = f0.rooms.find((r) => r.id === st.rooms[0]), s1 = f1.rooms.find((r) => r.id === st.rooms[1]);
    assert.ok(s0 && s1 && s0.kind === 'stairs' && s1.kind === 'stairs', `${d.id} stairs rooms`);
    assert.deepEqual(s0.rect, s1.rect, `${d.id} the stairs are not one above the other`);
    const ax = st.up[1] === 'x' ? 0 : 1, sign = st.up[0] === '+' ? 1 : -1;
    const lo = s0.rect[ax], hi = s0.rect[ax + 2];
    const bottom = sign > 0 ? lo : hi, top = sign > 0 ? hi : lo;
    // enough run for steps of 0.19 m or less with treads of 0.24 m or more
    const risers = Math.ceil(st.rise / 0.19 - 1e-9);
    assert.equal(st.risers, risers, d.id);
    assert.ok(hi - lo - st.landing >= (risers - 1) * 0.24 - 0.01, `${d.id} stairs ${(hi - lo).toFixed(2)} m for ${risers} steps`);
    const at = (o) => (ax === 0 ? o.x : o.z);
    const endWall = ax === 0 ? 'x' : 'z';
    const d0 = f0.doors.filter((o) => o.a === s0.id || o.b === s0.id);
    const d1 = f1.doors.filter((o) => o.a === s1.id || o.b === s1.id);
    assert.ok(d0.length && d1.length, `${d.id} stairs with no door`);
    // lower floor: in at the bottom end, or from the side onto the flat landing before the first step
    for (const o of d0) {
      if (o.wall === endWall) assert.ok(Math.abs(at(o) - bottom) < 0.01, `${d.id} lower stairs door is not at the bottom`);
      else assert.ok(Math.abs(at(o) - bottom) + o.w / 2 <= st.landing + 0.01, `${d.id} side door to the stairs is not on the landing`);
    }
    // upper floor: out at the top end only
    for (const o of d1) assert.ok(o.wall === endWall && Math.abs(at(o) - top) < 0.01, `${d.id} upper stairs door is not at the top`);
  }
  assert.ok(n >= 4, `only ${n} houses with two floors`);
});

// Ring 2 is made in batches by cell (design/interiors-pass-plan.md, "Ring 2"). Houses that
// already have DNA are frozen: a later batch must not change them, but new houses are scored
// against them and join their street's neighbourhood.
test('a later batch keeps the frozen houses as they are and scores new houses against them', () => {
  const full = generateAreaFull(houses);
  const frozen = full.houses.slice(0, 30);
  const before = JSON.stringify(frozen);
  const res = generateAreaFull(houses.slice(30), { frozen, neighbourhoods: structuredClone(full.neighbourhoods) });
  assert.equal(JSON.stringify(frozen), before, 'frozen houses changed');
  assert.deepEqual(res.houses.map((d) => d.id), houses.slice(30).map((h) => h.door.id), 'only the new houses come back');
  for (const d of res.houses) assert.ok(d.validation.ok, `${d.id}: ${d.validation.errors}`);
  const ids = new Set(frozen.map((d) => d.id));
  assert.ok(res.houses.some((d) => d.scores.nearest.some((q) => ids.has(q.id))), 'new houses do not see the frozen ones');
  for (const d of frozen) assert.deepEqual(res.neighbourhoods[d.neighbourhood], full.neighbourhoods[d.neighbourhood]);
  for (const d of res.houses) assert.ok(res.neighbourhoods[d.neighbourhood], `${d.id}: no neighbourhood`);
  const styles = {};
  for (const d of [...frozen, ...res.houses]) styles[d.arch.style] = (styles[d.arch.style] ?? 0) + 1;
  for (const [st, n] of Object.entries(styles)) assert.equal(res.variety.counts[`area|style:${st}`], n, `variety must count frozen and new ${st} houses`);
});

test('a street that crosses a cell line stays one development', () => {
  // the same building and street, moved one cell south (cell-local points, door in map metres)
  const h = houses.find((q) => q.door.street);
  const moved = { door: { ...h.door, id: 'x-moved', cell: '0,1', z: h.door.z + FIX.cell_m }, building: h.building };
  const res = generateAreaFull([h, moved]);
  const [a, b] = res.houses.map((d) => res.neighbourhoods[d.neighbourhood]);
  assert.notEqual(a.id, b.id);
  for (const k of ['pattern', 'period', 'base_year', 'template', 'mix', 'maintenance']) assert.deepEqual(b[k], a[k], k);
  assert.equal(b.inherited_from, a.id);
  assert.equal(a.inherited_from, undefined);
});

// Ring 2 QA found strip rooms: a 1.7 x 6.5 m bathroom, a 3 x 10 m bedroom (the room took the
// whole depth of its band). A room longer than its kind's limit and more than twice as long as
// wide is cut in two; the far part becomes a closet, storage room, ensuite or another room.
const LONG = { bedroom: 5.6, bathroom: 3.8, half_bath: 2.8, kitchen: 6.5, laundry: 3.8, utility: 3.8, office: 5.6, dining: 5.6, living: 8.5, family: 8.5, storage: 4.5 };
test('no strip rooms: rooms keep sizes that real houses have', () => {
  const strips = [];
  for (const d of all) for (const f of d.plan.floors) for (const r of f.rooms) {
    const a = r.rect[2] - r.rect[0], b = r.rect[3] - r.rect[1];
    const L = Math.max(a, b), S = Math.min(a, b);
    if (LONG[r.kind] && L > LONG[r.kind] + 1e-6 && L / S > 2) strips.push({ kind: r.kind, what: `${d.id} ${r.name} ${a.toFixed(2)} x ${b.toFixed(2)}` });
  }
  assert.deepEqual(strips.map((q) => q.what), []);
});

// A bedroom needs a window. The planner gives bedrooms the windowed end of a long room (a short
// hall leads to it) and a windowed office trades places with a bedroom that has none. Extra
// offices and family rooms get the names of rooms that real houses have (den, study, bonus room).
test('bedrooms get windowed rooms; extra rooms get real names', () => {
  const want = (A) => (A < 62 ? 1 : A < 95 ? 2 : A < 260 ? 3 : A < 400 ? 4 : 5);
  let short = 0;
  for (const d of all) {
    let beds = 0;
    for (const f of d.plan.floors) for (const r of f.rooms) {
      const a = r.rect[2] - r.rect[0], b = r.rect[3] - r.rect[1];
      if (r.kind === 'bedroom') { beds++; assert.ok(f.windows.some((w) => w.room === r.id), `${d.id} ${r.name}: no window`); }
      assert.ok(!/^(office|family room) \d+$/.test(r.name), `${d.id}: ${r.name}`);
      assert.ok(r.name !== 'walk-in closet' || a * b < 12 || Math.min(a, b) < 2.4, `${d.id}: walk-in closet ${a.toFixed(1)} x ${b.toFixed(1)}`);
    }
    if (want(d.arch.floor_area_m2) - beds >= 2) short++;
  }
  assert.ok(short <= all.length * 0.12, `${short} of ${all.length} houses have 2 bedrooms or more fewer than their size asks`);
});

// The house has 'maintenance' (1 = kept up); textures and yards read 0 = kept up .. 1 = run down.
test('textures and yards get the run-down value, not the maintenance value', () => {
  const dir = new URL('../game/interiors/dna/', import.meta.url);
  let n = 0;
  for (const f of fs.readdirSync(dir).filter((q) => /^[0-9a-f]+\.json$/.test(q))) {
    const d = JSON.parse(fs.readFileSync(new URL(f, dir), 'utf8'));
    if (d.schema !== 'house-dna/1') continue;
    const down = Math.round((1 - d.arch.condition.maintenance) * 100) / 100;
    assert.equal(d.texture.condition, down, d.id);
    assert.equal(d.yard.upkeep, down, d.id);
    n++;
  }
  assert.ok(n >= 44);
});

// dna.mjs --revise brings saved plans up to these room rules with no change outside (the shells,
// textures and yards stay right). A second run changes nothing.
test('reviseRooms changes room kinds and names only, and only once', () => {
  const dir = new URL('../game/interiors/dna/', import.meta.url);
  const out = (d) => JSON.stringify([d.exterior, d.arch.footprint, d.arch.roof, d.texture, d.yard, d.plan.floors.map((f) => [f.doors, f.windows, f.rooms.map((r) => [r.id, r.rect])])]);
  let n = 0;
  for (const f of fs.readdirSync(dir).filter((q) => /^[0-9a-f]+\.json$/.test(q))) {
    const d = JSON.parse(fs.readFileSync(new URL(f, dir), 'utf8'));
    if (d.schema !== 'house-dna/1') continue;
    const was = out(d);
    reviseRooms(d);
    assert.equal(out(d), was, d.id);
    assert.equal(reviseRooms(d), false, d.id);
    n++;
  }
  assert.ok(n >= 44);
});

// Ring 2 has houses the planner could not fit: a 45 m2 box, an eight-sided house with a small
// front part. They get the simple cottage plan (living room, kitchen, bathroom, a bedroom if it fits).
test('small or odd footprints get the simple cottage plan', () => {
  const cell = (c) => JSON.parse(fs.readFileSync(new URL(`../docs/data/streets/${c.replace(',', '_')}.json`, import.meta.url), 'utf8'));
  const doors = [
    { id: '04c93d4be99f', x: -212.2, z: 39.1, nx: 0, nz: 1, kind: 0, street: 'Southwest Celebrity Street', cell: '-1,0', bi: 64, ring: 2 },
    { id: '15e35279e4a1', x: 146.828, z: 458.05, nx: 0.0312, nz: -0.9995, kind: 0, street: 'Southwest Rosa Road', cell: '0,1', bi: 63, ring: 2 },
  ];
  for (const door of doors) {
    const [d] = generateArea([{ door, building: cell(door.cell).b[door.bi] }]);
    assert.ok(d.validation.ok, `${d.id}: ${d.validation.errors}`);
    const kinds = d.plan.floors.flatMap((f) => f.rooms.map((r) => r.kind));
    for (const k of ['living', 'kitchen', 'bathroom']) assert.ok(kinds.includes(k), `${d.id}: no ${k}`);
    assert.match(d.validation.repairs.join(' '), /cottage plan/);
  }
});
