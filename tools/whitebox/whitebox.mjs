// White-box (grey blockout) of the parts of the game that are not built. Spec: tools/whitebox/README.md
// node tools/whitebox/whitebox.mjs [--out DIR]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeGlb } from '../blender/glb.mjs';
import { buildInterior } from '../../src/engine/interior.js';
import { CATEGORIES } from '../../src/data/places.js';

export const CELL = 256;
export const CHUNK_CELLS = 8; // 2048 m chunks
export const RADIUS = 24140; // 15 miles in metres
export const BUILT = { min: -12, max: 11 }; // the 576 built street cells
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
    // Flat ground square at y = 0 (top faces up).
    ground(x0, z0, size) {
      quad([x0, 0, z0 + size], [x0 + size, 0, z0 + size], [x0 + size, 0, z0], [x0, 0, z0], 0, 1, 0);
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

/** One grey box per place outside the built square and inside the 15-mile circle. Front door faces south (+z). */
export function placeBoxes(places) {
  const sizes = {};
  const out = [];
  for (const pl of places) {
    if (inBuiltSquare(pl.x, pl.z) || Math.hypot(pl.x, pl.z) > RADIUS) continue;
    const s = (sizes[pl.type] ??= planFor(pl.type).size);
    const a = acc(`poi_${pl.type}_${pl.name}`.replace(/[^\w\- ']/g, '').slice(0, 60), GREY.poi);
    a.box(0, 0, 0, s.w + 0.4, s.h + 0.6, s.d + 0.4);
    out.push({ ...pl, mesh: { ...a.mesh(), translation: [pl.x, 0, pl.z] } });
  }
  return out;
}

/** Ground meshes of the white-box cells, grouped by 2048 m chunk. Map key "X,Z" -> { light, dark, edge }. */
export function groundChunks() {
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
      (far > RADIUS ? c.edge : (cx + cz) & 1 ? c.dark : c.light).ground(x0, z0, CELL);
    }
  }
  return chunks;
}

/** Write every white-box file. Returns the manifest. */
export function exportAll(out, placesCsv) {
  fs.mkdirSync(path.join(out, 'outer'), { recursive: true });
  fs.mkdirSync(path.join(out, 'rooms'), { recursive: true });
  const manifest = { made: 'tools/whitebox/whitebox.mjs', spec: 'tools/whitebox/README.md', frame: 'metres, Y-up, x east, z south, home 0,0', licence: 'Place positions: ODbL, © OpenStreetMap contributors', rooms: [], outer: [] };
  for (const type of Object.keys(CATEGORIES)) {
    const r = roomShell(type);
    const file = `rooms/${type}.glb`;
    fs.writeFileSync(path.join(out, file), writeGlb({ name: `room_${type}`, meshes: r.meshes }));
    manifest.rooms.push({ file, type, size: r.size });
  }
  const chunks = groundChunks();
  const boxes = placesCsv ? placeBoxes(readPlaces(placesCsv)) : [];
  for (const b of boxes) {
    const key = `${Math.floor(b.x / (CELL * CHUNK_CELLS))},${Math.floor(b.z / (CELL * CHUNK_CELLS))}`;
    const c = chunks.get(key);
    if (c) (c.places ??= []).push(b);
  }
  for (const [key, c] of chunks) {
    const [X, Z] = key.split(',').map(Number);
    const file = `outer/chunk_${X}_${Z}.glb`;
    const meshes = [c.light, c.dark, c.edge].filter((a) => !a.empty).map((a) => a.mesh());
    for (const b of c.places ?? []) meshes.push(b.mesh);
    fs.writeFileSync(path.join(out, file), writeGlb({ name: `whitebox_${X}_${Z}`, meshes }));
    manifest.outer.push({ file, chunk: [X, Z], cells: c.cells, places: (c.places ?? []).length });
  }
  manifest.totals = { chunks: manifest.outer.length, cells: manifest.outer.reduce((s, o) => s + o.cells, 0), places: boxes.length, rooms: manifest.rooms.length };
  fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify(manifest, null, 1));
  return manifest;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const i = process.argv.indexOf('--out');
  const out = i > 0 ? process.argv[i + 1] : '/mnt/project-files/blender/whitebox';
  const csvPath = '/mnt/project-files/map-data/poi-15mi-97078.csv';
  const csv = fs.existsSync(csvPath) ? fs.readFileSync(csvPath, 'utf8') : null;
  if (!csv) console.warn(`No place list at ${csvPath}: ground only.`);
  const m = exportAll(out, csv);
  console.log(`White box written to ${out}:`, m.totals);
}
