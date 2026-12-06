// Writes the game's code-made 3D as .glb files for Blender / UPBGE (Adam, 2026-12-06). See README.md.
//   node tools/blender/export.mjs [--out DIR] [--cells all|N] [--quality low|fine] [--season winter|summer]
import fs from 'node:fs';
import path from 'node:path';
import { writeGlb, objectToMeshes } from './glb.mjs';
import { buildCell } from '../../src/render/streets/geometry.js';
import * as P from '../../src/ui/props3d.js';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const OUT = opt('--out', '/mnt/project-files/blender');
const fine = opt('--quality', 'fine') !== 'low';
const season = opt('--season', 'winter');
const cellsArg = opt('--cells', 'all');
const S = 256;
const manifest = { made: new Date().toISOString(), units: 'metres', up: 'glTF +Y (Blender import turns it to +Z)', quality: fine ? 'fine' : 'low', season, streets: [], items: [], props: [], fixtures: [] };
const tris = (meshes) => meshes.reduce((n, m) => n + (m?.indices?.length ? m.indices.length / 3 : (m?.positions?.length || 0) / 9), 0);
const save = (dir, file, meshes, list, extra = {}) => {
  fs.mkdirSync(path.join(OUT, dir), { recursive: true });
  const buf = writeGlb({ meshes, name: file });
  fs.writeFileSync(path.join(OUT, dir, file + '.glb'), buf);
  list.push({ file: `${dir}/${file}.glb`, tris: Math.round(tris(meshes)), bytes: buf.length, ...extra });
};

// ---- streets: one file per 256 m cell, placed at its real offset ----
P.setAssetDetail(fine ? 'high' : 'low');
const SRC = 'docs/data/streets';
let keys = JSON.parse(fs.readFileSync(path.join(SRC, 'index.json'), 'utf8')).cells;
if (cellsArg !== 'all') keys = [...keys].sort((a, b) => { const d = (k) => k.split(',').reduce((s, v) => s + Math.abs(+v), 0); return d(a) - d(b); }).slice(0, +cellsArg);
const PART_COL = { ground: [1, 1, 1, 1], wallsHouse: [1, 1, 1, 1], wallsShop: [1, 1, 1, 1], wallsPlain: [1, 1, 1, 1], roofs: [1, 1, 1, 1], props: [1, 1, 1, 1] };
const doorsAll = [];
// glTF COLOR_0 is linear; the street arrays carry sRGB (for Babylon). Also the game draws ground
// two-sided, so some flat polygons face down: turn those up so Blender lights them.
const lin = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
function forBlender(part, name) {
  // No normals: street parts are flat-shaded and some are drawn from both sides in the game;
  // Blender then makes flat normals itself and lights back faces correctly.
  const p = { ...part, colors: part.colors && part.colors.map((v, i) => (i % 4 === 3 ? v : lin(v))) };
  if (name === 'ground') {
    const idx = new Uint32Array(p.indices); const n = new Float32Array(p.normals);
    for (let t = 0; t < idx.length; t += 3) {
      if (n[idx[t] * 3 + 1] >= 0) continue;
      const a = idx[t + 1]; idx[t + 1] = idx[t + 2]; idx[t + 2] = a;
      for (let k = 0; k < 3; k++) { const v = idx[t + k] * 3; n[v] = -n[v]; n[v + 1] = -n[v + 1]; n[v + 2] = -n[v + 2]; }
    }
    p.indices = idx;
    // The game paints ground layers in order on one plane (areas, then roads, crosswalks) and
    // hides the overlap with a depth offset. Blender has no such offset: overlapping flat faces
    // shade black. Lift each triangle a little by paint order (at most 3 cm per cell).
    const pos = new Float32Array(p.positions); const nt = idx.length / 3; const step = Math.min(1e-4, 0.03 / nt);
    for (let t = 0; t < nt; t++) for (let k = 0; k < 3; k++) pos[idx[t * 3 + k] * 3 + 1] += t * step;
    p.positions = pos;
  }
  delete p.normals;
  return p;
}
for (const k of keys) {
  const [cx, cz] = k.split(',').map(Number);
  const data = JSON.parse(fs.readFileSync(path.join(SRC, `${cx}_${cz}.json`), 'utf8'));
  const cell = buildCell(data, { fine, look: { season } });
  const meshes = Object.keys(PART_COL).map((p) => cell[p] && { name: `${p}_${cx}_${cz}`, ...forBlender(cell[p], p), color: PART_COL[p], translation: [cx * S, 0, cz * S] });
  save('streets', `cell_${cx}_${cz}`, meshes, manifest.streets, { cell: k, offset: [cx * S, 0, cz * S], doors: cell.doors.length });
  for (const d of cell.doors) doorsAll.push({ ...d, x: d.x + cx * S, z: d.z + cz * S, cell: k });
}
fs.copyFileSync(path.join(SRC, 'LICENSE.md'), path.join(OUT, 'streets', 'LICENSE.md'));
fs.writeFileSync(path.join(OUT, 'streets', 'doors.json'), JSON.stringify(doorsAll));
console.log(`streets: ${manifest.streets.length} cells, ${doorsAll.length} doors`);

// ---- items, props, fixtures ----
const one = (dir, id, build, list) => {
  try { const o = build(); if (o) save(dir, id, objectToMeshes(o), list, { id }); }
  catch (e) { list.push({ id, error: String(e.message || e) }); }
};
for (const id of P.ITEM_MODEL_IDS) one('items', id, () => P.makeItemModel(id, 1), manifest.items);
for (const k of P.PROP_KINDS) one('props', k, () => P.makeProp(k, 1), manifest.props);
for (const t of P.FIXTURE_TYPES) one('fixtures', t, () => P.makeFixture(t, 1.2, 0.6, 1.8, 1), manifest.fixtures);
for (const k of ['items', 'props', 'fixtures']) console.log(`${k}: ${manifest[k].filter((e) => !e.error).length} ok, ${manifest[k].filter((e) => e.error).length} failed`);
fs.copyFileSync('tools/blender/README.md', path.join(OUT, 'README.md'));
fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 1));
