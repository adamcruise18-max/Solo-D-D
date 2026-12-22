// White-box buildings and roads from the labelled 15-mile map data (tools/streets/process15.py).
// Spec: tools/whitebox/README.md, labels: tools/streets/LABELS.md.
import { ShapeUtils, Vector2 } from 'three';

// Label tints (linear RGB). Every game place (a building with a `use`: a store, school, clinic...)
// gets GAME, so the game places stand out from the rest of the map.
const T = {
  house: [0.62, 0.62, 0.6], apartments: [0.5, 0.5, 0.5], mobile_home: [0.62, 0.62, 0.6], shed: [0.36, 0.36, 0.36],
  store: [0.3, 0.42, 0.62], restaurant: [0.42, 0.47, 0.55], office: [0.42, 0.47, 0.55], bank: [0.42, 0.47, 0.55],
  hotel: [0.42, 0.47, 0.55], auto: [0.42, 0.47, 0.55], gym: [0.42, 0.47, 0.55], storage: [0.42, 0.47, 0.55], parking: [0.42, 0.47, 0.55],
  school: [0.7, 0.6, 0.25], college: [0.7, 0.6, 0.25], preschool: [0.7, 0.6, 0.25],
  church: [0.52, 0.4, 0.6], civic: [0.52, 0.4, 0.6], library: [0.52, 0.4, 0.6], post_office: [0.52, 0.4, 0.6], police: [0.52, 0.4, 0.6],
  hospital: [0.72, 0.28, 0.28], clinic: [0.72, 0.28, 0.28], fire_station: [0.8, 0.4, 0.15],
  industrial: [0.48, 0.42, 0.36], warehouse: [0.48, 0.42, 0.36], farm: [0.48, 0.42, 0.36], utility: [0.48, 0.42, 0.36],
};
export const GAME = [0.15, 0.45, 0.9];
export const tint = (type, use) => [...((use && GAME) || T[type] || [0.5, 0.5, 0.5]), 1];
// Height (m) when the map has none: by type, else 3.2 m a floor.
const DEFAULT_H = { house: 5.2, mobile_home: 3.5, shed: 3, apartments: 9, school: 7, college: 9, preschool: 5, church: 8, hospital: 12, industrial: 7.5, warehouse: 8, farm: 6, utility: 5 };
export const heightOf = (b) => b.h || (b.f ? b.f * 3.2 : DEFAULT_H[b.t] ?? 6);
// Road classes left out of the white box, and road colours.
export const SKIP_ROADS = new Set(['sidewalk', 'footway', 'path', 'steps', 'cycleway', 'bridleway', 'driveway', 'pedestrian']);
const ROAD_C = { rail: [0.25, 0.2, 0.18, 1], motorway: [0.14, 0.14, 0.15, 1], trunk: [0.14, 0.14, 0.15, 1] };
const ROAD_DEFAULT = [0.2, 0.2, 0.21, 1];
const LIFT = 0.25; // roads sit this far above the ground mesh

/** Height on the ground mesh (grid `step`, same triangles as the white-box ground), from height function hf. */
export function meshHeight(hf, step) {
  return (x, z) => {
    const i = Math.floor(x / step), j = Math.floor(z / step), u = x / step - i, v = z / step - j;
    const X0 = i * step, Z0 = j * step, X1 = X0 + step, Z1 = Z0 + step;
    const hA = hf(X0, Z1), hC = hf(X1, Z0); // shared diagonal corners
    if (u + v >= 1) { const hB = hf(X1, Z1); return hB + (u - 1) * (hB - hA) + (v - 1) * (hB - hC); }
    const hD = hf(X0, Z0);
    return hD + u * (hC - hD) + v * (hA - hD);
  };
}

function bucket(map, name, color) {
  if (!map.has(name)) map.set(name, { name, color, pos: [], idx: [] });
  return map.get(name);
}
// Push triangle a,b,c (vertex numbers) facing up (+Y): x-z shoelace must be negative.
function triUp(m, a, b, c) {
  const P = m.pos;
  const s = (P[3 * b] - P[3 * a]) * (P[3 * c + 2] - P[3 * a + 2]) - (P[3 * c] - P[3 * a]) * (P[3 * b + 2] - P[3 * a + 2]);
  if (s > 0) m.idx.push(a, c, b); else m.idx.push(a, b, c);
}

const area2 = (r) => { let s = 0; for (let k = 0; k < r.length; k++) { const [x1, z1] = r[k], [x2, z2] = r[(k + 1) % r.length]; s += x1 * z2 - x2 * z1; } return s; };
// Walls face out of the solid when the outer ring has a negative shoelace sum and holes a positive one.
const orient = (r, sign) => (Math.sign(area2(r)) === sign ? r : [...r].reverse());

/** One part (outer ring p, holes ph) as an upright prism from base to top: walls and a flat roof. */
function prism(m, part, base, top) {
  const rings = [orient(part.p, -1), ...(part.ph ?? []).filter((h) => h.length >= 3).map((h) => orient(h, 1))];
  const o = m.pos.length / 3;
  let off = o;
  for (const r of rings) {
    const n = r.length;
    for (const [x, z] of r) m.pos.push(x, base, z);
    for (const [x, z] of r) m.pos.push(x, top, z);
    for (let k = 0; k < n; k++) {
      const a = off + k, b = off + ((k + 1) % n);
      m.idx.push(a, b, b + n, a, b + n, a + n);
    }
    off += 2 * n;
  }
  // Roof: earcut numbers the outer ring first, then the holes; map them to the top vertices.
  const tops = [];
  off = o;
  for (const r of rings) { for (let k = 0; k < r.length; k++) tops.push(off + r.length + k); off += 2 * r.length; }
  const v2 = (r) => r.map(([x, z]) => new Vector2(x, z));
  const tris = ShapeUtils.triangulateShape(v2(rings[0]), rings.slice(1).map(v2));
  for (const [a, b, c] of tris) triUp(m, tops[a], tops[b], tops[c]);
}

/** Building meshes of one chunk, grouped by label. A building is its biggest part `p` with holes `ph`
 *  (courtyards) and its other parts `px` (tools/streets/README.md). hm = ground height;
 *  skip(x, z) = true leaves a building out. */
export function buildingMeshes(data, hm, skip = () => false, map = new Map()) {
  for (const b of data.buildings) {
    if (!b.p || b.p.length < 3) continue;
    let cx = 0, cz = 0;
    for (const [x, z] of b.p) { cx += x; cz += z; }
    if (skip(cx / b.p.length, cz / b.p.length)) continue;
    const parts = [b, ...(b.px ?? [])].filter((q) => q.p && q.p.length >= 3);
    // One base (under the lowest corner) and one top for all parts of a building.
    const hs = parts.flatMap((q) => q.p.map(([x, z]) => hm(x, z)));
    const base = Math.min(...hs) - 0.3, top = Math.max(...hs) + heightOf(b);
    const m = bucket(map, b.u ? `bld_${b.t}_${b.u}` : `bld_${b.t}`, tint(b.t, b.u));
    for (const q of parts) prism(m, q, base, top);
  }
  return map;
}

/** Road and rail strips of one chunk on the ground. skip(x, z) = true leaves that part out. */
export function roadMeshes(data, hm, skip = () => false, map = new Map(), maxSeg = 16) {
  for (const r of data.roads) {
    if (SKIP_ROADS.has(r.c)) continue;
    // Densify, then split into runs that are not skipped.
    const pts = [];
    for (let k = 0; k < r.p.length; k++) {
      const [x, z] = r.p[k];
      if (k > 0) {
        const [px, pz] = r.p[k - 1], L = Math.hypot(x - px, z - pz), n = Math.ceil(L / maxSeg);
        for (let q = 1; q < n; q++) pts.push([px + ((x - px) * q) / n, pz + ((z - pz) * q) / n]);
      }
      pts.push([x, z]);
    }
    const runs = [[]];
    for (const p of pts) {
      if (skip(p[0], p[1])) { if (runs.at(-1).length) runs.push([]); } else runs.at(-1).push(p);
    }
    const m = bucket(map, `road_${r.c}`, ROAD_C[r.c] ?? ROAD_DEFAULT);
    const hw = r.w / 2;
    for (const run of runs) {
      if (run.length < 2) continue;
      const o = m.pos.length / 3;
      for (let k = 0; k < run.length; k++) {
        const [x, z] = run[k];
        const [ax, az] = run[Math.max(0, k - 1)], [bx, bz] = run[Math.min(run.length - 1, k + 1)];
        let dx = bx - ax, dz = bz - az;
        const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
        const lift = LIFT + (r.c === 'rail' ? 0.1 : 0), lx = x - dz * hw, lz = z + dx * hw, rx = x + dz * hw, rz = z - dx * hw;
        m.pos.push(lx, hm(lx, lz) + lift, lz, rx, hm(rx, rz) + lift, rz);
      }
      for (let k = 0; k < run.length - 1; k++) {
        const a = o + 2 * k;
        triUp(m, a, a + 1, a + 3); triUp(m, a, a + 3, a + 2);
      }
    }
  }
  return map;
}

/** Bucket map -> glb mesh entries (no normals: Blender makes flat ones). */
export function toMeshes(map) {
  return [...map.values()].filter((m) => m.idx.length).map((m) => ({ name: m.name, color: m.color, positions: new Float32Array(m.pos), indices: new Uint32Array(m.idx) }));
}
