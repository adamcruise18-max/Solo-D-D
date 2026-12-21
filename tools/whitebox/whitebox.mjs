// White-box (grey blockout) of the parts of the game that are not built. Spec: tools/whitebox/README.md
// node tools/whitebox/whitebox.mjs [--out DIR]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeGlb } from '../blender/glb.mjs';
import { buildInterior } from '../../src/engine/interior.js';
import { CATEGORIES } from '../../src/data/places.js';
import { loadHeight } from './terrain.mjs';
import zlib from 'node:zlib';
import { meshHeight, buildingMeshes, roadMeshes, toMeshes } from './streets.mjs';

export const CELL = 256;
export const CHUNK_CELLS = 8; // 2048 m chunks
export const RADIUS = 24140; // 15 miles in metres
export const BUILT = { min: -12, max: 11 }; // the 576 built street cells
export const STEP = 64; // ground vertex spacing (m)
export const ZERO_M = 59.965774583790726; // home ground height, game/world/spawn.json
const FLAT = () => 0;
const LAT0 = 45.4826, LON0 = -122.8738;
const P = (LAT0 * Math.PI) / 180;
const MLAT = 111132.92 - 559.82 * Math.cos(2 * P) + 1.175 * Math.cos(4 * P);
const MLON = 111412.84 * Math.cos(P) - 93.5 * Math.cos(3 * P);

// Grey tones (linear RGB, glTF rule).
export const GREY = { light: [0.55, 0.55, 0.55, 1], dark: [0.42, 0.42, 0.42, 1], edge: [0.2, 0.2, 0.2, 1], wall: [0.7, 0.7, 0.7, 1], floor: [0.35, 0.35, 0.35, 1], ceil: [0.8, 0.8, 0.8, 1], fixture: [0.5, 0.5, 0.52, 1], poi: [0.75, 0.75, 0.75, 1] };

/** Game metres (x east, z south) from latitude and longitude. Same frame as tools/streets/process.py. */
export function toGame(lat, lon) {
  return { x: (lon - LON0) * MLON, z: -(lat - LAT0) * MLAT };
}

/** OpenStreetMap tag -> game place type (src/data/places.js). */
export const TAG_TYPE = {
  'shop=convenience': 'convenience', 'amenity=fuel': 'gas', 'amenity=clinic': 'clinic',
  'shop=supermarket': 'supermarket', 'amenity=pharmacy': 'pharmacy', 'amenity=fire_station': 'fire',
  'shop=hardware': 'hardware', 'shop=doityourself': 'hardware', 'shop=outdoor': 'outdoor', 'amenity=hospital': 'hospital',
};

/** True if the cell is one of the built 6 km cells. */
export function isBuilt(cx, cz) {
  return cx >= BUILT.min && cx <= BUILT.max && cz >= BUILT.min && cz <= BUILT.max;
}

/** True if the point is inside the built 6 km square. */
export function inBuiltSquare(x, z) {
  return isBuilt(Math.floor(x / CELL), Math.floor(z / CELL));
}

// A mesh accumulator: add boxes and quads, get a glb mesh entry.
function acc(name, color) {
  const p = [], n = [], idx = [];
  const quad = (a, b, c, d, nx, ny, nz) => {
    const o = p.length / 3;
    p.push(...a, ...b, ...c, ...d);
    for (let i = 0; i < 4; i++) n.push(nx, ny, nz);
    idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  };
  return {
    quad,
    // Axis box: centre x,z, bottom y0, size w (x), h (y), d (z).
    box(x, y0, z, w, h, d) {
      const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2, y1 = y0 + h;
      quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], 0, 1, 0); // top
      quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], 0, -1, 0); // bottom
      quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], 0, 0, 1); // south
      quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], 0, 0, -1); // north
      quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], 1, 0, 0); // east
      quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], -1, 0, 0); // west
    },
    // Ground square on the height function hf(x, z), one vertex every `step` metres (top faces up).
    ground(x0, z0, size, step, hf) {
      const m = Math.round(size / step), o = p.length / 3, e = step / 2;
      for (let j = 0; j <= m; j++) {
        for (let i = 0; i <= m; i++) {
          const x = x0 + i * step, z = z0 + j * step;
          p.push(x, hf(x, z), z);
          const nx = -(hf(x + e, z) - hf(x - e, z)) / (2 * e), nz = -(hf(x, z + e) - hf(x, z - e)) / (2 * e), l = Math.hypot(nx, 1, nz);
          n.push(nx / l, 1 / l, nz / l);
        }
      }
      const v = (i, j) => o + j * (m + 1) + i;
      for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) idx.push(v(i, j + 1), v(i + 1, j + 1), v(i + 1, j), v(i, j + 1), v(i + 1, j), v(i, j));
    },
    get empty() { return idx.length === 0; },
    mesh() {
      return { name, color, positions: new Float32Array(p), normals: new Float32Array(n), indices: new Uint32Array(idx) };
    },
  };
}

/** Room plan of a place type (fixed seed), the same plan the game uses for the inside. */
export function planFor(type) {
  return buildInterior(type, `whitebox:${type}`, CATEGORIES[type]?.zones ?? 4);
}

/** Grey room shell meshes of one place type: floor, walls (door gap at x = 0, z = 0), ceiling, fixtures. */
export function roomShell(type) {
  const plan = planFor(type);
  const { w: W, d: D, h: H } = plan.size;
  const floor = acc('floor', GREY.floor), walls = acc('walls', GREY.wall), ceil = acc('ceiling', GREY.ceil), fix = acc('fixtures', GREY.fixture);
  floor.box(0, -0.1, -D / 2, W + 0.2, 0.1, D + 0.2);
  ceil.box(0, H, -D / 2, W + 0.2, 0.1, D + 0.2);
  for (const b of plan.walls) walls.box(b.x, 0, b.z, b.w, H, b.d);
  for (const f of plan.fixtures) {
    if (f.tipped) fix.box(f.x, 0, f.z, f.h, f.w, f.d); // fallen shelf lies on its side
    else fix.box(f.x, 0, f.z, f.w, f.h ?? 1, f.d);
  }
  return { size: plan.size, meshes: [floor, walls, ceil, fix].filter((a) => !a.empty).map((a) => a.mesh()) };
}

/** Read the place list CSV (osm_tag,name,brand,lat,lon,osm_url). Quoted fields allowed. */
export function readPlaces(text) {
  const rows = [];
  for (const line of text.split(/\r?\n/).slice(1)) {
    if (!line.trim()) continue;
    const f = [];
    let cur = '', q = false;
    for (const ch of line) {
      if (ch === '"') q = !q;
      else if (ch === ',' && !q) { f.push(cur); cur = ''; } else cur += ch;
    }
    f.push(cur);
    const [tag, name, brand, lat, lon] = f;
    const type = TAG_TYPE[tag];
    if (!type) continue;
    rows.push({ type, name: name || brand || type, ...toGame(+lat, +lon) });
  }
  return rows;
}

/** One grey box per place outside the built square and inside the 15-mile circle, standing on the
 *  lowest ground under it (hf = height function). Front door faces south (+z). */
export function placeBoxes(places, hf = FLAT) {
  const sizes = {};
  const out = [];
  for (const pl of places) {
    if (inBuiltSquare(pl.x, pl.z) || Math.hypot(pl.x, pl.z) > RADIUS) continue;
    const s = (sizes[pl.type] ??= planFor(pl.type).size);
    const a = acc(`poi_${pl.type}_${pl.name}`.replace(/[^\w\- ']/g, '').slice(0, 60), GREY.poi);
    const w = s.w + 0.4, d = s.d + 0.4;
    const hs = [[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]].map(([u, v]) => hf(pl.x + (u * w) / 2, pl.z + (v * d) / 2));
    const lo = Math.min(...hs), hi = Math.max(...hs);
    a.box(0, 0, 0, w, s.h + 0.6 + (hi - lo), d);
    out.push({ ...pl, y: lo, mesh: { ...a.mesh(), translation: [pl.x, lo, pl.z] } });
  }
  return out;
}

/** Ground meshes of the white-box cells on the height function hf, grouped by 2048 m chunk.
 *  Map key "X,Z" -> { light, dark, edge }. */
export function groundChunks(hf = FLAT, step = STEP) {
  const chunks = new Map();
  const n = Math.ceil(RADIUS / CELL);
  for (let cz = -n; cz < n; cz++) {
    for (let cx = -n; cx < n; cx++) {
      if (isBuilt(cx, cz)) continue;
      // Keep a cell if any part is inside the circle; edge = it also reaches outside.
      const x0 = cx * CELL, z0 = cz * CELL;
      const nx = Math.max(x0, Math.min(0, x0 + CELL)), nz = Math.max(z0, Math.min(0, z0 + CELL));
      if (Math.hypot(nx, nz) > RADIUS) continue;
      const far = Math.max(Math.hypot(x0, z0), Math.hypot(x0 + CELL, z0), Math.hypot(x0, z0 + CELL), Math.hypot(x0 + CELL, z0 + CELL));
      const key = `${Math.floor(cx / CHUNK_CELLS)},${Math.floor(cz / CHUNK_CELLS)}`;
      if (!chunks.has(key)) chunks.set(key, { light: acc('ground_light', GREY.light), dark: acc('ground_dark', GREY.dark), edge: acc('ground_edge', GREY.edge), cells: 0 });
      const c = chunks.get(key);
      c.cells++;
      (far > RADIUS ? c.edge : (cx + cz) & 1 ? c.dark : c.light).ground(x0, z0, CELL, step, hf);
    }
  }
  return chunks;
}

/** Write every white-box file. Returns the manifest. */
/** streetsDir: labelled map data (map-data/streets-15mi) or null; then place boxes are used. */
/** Manifest totals. Place boxes count only in chunks with no street file (`places` in the entry). */
export function totalsOf(outer, rooms, buildings) {
  const sum = (k) => outer.reduce((s, o) => s + (o[k] ?? 0), 0);
  return { chunks: outer.length, cells: sum('cells'), places: sum('places'), buildings, rooms: rooms.length };
}

export function exportAll(out, placesCsv, hf = FLAT, streetsDir = null) {
  fs.mkdirSync(path.join(out, 'outer'), { recursive: true });
  fs.mkdirSync(path.join(out, 'rooms'), { recursive: true });
  const manifest = { made: 'tools/whitebox/whitebox.mjs', spec: 'tools/whitebox/README.md', frame: 'metres, Y-up, x east, z south, home 0,0; y = ground height minus zero_m', zero_m: hf === FLAT ? null : ZERO_M, ground: hf === FLAT ? 'flat' : `USGS 3DEP 10 m DEM, one vertex every ${STEP} m`, licence: 'Place positions: ODbL, © OpenStreetMap contributors', rooms: [], outer: [] };
  for (const type of Object.keys(CATEGORIES)) {
    const r = roomShell(type);
    const file = `rooms/${type}.glb`;
    fs.writeFileSync(path.join(out, file), writeGlb({ name: `room_${type}`, meshes: r.meshes }));
    manifest.rooms.push({ file, type, size: r.size });
  }
  const chunks = groundChunks(hf);
  const boxes = placesCsv ? placeBoxes(readPlaces(placesCsv), hf) : [];
  for (const b of boxes) {
    const key = `${Math.floor(b.x / (CELL * CHUNK_CELLS))},${Math.floor(b.z / (CELL * CHUNK_CELLS))}`;
    const c = chunks.get(key);
    if (c) (c.places ??= []).push(b);
  }
  const hm = meshHeight(hf, STEP);
  let nB = 0, nR = 0;
  for (const [key, c] of chunks) {
    const [X, Z] = key.split(',').map(Number);
    const file = `outer/chunk_${X}_${Z}.glb`;
    const meshes = [c.light, c.dark, c.edge].filter((a) => !a.empty).map((a) => a.mesh());
    const src = streetsDir && path.join(streetsDir, 'chunks', `chunk_${X}_${Z}.json.gz`);
    let entry = { file, chunk: [X, Z], cells: c.cells };
    if (src && fs.existsSync(src)) {
      const data = JSON.parse(zlib.gunzipSync(fs.readFileSync(src)));
      const map = roadMeshes(data, hm, inBuiltSquare, buildingMeshes(data, hm, inBuiltSquare));
      const sm = toMeshes(map);
      meshes.push(...sm);
      const nb = data.buildings.filter((b) => !inBuiltSquare(b.p[0][0], b.p[0][1])).length;
      nB += nb; nR += data.roads.length;
      entry = { ...entry, buildings: nb, meshes: sm.map((m) => m.name) };
    } else {
      for (const b of c.places ?? []) meshes.push(b.mesh);
      entry.places = (c.places ?? []).length;
    }
    fs.writeFileSync(path.join(out, file), writeGlb({ name: `whitebox_${X}_${Z}`, meshes }));
    manifest.outer.push(entry);
  }
  if (streetsDir) manifest.streets = { source: streetsDir, labels: 'tools/streets/LABELS.md', buildings: nB };
  manifest.totals = totalsOf(manifest.outer, manifest.rooms, nB);
  fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify(manifest, null, 1));
  return manifest;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const i = process.argv.indexOf('--out');
  const out = i > 0 ? process.argv[i + 1] : '/mnt/project-files/blender/whitebox';
  const csvPath = '/mnt/project-files/map-data/poi-15mi-97078.csv';
  const csv = fs.existsSync(csvPath) ? fs.readFileSync(csvPath, 'utf8') : null;
  if (!csv) console.warn(`No place list at ${csvPath}: ground only.`);
  const hf = loadHeight('/mnt/project-files/topo/portland-15mi-10m-16bit.png', '/mnt/project-files/topo/portland-15mi-10m.json', ZERO_M);
  if (!hf) console.warn('No DEM in /mnt/project-files/topo/: flat ground.');
  const sd = '/mnt/project-files/map-data/streets-15mi';
  const m = exportAll(out, csv, hf ?? FLAT, fs.existsSync(path.join(sd, 'chunks')) ? sd : null);
  console.log(`White box written to ${out}:`, m.totals);
}
