// Plans for buildings that are not houses: shops, the school, school portables and civic buildings
// (design/interiors-pass-plan.md, "Shops, the school and civic buildings"). The input is the
// outside file of the white-box thread (outside/1: footprint, windows, doors, storeys). The plan
// fits it: every outside window is a window of one room, every outside door opens into a room,
// and no inner wall meets an outer wall inside a window or a door.
// The plan has the house plan shape (plan.floors[].rooms/doors/windows, plan.stairs), so
// tools/interiors/dnadress.mjs dresses it. Pure and seeded: no browser code, no Math.random.
import { hashString, mulberry32 } from '../rng.js';

const WALL = 0.15;  // rooms stop this far inside the outer wall line (as in houses)
const STAIR = { riser: 0.19, tread: 0.24, landing: 1.04 };
const EDGE = 0.12;  // an inner wall keeps this far from the side of a window or an outside door
const THIN = 1.3;   // a window on a part of the building thinner than this has no room behind it
const r2 = (v) => Math.round(v * 100) / 100;
const r3 = (v) => Math.round(v * 1000) / 1000;
const W = (r) => r[2] - r[0];
const D = (r) => r[3] - r[1];
const area = (r) => W(r) * D(r);
const risersFor = (rise) => Math.ceil(rise / STAIR.riser - 1e-9);
const flightLen = (rise) => r2((risersFor(rise) - 1) * STAIR.tread + STAIR.landing);

// Corridor plans: C corridor width, R room depth, Rmin the least room depth beside a corridor,
// bay the room width along a corridor, cross the step between cross corridors, sw stair width.
// wc: the step between restroom pairs (m).
const GRID = {
  civic: { C: 2.4, R: 6.0, Rmin: 4.5, bay: 4.2, bayMin: 2.8, cross: 40, sw: 1.4, lobby: 6.5, wc: 60 },
  school: { C: 3.0, R: 8.5, Rmin: 6.0, bay: 10.0, bayMin: 6.0, cross: 45, sw: 1.6, lobby: 8.0, wc: 60 },
  office: { C: 2.4, R: 6.0, Rmin: 4.5, bay: 4.2, bayMin: 2.8, cross: 40, sw: 1.4, lobby: 6.0, wc: 60 },
};

// ---- geometry --------------------------------------------------------------------------------
export function inPoly(poly, x, z) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
}
function segDist(px, pz, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], L = dx * dx + dz * dz;
  const t = L ? Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / L)) : 0;
  return Math.hypot(px - a[0] - t * dx, pz - a[1] - t * dz);
}
function edgeDist(poly, x, z) {
  let m = Infinity;
  for (let i = 0; i < poly.length; i++) m = Math.min(m, segDist(x, z, poly[i], poly[(i + 1) % poly.length]));
  return m;
}
export const polyArea = (p) => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2;
const overlap = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
// does the segment a-b cross the rect? (Liang-Barsky)
function segHits(r, a, b) {
  let t0 = 0, t1 = 1;
  const dx = b[0] - a[0], dz = b[1] - a[1];
  for (const [p, q] of [[-dx, a[0] - r[0]], [dx, r[2] - a[0]], [-dz, a[1] - r[1]], [dz, r[3] - a[1]]]) {
    if (Math.abs(p) < 1e-12) { if (q < 0) return false; continue; }
    const t = q / p;
    if (p < 0) { if (t > t1) return false; if (t > t0) t0 = t; } else { if (t < t0) return false; if (t < t1) t1 = t; }
  }
  return true;
}
function ptRect(x, z, r) {
  const dx = Math.max(r[0] - x, 0, x - r[2]), dz = Math.max(r[1] - z, 0, z - r[3]);
  return Math.hypot(dx, dz);
}
// least distance from the rect to the walls (0 when a wall crosses it)
function rectWallDist(poly, r) {
  let m = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    if (Math.min(a[0], b[0]) > r[2] + 1 || Math.max(a[0], b[0]) < r[0] - 1 || Math.min(a[1], b[1]) > r[3] + 1 || Math.max(a[1], b[1]) < r[1] - 1) continue;
    if (segHits(r, a, b)) return 0;
    m = Math.min(m, ptRect(a[0], a[1], r), ptRect(b[0], b[1], r));
    for (const [x, z] of [[r[0], r[1]], [r[2], r[1]], [r[0], r[3]], [r[2], r[3]]]) m = Math.min(m, segDist(x, z, a, b));
  }
  return m;
}

// ---- grid ------------------------------------------------------------------------------------
// Cells of g metres; a cell is in when it is WALL inside the walls. Cell (i, j) covers
// x from X0 + i g, z from Z0 + j g.
function raster(poly, g) {
  const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]);
  const X0 = Math.min(...xs) + WALL, Z0 = Math.min(...zs) + WALL;
  const nx = Math.max(1, Math.ceil((Math.max(...xs) - WALL - X0) / g - 1e-6));
  const nz = Math.max(1, Math.ceil((Math.max(...zs) - WALL - Z0) / g - 1e-6));
  const inside = new Uint8Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = X0 + (i + 0.5) * g, z = Z0 + (j + 0.5) * g;
    if (inPoly(poly, x, z) && edgeDist(poly, x, z) >= WALL + g / 2 - 1e-6) inside[j * nx + i] = 1;
  }
  return { X0, Z0, nx, nz, g, inside };
}
const cellRect = (ras, c) => [r3(ras.X0 + c.i1 * ras.g), r3(ras.Z0 + c.j1 * ras.g), r3(ras.X0 + (c.i2 + 1) * ras.g), r3(ras.Z0 + (c.j2 + 1) * ras.g)];
function largestRect(ras, ok, minW, minH, box) {
  const [I1, J1, I2, J2] = box || [0, 0, ras.nx - 1, ras.nz - 1];
  const w = I2 - I1 + 1;
  const h = new Int32Array(w);
  let best = null;
  for (let j = J1; j <= J2; j++) {
    for (let i = I1; i <= I2; i++) h[i - I1] = ok(j * ras.nx + i) ? h[i - I1] + 1 : 0;
    for (let a = 0; a < w; a++) {
      if (!h[a]) continue;
      let mh = Infinity;
      for (let b = a; b < w; b++) {
        mh = Math.min(mh, h[b]);
        if (!mh) break;
        if (b - a + 1 < minW || mh < minH) continue;
        const ar = (b - a + 1) * mh;
        if (!best || ar > best.area) best = { i1: I1 + a, i2: I1 + b, j1: j - mh + 1, j2: j, area: ar };
      }
    }
  }
  return best;
}
// Rects that cover the cells where lab[k] === val, biggest first.
function cover(ras, lab, val, minSide, minArea, box) {
  const g = ras.g, used = new Uint8Array(ras.nx * ras.nz), out = [];
  const k = Math.max(1, Math.round(minSide / g));
  for (let n = 0; n < 400; n++) {
    const c = largestRect(ras, (q) => lab[q] === val && !used[q], k, k, box);
    if (!c || c.area * g * g < minArea) break;
    for (let j = c.j1; j <= c.j2; j++) for (let i = c.i1; i <= c.i2; i++) used[j * ras.nx + i] = 1;
    out.push(cellRect(ras, c));
  }
  return out;
}
// Grow rects out to the walls where the grid left a strip (up to max m).
function grow(poly, rects, max, fixed = null) {
  for (const r of rects) {
    if (fixed && fixed(r)) continue;
    for (let side = 0; side < 4; side++) {
      for (let d = max; d >= 0.01; d -= 0.01) {
        const t = r.rect.slice();
        if (side < 2) t[side] = r3(t[side] - d); else t[side] = r3(t[side] + d);
        const sl = side === 0 ? [t[0], t[1], r.rect[0], t[3]] : side === 1 ? [t[0], t[1], t[2], r.rect[1]] : side === 2 ? [r.rect[2], t[1], t[2], t[3]] : [t[0], r.rect[3], t[2], t[3]];
        if (rects.some((q) => q !== r && overlap(q.rect, t) > 1e-4)) continue;
        if (rectWallDist(poly, sl) < WALL - 0.004) continue;
        r.rect = t;
        break;
      }
    }
  }
}

// ---- outside features --------------------------------------------------------------------------
// A window or outside door: its wall line inside the room ('x': the line x = c), where along it
// (t) and how wide (w).
function feature(poly, o, i, door) {
  const a = poly[o.wall], b = poly[(o.wall + 1) % poly.length];
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
  const px = a[0] + ux * o.at, pz = a[1] + uz * o.at;
  let nx = -uz, nz = ux;
  if (!inPoly(poly, px + nx * 0.3, pz + nz * 0.3)) { nx = -nx; nz = -nz; }
  const wall = Math.abs(ux) >= Math.abs(uz) ? 'z' : 'x';
  // how deep the building is behind it (to the next wall along the inward normal)
  let depth = Infinity;
  for (let k = 0; k < poly.length; k++) {
    if (k === o.wall) continue;
    const p = poly[k], q = poly[(k + 1) % poly.length];
    const ex = q[0] - p[0], ez = q[1] - p[1], den = nx * ez - nz * ex;
    if (Math.abs(den) < 1e-9) continue;
    const s = ((p[0] - px) * ez - (p[1] - pz) * ex) / den, u = ((p[0] - px) * nz - (p[1] - pz) * nx) / den;
    if (s > 0.01 && u >= -1e-9 && u <= 1 + 1e-9) depth = Math.min(depth, s);
  }
  return {
    i, door, floor: door ? 0 : o.floor, wall, w: o.w, px, pz, nx, nz, depth,
    c: wall === 'z' ? pz + nz * WALL : px + nx * WALL, t: wall === 'z' ? px : pz, src: o,
  };
}
// How many windows and outside doors an inner wall on the line (axis 'x': x = c, from z = a0 to
// a1) would cut where it meets an outer wall. Open ends (a0, a1 = null): any wall it reaches.
function cuts(B, axis, c, a0 = null, a1 = null) {
  const other = axis === 'x' ? 'z' : 'x';
  let n = 0;
  for (const f of B.feats) {
    if (f.wall !== other) continue;
    if (!(c > f.t - f.w / 2 - EDGE && c < f.t + f.w / 2 + EDGE)) continue;
    if (a0 !== null && Math.abs(f.c - a0) > 0.5 && Math.abs(f.c - a1) > 0.5) continue;
    n++;
  }
  return n;
}
// the nearest line to c (within lo..hi, on the grid of step) that cuts no window
function snapCut(B, axis, c, a0, a1, lo, hi, step = 0.05) {
  if (!cuts(B, axis, c, a0, a1)) return c;
  for (let k = 1; k * step <= Math.max(c - lo, hi - c) + 1e-9; k++) {
    for (const s of [c - k * step, c + k * step]) if (s >= lo - 1e-9 && s <= hi + 1e-9 && !cuts(B, axis, r3(s), a0, a1)) return r3(s);
  }
  return c;
}

// ---- the plan being built ------------------------------------------------------------------
function makePlan(id) {
  return { id, rooms: [], links: [], stairs: [], seq: 0, used: new Map(), problems: [] };
}
function addRoom(P, f, B, rect, kind, name, extra = {}) {
  const r = { id: `r${P.seq++}`, floor: f, block: B.bi, rect: rect.map(r2), kind, name: null, ...extra };
  if (name) setName(P, r, name);
  P.rooms.push(r);
  return r;
}
// unique names: 'office', 'office 2', ...; numbered names ('classroom 101') are given as they are
function setName(P, r, base, numbered = false) {
  if (r.name) P.used.delete(r.name);
  let name = base;
  if (!numbered) for (let n = 2; P.used.has(name); n++) name = `${base} ${n}`;
  P.used.set(name, r);
  r.name = name;
}
// the wall that two rects share: { wall: 'x' (line x = c) | 'z', c, t0, t1 } or null
function sharedWall(a, b, tol = 0.02) {
  const span = (p, q, r, s) => [Math.max(p, r), Math.min(q, s)];
  for (const [ax, ca, cb, lo] of [['x', a[2], b[0], [a[1], a[3], b[1], b[3]]], ['x', a[0], b[2], [a[1], a[3], b[1], b[3]]], ['z', a[3], b[1], [a[0], a[2], b[0], b[2]]], ['z', a[1], b[3], [a[0], a[2], b[0], b[2]]]]) {
    if (Math.abs(ca - cb) > tol) continue;
    const [t0, t1] = span(...lo);
    if (t1 - t0 > 0.05) return { wall: ax, c: r3((ca + cb) / 2), t0, t1, len: t1 - t0 };
  }
  return null;
}
// a door (or an opening) between room a and b; b: a room, 'corridor' (a hall, lobby or entry
// next to a), 'corridor2' (a second one) or null (the best neighbour, `prefer` kinds first)
function link(P, a, b, kind = 'door', w = 0.9, at = null, prefer = null) {
  P.links.push({ a, b, kind, w, at, prefer });
}

// ---- shops -------------------------------------------------------------------------------
// The sales floor at the front, a back band (stock room at the service door, office, toilet);
// two storeys: a stair at the back and a flat upstairs.

// ---- shops -------------------------------------------------------------------------------
// The sales floor at the front, a back band (stock room at the service door, office, toilet);
// two storeys: a stair along the back wall and a flat upstairs.
function shopPlan(P, B, rnd) {
  const { ras } = B;
  const lab = Int32Array.from(ras.inside, (v) => (v ? 1 : 0));
  const rects = cover(ras, lab, 1, 1.0, 1.5).map((rect) => ({ rect }));
  grow(B.poly, rects, 1.0);
  const M = rects[0].rect;
  const front = B.doors.find((f) => f.src.map === 0) || B.doors.find((f) => f.src.kind !== 'service') || B.doors[0];
  const back = front.wall === 'z' ? (front.nz < 0 ? 'z1' : 'z2') : (front.nx < 0 ? 'x1' : 'x2');
  const alongX = back[0] === 'z'; // the back band runs along x
  const [u0, u1] = alongX ? [M[0], M[2]] : [M[1], M[3]];
  const [v0, v1] = alongX ? [M[1], M[3]] : [M[0], M[2]];
  const lo = back.endsWith('1');
  const vb = lo ? v0 : v1, sgn = lo ? 1 : -1, vF = lo ? v1 : v0; // back line, into the shop, front line
  const depth = v1 - v0;
  const lineU = alongX ? 'x' : 'z'; // a cut across the band: the line u = c
  const lineV = alongX ? 'z' : 'x'; // a cut along the band: the line v = c
  const service = B.doors.filter((f) => f !== front && f.src.kind === 'service');
  const two = B.stories > 1;
  const Ls = two ? flightLen(B.floor_h) : 0;
  const mk = (a, b, c, d) => (alongX ? [Math.min(a, b), Math.min(c, d), Math.max(a, b), Math.max(c, d)] : [Math.min(c, d), Math.min(a, b), Math.max(c, d), Math.max(a, b)]);
  let Bd = Math.min(Math.max(depth * 0.3, 3.4), 6.0, depth - 5);
  // a service door on a side wall near the back: the band reaches past it
  for (const f of service) {
    if (f.wall !== lineU) continue;
    const d = Math.abs(f.t - vb) + f.w / 2 + 0.6;
    if (d > Bd && d <= Bd + 3 && depth - d >= 5) Bd = d;
  }
  if (Bd < 2.4) Bd = Math.min(2.4, depth / 2);
  const vf0 = vb + sgn * Bd;
  const vf = snapCut(B, lineV, r2(vf0), u0, u1, Math.min(vf0 - 1.2, vf0 + 1.2), Math.max(vf0 - 1.2, vf0 + 1.2));
  // the stock room at the service door end of the band
  const sv = service.find((f) => f.wall === lineV && Math.abs(f.c - vb) < 0.6) || service.find((f) => f.wall === lineU && (f.t - vb) * sgn < Bd + 0.5);
  const uOf = (f) => (f.wall === lineV ? f.t : f.c);
  const stockHi = sv ? uOf(sv) > (u0 + u1) / 2 : rnd() < 0.5;
  const L = u1 - u0;
  const pieces = [];
  if (two) {
    const sep = L >= 2.0 + Ls + 2.6;
    if (sep) pieces.push(['toilet', 2.0]);
    pieces.push(['stairs', Ls, !sep]);
  } else {
    pieces.push(['toilet', 2.0]);
    if (L >= 7.6) pieces.push(['office', Math.min(3.2, Math.max(2.6, L * 0.2))]);
  }
  // lay the pieces from the ends of the band; the stock room is the rest. A service door in the
  // back wall must open into the stock room, so try the other end and splits too.
  const layout = (startHi, k) => {
    const segs = [];
    const run = (list, from, dir) => {
      let at = from;
      for (const [what, w, withToilet] of list) {
        let next = at + dir * w;
        next = snapCut(B, lineU, r2(next), vb, vf, Math.min(next, next + dir * 0.8), Math.max(next, next + dir * 0.8));
        segs.push({ what, w, withToilet, dir, at, next });
        at = next;
      }
      return at;
    };
    const e1 = run(pieces.slice(0, k), startHi ? u1 : u0, startHi ? -1 : 1);
    const e2 = run(pieces.slice(k), startHi ? u0 : u1, startHi ? 1 : -1);
    return { segs, stock: [Math.min(e1, e2), Math.max(e1, e2)] };
  };
  const backDoor = sv && sv.wall === lineV ? [sv.t - sv.w / 2 - 0.15, sv.t + sv.w / 2 + 0.15] : null;
  const tries = [[!stockHi, pieces.length], [stockHi, pieces.length]];
  for (let k = pieces.length - 1; k >= 1; k--) tries.push([!stockHi, k], [stockHi, k]);
  let lay = null;
  for (const [hi, k] of tries) {
    const L2 = layout(hi, k);
    if (L2.stock[1] - L2.stock[0] < 2.0) continue;
    if (backDoor && (backDoor[0] < L2.stock[0] || backDoor[1] > L2.stock[1])) continue;
    lay = L2;
    break;
  }
  if (!lay) lay = layout(!stockHi, pieces.length);
  const sales = addRoom(P, 0, B, mk(u0, u1, vf, vF), 'sales', 'sales floor');
  let stairRect = null, stairLo = null, blk = null;
  for (const { what, withToilet, dir, at, next } of lay.segs) {
    const a = Math.min(at, next), b = Math.max(at, next);
    if (what === 'toilet') link(P, addRoom(P, 0, B, mk(a, b, vb, vf), 'half_bath', 'toilet'), sales);
    else if (what === 'office') link(P, addRoom(P, 0, B, mk(a, b, vb, vf), 'office', 'office'), sales);
    else {
      // the stair along the back wall; in front of it a stair hall at its low end, then the office
      // (and the toilet when the band is short)
      const sw = 1.1;
      stairRect = mk(a, b, vb, vb + sgn * sw);
      stairLo = addRoom(P, 0, B, stairRect, 'stairs', 'stairs');
      const bottom = dir > 0 ? a : b;
      const h1 = bottom + dir * 1.2;
      const hall = addRoom(P, 0, B, mk(bottom, h1, vb + sgn * sw, vf), 'hall', 'stair hall');
      link(P, hall, sales, 'door', 0.9);
      link(P, hall, stairLo, 'opening', 0.9);
      let c = h1;
      if (withToilet) {
        const t1 = c + dir * 1.6;
        link(P, addRoom(P, 0, B, mk(c, t1, vb + sgn * sw, vf), 'half_bath', 'toilet'), sales);
        c = t1;
      }
      link(P, addRoom(P, 0, B, mk(c, next, vb + sgn * sw, vf), 'office', 'office'), sales);
      blk = { a, b, sw, dir };
    }
  }
  link(P, addRoom(P, 0, B, mk(lay.stock[0], lay.stock[1], vb, vf), 'stock', 'stock room'), sales, 'door', 1.2);
  // the other rects of the footprint: the one with the front door and those on the sales side
  // are sales floor; one with a service door is a back room; the rest are storage
  const holds = (r, f) => {
    const [s0, s1] = f.wall === 'x' ? [r[0], r[2]] : [r[1], r[3]];
    const [p, q] = f.wall === 'x' ? [r[1], r[3]] : [r[0], r[2]];
    return Math.min(Math.abs(s0 - f.c), Math.abs(s1 - f.c)) < 0.6 && f.t - f.w / 2 >= p - 0.05 && f.t + f.w / 2 <= q + 0.05;
  };
  const ahead = (r) => ((alongX ? (r[1] + r[3]) / 2 : (r[0] + r[2]) / 2) - vf) * sgn > 0;
  const extra = rects.slice(1);
  const kindOf = new Map();
  for (const q of extra) {
    if (holds(q.rect, front)) kindOf.set(q, 'front');
    else if (service.some((f) => holds(q.rect, f))) kindOf.set(q, 'back');
  }
  for (let grew = true; grew;) {
    grew = false;
    const salesRects = [sales.rect, ...extra.filter((e) => ['front', 'sales'].includes(kindOf.get(e))).map((e) => e.rect)];
    for (const q of extra) {
      if (kindOf.has(q) || !ahead(q.rect)) continue;
      if (salesRects.some((s) => (sharedWall(q.rect, s)?.len ?? 0) >= 1.0)) { kindOf.set(q, 'sales'); grew = true; }
    }
  }
  const order = extra.slice().sort((p, q) => ['front', 'sales', 'back'].indexOf(kindOf.get(p) ?? 'z') - ['front', 'sales', 'back'].indexOf(kindOf.get(q) ?? 'z'));
  for (const q of order) {
    const k = kindOf.get(q) || 'storage';
    if (k === 'front' || k === 'sales') link(P, addRoom(P, 0, B, q.rect, 'sales', k === 'front' ? 'shop front' : 'front of store'), null, 'opening', 0.9, null, ['sales']);
    else if (k === 'back') link(P, addRoom(P, 0, B, q.rect, 'stock', 'back room'), null, 'door', 1.2, null, ['stock', 'sales', 'hall']);
    else link(P, addRoom(P, 0, B, q.rect, 'storage', 'storage room'), null, 'door', 0.9, null, ['stock', 'hall', 'sales', 'storage']);
  }
  if (!two) return;
  // the flat upstairs: a back zone (kitchen, bathroom and the landing), a hall across, front rooms
  const Bz = Math.max(3.0, Math.min(Bd, 3.6));
  const vz0 = vb + sgn * Bz;
  const vz = snapCut(B, lineV, r2(vz0), u0, u1, Math.min(vz0, vz0 + sgn * 0.8), Math.max(vz0, vz0 + sgn * 0.8));
  const vh0 = vz + sgn * 1.1;
  const vh = snapCut(B, lineV, r2(vh0), u0, u1, Math.min(vh0, vh0 + sgn * 0.5), Math.max(vh0, vh0 + sgn * 0.5));
  const { a, b, sw } = blk;
  const stairUp = addRoom(P, 1, B, stairRect, 'stairs', 'stairs 2');
  const top = blk.dir > 0 ? b : a;
  const landing = addRoom(P, 1, B, mk(a, b, vb + sgn * sw, vz), 'hall', 'landing');
  link(P, landing, stairUp, 'opening', 0.9, top - blk.dir * 0.55);
  const hall = addRoom(P, 1, B, mk(u0, u1, vz, vh), 'hall', 'upstairs hall');
  link(P, landing, hall, 'opening');
  const sides = [[u0, a], [b, u1]].filter(([p, q]) => q - p >= 1.5).sort((p, q) => (q[1] - q[0]) - (p[1] - p[0]));
  const front3 = [['living', 'living room'], ['bedroom', 'bedroom'], ['bedroom', 'bedroom 2']];
  if (sides.length >= 2) {
    link(P, addRoom(P, 1, B, mk(sides[0][0], sides[0][1], vb, vz), 'kitchen', 'kitchen'), hall);
    link(P, addRoom(P, 1, B, mk(sides[1][0], sides[1][1], vb, vz), 'bathroom', 'bathroom'), hall);
  } else if (sides.length === 1 && sides[0][1] - sides[0][0] >= 4.0) {
    // bathroom next to the landing, the kitchen past it
    const [p, q] = sides[0];
    const byLanding = Math.abs(p - b) < 0.05;
    let c = byLanding ? p + 2.0 : q - 2.0;
    c = snapCut(B, lineU, r2(c), vb, vz, c - 0.4, c + 0.4);
    link(P, addRoom(P, 1, B, mk(byLanding ? p : c, byLanding ? c : q, vb, vz), 'bathroom', 'bathroom'), hall);
    link(P, addRoom(P, 1, B, mk(byLanding ? c : p, byLanding ? q : c, vb, vz), 'kitchen', 'kitchen'), hall);
  } else {
    if (sides.length) link(P, addRoom(P, 1, B, mk(sides[0][0], sides[0][1], vb, vz), 'bathroom', 'bathroom'), hall);
    front3.splice(1, 0, ['kitchen', 'kitchen']);
  }
  // front zone: living room and bedrooms (and the kitchen when the back has no room for it)
  const Lf = u1 - u0;
  // a bedroom always: with the kitchen in front, rooms may be narrower
  const n = Math.max(front3[1][0] === 'kitchen' ? 3 : 2, Math.min(front3.length, Math.floor(Lf / (front3[1][0] === 'kitchen' ? 2.6 : 3.0))));
  const names = front3.slice(0, n);
  let prev = u0;
  names.forEach(([kind, name], k) => {
    let c = k === n - 1 ? u1 : u0 + (Lf * (k === 0 ? (n === 2 ? 0.55 : 0.4) : 0.4 + (0.6 * k) / (n - 1)));
    if (k < n - 1) c = snapCut(B, lineU, r2(c), vh, vF, c - 1.2, c + 1.2);
    link(P, addRoom(P, 1, B, mk(prev, c, vh, vF), kind, name), hall);
    prev = c;
  });
  for (const q of rects.slice(1)) link(P, addRoom(P, 1, B, q.rect, 'storage', 'storage room'), null, 'door', 0.9, null, ['hall', 'living', 'kitchen', 'bedroom']);
  P.stairs.push({ lo: stairLo, hi: stairUp, rect: stairRect, rise: B.floor_h, up: (alongX ? (blk.dir > 0 ? '+x' : '-x') : (blk.dir > 0 ? '+z' : '-z')) });
}

// ---- small plans (portables) ----------------------------------------------------------------
// One classroom; a storage room and a toilet at the far end when they fit.
function smallPlan(P, B, use) {
  const { ras } = B;
  const lab = Int32Array.from(ras.inside, (v) => (v ? 1 : 0));
  const rects = cover(ras, lab, 1, 1.0, 1.5).map((rect) => ({ rect }));
  grow(B.poly, rects, 1.0);
  const M = rects[0].rect;
  const door = B.doors[0];
  const alongX = W(M) >= D(M);
  const [u0, u1] = alongX ? [M[0], M[2]] : [M[1], M[3]];
  const [v0, v1] = alongX ? [M[1], M[3]] : [M[0], M[2]];
  const du = alongX ? door.px : door.pz;
  const farHi = Math.abs(du - u0) < Math.abs(du - u1);
  const mk = (a, b, c, d) => (alongX ? [Math.min(a, b), Math.min(c, d), Math.max(a, b), Math.max(c, d)] : [Math.min(c, d), Math.min(a, b), Math.max(c, d), Math.max(a, b)]);
  const band = u1 - u0 >= 8 ? 1.8 : 0;
  let cut = farHi ? u1 - band : u0 + band;
  if (band) cut = snapCut(B, alongX ? 'x' : 'z', r2(cut), v0, v1, cut - 0.6, cut + 0.6);
  const main = addRoom(P, 0, B, farHi ? mk(u0, cut, v0, v1) : mk(cut, u1, v0, v1), 'classroom', use === 'portable' ? 'classroom' : 'main room');
  if (band) {
    const far = farHi ? [cut, u1] : [u0, cut];
    if (v1 - v0 >= 5.4) {
      let m = v0 + (v1 - v0) * 0.55;
      m = snapCut(B, alongX ? 'z' : 'x', r2(m), far[0], far[1], v0 + 2.2, v1 - 2.0);
      link(P, addRoom(P, 0, B, mk(far[0], far[1], v0, m), 'storage', 'storage room'), main);
      link(P, addRoom(P, 0, B, mk(far[0], far[1], m, v1), 'half_bath', 'restroom'), main);
    } else link(P, addRoom(P, 0, B, mk(far[0], far[1], v0, v1), 'storage', 'storage room'), main);
  }
  for (const q of rects.slice(1)) link(P, addRoom(P, 0, B, q.rect, 'storage', 'storage room'), null, 'door', 0.9, null, ['classroom']);
}

// ---- corridor plans (civic, school) --------------------------------------------------------------
// Spine corridors along the long side, cross corridors, a lobby or an entry strip at each outside
// door, rooms in the bands between. The same corridor lines on every floor, so walls stand on
// walls; a floor can keep big rooms ("reserved") where the others have corridors and rooms.
function corridors(B, U) {
  const { ras } = B, g = ras.g;
  const main = largestRect(ras, (k) => ras.inside[k] === 1, 1, 1);
  const M = cellRect(ras, main);
  const axis = W(M) >= D(M) ? 'x' : 'z';
  const vMin = axis === 'x' ? ras.Z0 : ras.X0, vN = axis === 'x' ? ras.nz : ras.nx;
  const uMin = axis === 'x' ? ras.X0 : ras.Z0, uN = axis === 'x' ? ras.nx : ras.nz;
  const any = (kv) => { for (let ku = 0; ku < uN; ku++) if (ras.inside[axis === 'x' ? kv * ras.nx + ku : ku * ras.nx + kv]) return true; return false; };
  let a = 0, b = vN - 1;
  while (a < b && !any(a)) a++;
  while (b > a && !any(b)) b--;
  const V0 = vMin + a * g, V1 = vMin + (b + 1) * g, Lv = V1 - V0;
  const snapG = (v) => vMin + Math.round((v - vMin) / g) * g;
  const spines = [];
  const K = Math.max(1, Math.round(Lv / (2 * U.R + U.C)));
  const single = K === 1 && (Lv - U.C) / 2 < U.Rmin;
  const lineAx = axis === 'x' ? 'z' : 'x'; // a spine side is the line z = c (spines along x)
  const best = (v, C) => {
    let pick = null;
    for (let d = 0; d <= 4.5 + 1e-9; d += g) {
      for (const s of d ? [d, -d] : [0]) {
        for (let m = -4; m <= 4; m++) {
          const dc = m * g;
          if (Math.abs(dc) > 0.6) continue;
          const lo = r3(snapG(v + s)), C2 = Math.max(2 * g, Math.round((C + dc) / g) * g);
          const n = cuts(B, lineAx, lo) + cuts(B, lineAx, r3(lo + C2));
          const sc = n * 100 + Math.abs(s) + Math.abs(dc) * 2;
          if (!pick || sc < pick.sc) pick = { lo, C: C2, sc };
        }
      }
    }
    return pick;
  };
  if (single) {
    // one corridor on the long side with fewer windows
    const near = B.feats.filter((f) => !f.door && f.wall === lineAx && Math.abs(f.c - V0) < 1).length;
    const far = B.feats.filter((f) => !f.door && f.wall === lineAx && Math.abs(f.c - V1) < 1).length;
    spines.push(best(near <= far ? V0 : V1 - U.C, U.C));
  } else {
    const Re = (Lv - K * U.C) / (2 * K);
    for (let k = 0; k < K; k++) spines.push(best(V0 + Re + k * (2 * Re + U.C), U.C));
  }
  const Lu = uN * g;
  const J = K === 1 && Lu < 90 ? 0 : Math.max(0, Math.round(Lu / U.cross) - 1);
  const crosses = [];
  for (let j = 0; j < J; j++) {
    const u = uMin + ((j + 1) * Lu) / (J + 1) - U.C / 2;
    let pick = null;
    for (let d = 0; d <= 4.5 + 1e-9; d += g) for (const s of d ? [d, -d] : [0]) {
      for (let m = -2; m <= 2; m++) {
        const lo = r3(uMin + Math.round((u + s - uMin) / g) * g), C2 = Math.round((U.C + m * g) / g) * g;
        const n = cuts(B, axis, lo) + cuts(B, axis, r3(lo + C2));
        const sc = n * 100 + Math.abs(s) + Math.abs(m * g) * 2;
        if (!pick || sc < pick.sc) pick = { lo, C: C2, sc };
      }
    }
    crosses.push(pick);
  }
  return { axis, M, V0, V1, spines, crosses, single, uMin, uN, vMin, vN };
}

// the biggest rect of cells inside the block within a box (world rect), or null
function boxRect(B, box, minFrac = 0) {
  const { ras } = B, g = ras.g;
  const i1 = Math.max(0, Math.round((box[0] - ras.X0) / g)), i2 = Math.min(ras.nx - 1, Math.round((box[2] - ras.X0) / g) - 1);
  const j1 = Math.max(0, Math.round((box[1] - ras.Z0) / g)), j2 = Math.min(ras.nz - 1, Math.round((box[3] - ras.Z0) / g) - 1);
  if (i2 < i1 || j2 < j1) return null;
  const c = largestRect(ras, (k) => ras.inside[k] === 1, 2, 2, [i1, j1, i2, j2]);
  if (!c) return null;
  const r = cellRect(ras, c);
  return area(r) >= minFrac * area(box) ? r : null;
}

// One floor of a corridor plan: corridor rects, lobbies, reserved rooms and the rects of the
// room bands. reserved: [{ rect, kind, name }] big rooms of this floor (inside the block).
function gridFloor(B, U, N, floor, reserved) {
  const { ras } = B, g = ras.g, nx = ras.nx;
  const lab = Int32Array.from(ras.inside, (v) => (v ? 1 : 0)); // 1 free, 0 out, 2+ taken
  const at = (ku, kv) => (N.axis === 'x' ? kv * nx + ku : ku * nx + kv);
  const mkUV = (u0, u1, v0, v1) => (N.axis === 'x' ? [u0, v0, u1, v1] : [v0, u0, v1, u1]);
  const gx = (x) => r3(ras.X0 + Math.round((x - ras.X0) / g) * g), gz = (z) => r3(ras.Z0 + Math.round((z - ras.Z0) / g) * g);
  let id = 2;
  const out = { halls: [], lobbies: [], reserved: [], regions: [] };
  const take = (rect, val) => {
    let n = 0;
    for (let j = Math.round((rect[1] - ras.Z0) / g); j < Math.round((rect[3] - ras.Z0) / g); j++) {
      for (let i = Math.round((rect[0] - ras.X0) / g); i < Math.round((rect[2] - ras.X0) / g); i++) {
        if (i >= 0 && j >= 0 && i < nx && j < ras.nz && lab[j * nx + i] === 1) { lab[j * nx + i] = val; n++; }
      }
    }
    return n;
  };
  for (const q of reserved) { take(q.rect, id++); out.reserved.push({ ...q, rect: q.rect.slice() }); }
  // lobbies and entry strips first: from each outside door in to a corridor (ground floor)
  if (floor === 0) {
    for (const f of B.doors) {
      const main = f === B.doors[0] || f.src.map === 0 || f.src.kind === 'double';
      const wid = main ? U.lobby : Math.max(U.C, f.w + 1.4);
      const inX = f.wall === 'z'; // the strip runs along z
      const sgn = Math.sign(inX ? f.nz : f.nx);
      const alongSpines = (N.axis === 'z') === inX;
      const across = alongSpines ? N.crosses : N.spines, beside = alongSpines ? N.spines : N.crosses;
      let L = Infinity;
      for (const s of across) {
        const a = (s.lo - f.c) * sgn, b = (s.lo + s.C - f.c) * sgn;
        const near = Math.min(a, b), far = Math.max(a, b);
        if (near >= -0.01 && near < L) L = near;
        if (near < -0.01 && far > 0) L = 0;
      }
      const Lmin = main ? Math.min(U.lobby, 8) : 2.5;
      if (!(L >= Lmin && L <= 30)) L = Lmin;
      let t0 = f.t - wid / 2, t1 = f.t + wid / 2;
      for (const s of beside) {
        if (s.lo >= t1 - 0.01 && s.lo - t1 < 4) t1 = s.lo;
        if (s.lo + s.C <= t0 + 0.01 && t0 - (s.lo + s.C) < 4) t0 = s.lo + s.C;
      }
      const c0 = f.c, c1 = f.c + sgn * L;
      const lineT = inX ? 'x' : 'z', gt = inX ? gx : gz;
      t0 = gt(t0); t1 = gt(t1);
      t0 = snapCut(B, lineT, t0, Math.min(c0, c1), Math.max(c0, c1), t0 - 1.5, Math.min(t0 + 1.5, f.t - f.w / 2 - 0.3), g);
      t1 = snapCut(B, lineT, t1, Math.min(c0, c1), Math.max(c0, c1), Math.max(t1 - 1.5, f.t + f.w / 2 + 0.3), t1 + 1.5, g);
      const rect = inX ? [t0, gz(Math.min(c0, c1)), t1, gz(Math.max(c0, c1))] : [gx(Math.min(c0, c1)), t0, gx(Math.max(c0, c1)), t1];
      if (inX && sgn < 0) rect[3] = Math.max(rect[3], r3(ras.Z0 + Math.ceil((c0 - ras.Z0) / g) * g));
      if (inX && sgn > 0) rect[1] = Math.min(rect[1], r3(ras.Z0 + Math.floor((c0 - ras.Z0) / g) * g));
      if (!inX && sgn < 0) rect[2] = Math.max(rect[2], r3(ras.X0 + Math.ceil((c0 - ras.X0) / g) * g));
      if (!inX && sgn > 0) rect[0] = Math.min(rect[0], r3(ras.X0 + Math.floor((c0 - ras.X0) / g) * g));
      take(rect, id);
      const cells = cover(ras, lab, id, 0.5, 0.5);
      id++;
      if (cells.length) out.lobbies.push({ rect: cells[0], door: f, main });
    }
  }
  // spines and cross corridors: runs where the whole corridor width is free
  const runs = (k1, k2, alongU) => {
    const res = [];
    const n = alongU ? N.uN : N.vN;
    let s = null;
    for (let t = 0; t <= n; t++) {
      let full = t < n;
      for (let k = k1; full && k <= k2; k++) full = lab[alongU ? at(t, k) : at(k, t)] === 1;
      if (full && s === null) s = t;
      if (!full && s !== null) { res.push([s, t - 1]); s = null; }
    }
    return res;
  };
  for (const sp of N.spines) {
    const k1 = Math.round((sp.lo - N.vMin) / g), k2 = k1 + Math.round(sp.C / g) - 1;
    for (const [s, e] of runs(k1, k2, true)) {
      if ((e - s + 1) * g < 2) continue;
      const rect = mkUV(N.uMin + s * g, N.uMin + (e + 1) * g, N.vMin + k1 * g, N.vMin + (k2 + 1) * g).map(r3);
      take(rect, id); out.halls.push({ rect, id: id++ });
    }
  }
  for (const cr of N.crosses) {
    const k1 = Math.round((cr.lo - N.uMin) / g), k2 = k1 + Math.round(cr.C / g) - 1;
    for (const [s, e] of runs(k1, k2, false)) {
      const rect = mkUV(N.uMin + k1 * g, N.uMin + (k2 + 1) * g, N.vMin + s * g, N.vMin + (e + 1) * g).map(r3);
      if ((e - s + 1) * g < 1.5 || ![...out.halls, ...out.lobbies].some((h) => sharedWall(h.rect, rect))) continue;
      take(rect, id); out.halls.push({ rect, id: id++ });
    }
  }
  // room bands: connected parts of the free cells, cut in rects
  const seen = new Uint8Array(nx * ras.nz);
  for (let k = 0; k < lab.length; k++) {
    if (lab[k] !== 1 || seen[k]) continue;
    const q = [k];
    seen[k] = 1;
    let i1 = nx, i2 = 0, j1 = ras.nz, j2 = 0;
    const cellsK = [];
    while (q.length) {
      const c = q.pop();
      cellsK.push(c);
      const i = c % nx, j = (c - i) / nx;
      i1 = Math.min(i1, i); i2 = Math.max(i2, i); j1 = Math.min(j1, j); j2 = Math.max(j2, j);
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const a = i + di, b = j + dj;
        if (a < 0 || b < 0 || a >= nx || b >= ras.nz) continue;
        const n = b * nx + a;
        if (lab[n] === 1 && !seen[n]) { seen[n] = 1; q.push(n); }
      }
    }
    for (const c of cellsK) lab[c] = id;
    for (const rect of cover(ras, lab, id, 1.0, 2.0, [i1, j1, i2, j2])) out.regions.push(rect);
    id++;
  }
  const all = [...out.halls, ...out.lobbies, ...out.reserved, ...out.regions.map((rect) => ({ rect }))];
  const regs = all.slice(out.halls.length + out.lobbies.length + out.reserved.length);
  grow(B.poly, all, Math.max(1.0, g * 2));
  out.regions = regs.map((q) => q.rect);
  return out;
}

// The sides of a rect that touch corridors: { x1, x2, z1, z2 } lengths.
function contacts(rect, halls) {
  const s = { x1: 0, x2: 0, z1: 0, z2: 0 };
  for (const h of halls) {
    const w = sharedWall(rect, h);
    if (!w) continue;
    const side = w.wall === 'x' ? (Math.abs(w.c - rect[0]) < 0.05 ? 'x1' : 'x2') : (Math.abs(w.c - rect[1]) < 0.05 ? 'z1' : 'z2');
    s[side] += w.len;
  }
  return s;
}

// A row of rooms: { rect, face: the side on the corridor (or null), ax: the rooms are in a line
// along x or z }. A band between two corridors is split back to back.
function rowsOf(B, U, rect, halls) {
  const s = contacts(rect, halls);
  const ax = s.z1 + s.z2 >= s.x1 + s.x2 ? 'x' : 'z';
  const [p, q] = ax === 'x' ? ['z1', 'z2'] : ['x1', 'x2'];
  const depth = ax === 'x' ? D(rect) : W(rect);
  if (s[p] >= 2 && s[q] >= 2 && depth >= 2 * U.Rmin) {
    let m = ax === 'x' ? (rect[1] + rect[3]) / 2 : (rect[0] + rect[2]) / 2;
    const [a0, a1] = ax === 'x' ? [rect[0], rect[2]] : [rect[1], rect[3]];
    m = snapCut(B, ax === 'x' ? 'z' : 'x', r2(m), a0, a1, m - depth * 0.15, m + depth * 0.15);
    const A = rect.slice(), Bq = rect.slice();
    if (ax === 'x') { A[3] = m; Bq[1] = m; } else { A[2] = m; Bq[0] = m; }
    return [{ rect: A, face: p, ax }, { rect: Bq, face: q, ax }];
  }
  const face = s[p] || s[q] ? (s[p] >= s[q] ? p : q) : (s.x1 || s.x2 || s.z1 || s.z2 ? Object.keys(s).sort((m, n) => s[n] - s[m])[0] : null);
  const ax2 = face && face[0] === 'x' ? 'z' : face ? 'x' : ax;
  return [{ rect, face, ax: ax2 }];
}

// Cut a row into rooms about `bay` wide, at gaps between windows.
function cutRow(B, row, bay, bayMin) {
  const r = row.rect;
  const [u0, u1] = row.ax === 'x' ? [r[0], r[2]] : [r[1], r[3]];
  const [v0, v1] = row.ax === 'x' ? [r[1], r[3]] : [r[0], r[2]];
  const L = u1 - u0;
  const n = Math.max(1, Math.round(L / bay));
  const step = L / n;
  const out = [];
  const axis = row.ax === 'x' ? 'x' : 'z';
  // a corner of the outer wall near the row: a cut on its line lets the rooms on both sides
  // reach the wall (no slivers at a step in the wall)
  const corners = [];
  for (const p of B.poly) {
    const [pu, pv] = row.ax === 'x' ? p : [p[1], p[0]];
    if (pv < Math.min(v0, v1) - 1.5 || pv > Math.max(v0, v1) + 1.5) continue;
    for (const c of [pu - WALL, pu + WALL]) if (c > u0 + 0.9 && c < u1 - 0.9) corners.push(r3(c));
  }
  let prev = u0;
  for (let k = 1; k <= n; k++) {
    let c = k === n ? u1 : u0 + k * step;
    if (k < n) {
      const lo = Math.max(prev + bayMin * 0.6, c - step * 0.35), hi = Math.min(u1 - bayMin * 0.6, c + step * 0.35);
      const near = corners.filter((q) => q >= lo && q <= hi && !cuts(B, axis, q, v0, v1)).sort((p, q) => Math.abs(p - c) - Math.abs(q - c))[0];
      c = near !== undefined ? near : snapCut(B, axis, r2(c), v0, v1, lo, hi);
    }
    out.push(row.ax === 'x' ? [prev, v0, c, v1] : [v0, prev, v1, c]);
    prev = c;
  }
  return out;
}

// Split a rect in two along `alongX` at `frac` (off the windows): [a, b].
function splitRect(B, rect, frac, alongX = W(rect) >= D(rect)) {
  const [u0, u1] = alongX ? [rect[0], rect[2]] : [rect[1], rect[3]];
  const [v0, v1] = alongX ? [rect[1], rect[3]] : [rect[0], rect[2]];
  let c = u0 + (u1 - u0) * frac;
  c = snapCut(B, alongX ? 'x' : 'z', r2(c), v0, v1, u0 + 1.0, u1 - 1.0);
  return alongX ? [[u0, v0, c, v1], [c, v0, u1, v1]] : [[v0, u0, v1, c], [v0, c, v1, u1]];
}

const center = (r) => [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2];
function dist(a, b) { const [p, q] = center(a), [s, t] = center(b); return Math.hypot(p - s, q - t); }

// Big rooms that span a spine corridor and its two bands, between two cross corridors.
function slots(B, N) {
  const out = [];
  const K = N.spines.length, g = B.ras.g;
  const ends = [N.uMin, ...N.crosses.flatMap((c) => [c.lo, r3(c.lo + c.C)]), N.uMin + N.uN * g];
  const mkUV = (u0, u1, v0, v1) => (N.axis === 'x' ? [u0, v0, u1, v1] : [v0, u0, v1, u1]);
  for (let k = 0; k < K && K > 1; k++) {
    const v0 = k > 0 ? r3(N.spines[k - 1].lo + N.spines[k - 1].C) : N.V0;
    const v1 = k < K - 1 ? N.spines[k + 1].lo : N.V1;
    for (let j = 0; j + 1 < ends.length; j += 2) {
      const box = mkUV(ends[j], ends[j + 1], v0, v1);
      const r = boxRect(B, box, 0.75);
      if (r && Math.min(W(r), D(r)) >= 20) out.push({ rect: r, k, j });
    }
  }
  return out;
}

function gridPlan(P, B, U, use, rnd, isMain) {
  const N = corridors(B, U);
  const g = B.ras.g;
  const fd = B.doors[0];
  const door = fd ? [fd.px, fd.pz, fd.px, fd.pz] : [0, 0, 0, 0];
  const reserved = Array.from({ length: B.stories }, () => []);
  if (use === 'civic' && isMain) {
    // the far end: an assembly hall across the corridor on the ground floor
    const du = N.axis === 'x' ? fd.px : fd.pz;
    const [u0, u1] = N.axis === 'x' ? [N.M[0], N.M[2]] : [N.M[1], N.M[3]];
    const len = Math.min(16, Math.max(10, (u1 - u0) * 0.2));
    const hi = Math.abs(u1 - du) > Math.abs(du - u0);
    let c = N.uMin + Math.round(((hi ? u1 - len : u0 + len) - N.uMin) / g) * g;
    c = snapCut(B, N.axis === 'x' ? 'x' : 'z', r3(c), null, null, c - 2, c + 2, g);
    const box = N.axis === 'x' ? (hi ? [c, N.V0, u1, N.V1] : [u0, N.V0, c, N.V1]) : (hi ? [N.V0, c, N.V1, u1] : [N.V0, u0, N.V1, c]);
    const r = boxRect(B, box, 0.5);
    if (r) reserved[0].push({ rect: r, kind: 'assembly', name: 'assembly hall' });
  }
  if (use === 'school' && isMain) {
    // gym far from the door, cafeteria and auditorium near it; above: the auxiliary gym and the library
    const S = slots(B, N);
    const pick = (pred, by) => { const s = S.filter(pred).sort(by)[0]; if (s) S.splice(S.indexOf(s), 1); return s; };
    const near = (p, q) => dist(p.rect, door) - dist(q.rect, door);
    const gym = pick((s) => area(s.rect) >= 900, (p, q) => -near(p, q));
    const free = (s) => [gym].filter(Boolean).every((o) => !sharedWall(o.rect, s.rect) && overlap(o.rect, s.rect) < 0.01);
    const caf = pick((s) => area(s.rect) >= 600 && free(s), near);
    const aud = pick((s) => area(s.rect) >= 600 && free(s) && (!caf || overlap(caf.rect, s.rect) < 0.01), near);
    if (gym) { reserved[0].push({ rect: gym.rect, kind: 'gym', name: 'gym' }); if (B.stories > 1) reserved[1].push({ rect: gym.rect, kind: 'gym', name: 'auxiliary gym' }); }
    if (caf) { reserved[0].push({ rect: caf.rect, kind: 'cafeteria', name: 'cafeteria' }); if (B.stories > 1) reserved[1].push({ rect: caf.rect, kind: 'library', name: 'library' }); }
    if (aud) {
      // the auditorium: 32 m of the slot at the end toward the door
      const r = aud.rect.slice();
      const ax = N.axis === 'x' ? 0 : 1;
      if (r[ax + 2] - r[ax] > 34) {
        const toLo = Math.abs(r[ax] - door[ax]) < Math.abs(r[ax + 2] - door[ax]);
        if (toLo) r[ax + 2] = r3(r[ax] + 32); else r[ax] = r3(r[ax + 2] - 32);
        const lineAx = ax === 0 ? 'x' : 'z';
        const cut = toLo ? r[ax + 2] : r[ax];
        const s2 = snapCut(B, lineAx, cut, null, null, cut - 3, cut + 3, g);
        if (toLo) r[ax + 2] = s2; else r[ax] = s2;
      }
      reserved[0].push({ rect: r, kind: 'assembly', name: 'auditorium' });
    }
  }
  const floors = [];
  for (let f = 0; f < B.stories; f++) floors.push(gridFloor(B, U, N, f, reserved[f]));
  // stairs: the same place on every floor, in a band next to a corridor, spread out
  const nStairs = B.stories > 1 ? Math.max(use === 'school' && B.A > 3000 ? Math.round(B.A / 2600) : 1, B.A > 600 ? 2 : 1) : 0;
  const Ls = flightLen(B.floor_h), Wp = 1.2;
  const stairs = [];
  if (nStairs) {
    const top = floors[floors.length - 1];
    const cands = [];
    for (const rect of top.regions) {
      for (const row of rowsOf(B, U, rect, top.halls.map((h) => h.rect))) {
        if (!row.face) continue;
        const [u0, u1] = row.ax === 'x' ? [row.rect[0], row.rect[2]] : [row.rect[1], row.rect[3]];
        const [v0, v1] = row.ax === 'x' ? [row.rect[1], row.rect[3]] : [row.rect[0], row.rect[2]];
        if (u1 - u0 < Ls + Wp + 0.5 || v1 - v0 < U.sw + 0.2) continue;
        const lineAx = row.ax === 'x' ? 'x' : 'z';
        for (let p = u0; p <= u1 - (Ls + Wp) + 1e-6; p += U.bay / 2) {
          for (const p0 of [r3(p), r3(u1 - (Ls + Wp))]) {
            const p1 = r3(p0 + Ls + Wp);
            if (p0 < u0 - 1e-6 || p1 > u1 + 1e-6) continue;
            if ((p0 > u0 + 0.01 && p0 - u0 < 3) || (p1 < u1 - 0.01 && u1 - p1 < 3)) continue; // no thin rest
            if ((p0 > u0 + 0.01 && cuts(B, lineAx, p0, v0, v1)) || (p1 < u1 - 0.01 && cuts(B, lineAx, p1, v0, v1))) continue;
            const piece = row.ax === 'x' ? [p0, v0, p1, v1] : [v0, p0, v1, p1];
            if (!floors.every((fl) => fl.regions.some((q) => q[0] <= piece[0] + 0.01 && q[1] <= piece[1] + 0.01 && q[2] >= piece[2] - 0.01 && q[3] >= piece[3] - 0.01))) continue;
            cands.push({ piece, row, hiEnd: p1 >= u1 - 0.01 && p0 > u0 + 0.01 });
          }
        }
      }
    }
    for (let k = 0; k < nStairs && cands.length; k++) {
      const score = (c) => (stairs.length ? Math.min(...stairs.map((s) => dist(s.piece, c.piece))) : -dist(c.piece, door));
      cands.sort((p, q) => score(q) - score(p));
      let c = cands.shift();
      while (c && stairs.some((s) => overlap(s.piece, c.piece) > 0.01 || sharedWall(s.piece, c.piece))) c = cands.shift();
      if (c) stairs.push(c);
    }
  }
  return { N, floors, stairs, Ls, Wp };
}

// ---- rooms of a corridor plan ------------------------------------------------------------------
function gridRooms(P, B, U, G, use, rnd, isMain) {
  const { floors, stairs, Wp } = G;
  const lowStair = [];
  for (let f = 0; f < floors.length; f++) {
    const F = floors[f];
    for (const h of F.halls) addRoom(P, f, B, h.rect, 'hall', 'hall');
    const lobbies = F.lobbies.map((l) => addRoom(P, f, B, l.rect, l.main ? 'lobby' : 'entry', l.main ? 'lobby' : 'entrance'));
    const big = F.reserved.map((q) => {
      const r = addRoom(P, f, B, q.rect, q.kind, q.name);
      link(P, r, 'corridor', 'door', 1.8);
      link(P, r, 'corridor2', 'door', 1.8);
      return r;
    });
    const hallRects = P.rooms.filter((r) => r.floor === f && r.block === B.bi && ['hall', 'lobby', 'entry'].includes(r.kind)).map((r) => r.rect);
    let regions = F.regions.map((r) => r.slice());
    stairs.forEach((s, k) => {
      const i = regions.findIndex((q) => q[0] <= s.piece[0] + 0.01 && q[1] <= s.piece[1] + 0.01 && q[2] >= s.piece[2] - 0.01 && q[3] >= s.piece[3] - 0.01);
      if (i < 0) { P.problems.push(`stair ${k} has no room on floor ${f}`); return; }
      const q = regions[i];
      regions.splice(i, 1);
      const rest = [];
      if (s.piece[0] > q[0] + 0.05) rest.push([q[0], q[1], s.piece[0], q[3]]);
      if (s.piece[2] < q[2] - 0.05) rest.push([s.piece[2], q[1], q[2], q[3]]);
      const x0 = Math.max(q[0], s.piece[0]), x1 = Math.min(q[2], s.piece[2]);
      if (s.piece[1] > q[1] + 0.05) rest.push([x0, q[1], x1, s.piece[1]]);
      if (s.piece[3] < q[3] - 0.05) rest.push([x0, s.piece[3], x1, q[3]]);
      regions.push(...rest.filter((r) => W(r) >= 0.9 && D(r) >= 0.9));
      // the stair along the corridor face, a passage beside it, a store room behind both
      const { row } = s, ax = row.ax, face = row.face, p = s.piece;
      const [u0, u1] = ax === 'x' ? [p[0], p[2]] : [p[1], p[3]];
      const [v0, v1] = ax === 'x' ? [p[1], p[3]] : [p[0], p[2]];
      const faceLo = face.endsWith('1');
      const vf = faceLo ? v0 : v1, sg = faceLo ? 1 : -1, vfar = faceLo ? v1 : v0;
      const dep = v1 - v0;
      const sw = dep - U.sw < 1.8 ? dep : U.sw;
      const mk = (a, b, c, d) => (ax === 'x' ? [Math.min(a, b), Math.min(c, d), Math.max(a, b), Math.max(c, d)] : [Math.min(c, d), Math.min(a, b), Math.max(c, d), Math.max(a, b)]);
      const atLo = !s.hiEnd; // the stair at the low u end, the passage at the high end
      const su0 = atLo ? u0 : u0 + Wp, su1 = atLo ? u1 - Wp : u1;
      const pu0 = atLo ? u1 - Wp : u0, pu1 = atLo ? u1 : u0 + Wp;
      const sr = mk(su0, su1, vf, vf + sg * sw);
      const st = addRoom(P, f, B, sr, 'stairs', 'stairs');
      const pas = addRoom(P, f, B, mk(pu0, pu1, vf, vf + sg * sw), 'hall', 'stair hall');
      // a flight goes up from its landing at the passage end: off it at the far end upstairs
      const lowEnd = atLo ? su1 : su0;
      if (f > 0) P.stairs.push({ lo: lowStair[k], hi: st, rect: sr, rise: B.floor_h, up: ax === 'x' ? (atLo ? '-x' : '+x') : (atLo ? '-z' : '+z') });
      lowStair[k] = st;
      const openAt = f === 0 ? lowEnd + (atLo ? -0.55 : 0.55) : (atLo ? su0 + 0.55 : su1 - 0.55);
      link(P, st, 'corridor', 'opening', 0.9, openAt);
      link(P, pas, 'corridor', 'opening', Wp - 0.3, null);
      if (sw < dep - 0.05) link(P, addRoom(P, f, B, mk(u0, u1, vf + sg * sw, vfar), 'storage', use === 'school' ? 'custodian closet' : 'storage'), pas);
    });
    const rows = regions.flatMap((rect) => rowsOf(B, U, rect, hallRects));
    const bays = [];
    for (const row of rows) for (const rect of cutRow(B, row, U.bay, U.bayMin)) bays.push({ rect, row, a: area(rect) });
    const ref = lobbies[0]?.rect || (B.doors[0] ? [B.doors[0].px, B.doors[0].pz, B.doors[0].px, B.doors[0].pz] : big[0]?.rect || [0, 0, 0, 0]);
    const list = use === 'school' ? schoolRooms(P, B, U, f, bays, ref, big, rnd, isMain) : civicRooms(P, B, U, f, bays, ref, big, rnd, isMain);
    for (const q of list) {
      // a strip too narrow for its use is a store room (and may merge into the rooms beside it)
      if (!['storage', 'closet', 'restroom', 'half_bath'].includes(q.kind) && Math.min(W(q.rect), D(q.rect)) < 2.2) {
        Object.assign(q, area(q.rect) < 5 ? { kind: 'closet', name: 'closet' } : { kind: 'storage', name: 'storage room' }, { numbered: false });
      }
      const r = addRoom(P, f, B, q.rect, q.kind, null);
      setName(P, r, q.name, q.numbered);
      const bigRoom = area(q.rect) > 120;
      link(P, r, 'corridor', 'door', bigRoom ? 1.8 : 0.9);
      if (bigRoom) link(P, r, 'corridor2', 'door', 1.8);
    }
    absorbStrips(P, B, f);
    // rooms reach the outer wall where a row stopped short of it (a step in the wall)
    grow(B.poly, P.rooms.filter((r) => r.floor === f && r.block === B.bi), 1.0, (r) => r.kind === 'stairs');
  }
}

// A long thin store room (a strip left along a wall) gives its space to the rooms beside it: each
// takes the part of the strip along it, stretched to its own length where that space is free.
function absorbStrips(P, B, f) {
  const mine = () => P.rooms.filter((r) => r.floor === f && r.block === B.bi);
  for (const T of mine().filter((r) => ['storage', 'closet'].includes(r.kind) && Math.min(W(r.rect), D(r.rect)) < 2.2 && Math.max(W(r.rect), D(r.rect)) > 4)) {
    const alongX = W(T.rect) >= D(T.rect);
    const [a0, a1] = alongX ? [T.rect[0], T.rect[2]] : [T.rect[1], T.rect[3]];
    const side = mine().filter((r) => r !== T && !['stairs', 'hall', 'lobby', 'entry'].includes(r.kind)).filter((N) => {
      const sw = sharedWall(T.rect, N.rect);
      return sw && (sw.wall === 'z') === alongX;
    });
    // one side of the strip only (the rooms on its long side away from the wall)
    const c = (N) => (alongX ? (N.rect[1] > T.rect[1] ? 1 : 0) : (N.rect[0] > T.rect[0] ? 1 : 0));
    for (const s of [0, 1]) {
      const Ns = side.filter((N) => c(N) === s).sort((p, q) => (alongX ? p.rect[0] - q.rect[0] : p.rect[1] - q.rect[1]));
      if (!Ns.length) continue;
      const spans = Ns.map((N) => (alongX ? [N.rect[0], N.rect[2]] : [N.rect[1], N.rect[3]]));
      // the rooms side by side must cover the strip with no hole
      let at = a0, ok = spans[0][0] <= a0 + 0.02;
      for (const [b0, b1] of spans) { if (b0 > at + 0.02) ok = false; at = Math.max(at, b1); }
      if (!ok || at < a1 - 0.02) continue;
      // each room takes the strip beside it; where it runs past the strip's end into a space that
      // is not free (or not inside the walls), it is cut back to the strip's end (by at most 0.5 m)
      const free = (g) => rectWallDist(B.poly, g) >= WALL - 0.02 && !mine().some((o) => o !== T && !Ns.includes(o) && overlap(o.rect, g) > 1e-4);
      const strip = (b0, b1) => (alongX ? [b0, T.rect[1], b1, T.rect[3]] : [T.rect[0], b0, T.rect[2], b1]);
      let bad = false;
      const news = Ns.map((N, i) => {
        let [b0, b1] = spans[i];
        if (b0 < a0 - 0.02 && !free(strip(b0, a0))) { if (a0 - b0 > 0.5) bad = true; b0 = a0; }
        if (b1 > a1 + 0.02 && !free(strip(a1, b1))) { if (b1 - a1 > 0.5) bad = true; b1 = a1; }
        const u = N.rect.slice();
        if (alongX) { u[0] = b0; u[2] = b1; u[1] = Math.min(u[1], T.rect[1]); u[3] = Math.max(u[3], T.rect[3]); } else { u[1] = b0; u[3] = b1; u[0] = Math.min(u[0], T.rect[0]); u[2] = Math.max(u[2], T.rect[2]); }
        return { N, u };
      });
      if (bad || news.some(({ u }) => Math.min(W(u), D(u)) < 0.9)) continue;
      for (const { N, u } of news) N.rect = u.map(r3);
      P.rooms.splice(P.rooms.indexOf(T), 1);
      P.used.delete(T.name);
      P.links = P.links.filter((L) => L.a !== T);
      for (const L of P.links) if (L.b === T) L.b = Ns[0];
      break;
    }
  }
}

// two bays of one row joined into one room
function joinBays(pool, pick) {
  for (const c of pick) {
    const d = pool.find((q) => q !== c && q.row === c.row && sharedWall(q.rect, c.rect));
    if (!d) continue;
    const R = [Math.min(c.rect[0], d.rect[0]), Math.min(c.rect[1], d.rect[1]), Math.max(c.rect[2], d.rect[2]), Math.max(c.rect[3], d.rect[3])];
    return { rect: R, used: [c, d] };
  }
  return null;
}

function schoolRooms(P, B, U, f, bays, ref, big, rnd, isMain) {
  let pool = bays.slice();
  const out = [];
  const drop = (c) => { pool = pool.filter((q) => q !== c); };
  const nearest = (to, pred) => pool.filter(pred).sort((p, q) => dist(p.rect, to) - dist(q.rect, to))[0];
  if (isMain && f === 0) {
    const gym = big.find((r) => r.name === 'gym'), caf = big.find((r) => r.kind === 'cafeteria');
    if (caf) { const c = nearest(caf.rect, (q) => q.a >= 40); if (c) { drop(c); out.push({ rect: c.rect, kind: 'kitchen', name: 'kitchen' }); } }
    if (gym) {
      for (const [kind, name] of [['locker_room', "boys' locker room"], ['locker_room', "girls' locker room"], ['gym', 'weight room']]) {
        const c = nearest(gym.rect, (q) => q.a >= 40);
        if (c) { drop(c); out.push({ rect: c.rect, kind, name }); }
      }
    }
    // shops and music rooms: two bays joined, away from the lobby
    for (const [kind, name] of [['workshop', 'wood shop'], ['workshop', 'auto shop'], ['music', 'band room'], ['music', 'choir room']]) {
      const far = pool.filter((q) => q.a >= 50 && q.row.face).sort((p, q) => dist(q.rect, ref) - dist(p.rect, ref) + (rnd() - 0.5) * 30);
      const j = joinBays(pool, far);
      if (!j) continue;
      j.used.forEach(drop);
      out.push({ rect: j.rect, kind, name });
    }
    // the main office and its rooms: the bays nearest the lobby
    for (const name of ['main office', "principal's office", "nurse's office", 'counseling office', 'attendance office']) {
      const c = nearest(ref, (q) => q.a >= 12);
      if (c) { drop(c); out.push({ rect: c.rect, kind: 'office', name }); }
    }
  }
  if (f === 0 && !isMain) {
    const c = nearest(ref, (q) => q.a >= 12);
    if (c) { drop(c); out.push({ rect: c.rect, kind: 'office', name: 'teachers\' workroom' }); }
  }
  // restrooms: a pair about every U.wc metres (a bay cut in two)
  const wc = [];
  for (const c of pool.slice().sort((p, q) => dist(p.rect, ref) - dist(q.rect, ref))) {
    if (c.a < 30 || c.a > 120) continue;
    if (wc.some((q) => dist(q.rect, c.rect) < U.wc)) continue;
    wc.push(c);
  }
  for (const c of wc) {
    drop(c);
    const [a, b] = splitRect(B, c.rect, 0.5, c.row.ax === 'x');
    out.push({ rect: a, kind: 'restroom', name: "boys' restroom" }, { rect: b, kind: 'restroom', name: "girls' restroom" });
  }
  // the rest: classrooms (some are labs and special rooms), small bays are storage
  // room numbers: floor digit and two digits; a building of more than one block (or a floor of
  // more than 99 classrooms) puts a wing letter in front: 'classroom B104'
  const number = () => {
    const key = `${B.bi}:${f}`;
    const k = (P.num[key] = (P.num[key] || 0) + 1);
    const o = Math.floor((k - 1) / 99), wk = `${B.bi}:${o}`;
    if (!P.wings.has(wk)) P.wings.set(wk, String.fromCharCode(65 + P.wings.size));
    const letter = P.blocks > 1 || o > 0 ? P.wings.get(wk) : '';
    return `classroom ${letter}${(f + 1) * 100 + ((k - 1) % 99) + 1}`;
  };
  let labs = f === 1 ? 4 : isMain ? 2 : 1;
  const special = isMain ? (f === 0 ? ['art room', 'health room', 'special education room'] : ['computer lab', 'art room 2', 'language lab']) : [];
  for (const c of pool.sort((p, q) => dist(p.rect, ref) - dist(q.rect, ref))) {
    if (c.a < 8) out.push({ rect: c.rect, kind: 'closet', name: 'closet' });
    else if (c.a < 30) out.push({ rect: c.rect, kind: 'storage', name: 'storage room' });
    else if (labs > 0 && c.a >= 55 && c.row.face && rnd() < 0.25) { labs--; out.push({ rect: c.rect, kind: 'lab', name: 'science lab' }); }
    else if (special.length && c.a >= 55 && rnd() < 0.2) out.push({ rect: c.rect, kind: 'classroom', name: special.shift() });
    else out.push({ rect: c.rect, kind: 'classroom', name: number(), numbered: true });
  }
  return out;
}

function civicRooms(P, B, U, f, bays, ref, big, rnd, isMain) {
  let pool = bays.slice();
  const out = [];
  const near = (p, q) => dist(p.rect, ref) - dist(q.rect, ref);
  const take = (pred, by = near) => { const c = pool.filter(pred).sort(by)[0]; if (c) pool = pool.filter((q) => q !== c); return c; };
  for (const name of ["men's restroom", "women's restroom"]) {
    const c = take((q) => q.a >= 7 && q.a <= 40);
    if (c) out.push({ rect: c.rect, kind: 'restroom', name });
  }
  if (f === 0 && big.length) {
    const c = take((q) => q.a >= 10, (p, q) => dist(p.rect, big[0].rect) - dist(q.rect, big[0].rect));
    if (c) out.push({ rect: c.rect, kind: 'kitchen', name: 'kitchen' });
  }
  const meet = (name) => {
    const j = joinBays(pool, pool.slice().sort((p, q) => -near(p, q)));
    if (!j) return;
    pool = pool.filter((q) => !j.used.includes(q));
    out.push({ rect: j.rect, kind: 'meeting', name });
  };
  meet(f === 0 ? 'meeting room' : 'conference room');
  if (f === 0) { const c = take((q) => q.a >= 8); if (c) out.push({ rect: c.rect, kind: 'office', name: 'reception office' }); }
  if (f === 1) { const c = take((q) => q.a >= 8); if (c) out.push({ rect: c.rect, kind: 'storage', name: 'records room' }); }
  // offices, and now and then a room of another use
  const other = [['storage', 'file room'], ['kitchen', 'break room'], ['meeting', 'small meeting room'], ['storage', 'copy room'], ['storage', 'mail room']];
  let k = 0;
  for (const c of pool.sort(near)) {
    if (c.a < 5) out.push({ rect: c.rect, kind: 'closet', name: "janitor's closet" });
    else if (c.a < 9) out.push({ rect: c.rect, kind: 'storage', name: 'storage room' });
    else if (++k % 5 === 0 && other.length) { const [kind, name] = other.shift(); out.push({ rect: c.rect, kind, name }); }
    else out.push({ rect: c.rect, kind: 'office', name: 'office' });
  }
  return out;
}

// ---- doors, windows, outside doors ----------------------------------------------------------------
const OPEN = ['hall', 'lobby', 'entry'];
const NO_PASS = ['stairs', 'half_bath', 'bathroom', 'restroom', 'closet'];
function placeDoor(sw, w, at) {
  const span = sw.t1 - sw.t0;
  let ww = w;
  if (span < ww + 0.4) ww = r2(Math.max(0.7, span - 0.4));
  if (span < ww + 0.2) return null;
  const lo = sw.t0 + 0.2 + ww / 2, hi = sw.t1 - 0.2 - ww / 2;
  const t = at === null || at === undefined ? (lo + hi) / 2 : Math.min(hi, Math.max(lo, at));
  return { t: r2(t), w: ww };
}
function freeSpot(doors, d, sw) {
  const clash = (t) => doors.some((o) => o.floor === d.floor && o.wall === d.wall && Math.abs(o.c - d.c) < 0.05 && Math.abs(o.t - t) < (o.w + d.w) / 2 + 0.1);
  if (!clash(d.t)) return d.t;
  for (let s = sw.t0 + 0.2 + d.w / 2; s <= sw.t1 - 0.2 - d.w / 2 + 1e-9; s += 0.1) if (!clash(s)) return r2(s);
  return null;
}
function resolveLinks(P) {
  const doors = [];
  for (const L of P.links) {
    const a = L.a;
    const mates = P.rooms.filter((r) => r !== a && r.floor === a.floor && r.block === a.block);
    let cands;
    if (L.b === 'corridor' || L.b === 'corridor2') cands = mates.filter((r) => OPEN.includes(r.kind) && r.name !== 'stair hall');
    else if (L.b === null) cands = mates.filter((r) => !NO_PASS.includes(r.kind));
    else cands = [L.b];
    let best = null;
    for (const b of cands) {
      const sw = sharedWall(a.rect, b.rect);
      if (!sw || sw.len < 0.9) continue;
      if (L.b === 'corridor2' && doors.some((d) => (d.a === a.id && d.b === b.id) || (d.a === b.id && d.b === a.id))) continue;
      const pref = L.prefer ? L.prefer.indexOf(b.kind) : -1;
      const sc = sw.len + (OPEN.includes(b.kind) ? 100 : 0) + (pref >= 0 ? 1000 - pref * 100 : 0);
      if (!best || sc > best.sc) best = { b, sw, sc };
    }
    if (!best) { if (L.b !== 'corridor2') P.pending.push(L); continue; }
    const wide = L.kind === 'opening' && L.w === 0.9 && typeof L.b !== 'string' && L.at === null && ((OPEN.includes(a.kind) && OPEN.includes(best.b.kind)) || a.kind === best.b.kind);
    const pd = placeDoor(best.sw, wide ? Math.max(0.9, best.sw.len - 0.3) : L.w, L.at);
    if (!pd) { P.pending.push(L); continue; }
    const d = { a: a.id, b: best.b.id, floor: a.floor, wall: best.sw.wall, c: best.sw.c, t: pd.t, w: pd.w, kind: L.kind };
    const t = freeSpot(doors, d, best.sw);
    if (t === null) { P.pending.push(L); continue; }
    d.t = t;
    doors.push(d);
  }
  return doors;
}

// the rooms that a walk from the outside doors reaches (through doors and stairs)
function reached(P, doors, outs) {
  const nb = new Map(P.rooms.map((r) => [r.id, []]));
  for (const d of doors) { nb.get(d.a).push(d.b); nb.get(d.b).push(d.a); }
  for (const s of P.stairs) { nb.get(s.lo.id).push(s.hi.id); nb.get(s.hi.id).push(s.lo.id); }
  const seen = new Set(outs.map((o) => o.b));
  const q = [...seen];
  while (q.length) for (const n of nb.get(q.shift())) if (!seen.has(n)) { seen.add(n); q.push(n); }
  return seen;
}

// corridors that touch join with an opening; every room is reached from an outside door
function joinAll(P, doors, outs) {
  for (const f of new Set(P.rooms.map((r) => r.floor))) {
    const open = P.rooms.filter((r) => r.floor === f && OPEN.includes(r.kind) && r.name !== 'stair hall');
    for (let i = 0; i < open.length; i++) for (let j = i + 1; j < open.length; j++) {
      const a = open[i], b = open[j];
      if (a.block !== b.block) continue;
      const sw = sharedWall(a.rect, b.rect);
      if (!sw || sw.len < 1.0) continue;
      if (doors.some((d) => (d.a === a.id && d.b === b.id) || (d.a === b.id && d.b === a.id))) continue;
      const pd = placeDoor(sw, Math.max(0.9, sw.len - 0.3), null);
      if (!pd) continue;
      const d = { a: a.id, b: b.id, floor: f, wall: sw.wall, c: sw.c, t: pd.t, w: pd.w, kind: 'opening' };
      // an opening the width of the corridor: other doors on that wall line make it narrower
      const t = freeSpot(doors, d, sw);
      if (t !== null) { d.t = t; doors.push(d); }
    }
  }
  for (let pass = 0; pass < 8; pass++) {
    const seen = reached(P, doors, outs);
    const lost = P.rooms.filter((r) => !seen.has(r.id));
    if (!lost.length) return;
    let added = 0;
    for (const r of lost) {
      let best = null;
      for (const o of P.rooms) {
        if (o.floor !== r.floor || o.block !== r.block || !seen.has(o.id) || NO_PASS.includes(o.kind)) continue;
        const sw = sharedWall(r.rect, o.rect);
        if (!sw || sw.len < 1.0) continue;
        const sc = sw.len + (OPEN.includes(o.kind) ? 100 : 0);
        if (!best || sc > best.sc) best = { o, sw, sc };
      }
      if (!best) continue;
      const pd = placeDoor(best.sw, 0.9, null);
      if (!pd) continue;
      const d = { a: r.id, b: best.o.id, floor: r.floor, wall: best.sw.wall, c: best.sw.c, t: pd.t, w: pd.w, kind: 'door' };
      const t = freeSpot(doors, d, best.sw);
      if (t === null) continue;
      d.t = t;
      doors.push(d);
      seen.add(r.id);
      added++;
    }
    if (!added) return;
  }
}

// MULLION: a wall between two rooms may meet the middle of a wide window (as at a window post).
// The window is then two plan windows (part 0 and 1), one in each room.
const MULLION = { minW: 2.0, tol: 0.15 };
function windowsOf(P, B) {
  const out = [];
  for (const f of B.wins) {
    const cands = [];
    for (const r of P.rooms.filter((q) => q.floor === f.floor && q.block === B.bi)) {
      const [s0, s1] = f.wall === 'x' ? [r.rect[0], r.rect[2]] : [r.rect[1], r.rect[3]];
      const [a, b] = f.wall === 'x' ? [r.rect[1], r.rect[3]] : [r.rect[0], r.rect[2]];
      const side = Math.abs(s0 - f.c) < Math.abs(s1 - f.c) ? s0 : s1;
      const dd = Math.abs(side - f.c);
      if (dd > 0.6 || b < f.t - f.w / 2 || a > f.t + f.w / 2) continue;
      cands.push({ r, side, dd, a, b });
    }
    const lo = f.t - f.w / 2, hi = f.t + f.w / 2, s = f.src;
    const put = (c, t0, t1, part) => {
      const t = (t0 + t1) / 2;
      out.push({ room: c.r.id, floor: f.floor, x: r2(f.wall === 'x' ? c.side : t), z: r2(f.wall === 'x' ? t : c.side), w: r2(t1 - t0), h: s.h, sill: s.sill, kind: s.style, wall: f.wall, block: B.bi, ext: f.i, ...(part === undefined ? {} : { part }) });
    };
    const whole = cands.filter((c) => c.a <= lo + 0.05 && c.b >= hi - 0.05).sort((p, q) => p.dd - q.dd)[0];
    if (whole) { put(whole, lo, hi); continue; }
    if (f.w >= MULLION.minW) {
      const left = cands.find((c) => c.a <= lo + 0.05 && Math.abs(c.b - f.t) <= MULLION.tol + 1e-6);
      const right = left && cands.find((c) => c !== left && c.b >= hi - 0.05 && Math.abs(c.a - left.b) < 0.03);
      if (left && right) { put(left, lo, left.b, 0); put(right, right.a, hi, 1); continue; }
    }
    const best = cands.filter((c) => f.t >= c.a - 0.01 && f.t <= c.b + 0.01).sort((p, q) => p.dd - q.dd)[0];
    if (!best) {
      // a part of the footprint too thin for a room: no room, noted apart
      if (f.depth < THIN) P.thin.push(`${B.bi}/${f.i}`); else P.problems.push(`window ${B.bi}/${f.i} (floor ${f.floor}) is in no room`);
      continue;
    }
    put(best, lo, hi);
  }
  return out;
}

// A window (or outside door) that an inner wall meets: move that wall line off it. The line moves
// with every room on both sides of it (a chain), so all rooms stay rectangles. A stair on the
// line changes its width only, and its twin on the other floor moves with it. What one side gives
// up and the other does not take becomes a closet (or must be thinner than a wall).
function lineMoves(P, B, floor, r, k, e, t, seen) {
  const rooms = P.rooms.filter((q) => q.floor === floor && q.block === B.bi);
  const other = 1 - k;
  const on = (q, side) => Math.abs(q.rect[side ? k : k + 2] - e) < 0.02; // side 0: low side of the line
  const chain = new Set([r]);
  let lo = r.rect[other], hi = r.rect[other + 2];
  for (let grew = true; grew;) {
    grew = false;
    for (const q of rooms) {
      if (chain.has(q) || !(on(q, 0) || on(q, 1))) continue;
      if (Math.min(hi, q.rect[other + 2]) - Math.max(lo, q.rect[other]) > 0.02) {
        chain.add(q); lo = Math.min(lo, q.rect[other]); hi = Math.max(hi, q.rect[other + 2]); grew = true;
      }
    }
  }
  const moves = [], closets = [];
  for (const q of chain) {
    if (q.kind === 'stairs') {
      const st = P.stairs.find((x) => x.lo === q || x.hi === q);
      const run = st ? st.up[1] : W(q.rect) >= D(q.rect) ? 'x' : 'z';
      if ((run === 'x') !== (k === 1)) return null; // never across the run of a stair
    }
    const n = q.rect.slice();
    if (on(q, 0)) n[k + 2] = r3(t); else n[k] = r3(t);
    if (Math.min(W(n), D(n)) < (q.kind === 'stairs' ? 1.0 : 0.9)) return null;
    const gain = on(q, 0) ? (t > e ? [e, t] : null) : (t < e ? [t, e] : null);
    if (gain) {
      const g = k === 0 ? [gain[0], n[1], gain[1], n[3]] : [n[0], gain[0], n[2], gain[1]];
      if (rectWallDist(B.poly, g) < WALL - 0.02) return null;
      if (rooms.some((o) => !chain.has(o) && overlap(o.rect, g) > 1e-4)) return null;
    }
    moves.push([q, n]);
  }
  const span = (side) => [...chain].filter((q) => on(q, side)).map((q) => [q.rect[other], q.rect[other + 2]]);
  const lose = span(t > e ? 1 : 0), take = span(t > e ? 0 : 1);
  let gaps = lose.map((a) => a.slice());
  for (const b of take) gaps = gaps.flatMap(([p, q]) => [[p, Math.min(q, b[0])], [Math.max(p, b[1]), q]].filter(([u, v]) => v - u > 0.02));
  const [m0, m1] = [Math.min(e, t), Math.max(e, t)];
  for (const [p, q] of gaps) {
    if (q - p <= 0.35 || m1 - m0 <= 0.2) continue;
    const g = k === 0 ? [m0, p, m1, q] : [p, m0, q, m1];
    if (Math.min(W(g), D(g)) < 0.9) return null;
    closets.push({ floor, rect: g });
  }
  if (cuts(B, k === 0 ? 'x' : 'z', r3(t), lo, hi)) return null;
  for (const [q] of moves.slice()) {
    if (q.kind !== 'stairs') continue;
    for (const x of P.stairs) {
      const twin = x.lo === q ? x.hi : x.hi === q ? x.lo : null;
      if (!twin || seen.has(twin)) continue;
      seen.add(twin);
      const sub = lineMoves(P, B, twin.floor, twin, k, e, t, seen);
      if (!sub) return null;
      moves.push(...sub.moves); closets.push(...sub.closets);
    }
  }
  return { moves, closets };
}
function moveLine(P, B, r, k, e, t) {
  const plan = lineMoves(P, B, r.floor, r, k, e, t, new Set([r]));
  if (!plan) return false;
  for (const [q, n] of plan.moves) {
    q.rect = n;
    for (const x of P.stairs) if (x.lo === q || x.hi === q) x.rect = n.slice();
  }
  for (const c of plan.closets) {
    const room = addRoom(P, c.floor, B, c.rect, area(c.rect) >= 4 ? 'storage' : 'closet', area(c.rect) >= 4 ? 'storage room' : 'closet');
    grow(B.poly, P.rooms.filter((q) => q.floor === c.floor && q.block === B.bi), 0.5, (q) => q !== room);
    link(P, room, null);
  }
  return true;
}

function fixWindows(P, B) {
  for (const f of B.feats) {
    const k = f.wall === 'x' ? 1 : 0; // the inner wall line that meets it: x = e (k 0) or z = e (k 1)
    const lo = f.t - f.w / 2 - EDGE, hi = f.t + f.w / 2 + EDGE;
    for (let pass = 0; pass < 3; pass++) {
      let bad = null;
      for (const r of P.rooms.filter((q) => q.floor === f.floor && q.block === B.bi)) {
        const [s0, s1] = f.wall === 'x' ? [r.rect[0], r.rect[2]] : [r.rect[1], r.rect[3]];
        if (Math.min(Math.abs(s0 - f.c), Math.abs(s1 - f.c)) > 0.6) continue;
        for (const [e, out] of [[r.rect[k], -1], [r.rect[k + 2], 1]]) {
          if (!(e > lo + 1e-6 && e < hi - 1e-6)) continue;
          // the room ends at the outer wall here (a window close to a corner): not an inner wall
          const px = k === 0 ? e + out * 0.25 : f.c + f.nx * 0.3, pz = k === 0 ? f.c + f.nz * 0.3 : e + out * 0.25;
          if (!inPoly(B.poly, px, pz) || edgeDist(B.poly, px, pz) < 0.2) continue;
          if (!f.door && f.w >= MULLION.minW && Math.abs(e - f.t) <= MULLION.tol) continue;
          bad = bad || { r, e };
        }
      }
      if (!bad) break;
      const { r, e } = bad;
      const tries = [lo, hi, lo - 0.4, hi + 0.4, lo - 0.8, hi + 0.8].sort((p, q) => Math.abs(p - e) - Math.abs(q - e));
      if (!tries.some((t) => moveLine(P, B, r, k, e, t))) {
        P.problems.push(`${f.door ? 'door' : 'window'} ${B.bi}/${f.i} (floor ${f.floor}): the wall of ${r.name} meets it`);
        break;
      }
    }
  }
}

function outsideDoors(P, B) {
  const out = [];
  for (const f of B.doors) {
    let best = null;
    for (const r of P.rooms.filter((q) => q.floor === 0 && q.block === B.bi && q.kind !== 'stairs')) {
      const [s0, s1] = f.wall === 'x' ? [r.rect[0], r.rect[2]] : [r.rect[1], r.rect[3]];
      const [a, b] = f.wall === 'x' ? [r.rect[1], r.rect[3]] : [r.rect[0], r.rect[2]];
      const side = Math.abs(s0 - f.c) < Math.abs(s1 - f.c) ? s0 : s1;
      const dd = Math.abs(side - f.c);
      if (dd > 0.6 || f.t - f.w / 2 < a - 0.02 || f.t + f.w / 2 > b + 0.02) continue;
      if (!best || dd < best.dd) best = { r, side, dd };
    }
    if (!best) { P.problems.push(`outside door ${B.bi}/${f.i} opens into no room`); continue; }
    out.push({ a: 'out', b: best.r.id, x: r2(f.wall === 'x' ? best.side : f.t), z: r2(f.wall === 'x' ? f.t : best.side), w: f.w, wall: f.wall, kind: f.src.map === 0 ? 'front' : f.src.kind, block: B.bi, ext: f.i });
  }
  return out;
}

// ---- the place -----------------------------------------------------------------------------
const SEARCH = {
  shop: ['sales', 'stock', 'office', 'half_bath', 'kitchen', 'living', 'bedroom', 'bathroom', 'storage'],
  portable: ['classroom', 'storage', 'half_bath'],
  civic: ['lobby', 'office', 'kitchen', 'meeting', 'storage', 'assembly', 'restroom', 'closet'],
  school: ['office', 'cafeteria', 'kitchen', 'library', 'gym', 'locker_room', 'lab', 'workshop', 'music', 'classroom', 'storage', 'closet'],
};
const YEARS = { shop: [1962, 2008], portable: [1985, 2006], civic: [1958, 1998], school: [1962, 1980], office: [1965, 2010] };

export function planPlace(outside) {
  const ex = outside.exterior;
  if (!ex) throw new Error(`${outside.id}: no exterior (part of ${outside.part_of})`);
  const id = outside.id, use = ex.use;
  const seed = hashString(`place:${id}`);
  const rnd = mulberry32(seed);
  const P = makePlan(id);
  P.pending = [];
  P.thin = [];
  const list = [ex, ...(ex.annexes || [])];
  P.blocks = list.length;
  P.num = {};
  P.wings = new Map();
  // the biggest block names its wing first ('A')
  list.map((b, bi) => [polyArea(b.footprint), bi]).sort((p, q) => q[0] - p[0]).forEach(([, bi]) => P.wings.set(`${bi}:0`, String.fromCharCode(65 + P.wings.size)));
  const blocks = list.map((b, bi) => {
    const A = polyArea(b.footprint);
    const g = A > 3000 ? 0.5 : 0.25;
    const B = { bi, poly: b.footprint, A, stories: b.stories, floor_h: b.floor_h, ras: raster(b.footprint, g) };
    B.doors = b.doors.map((o, i) => feature(b.footprint, o, i, true));
    B.wins = b.windows.map((o, i) => feature(b.footprint, o, i, false));
    B.feats = [...B.wins, ...B.doors];
    return B;
  });
  const biggest = blocks.slice().sort((p, q) => q.A - p.A)[0];
  for (const B of blocks) {
    if (use === 'shop' && B.A < 600) shopPlan(P, B, rnd);
    else if (use === 'portable' || B.A < 300) smallPlan(P, B, use);
    else {
      const U = GRID[use] || GRID.office;
      gridRooms(P, B, U, gridPlan(P, B, U, use, rnd, B === biggest), use, rnd, B === biggest);
    }
  }
  for (const B of blocks) fixWindows(P, B);
  const outs = blocks.flatMap((B) => outsideDoors(P, B));
  const doors = resolveLinks(P);
  joinAll(P, doors, outs);
  const seen = reached(P, doors, outs);
  const lost = P.rooms.filter((r) => !seen.has(r.id));
  const windows = blocks.flatMap((B) => windowsOf(P, B));
  const fh = ex.floor_h;
  const nF = Math.max(...list.map((b) => b.stories));
  const floors = [];
  for (let f = 0; f < nF; f++) {
    floors.push({
      level: f, y: r2(f * fh), h: r2(fh - 0.3),
      rooms: P.rooms.filter((r) => r.floor === f).map((r) => ({ id: r.id, name: r.name, kind: r.kind, rect: r.rect.map(r2), block: r.block })),
      doors: [...(f === 0 ? outs : []), ...doors.filter((d) => d.floor === f).map((d) => ({ a: d.a, b: d.b, x: r2(d.wall === 'x' ? d.c : d.t), z: r2(d.wall === 'x' ? d.t : d.c), w: d.w, wall: d.wall, kind: d.kind }))],
      windows: windows.filter((w) => w.floor === f).map(({ floor, ...w }) => w),
    });
  }
  const stairs = P.stairs.map((s) => ({ from: s.lo.floor, to: s.hi.floor, rect: s.rect.map(r2), rooms: [s.lo.id, s.hi.id], rise: s.rise, up: s.up, landing: STAIR.landing, risers: risersFor(s.rise) }));
  // search rooms: by kind order for the use; at most two of a common kind
  const order = SEARCH[use] || SEARCH.civic;
  const rooms = P.rooms.filter((r) => order.includes(r.kind)).sort((p, q) => order.indexOf(p.kind) - order.indexOf(q.kind) || p.floor - q.floor || p.name.localeCompare(q.name, 'en', { numeric: true }));
  const search = [];
  const perKind = {};
  for (const r of rooms) {
    if (search.length >= 12) break;
    perKind[r.kind] = (perKind[r.kind] || 0) + 1;
    if (perKind[r.kind] > 2 && rooms.length > 12) continue;
    search.push(r.name);
  }
  const [y0, y1] = YEARS[use] || [1960, 2005];
  const year = y0 + Math.floor(rnd() * (y1 - y0 + 1));
  const condition = r2(0.35 + rnd() * 0.5);
  return {
    schema: 'place-dna/1', id, use, cell: outside.source?.cell ?? null, seed,
    spec: 'design/interiors-pass-plan.md', outside_hash: (hashString(JSON.stringify(ex)) >>> 0).toString(16),
    place: outside.place, exterior: ex,
    plan: { floors, stairs },
    search_rooms: search,
    texture: { id, year, condition, walls: null, roof: null, renovations: [], use, roof_shape: ex.roof?.type === 'flat' ? 'flat' : 'pitched' },
    validation: { problems: [...P.problems, ...lost.map((r) => `no way into ${r.name}`)], thin_windows: P.thin },
  };
}
