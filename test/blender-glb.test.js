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

test('glb: zero-length normals (flat triangles) become unit length', () => {
  const t = tri(); t.normals = new Float32Array([0, 0, 0, 0, 0, 2, 0, 0, 1]);
  const { json, bin } = readGlb(writeGlb({ meshes: [{ name: 'n', ...t }] }));
  const v = json.bufferViews[json.accessors[json.meshes[0].primitives[0].attributes.NORMAL].bufferView];
  const n = new Float32Array(bin.buffer.slice(bin.byteOffset + v.byteOffset, bin.byteOffset + v.byteOffset + v.byteLength));
  for (let i = 0; i < n.length; i += 3) assert.ok(Math.abs(Math.hypot(n[i], n[i + 1], n[i + 2]) - 1) < 1e-6);
});

test('export: home cell and a few items write valid files', async () => {
  const fs = await import('node:fs'); const os = await import('node:os'); const path = await import('node:path');
  const { execFileSync } = await import('node:child_process');
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'bx-'));
  execFileSync(process.execPath, ['tools/blender/export.mjs', '--out', out, '--cells', '1']);
  const man = JSON.parse(fs.readFileSync(path.join(out, 'manifest.json'), 'utf8'));
  assert.equal(man.streets.length, 1);
  assert.equal(man.streets[0].cell, '0,0');
  for (const k of ['items', 'props', 'fixtures']) assert.ok(man[k].length > 0 && man[k].every((e) => !e.error), k);
  const { json } = readGlb(fs.readFileSync(path.join(out, man.streets[0].file)));
  assert.ok(json.meshes.length >= 4);
  fs.rmSync(out, { recursive: true, force: true });
});

test('glb: shared corners are merged (weld) without changing the triangles', () => {
  const q = { name: 'q', positions: new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 0, 0, 1, 1, 0, 0, 1, 0]), indices: new Uint32Array([0, 1, 2, 3, 4, 5]) };
  const { json } = readGlb(writeGlb({ meshes: [q] }));
  const prim = json.meshes[0].primitives[0];
  assert.equal(json.accessors[prim.attributes.POSITION].count, 4);
  assert.equal(json.accessors[prim.indices].count, 6);
});

test('glb: a colour texture is embedded as PNG with its repeat', () => {
  const png = Buffer.from('89504e470d0a1a0a0000000d4948445200000001000000010806000000', 'hex');
  const { json, bin } = readGlb(writeGlb({ meshes: [{ name: 't', ...tri(), uvs: new Float32Array([0, 0, 1, 0, 0, 1]), map: { png, repeat: [2, 3], wrap: true } }] }));
  const mat = json.materials[0].pbrMetallicRoughness;
  assert.equal(mat.baseColorTexture.index, 0);
  assert.deepEqual(mat.baseColorTexture.extensions.KHR_texture_transform.scale, [2, 3]);
  assert.ok(json.extensionsUsed.includes('KHR_texture_transform'));
  assert.equal(json.images[0].mimeType, 'image/png');
  const v = json.bufferViews[json.images[0].bufferView];
  assert.equal(bin.subarray(v.byteOffset, v.byteOffset + 4).toString('hex'), '89504e47');
  assert.equal(json.samplers[json.textures[0].sampler].wrapS, 10497);
});
