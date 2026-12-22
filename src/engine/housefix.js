// House fixes from the shell check (design/interiors-pass-plan.md, "House fixes from the shell
// check"). Pure: a DNA file in, the same file changed in place. No randomness.
//  - fixClose(d, others): a window with another building within 0.6 m in front of it goes; a
//    back, side or patio door with one within 1.5 m moves along the walls of its room, or goes.
//  - fixFront(d): a front wall of 4 m or more with no window gets a window in its rooms.
// Fixing a fixed file changes nothing.
import { toWorld, pointInPoly } from './housedna.js';

const WALL = 0.15;  // rooms stop this far inside the outer wall line
const END = 0.35;   // a window or door keeps this far from the ends of its room side
const DOOR_GAP = 0.3;
const r2 = (v) => Math.round(v * 100) / 100;
const r3 = (v) => Math.round(v * 1000) / 1000;

/** The blocks of a building: the footprint and its annexes (plan frame). */
const blocksOf = (d) => [d.exterior.footprint, ...(d.exterior.annexes || []).map((b) => b.footprint)];

/** World (map) polygons of a building's blocks. */
export function worldBlocks(d) {
  return blocksOf(d).map((fp) => fp.map(([x, z]) => toWorld(d.place, x, z)));
}

/** The edge of the footprint with the front door: { i, len, a, b }. */
export function frontWall(d) {
  const fp = d.exterior.footprint;
  const o = d.exterior.doors.find((q) => q.kind === 'front') || d.exterior.doors[0];
  const a = fp[o.wall], b = fp[(o.wall + 1) % fp.length];
  return { i: o.wall, len: Math.hypot(b[0] - a[0], b[1] - a[1]), a, b };
}

// an edge of the footprint: start, unit vector, length, outward normal
function edge(fp, i) {
  const a = fp[i], b = fp[(i + 1) % fp.length];
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
  let nx = uz, nz = -ux;
  const mx = a[0] + ux * L / 2, mz = a[1] + uz * L / 2;
  if (pointInPoly(fp, mx + nx * 0.05, mz + nz * 0.05)) { nx = -nx; nz = -nz; }
  return { a, b, L, ux, uz, nx, nz };
}
// the map point `dist` m out from the point `at` (+ along) of edge i
function outPoint(d, i, at, dist) {
  const e = edge(d.exterior.footprint, i);
  return toWorld(d.place, e.a[0] + e.ux * at + e.nx * dist, e.a[1] + e.uz * at + e.nz * dist);
}
const hits = (others, p) => others.some((q) => q.polys.some((poly) => pointInPoly(poly, p[0], p[1])));
const windowBlocked = (d, others, i, at) => [0.3, 0.6].some((k) => hits(others, outPoint(d, i, at, k)));
const doorBlocked = (d, others, i, at, w) => [0.3, 0.75, 1.5].some((k) => [-0.3, 0, 0.3].some((s) => hits(others, outPoint(d, i, at + s * w, k))));

// the plan point of a feature on edge i at `at`, and the plan item nearest it
function planPoint(d, i, at) {
  const e = edge(d.exterior.footprint, i);
  return [e.a[0] + e.ux * at, e.a[1] + e.uz * at];
}
function nearest(list, p, ok = () => true) {
  let best = -1, bd = 0.6;
  list.forEach((q, k) => {
    if (!ok(q)) return;
    const dd = Math.hypot(q.x - p[0], q.z - p[1]);
    if (dd < bd) { bd = dd; best = k; }
  });
  return best;
}

// The side of room r on edge i (axis-aligned edges only): { wall: 'x'|'z', c (the room side
// line), t0, t1 (the span along the edge, in plan x or z) } or null.
function sideOn(d, r, i) {
  const e = edge(d.exterior.footprint, i);
  const alongX = Math.abs(e.uz) < 0.02, alongZ = Math.abs(e.ux) < 0.02;
  if (!alongX && !alongZ) return null;
  const [x1, z1, x2, z2] = r.rect;
  if (alongX) {
    const ez = (e.a[1] + e.b[1]) / 2;
    const c = e.nz > 0 ? z2 : z1; // the room side toward the outside
    if (Math.abs(Math.abs(ez - c) - WALL) > 0.45 || Math.sign(ez - c) !== Math.sign(e.nz)) return null;
    const lo = Math.max(x1, Math.min(e.a[0], e.b[0]) + WALL), hi = Math.min(x2, Math.max(e.a[0], e.b[0]) - WALL);
    return hi - lo > 0.3 ? { wall: 'z', c, t0: lo, t1: hi, e } : null;
  }
  const ex = (e.a[0] + e.b[0]) / 2;
  const c = e.nx > 0 ? x2 : x1;
  if (Math.abs(Math.abs(ex - c) - WALL) > 0.45 || Math.sign(ex - c) !== Math.sign(e.nx)) return null;
  const lo = Math.max(z1, Math.min(e.a[1], e.b[1]) + WALL), hi = Math.min(z2, Math.max(e.a[1], e.b[1]) - WALL);
  return hi - lo > 0.3 ? { wall: 'x', c, t0: lo, t1: hi, e } : null;
}
// distance along edge e of plan point t on a side ('z' wall: t is x; 'x' wall: t is z)
const atOf = (s, t) => (s.wall === 'z' ? (t - s.e.a[0]) * s.e.ux : (t - s.e.a[1]) * s.e.uz);

// free parts of [t0, t1] after taking out the spans
function free(t0, t1, spans) {
  let parts = [[t0, t1]];
  for (const [p, q] of spans) parts = parts.flatMap(([a, b]) => [[a, Math.min(b, p)], [Math.max(a, q), b]].filter(([u, v]) => v - u > 1e-6));
  return parts;
}
// what is already on a room side: doors and windows of that floor on its line
function taken(fl, s, floorDoors) {
  const on = (q) => q.wall === s.wall && Math.abs((s.wall === 'z' ? q.z : q.x) - s.c) < 0.3;
  const t = (q) => (s.wall === 'z' ? q.x : q.z);
  return [
    ...floorDoors.filter(on).map((o) => [t(o) - o.w / 2 - DOOR_GAP, t(o) + o.w / 2 + DOOR_GAP]),
    ...(fl.windows || []).filter(on).map((w) => [t(w) - w.w / 2 - 0.2, t(w) + w.w / 2 + 0.2]),
  ];
}

// ---- front windows -------------------------------------------------------------------------
const SIZE = {
  living: [1.8, 1.2, 0.85], family: [1.8, 1.2, 0.85], dining: [1.8, 1.2, 0.85], bedroom: [1.8, 1.2, 0.85], office: [1.8, 1.2, 0.85],
  kitchen: [1.2, 1.0, 1.05], entry: [0.9, 1.2, 0.85], hall: [0.9, 1.2, 0.85],
  storage: [0.9, 0.6, 1.4], utility: [0.9, 0.6, 1.4], laundry: [0.9, 0.6, 1.4], garage: [0.9, 0.6, 1.4],
  bathroom: [0.6, 0.6, 1.5], half_bath: [0.6, 0.6, 1.5],
};
const MIN_W = { living: 0.9, family: 0.9, dining: 0.9, bedroom: 0.9, office: 0.9 };

/** A front wall of 4 m or more with no window gets a window in each room along it (ground
 *  floor; the upper floor when the ground floor has no room for one), not where another
 *  building (others, as in fixClose) is close in front. Returns the number added. */
export function fixFront(d, others = []) {
  const fw = frontWall(d);
  if (fw.len < 4 || d.exterior.windows.some((w) => w.wall === fw.i)) return 0;
  const styles = {};
  for (const w of d.exterior.windows) styles[w.style] = (styles[w.style] || 0) + 1;
  const style = Object.keys(styles).sort((p, q) => styles[q] - styles[p] || p.localeCompare(q))[0] || 'double_hung';
  let added = 0;
  for (const fl of d.plan.floors) {
    if (added || fl.level >= (d.exterior.stories || 1)) break;
    const doors = fl.doors || [];
    for (const r of fl.rooms) {
      const size = SIZE[r.kind];
      if (!size) continue;
      const s = sideOn(d, r, fw.i);
      if (!s) continue;
      const parts = free(s.t0 + END, s.t1 - END, taken(fl, s, doors)).sort((p, q) => (q[1] - q[0]) - (p[1] - p[0]));
      if (!parts.length) continue;
      const [p, q] = parts[0];
      const w = r2(Math.min(size[0], q - p));
      if (w < (MIN_W[r.kind] || 0.6)) continue;
      const t = r2((p + q) / 2);
      if (windowBlocked(d, others, fw.i, atOf(s, t))) continue; // a house close in front
      const [h, sill] = [size[1], size[2]];
      fl.windows = fl.windows || [];
      fl.windows.push({ room: r.id, x: s.wall === 'z' ? t : r2(s.c), z: s.wall === 'z' ? r2(s.c) : t, w, h, sill, kind: style, wall: s.wall });
      d.exterior.windows.push({ wall: fw.i, at: r2(atOf(s, t)), floor: fl.level, w, h, sill, style });
      added++;
    }
  }
  return added;
}

// ---- close buildings -------------------------------------------------------------------------
// every room can be reached from the outside doors (through doors and stairs), without door `skip`
function reachable(d, skip) {
  const ids = d.plan.floors.flatMap((f) => f.rooms.map((r) => r.id));
  const nb = new Map(ids.map((id) => [id, []]));
  const start = [];
  for (const f of d.plan.floors) {
    for (const o of f.doors || []) {
      if (o === skip) continue;
      if (o.a === 'out') { start.push(o.b); continue; }
      nb.get(o.a)?.push(o.b); nb.get(o.b)?.push(o.a);
    }
  }
  for (const s of d.plan.stairs || []) { nb.get(s.rooms[0])?.push(s.rooms[1]); nb.get(s.rooms[1])?.push(s.rooms[0]); }
  const seen = new Set(start);
  const q = [...start];
  while (q.length) for (const n of nb.get(q.shift()) || []) if (!seen.has(n)) { seen.add(n); q.push(n); }
  return ids.every((id) => seen.has(id));
}

/** Windows and doors that face another building (others: [{ id, polys }] in map coordinates).
 *  Returns { windows, moved, removed, kept: [door kinds that stay] }. */
export function fixClose(d, others) {
  const res = { windows: 0, moved: 0, removed: 0, kept: [] };
  const fp = d.exterior.footprint;
  for (let k = d.exterior.windows.length - 1; k >= 0; k--) {
    const w = d.exterior.windows[k];
    if (!windowBlocked(d, others, w.wall, w.at)) continue;
    const fl = d.plan.floors.find((f) => f.level === w.floor);
    const j = nearest(fl?.windows || [], planPoint(d, w.wall, w.at));
    if (j >= 0) fl.windows.splice(j, 1);
    d.exterior.windows.splice(k, 1);
    res.windows++;
  }
  const F0 = d.plan.floors[0];
  for (let k = d.exterior.doors.length - 1; k >= 0; k--) {
    const o = d.exterior.doors[k];
    if (!doorBlocked(d, others, o.wall, o.at, o.w)) continue;
    if (['front', 'garage'].includes(o.kind)) { res.kept.push(o.kind); continue; }
    const j = nearest(F0.doors, planPoint(d, o.wall, o.at), (q) => q.a === 'out' && q.kind === o.kind);
    if (j < 0) { res.kept.push(o.kind); continue; }
    const pd = F0.doors[j];
    const room = F0.rooms.find((r) => r.id === pd.b);
    // move: the nearest clear place on an outer side of the same room
    const here = planPoint(d, o.wall, o.at);
    let best = null;
    for (let i = 0; i < fp.length; i++) {
      const s = room && sideOn(d, room, i);
      if (!s) continue;
      const busy = taken(F0, s, F0.doors.filter((q) => q !== pd));
      const otherOut = d.exterior.doors.filter((q, n) => n !== k && q.wall === i).map((q) => [q.at - q.w / 2 - DOOR_GAP, q.at + q.w / 2 + DOOR_GAP]);
      for (let t = s.t0 + END + o.w / 2; t <= s.t1 - END - o.w / 2 + 1e-6; t += 0.1) {
        const at = atOf(s, t);
        if (busy.some(([p, q]) => t + o.w / 2 > p && t - o.w / 2 < q)) continue;
        if (otherOut.some(([p, q]) => at + o.w / 2 > p && at - o.w / 2 < q)) continue;
        if (at - o.w / 2 < 0.3 || at + o.w / 2 > s.e.L - 0.3 || doorBlocked(d, others, i, at, o.w)) continue;
        const pt = s.wall === 'z' ? [t, s.c] : [s.c, t];
        const dist = Math.hypot(pt[0] - here[0], pt[1] - here[1]);
        if (!best || dist < best.dist - 1e-9) best = { i, at, s, t, dist };
      }
    }
    if (best) {
      d.exterior.doors[k] = { ...o, wall: best.i, at: r2(best.at) };
      F0.doors[j] = { ...pd, x: best.s.wall === 'z' ? r2(best.t) : r2(best.s.c), z: best.s.wall === 'z' ? r2(best.s.c) : r2(best.t), wall: best.s.wall };
      res.moved++;
    } else if (reachable(d, pd)) {
      F0.doors.splice(j, 1);
      d.exterior.doors.splice(k, 1);
      res.removed++;
    } else res.kept.push(o.kind);
  }
  return res;
}

export const _test = { outPoint, sideOn, free, r3 };
