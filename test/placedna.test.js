// Plans for buildings that are not houses: shops, the school, portables, civic buildings
// (design/interiors-pass-plan.md, "Shops, the school and civic buildings"). The outside file
// (outside/1, white-box thread) is fixed: the plan fits it. Every place DNA file in
// game/interiors/places is checked, and a made-up shop checks the rules on a plain box.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { planPlace } from '../src/engine/placedna.js';
import { dressDna } from '../tools/interiors/dnadress.mjs';

const DIR = new URL('../game/interiors/places/', import.meta.url);
const files = fs.existsSync(DIR) ? fs.readdirSync(DIR).filter((f) => /^[0-9a-f]{12}\.json$/.test(f)).sort() : [];
const docs = files.map((f) => JSON.parse(fs.readFileSync(new URL(f, DIR), 'utf8')));

// A plain box shop, w x d m, main door in the middle of the front (z = 0), service door at the back.
function boxShop(w = 12, d = 16, stories = 1) {
  const hw = w / 2, o = Math.min(3.2, hw - 1.6); // window edges at least 0.4 m from the corners
  const front = [{ wall: 1, at: hw - o, floor: 0, w: 2.4, h: 2.6, sill: 0.3, style: 'storefront' },
    { wall: 1, at: hw + o, floor: 0, w: 2.4, h: 2.6, sill: 0.3, style: 'storefront' }];
  const up = stories > 1 ? [{ wall: 1, at: hw - 3, floor: 1, w: 1.2, h: 1.4, sill: 0.8, style: 'double_hung' },
    { wall: 1, at: hw + 3, floor: 1, w: 1.2, h: 1.4, sill: 0.8, style: 'double_hung' }] : [];
  return {
    schema: 'outside/1', id: 'b0c0ffee0001', place: { x: 0, z: 0, yaw_deg: 0, ground_y: null },
    source: { cell: '9,9' },
    exterior: {
      use: 'shop', stories, floor_h: 3.3, foundation_h: 0.15, roof: { type: 'flat', parapet_m: 0.6 },
      footprint: [[hw, -d], [hw, 0], [-hw, 0], [-hw, -d]],
      windows: [...front, ...up],
      doors: [{ wall: 1, at: hw, w: 1, h: 2.2, kind: 'glass', map: 0 }, { wall: 3, at: 2.5, w: 0.9, h: 2.1, kind: 'service' }],
    },
  };
}

// ---- helpers -----------------------------------------------------------------------------
const blocksOf = (d) => [d.exterior, ...(d.exterior.annexes || [])];
const roomsOf = (d) => d.plan.floors.flatMap((f) => f.rooms.map((r) => ({ ...r, level: f.level })));
const inPoly = (poly, x, z) => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
};
const areaOf = (p) => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2;
const overlap = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
function wallPoint(fp, i, at) {
  const a = fp[i], b = fp[(i + 1) % fp.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return [a[0] + ((b[0] - a[0]) * at) / L, a[1] + ((b[1] - a[1]) * at) / L, L];
}

// how deep the building is behind a wall point (to the next wall along the inward normal)
function depthAt(fp, i, at) {
  const [px, pz, L] = wallPoint(fp, i, at);
  const a = fp[i], b = fp[(i + 1) % fp.length];
  let nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L;
  if (!inPoly(fp, px + nx * 0.3, pz + nz * 0.3)) { nx = -nx; nz = -nz; }
  let best = Infinity;
  fp.forEach((p, k) => {
    if (k === i) return;
    const q = fp[(k + 1) % fp.length], ex = q[0] - p[0], ez = q[1] - p[1], den = nx * ez - nz * ex;
    if (Math.abs(den) < 1e-9) return;
    const s = ((p[0] - px) * ez - (p[1] - pz) * ex) / den, u = ((p[0] - px) * nz - (p[1] - pz) * nx) / den;
    if (s > 0.01 && u >= 0 && u <= 1) best = Math.min(best, s);
  });
  return best;
}
const THIN = 1.3; // a window on a part of the building thinner than this has no room behind it

function problems(d) {
  const out = [];
  const say = (s) => out.push(`${d.id}: ${s}`);
  const blocks = blocksOf(d);
  const rooms = roomsOf(d);
  const byId = new Map(rooms.map((r) => [r.id, r]));
  if (byId.size !== rooms.length) say('room ids are not unique');
  // rooms: real boxes, inside their block, no overlap on a floor
  for (const r of rooms) {
    const [x1, z1, x2, z2] = r.rect;
    if (!(x2 - x1 >= 0.9 && z2 - z1 >= 0.9)) say(`${r.id} ${r.name} is too thin`);
    const fp = blocks[r.block]?.footprint;
    if (!fp) { say(`${r.id} has no block`); continue; }
    for (const [x, z] of [[x1, z1], [x1, z2], [x2, z1], [x2, z2]]) if (!inPoly(fp, x, z)) say(`${r.id} ${r.name} has a corner out of its block`);
  }
  for (const f of d.plan.floors) {
    for (let i = 0; i < f.rooms.length; i++) for (let j = i + 1; j < f.rooms.length; j++) {
      if (overlap(f.rooms[i].rect, f.rooms[j].rect) > 0.01) say(`floor ${f.level}: ${f.rooms[i].id} overlaps ${f.rooms[j].id}`);
    }
  }
  // every outside window is one plan window, of a room on its floor, and no inner wall cuts it.
  // A wide window (2 m or more) may be two parts that meet at its middle, one in each of two rooms.
  // A window on a part thinner than THIN has no room.
  blocks.forEach((b, bi) => {
    for (let fl = 0; fl < b.stories; fl++) {
      const want = b.windows.map((w, i) => ({ w, i })).filter((q) => q.w.floor === fl && depthAt(b.footprint, q.w.wall, q.w.at) >= THIN);
      const f = d.plan.floors.find((q) => q.level === fl);
      const got = (f?.windows || []).filter((w) => w.block === bi);
      const exts = new Set(got.map((q) => q.ext));
      if (exts.size !== want.length) say(`block ${bi} floor ${fl}: ${exts.size} plan windows for ${want.length} outside windows`);
      for (const { w, i } of want) {
        const parts = got.filter((q) => q.ext === i);
        if (!parts.length) { say(`block ${bi} floor ${fl}: outside window ${i} has no plan window`); continue; }
        if (parts.length > 2) say(`window ${bi}/${i} has ${parts.length} parts`);
        if (parts.length === 2) {
          const sum = parts[0].w + parts[1].w;
          if (w.w < 2 || Math.abs(sum - w.w) > 0.05 || parts[0].room === parts[1].room) say(`window ${bi}/${i}: bad parts`);
          const tm = (p) => (p.wall === 'x' ? p.z : p.x);
          const meet = parts.map((p) => [tm(p) - p.w / 2, tm(p) + p.w / 2]).sort((p, q) => p[0] - q[0]);
          const mid = (meet[0][0] + meet[1][1]) / 2;
          if (Math.abs(meet[0][1] - meet[1][0]) > 0.05 || Math.abs(meet[0][1] - mid) > 0.2) say(`window ${bi}/${i}: parts do not meet at the middle`);
        }
        const [x, z] = wallPoint(b.footprint, w.wall, w.at);
        const W2 = parts.reduce((s, p) => s + p.w, 0);
        const cx = parts.reduce((s, p) => s + p.x * p.w, 0) / W2, cz = parts.reduce((s, p) => s + p.z * p.w, 0) / W2;
        // up to 0.6 m: a room wall a little behind the outer wall (at a step in it) is a deep reveal
        if (Math.hypot(cx - x, cz - z) > 0.6) say(`window ${bi}/${i} is ${Math.hypot(cx - x, cz - z).toFixed(2)} m from its wall`);
        for (const p of parts) {
          const r = byId.get(p.room);
          if (!r || r.level !== fl) { say(`window ${bi}/${i} is in no room of floor ${fl}`); continue; }
          const [a, c] = p.wall === 'x' ? [r.rect[1], r.rect[3]] : [r.rect[0], r.rect[2]];
          const t = p.wall === 'x' ? p.z : p.x;
          if (t - p.w / 2 < a - 0.05 || t + p.w / 2 > c + 0.05) say(`window ${bi}/${i} (${p.w} m) runs past the side of ${r.name}: an inner wall cuts it`);
        }
      }
    }
  });
  // every outside door is one plan door to the outside; one front door
  const outs = d.plan.floors[0].doors.filter((o) => o.a === 'out');
  const nDoors = blocks.reduce((s, b) => s + b.doors.length, 0);
  if (outs.length !== nDoors) say(`${outs.length} plan doors to the outside for ${nDoors} outside doors`);
  if (outs.filter((o) => o.kind === 'front').length !== 1) say('not exactly one front door');
  // every room can be reached from an outside door
  const nb = new Map(rooms.map((r) => [r.id, []]));
  for (const f of d.plan.floors) for (const o of f.doors) if (o.a !== 'out') { nb.get(o.a)?.push(o.b); nb.get(o.b)?.push(o.a); }
  for (const s of d.plan.stairs || []) { nb.get(s.rooms[0])?.push(s.rooms[1]); nb.get(s.rooms[1])?.push(s.rooms[0]); }
  const seen = new Set(outs.map((o) => o.b));
  const q = [...seen];
  while (q.length) for (const n of nb.get(q.shift()) || []) if (!seen.has(n)) { seen.add(n); q.push(n); }
  for (const r of rooms) if (!seen.has(r.id)) say(`${r.id} ${r.name} (floor ${r.level}) cannot be reached`);
  // rooms cover the block
  blocks.forEach((b, bi) => {
    for (let fl = 0; fl < b.stories; fl++) {
      const A = rooms.filter((r) => r.block === bi && r.level === fl).reduce((s, r) => s + (r.rect[2] - r.rect[0]) * (r.rect[3] - r.rect[1]), 0);
      const P = areaOf(b.footprint);
      const inset = P - 0.15 * b.footprint.reduce((s, a, i) => s + Math.hypot(...[0, 1].map((k) => b.footprint[(i + 1) % b.footprint.length][k] - a[k])), 0);
      if (A < 0.85 * inset) say(`block ${bi} floor ${fl}: rooms cover ${(A / inset).toFixed(2)} of the floor`);
    }
  });
  // names, search rooms, texture block
  const names = rooms.map((r) => r.name);
  if (new Set(names).size !== names.length) say('room names are not unique');
  if (!(d.search_rooms.length >= 3 && d.search_rooms.length <= 12)) say(`${d.search_rooms.length} search rooms`);
  for (const n of d.search_rooms) if (!names.includes(n)) say(`search room ${n} is not a room`);
  const t = d.texture;
  if (!(t && t.year >= 1900 && t.year <= 2025 && t.condition >= 0 && t.condition <= 1 && t.walls === null && t.roof === null && t.use === d.use)) say('bad texture block');
  return out;
}

function program(d) {
  const kinds = (fl) => roomsOf(d).filter((r) => fl === undefined || r.level === fl).map((r) => r.kind);
  const has = (k, fl) => kinds(fl).includes(k);
  const count = (k) => kinds().filter((x) => x === k).length;
  const out = [];
  const need = (ok, s) => { if (!ok) out.push(`${d.id} (${d.use}): ${s}`); };
  const outs = d.plan.floors[0].doors.filter((o) => o.a === 'out');
  const kindAt = (o) => roomsOf(d).find((r) => r.id === o.b)?.kind;
  if (d.use === 'shop') {
    need(kindAt(outs.find((o) => o.kind === 'front')) === 'sales', 'the front door opens into the sales floor');
    for (const k of ['sales', 'stock', 'office', 'half_bath']) need(has(k, 0), `ground floor has a ${k} room`);
    for (const o of outs.filter((q) => q.kind === 'service')) need(['stock', 'sales'].includes(kindAt(o)), 'the service door opens into the stock room or the sales floor');
    if (d.plan.floors.length > 1) {
      for (const k of ['living', 'kitchen', 'bedroom', 'bathroom']) need(has(k, 1), `the flat upstairs has a ${k}`);
      need((d.plan.stairs || []).length === 1, 'one stair');
    }
  } else if (d.use === 'portable') {
    need(kindAt(outs[0]) === 'classroom', 'the door opens into the classroom');
  } else if (d.use === 'civic') {
    need(kindAt(outs.find((o) => o.kind === 'front')) === 'lobby', 'the front door opens into the lobby');
    need(count('office') >= 2 && has('meeting') && count('restroom') >= 2 && has('hall'), 'offices, a meeting room, restrooms and a hall');
    if (d.plan.floors.length > 1) need((d.plan.stairs || []).length >= 1, 'a stair');
  } else if (d.use === 'school') {
    for (const k of ['lobby', 'classroom', 'gym', 'cafeteria', 'kitchen', 'library', 'office', 'restroom', 'hall']) need(has(k), `a ${k}`);
    need(count('classroom') >= 10, 'ten or more classrooms');
    if (d.plan.floors.length > 1) need((d.plan.stairs || []).length >= 2, 'two or more stairs');
  }
  return out;
}

// the furniture that each new room kind must get
const KEY = {
  sales: ['rack'], stock: ['rack'], classroom: ['desk', 'table'], restroom: ['toilet', 'sink'],
  gym: ['bench'], cafeteria: ['table', 'counter'], library: ['bookshelf'], lobby: ['bench'], meeting: ['table'],
  locker_room: ['locker_row', 'bench'], assembly: ['bench'],
};

// ---- tests -------------------------------------------------------------------------------
test('a box shop: the plan fits the outside, has its rooms, and is the same each time', () => {
  for (const o of [boxShop(), boxShop(9, 18, 2), boxShop(16, 13, 1)]) {
    const d = planPlace(o);
    assert.equal(JSON.stringify(planPlace(o)), JSON.stringify(d), 'same outside, same plan');
    assert.equal(d.schema, 'place-dna/1');
    assert.deepEqual(problems(d), []);
    assert.deepEqual(program(d), []);
  }
});

test('place DNA files: the plan fits the outside', { skip: !docs.length && 'no place DNA files yet' }, () => {
  assert.deepEqual(docs.flatMap(problems), []);
});

test('place DNA files: each use has its rooms', { skip: !docs.length && 'no place DNA files yet' }, () => {
  assert.deepEqual(docs.flatMap(program), []);
  const ids = docs.map((d) => d.id);
  for (const id of ['179029501841', 'd31774cd9243', 'a62f3b331fc0']) assert.ok(ids.includes(id), `${id} has a plan`);
});

test('place DNA files: the copy of the outside is the outside file', { skip: !docs.length && 'no place DNA files yet' }, () => {
  for (const d of docs) {
    const f = new URL(`../game/interiors/outside/${d.id}.json`, import.meta.url);
    if (!fs.existsSync(f)) continue; // the outside files come with the white-box PR
    const o = JSON.parse(fs.readFileSync(f, 'utf8'));
    assert.deepEqual(d.exterior, o.exterior, `${d.id}: outside changed; run node tools/interiors/placedna.mjs again`);
  }
});

test('place insides: each room kind gets its key furniture, and every door has a start', { skip: !docs.length && 'no place DNA files yet' }, () => {
  const miss = [];
  for (const d of docs) {
    const lay = dressDna(d);
    assert.equal(lay.cat, d.use);
    assert.equal(lay.entries.length, blocksOf(d).reduce((s, b) => s + b.doors.length, 0), `${d.id}: one entry per outside door`);
    for (const r of roomsOf(d)) {
      // a strip under 1.6 m (an entrance bay of a shop) is a way through, with no furniture
      if (Math.min(r.rect[2] - r.rect[0], r.rect[3] - r.rect[1]) < 1.6) continue;
      for (const k of KEY[r.kind] || []) {
        if (!lay.parts.some((p) => p.room === r.name && p.kind === k)) miss.push(`${d.id} ${r.name}: no ${k}`);
      }
    }
    // a shop has one checkout, on its sales floor
    if (d.use === 'shop' && lay.parts.filter((p) => p.kind === 'checkout' && roomsOf(d).find((r) => r.name === p.room)?.kind === 'sales').length !== 1) miss.push(`${d.id}: not one checkout on the sales floor`);
  }
  assert.deepEqual(miss, []);
});

// plan box of a part at its turn: [x1, z1, x2, z2]
function footOf(p) {
  const c = Math.abs(Math.cos(p.rot || 0)), s = Math.abs(Math.sin(p.rot || 0));
  const hw = (p.w / 2) * c + (p.d / 2) * s, hd = (p.w / 2) * s + (p.d / 2) * c;
  return [p.x - hw, p.z - hd, p.x + hw, p.z + hd];
}
const hit = (a, b, m = 0.01) => a[0] < b[2] - m && b[0] < a[2] - m && a[1] < b[3] - m && b[1] < a[3] - m;
const FLAT = ['rug', 'clothes_pile', 'magazine', 'old_phone', 'paper_scatter', 'mail_pile', 'glass_shards', 'pallet'];

test('place insides: furniture stands in its room, clear of doors, windows and other furniture; walls do not overlap', { skip: !docs.length && 'no place DNA files yet' }, () => {
  const bad = [];
  for (const d of docs) {
    const lay = dressDna(d);
    const R = roomsOf(d);
    const byName = new Map(R.map((r) => [r.name, r]));
    const F = lay.parts.filter((p) => p.group === 'fixture');
    const S = lay.parts.filter((p) => p.group === 'prop' && p.y === (p.base ?? 0) && !FLAT.includes(p.kind));
    for (const p of [...F, ...S]) {
      const r = byName.get(p.room);
      if (!r) { bad.push(`${d.id} ${p.kind} in no room`); continue; }
      const f = footOf(p), [x1, z1, x2, z2] = r.rect;
      if (!(f[0] >= x1 + 0.04 && f[2] <= x2 - 0.04 && f[1] >= z1 + 0.04 && f[3] <= z2 - 0.04)) bad.push(`${d.id} ${p.kind} out of ${r.name}`);
    }
    // fixtures do not stand in each other (one floor at a time, by room)
    const byRoom = new Map();
    for (const p of F) (byRoom.get(p.room) || byRoom.set(p.room, []).get(p.room)).push(p);
    for (const [name, list] of byRoom) list.forEach((a, k) => list.slice(k + 1).forEach((b) => {
      const stacked = Math.abs(b.y - (a.y + a.h)) < 1e-6 || Math.abs(a.y - (b.y + b.h)) < 1e-6;
      if (!stacked && hit(footOf(a), footOf(b))) bad.push(`${d.id} ${name}: ${a.kind} in ${b.kind}`);
    }));
    // door gaps: at least 0.55 m clear into each room; 2 m clear inside every outside door
    for (const fl of d.plan.floors) {
      const here = [...F, ...S].filter((q) => q.base === fl.y);
      for (const o of fl.doors) {
        const h = o.w / 2;
        const zone = o.wall === 'z' ? [o.x - h, o.z - 0.55, o.x + h, o.z + 0.55] : [o.x - 0.55, o.z - h, o.x + 0.55, o.z + h];
        for (const p of here) if (hit(footOf(p), zone)) bad.push(`${d.id} ${p.kind} blocks a door of ${o.a}/${o.b}`);
      }
      for (const e of fl.level === 0 ? lay.entries : []) {
        const [sx, sz] = [e.start.x - e.exit.x, e.start.z - e.exit.z].map((v) => Math.sign(Math.round(v * 100)));
        const x = e.exit.x, z = e.exit.z;
        const zone = sx ? [Math.min(x, x + 2 * sx), z - 0.8, Math.max(x, x + 2 * sx), z + 0.8] : [x - 0.8, Math.min(z, z + 2 * sz), x + 0.8, Math.max(z, z + 2 * sz)];
        for (const p of here) if (hit(footOf(p), zone, 0.16)) bad.push(`${d.id} ${p.kind} blocks the ${e.kind} door`);
      }
      // tall fixtures do not stand across a window
      for (const w of fl.windows) {
        const band = w.wall === 'z' ? [w.x - w.w / 2, w.z - 0.7, w.x + w.w / 2, w.z + 0.7] : [w.x - 0.7, w.z - w.w / 2, w.x + 0.7, w.z + w.w / 2];
        for (const p of F.filter((q) => q.base === fl.y && q.h > w.sill + 0.1)) if (hit(footOf(p), band)) bad.push(`${d.id} ${p.kind} in front of a window`);
      }
    }
    // no two walls overlap (two faces in one plane flicker in the game); sorted by x for speed
    const B = lay.parts.filter((p) => p.kind === 'wall').map((p) => [p.x - p.w / 2, p.x + p.w / 2, p.y, p.y + p.h, p.z - p.d / 2, p.z + p.d / 2]).sort((a, b) => a[0] - b[0]);
    for (let a = 0; a < B.length; a++) {
      for (let b = a + 1; b < B.length && B[b][0] < B[a][1] - 0.002; b++) {
        if ([0, 2, 4].every((k) => Math.min(B[a][k + 1], B[b][k + 1]) - Math.max(B[a][k], B[b][k]) > 0.002)) bad.push(`${d.id}: two walls overlap`);
      }
    }
  }
  assert.deepEqual([...new Set(bad)], []);
});

// QA renders (2026-12-22): the tables and benches of big rooms stood in the first rows only (the
// far half of each room was empty), and a 1,200 m2 cafeteria or library had the furniture of a
// small one.
const ROWS = { classroom: ['table'], cafeteria: ['table'], library: ['table', 'bookshelf'], assembly: ['bench'] };
const FULL = { cafeteria: ['table', 30], library: ['bookshelf', 30], assembly: ['bench', 10] }; // a piece per m2

test('place insides: rows of tables and benches fill big rooms, not one end', { skip: !docs.length && 'no place DNA files yet' }, () => {
  const bad = [];
  for (const d of docs) {
    const lay = dressDna(d);
    for (const r of roomsOf(d)) {
      const [x1, z1, x2, z2] = r.rect;
      const area = (x2 - x1) * (z2 - z1);
      const kind = ROWS[r.kind];
      const ps = kind ? lay.parts.filter((p) => p.room === r.name && kind.includes(p.kind)) : [];
      if (area >= 40 && ps.length >= 4) { // no empty quarter
        const mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;
        for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
          const n = ps.filter((p) => (p.x - mx) * sx >= 0 && (p.z - mz) * sz >= 0).length;
          if (!n) bad.push(`${d.id} ${r.name}: none of ${ps.length} in its ${sx < 0 ? '-x' : '+x'} ${sz < 0 ? '-z' : '+z'} quarter (${kind})`);
        }
      }
      const full = FULL[r.kind];
      if (full && area >= 200) {
        const n = lay.parts.filter((p) => p.room === r.name && p.kind === full[0]).length;
        if (n < area / full[1]) bad.push(`${d.id} ${r.name}: ${n} x ${full[0]} for ${Math.round(area)} m2`);
      }
    }
  }
  assert.deepEqual(bad, []);
});
