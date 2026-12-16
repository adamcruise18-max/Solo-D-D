import test from 'node:test';
import assert from 'node:assert/strict';
import { groundChunks, isBuilt, roomShell, readPlaces, placeBoxes, planFor, toGame, RADIUS, CELL } from '../tools/whitebox/whitebox.mjs';
import { readGlb, writeGlb } from '../tools/blender/glb.mjs';
import { CATEGORIES } from '../src/data/places.js';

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
  // Every triangle: walls face away from the centre, roofs face up.
  for (const m of meshes.filter((q) => q.name.startsWith('bld_'))) {
    const P = m.positions, I = m.indices;
    let cx = 0, cz = 0;
    for (let k = 0; k < P.length; k += 3) { cx += P[k]; cz += P[k + 2]; }
    cx /= P.length / 3; cz /= P.length / 3;
    for (let k = 0; k < I.length; k += 3) {
      const a = I[k] * 3, b = I[k + 1] * 3, c = I[k + 2] * 3;
      const u = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], v = [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]];
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const mx = (P[a] + P[b] + P[c]) / 3 - cx, mz = (P[a + 2] + P[b + 2] + P[c + 2]) / 3 - cz;
      assert.ok(n[1] > 1e-9 || n[0] * mx + n[2] * mz > 0, `${m.name} triangle ${k / 3} faces in or down`);
    }
  }
  // Road: up-facing, 0.25 m above the ground mesh.
  const road = meshes.find((m) => m.name === 'road_residential');
  assert.ok(Math.abs(road.positions[1] - (hm(road.positions[0], road.positions[2]) + 0.25)) < 1e-6);
  // Base of a building is under its lowest corner.
  assert.ok(house.positions[1] < Math.min(hm(0, 0), hm(10, 8)));
});
