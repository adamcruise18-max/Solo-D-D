// Spec for the Blender export (Adam, 2026-12-06): a .glb writer that Blender's glTF importer reads.
import test from 'node:test';
import assert from 'node:assert/strict';
import { writeGlb, readGlb } from '../tools/blender/glb.mjs';

const tri = () => ({
  positions: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]),
  normals: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]),
  colors: new Float32Array([1, 0, 0, 1, 0, 1, 0, 1, 0, 0, 1, 1]),
  indices: new Uint32Array([0, 1, 2]),
});

test('glb: header, chunks and 4-byte alignment', () => {
  const buf = writeGlb({ meshes: [{ name: 'a', ...tri() }] });
  assert.equal(buf.readUInt32LE(0), 0x46546c67); // 'glTF'
  assert.equal(buf.readUInt32LE(4), 2);
  assert.equal(buf.readUInt32LE(8), buf.length);
  assert.equal(buf.length % 4, 0);
  assert.equal(buf.readUInt32LE(16), 0x4e4f534a); // JSON chunk
});

test('glb: mesh, accessors with min/max, vertex colours, material, node offset', () => {
  const { json, bin } = readGlb(writeGlb({ meshes: [{ name: 'wall', ...tri(), color: [0.5, 0.4, 0.3, 1], translation: [256, 0, -512] }] }));
  assert.equal(json.asset.version, '2.0');
  assert.equal(json.meshes.length, 1);
  const prim = json.meshes[0].primitives[0];
  assert.ok('POSITION' in prim.attributes && 'NORMAL' in prim.attributes && 'COLOR_0' in prim.attributes);
  const pos = json.accessors[prim.attributes.POSITION];
  assert.deepEqual(pos.min, [0, 0, 0]);
  assert.deepEqual(pos.max, [1, 1, 0]);
  assert.equal(json.accessors[prim.indices].count, 3);
  assert.deepEqual(json.materials[prim.material].pbrMetallicRoughness.baseColorFactor, [0.5, 0.4, 0.3, 1]);
  assert.equal(json.nodes[0].name, 'wall');
  assert.deepEqual(json.nodes[0].translation, [256, 0, -512]);
  assert.equal(json.scenes[0].nodes.length, 1);
  for (const v of json.bufferViews) assert.ok(v.byteOffset + v.byteLength <= bin.length && v.byteOffset % 4 === 0);
});

test('glb: empty or null parts are skipped', () => {
  const { json } = readGlb(writeGlb({ meshes: [null, { name: 'x', positions: new Float32Array(0), indices: new Uint32Array(0) }, { name: 'ok', ...tri() }] }));
  assert.equal(json.meshes.length, 1);
});

test('glb: three.js object tree export keeps world transforms', async () => {
  const THREE = await import('three');
  const { objectToMeshes } = await import('../tools/blender/glb.mjs');
  const g = new THREE.Group();
  const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xff0000 }));
  m.position.set(10, 0, 0);
  g.add(m);
  const meshes = objectToMeshes(g);
  assert.equal(meshes.length, 1);
  let minX = Infinity;
  for (let i = 0; i < meshes[0].positions.length; i += 3) minX = Math.min(minX, meshes[0].positions[i]);
  assert.ok(Math.abs(minX - 9.5) < 1e-6);
  assert.equal(meshes[0].color[0], 1);
});
