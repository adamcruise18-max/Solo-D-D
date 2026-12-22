// Which way each library model faces, checked against the FRONT table of dnadress.mjs.
// The layouts turn every model by its FRONT entry. A model file that is turned in the library
// (by 90 or 180 degrees) would stand wrong in every house, so test/modelfront.test.js compares
// each file with the signature recorded here when FRONT was last checked by eye.
//   node tools/interiors/modelfront.mjs --write   # after a model changed and FRONT was checked
// Signature: size [x, y, z] (m), top [x, z]: where the upper half of the vertices lies from the
// middle (a share of the size; the back of a seat, a toilet tank), sides: vertices within 3 cm
// of each side (doors and handles are on the front).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FRONT } from './dnadress.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const LIBRARY = process.env.LL_ASSETS || '/mnt/project-files/blender';
export const FILE = path.join(ROOT, 'tools/interiors/fronts.json');

// Vertex positions of a .glb, with the node transforms.
export function glbPoints(file) {
  const b = fs.readFileSync(file);
  const n = b.readUInt32LE(12);
  const j = JSON.parse(b.subarray(20, 20 + n).toString('utf8'));
  const bin = b.subarray(20 + n + 8);
  const pts = [];
  const mul = (A, B) => { const C = new Array(16).fill(0); for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) for (let k = 0; k < 4; k++) C[r * 4 + c] += A[r * 4 + k] * B[k * 4 + c]; return C; };
  const local = (nd) => {
    if (nd.matrix) { const m = nd.matrix; return [m[0], m[4], m[8], m[12], m[1], m[5], m[9], m[13], m[2], m[6], m[10], m[14], m[3], m[7], m[11], m[15]]; }
    const [x, y, z, w] = nd.rotation ?? [0, 0, 0, 1], [sx, sy, sz] = nd.scale ?? [1, 1, 1], [tx, ty, tz] = nd.translation ?? [0, 0, 0];
    return [(1 - 2 * (y * y + z * z)) * sx, 2 * (x * y - z * w) * sy, 2 * (x * z + y * w) * sz, tx,
      2 * (x * y + z * w) * sx, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z - x * w) * sz, ty,
      2 * (x * z - y * w) * sx, 2 * (y * z + x * w) * sy, (1 - 2 * (x * x + y * y)) * sz, tz, 0, 0, 0, 1];
  };
  const walk = (i, M) => {
    const nd = j.nodes[i], W = mul(M, local(nd));
    if (nd.mesh != null) {
      for (const pr of j.meshes[nd.mesh].primitives) {
        const a = j.accessors[pr.attributes.POSITION], bv = j.bufferViews[a.bufferView];
        const off = (bv.byteOffset ?? 0) + (a.byteOffset ?? 0), st = bv.byteStride ?? 12;
        for (let k = 0; k < a.count; k++) {
          const p = [0, 1, 2].map((q) => bin.readFloatLE(off + k * st + q * 4));
          pts.push([0, 1, 2].map((r) => W[r * 4] * p[0] + W[r * 4 + 1] * p[1] + W[r * 4 + 2] * p[2] + W[r * 4 + 3]));
        }
      }
    }
    for (const c of nd.children ?? []) walk(c, W);
  };
  const I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  for (const r of j.scenes[j.scene ?? 0].nodes) walk(r, I);
  return pts;
}

export function signature(file) {
  const P = glbPoints(file);
  const mn = [0, 1, 2].map((k) => Math.min(...P.map((p) => p[k]))), mx = [0, 1, 2].map((k) => Math.max(...P.map((p) => p[k])));
  const size = [0, 1, 2].map((k) => mx[k] - mn[k]), mid = [0, 1, 2].map((k) => (mn[k] + mx[k]) / 2);
  const top = P.filter((p) => p[1] > mn[1] + 0.5 * size[1]);
  const share = (k) => (top.reduce((s, p) => s + p[k], 0) / top.length - mid[k]) / size[k];
  const e = 0.03;
  const r3 = (v) => Math.round(v * 1000) / 1000;
  return {
    size: size.map(r3), top: [r3(share(0)), r3(share(2))],
    sides: { '+x': P.filter((p) => p[0] > mx[0] - e).length, '-x': P.filter((p) => p[0] < mn[0] + e).length, '+z': P.filter((p) => p[2] > mx[2] - e).length, '-z': P.filter((p) => p[2] < mn[2] + e).length },
  };
}

// group/kind of each FRONT entry that is in the library
export function models() {
  return Object.keys(FRONT).map((k) => ['fixtures', 'props'].map((g) => `${g}/${k}`).find((m) => fs.existsSync(path.join(LIBRARY, `${m}.glb`))) ?? null);
}

if (process.argv[1] === fileURLToPath(import.meta.url) && process.argv.includes('--write')) {
  const out = {};
  for (const [i, k] of Object.keys(FRONT).entries()) {
    const m = models()[i];
    if (m) out[k] = { model: m, front: FRONT[k], ...signature(path.join(LIBRARY, `${m}.glb`)) };
  }
  fs.writeFileSync(FILE, `${JSON.stringify(out, null, 1)}\n`);
  console.log(`fronts.json: ${Object.keys(out).length} models`);
}
