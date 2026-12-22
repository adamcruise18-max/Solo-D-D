import test from 'node:test';
import assert from 'node:assert/strict';
import { groundChunks, isBuilt, roomShell, readPlaces, placeBoxes, planFor, toGame, RADIUS, CELL } from '../tools/whitebox/whitebox.mjs';
import { readGlb, writeGlb } from '../tools/blender/glb.mjs';
import { CATEGORIES } from '../src/data/places.js';

// Point in a chunk building footprint (outer ring p, holes ph, other parts px).
function inRing(r, x, z) {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, zi] = r[i], [xj, zj] = r[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
}
const inPart = (q, x, z) => inRing(q.p, x, z) && !(q.ph ?? []).some((h) => inRing(h, x, z));
const inBuilding = (b, x, z) => [b, ...(b.px ?? [])].some((q) => inPart(q, x, z));
// Every building triangle is a wall (upright, a point just in front of it is outside every
// footprint and a point just behind it is inside one) or a roof (flat, facing up).
function checkFacing(meshes, buildings) {
  for (const m of meshes.filter((q) => q.name.startsWith('bld_'))) {
    const P = m.positions, I = m.indices;
    for (let k = 0; k < I.length; k += 3) {
      const a = I[k] * 3, b = I[k + 1] * 3, c = I[k + 2] * 3;
      const u = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], v = [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]];
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const L = Math.hypot(...n), mx = (P[a] + P[b] + P[c]) / 3, mz = (P[a + 2] + P[b + 2] + P[c + 2]) / 3;
      if (Math.abs(n[1]) < 1e-9 * L) {
        const h = Math.hypot(n[0], n[2]), ox = (0.05 * n[0]) / h, oz = (0.05 * n[2]) / h;
        assert.ok(!buildings.some((q) => inBuilding(q, mx + ox, mz + oz)), `${m.name} wall ${k / 3} faces in`);
        assert.ok(buildings.some((q) => inBuilding(q, mx - ox, mz - oz)), `${m.name} wall ${k / 3} has no building behind it`);
      } else {
        assert.ok(n[1] > 0 && Math.hypot(n[0], n[2]) < 1e-9 * L, `${m.name} triangle ${k / 3} is not a flat roof facing up`);
      }
    }
  }
}
// The lowest vertex at every wall corner is under the ground mesh there.
function checkBase(meshes, hm) {
  const low = new Map();
  for (const m of meshes.filter((q) => q.name.startsWith('bld_'))) {
    for (let k = 0; k < m.positions.length; k += 3) {
      const key = `${m.positions[k]},${m.positions[k + 2]}`;
      low.set(key, Math.min(low.get(key) ?? Infinity, m.positions[k + 1]));
    }
  }
  for (const [key, y] of low) {
    const [x, z] = key.split(',').map(Number);
    assert.ok(y < hm(x, z), `base at ${key} is above the ground`);
  }
}

test('white-box ground leaves out the built 6 km cells and fills the 15-mile circle', () => {
  const chunks = groundChunks();
  let cells = 0;
  for (const c of chunks.values()) cells += c.cells;
  const circle = Math.PI * (RADIUS / CELL) ** 2;
  assert.ok(cells > circle - 576 && cells < circle * 1.05, `cells ${cells}`);
  assert.equal(isBuilt(0, 0), true);
  assert.equal(isBuilt(12, 0), false);
});

test('every place type has a grey room shell with a door gap at the front', () => {
  for (const type of Object.keys(CATEGORIES)) {
    const r = roomShell(type);
    assert.ok(r.meshes.find((m) => m.name === 'walls'), type);
    const glb = readGlb(writeGlb({ meshes: r.meshes }));
    assert.equal(glb.json.asset.version, '2.0');
    // No wall box covers the door point (x 0, just inside z 0).
    const walls = r.meshes.find((m) => m.name === 'walls').positions;
    let blocked = false;
    for (let i = 0; i < walls.length; i += 72) {
      const xs = [], zs = [];
      for (let k = i; k < i + 72; k += 3) { xs.push(walls[k]); zs.push(walls[k + 2]); }
      if (Math.min(...xs) < 0 && Math.max(...xs) > 0 && Math.min(...zs) <= 0 && Math.max(...zs) >= 0) blocked = true;
    }
    assert.equal(blocked, false, `${type} door is blocked`);
  }
});

test('places outside the built square become boxes; places inside it do not', () => {
  const home = toGame(45.4826, -122.8738);
  assert.ok(Math.abs(home.x) < 1e-6 && Math.abs(home.z) < 1e-6);
  const csv = 'osm_tag,name,brand,lat,lon,osm_url\n' +
    'shop=supermarket,Near,,45.4826,-122.8738,x\n' +
    'amenity=fuel,"Far, Gas",,45.60,-122.80,x\n' +
    'amenity=bank,Skip,,45.60,-122.80,x\n';
  const places = readPlaces(csv);
  assert.equal(places.length, 2);
  assert.equal(places[1].name, 'Far, Gas');
  const boxes = placeBoxes(places);
  assert.equal(boxes.length, 1);
  assert.equal(boxes[0].type, 'gas');
  assert.ok(boxes[0].z < 0, 'north is -z');
});

test('white-box terrain: 16-bit PNG reader, bilinear height, boxes stand on the ground', async () => {
  const zlib = await import('node:zlib');
  const { readPng16Gray, makeHeight } = await import('../tools/whitebox/terrain.mjs');
  // 3 x 2 image; rows use filters 1 (sub) and 2 (up) to test the unfilter.
  const vals = [[0, 1000, 65535], [300, 2000, 40000]];
  const be = (v) => [v >> 8, v & 255];
  const r0 = vals[0].flatMap(be), r1 = vals[1].flatMap(be);
  const sub = r0.map((b, i) => (b - (i >= 2 ? r0[i - 2] : 0)) & 255), up = r1.map((b, i) => (b - r0[i]) & 255);
  const chunk = (type, data) => { const b = Buffer.alloc(12 + data.length); b.writeUInt32BE(data.length, 0); b.write(type, 4, 'ascii'); data.copy(b, 8); return b; };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(3, 0); ihdr.writeUInt32BE(2, 4); ihdr[8] = 16;
  const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(Buffer.from([1, ...sub, 2, ...up]))), chunk('IEND', Buffer.alloc(0))]);
  const img = readPng16Gray(png);
  assert.deepEqual([...img.data], vals.flat());
  const meta = { x_range_m: [0, 20], z_range_m: [0, 10], spacing_m: 10, height_m: { min: 0, max: 65.535 } };
  const hf = makeHeight(img, meta, 0.5);
  assert.ok(Math.abs(hf(10, 0) - 0.5) < 1e-9); // 1000 * 0.001 - 0.5
  assert.ok(Math.abs(hf(5, 5) - (0 + 1 + 0.3 + 2) / 4 + 0.5) < 1e-9);
  const sloped = (x) => x / 100;
  const [b] = placeBoxes([{ type: 'gas', name: 'G', x: 5000, z: 0 }], sloped);
  const half = (planFor('gas').size.w + 0.4) / 2;
  assert.ok(Math.abs(b.y - (5000 - half) / 100) < 1e-9, 'box base is the lowest ground under it');
});

test('white-box streets: buildings face out and up, sit on the ground mesh, roads skip the built square', async () => {
  const { meshHeight, buildingMeshes, roadMeshes, toMeshes, tint, GAME } = await import('../tools/whitebox/streets.mjs');
  const hf = (x, z) => x / 100 + (z * z) / 1e5;
  const hm = meshHeight(hf, 64);
  // On grid points the mesh height is the true height; inside, it is on the triangle plane.
  assert.ok(Math.abs(hm(128, 64) - hf(128, 64)) < 1e-9);
  const data = {
    buildings: [
      { t: 'house', p: [[0, 0], [10, 0], [10, 8], [0, 8]], h: 5 }, // shoelace positive: gets reversed
      { t: 'store', u: 'gas', p: [[100, 0], [100, 10], [110, 10], [110, 0]] },
      { t: 'house', p: [[-5000, 0], [-4990, 0], [-4990, 8]] },
    ],
    roads: [{ c: 'residential', w: 7, p: [[0, 50], [100, 50]] }, { c: 'sidewalk', w: 2, p: [[0, 60], [100, 60]] }],
  };
  const skip = (x) => x < -1000;
  const meshes = toMeshes(roadMeshes(data, hm, skip, buildingMeshes(data, hm, skip)));
  assert.deepEqual(meshes.map((m) => m.name).sort(), ['bld_house', 'bld_store_gas', 'road_residential']);
  assert.deepEqual(meshes.find((m) => m.name === 'bld_store_gas').color.slice(0, 3), GAME);
  assert.deepEqual(tint('school').length, 4);
  const house = meshes.find((m) => m.name === 'bld_house');
  assert.equal(house.positions.length / 3, 8, 'one house (the skipped one is left out)');
  checkFacing(meshes, data.buildings);
  // Road: up-facing, 0.25 m above the ground mesh.
  const road = meshes.find((m) => m.name === 'road_residential');
  assert.ok(Math.abs(road.positions[1] - (hm(road.positions[0], road.positions[2]) + 0.25)) < 1e-6);
  checkBase(meshes, hm);
});

test('white-box streets: courtyards stay open, every part of a building is built', async () => {
  const { buildingMeshes, toMeshes } = await import('../tools/whitebox/streets.mjs');
  const hm = (x, z) => x / 50 - z / 80;
  const data = {
    buildings: [
      { t: 'apartments', p: [[0, 0], [40, 0], [40, 40], [0, 40]], ph: [[[10, 10], [10, 30], [30, 30], [30, 10]]], h: 9 },
      { t: 'school', p: [[100, 0], [100, 20], [120, 20], [120, 0]], px: [{ p: [[130, 0], [140, 0], [140, 10], [130, 10]], ph: [[[133, 3], [137, 3], [137, 7], [133, 7]]] }], h: 7 },
    ],
    roads: [],
  };
  const meshes = toMeshes(buildingMeshes(data, hm));
  checkFacing(meshes, data.buildings);
  checkBase(meshes, hm);
  const apt = meshes.find((m) => m.name === 'bld_apartments'), school = meshes.find((m) => m.name === 'bld_school');
  assert.equal(apt.positions.length / 3, 16, 'outer ring and courtyard ring, base and top');
  assert.equal(school.positions.length / 3, 24, 'two parts and one hole');
  // Roof area = footprint area minus holes (all parts).
  const roofArea = (m) => {
    let s = 0; const P = m.positions, I = m.indices;
    for (let k = 0; k < I.length; k += 3) {
      const a = I[k] * 3, b = I[k + 1] * 3, c = I[k + 2] * 3;
      if (P[a + 1] !== P[b + 1] || P[a + 1] !== P[c + 1]) continue;
      s += Math.abs((P[b] - P[a]) * (P[c + 2] - P[a + 2]) - (P[c] - P[a]) * (P[b + 2] - P[a + 2])) / 2;
    }
    return s;
  };
  assert.ok(Math.abs(roofArea(apt) - (1600 - 400)) < 1e-6);
  assert.ok(Math.abs(roofArea(school) - (400 + 100 - 16)) < 1e-6);
  // One base and one top for all parts of a building.
  const ys = new Set(school.positions.filter((_, k) => k % 3 === 1));
  assert.equal(ys.size, 2);
});

test('white-box manifest totals count place boxes in chunks with no street file', async () => {
  const { totalsOf } = await import('../tools/whitebox/whitebox.mjs');
  const outer = [{ cells: 2, buildings: 10 }, { cells: 3, places: 4 }, { cells: 1, places: 0 }];
  assert.deepEqual(totalsOf(outer, [1, 2], 10), { chunks: 3, cells: 6, places: 4, buildings: 10, rooms: 2 });
});
