import test from 'node:test';
import assert from 'node:assert/strict';
import { groundChunks, isBuilt, roomShell, readPlaces, placeBoxes, toGame, RADIUS, CELL } from '../tools/whitebox/whitebox.mjs';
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
