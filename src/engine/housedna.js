// House DNA: a look and a floor plan for each real house footprint.
// Plan: design/house-generation.md. File shape: design/house-dna-schema.md (house-dna/1).
// Pure code: no browser, no Math.random. The same input gives the same houses.
//
// Frame: the front wall is at z = 0, the door at x = 0, the house goes to -z (plan frame).
// place = the point on the front wall at the door; toWorld() turns plan points into map points.
import { hashString, mulberry32 } from '../rng.js';
import {
  ERAS, STREET_ERAS, CULDESAC, NEIGHBOURHOOD, STYLES, MATERIALS, ACCENTS, ROOFS, ROOFING,
  COLOUR_FAMILIES, STYLE_COLOURS, SIZE_CLASSES, VALUES, ROOM_SIZES, ROOM_WINDOWS, LIMITS, SCORE_WEIGHTS,
} from '../data/housegen.js';

const WALL = 0.15;          // rooms stop this far inside the outer wall line
const G = LIMITS.grid;      // plan grid (m)
const DOOR_OUT = 0.9;       // doors.json points are this far outside the wall
const HALL = LIMITS.hall;
// Stairs: one straight flight. A side door at the bottom needs a flat landing before the first step.
const STAIR = { riser: 0.19, tread: 0.24, landing: 1.04 };
const risersFor = (rise) => Math.ceil(rise / STAIR.riser - 1e-9);
const flightLen = (rise, landing) => (risersFor(rise) - 1) * STAIR.tread + landing;
const r2 = (v) => Math.round(v * 100) / 100;
const r3 = (v) => Math.round(v * 1000) / 1000;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sum = (l, f = (v) => v) => l.reduce((s, v) => s + f(v), 0);
const rngFor = (key) => mulberry32(hashString(key));
const pickArr = (rng, a) => a[Math.floor(rng() * a.length)];
const span = (rng, [a, b]) => a + (b - a) * rng();
function wpick(rng, w) {
  const ks = Object.keys(w).filter((k) => w[k] > 0);
  let t = sum(ks, (k) => w[k]) * rng();
  for (const k of ks) { t -= w[k]; if (t < 0) return k; }
  return ks[ks.length - 1];
}

// ---------- geometry ----------

/** True when (x, z) is inside the polygon [[x, z], ...]. */
export function pointInPoly(poly, x, z) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
}
function segDist(px, pz, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], L = dx * dx + dz * dz;
  const t = L ? clamp(((px - a[0]) * dx + (pz - a[1]) * dz) / L, 0, 1) : 0;
  return Math.hypot(px - a[0] - t * dx, pz - a[1] - t * dz);
}
function edgeDist(poly, x, z) {
  let m = Infinity;
  for (let i = 0; i < poly.length; i++) m = Math.min(m, segDist(x, z, poly[i], poly[(i + 1) % poly.length]));
  return m;
}
const insideBy = (poly, x, z, m) => pointInPoly(poly, x, z) && edgeDist(poly, x, z) >= m;
function signedArea(p) {
  let s = 0;
  for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; }
  return s / 2;
}
function cleanPoly(p) {
  const q = p.filter((v, i) => { const w = p[(i + 1) % p.length]; return Math.hypot(v[0] - w[0], v[1] - w[1]) > 0.05; });
  for (let i = 0; q.length > 3 && i < q.length;) {
    const a = q[(i - 1 + q.length) % q.length], b = q[(i + 1) % q.length];
    if (segDist(q[i][0], q[i][1], a, b) < 0.03) q.splice(i, 1); else i++;
  }
  return q;
}
// rect = [x1, z1, x2, z2], x1 < x2, z1 < z2 (z2 is the front side)
const W = (r) => r[2] - r[0];
const Dp = (r) => r[3] - r[1];
const area = (r) => W(r) * Dp(r);
function rectInside(poly, r, m) {
  const [x1, z1, x2, z2] = r;
  const nx = Math.max(2, Math.ceil((x2 - x1) / 0.25)), nz = Math.max(2, Math.ceil((z2 - z1) / 0.25));
  for (let i = 0; i <= nx; i++) for (const z of [z1, z2]) if (!insideBy(poly, x1 + ((x2 - x1) * i) / nx, z, m - 0.01)) return false;
  for (let i = 0; i <= nz; i++) for (const x of [x1, x2]) if (!insideBy(poly, x, z1 + ((z2 - z1) * i) / nz, m - 0.01)) return false;
  for (const [px, pz] of poly) if (px > x1 - m + 0.01 && px < x2 + m - 0.01 && pz > z1 - m + 0.01 && pz < z2 + m - 0.01) return false;
  return pointInPoly(poly, (x1 + x2) / 2, (z1 + z2) / 2);
}
/** The edge two rects share, or null. wall 'x': the wall is at x = at (it runs along z). */
function shared(a, b, tol = 0.06) {
  for (const [p, q] of [[a[2], b[0]], [a[0], b[2]]]) {
    if (Math.abs(p - q) < tol) {
      const f = Math.max(a[1], b[1]), t = Math.min(a[3], b[3]);
      if (t - f > 0.05) return { wall: 'x', at: (p + q) / 2, from: f, to: t, len: t - f };
    }
  }
  for (const [p, q] of [[a[3], b[1]], [a[1], b[3]]]) {
    if (Math.abs(p - q) < tol) {
      const f = Math.max(a[0], b[0]), t = Math.min(a[2], b[2]);
      if (t - f > 0.05) return { wall: 'z', at: (p + q) / 2, from: f, to: t, len: t - f };
    }
  }
  return null;
}
const overlap = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));

// ---------- footprint and frame ----------

/** The real footprint of a street-cell building, in world and plan frames (same corner order). */
export function footprintOf(b, door, fix = {}) {
  const D = fix.D ?? 0.1, cm = fix.cell_m ?? 256;
  const [cx, cz] = String(door.cell ?? '0,0').split(',').map(Number);
  const flat = b[6];
  let world = [];
  for (let i = 0; i + 1 < flat.length; i += 2) world.push([flat[i] * D + cx * cm, flat[i + 1] * D + cz * cm]);
  world = cleanPoly(world);
  const o = [door.x - DOOR_OUT * door.nx, door.z - DOOR_OUT * door.nz];
  const t = [door.nz, -door.nx], n = [door.nx, door.nz];
  const local = world.map(([x, z]) => { const dx = x - o[0], dz = z - o[1]; return [dx * t[0] + dz * t[1], dx * n[0] + dz * n[1]]; });
  if (signedArea(local) > 0) { local.reverse(); world.reverse(); }
  return { world, local, area: Math.abs(signedArea(local)), h: b[2] * D, rise: b[3] * D, roofCode: b[1], kind: b[0], wall: o, yaw: Math.atan2(-door.nx, door.nz) };
}

/** Plan point (x, z) to map point [x, z]. place: { x, z, yaw_deg }. */
export function toWorld(place, x, z) {
  const y = (place.yaw_deg * Math.PI) / 180, c = Math.cos(y), s = Math.sin(y);
  return [place.x + x * c - z * s, place.z + x * s + z * c];
}

// ---------- grid and the rectangles of the footprint ----------

function raster(poly, doorEdge) {
  const a = poly[doorEdge], b = poly[(doorEdge + 1) % poly.length];
  const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]);
  const xa = Math.min(a[0], b[0]) + WALL;
  const X0 = xa - Math.ceil((xa - Math.min(...xs)) / G) * G;
  const Z0 = -WALL + Math.ceil((Math.max(...zs) + WALL) / G) * G;
  const nx = Math.ceil((Math.max(...xs) - X0) / G), nz = Math.ceil((Z0 - Math.min(...zs)) / G);
  const inn = new Uint8Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    inn[j * nx + i] = rectInside(poly, [X0 + i * G, Z0 - (j + 1) * G, X0 + (i + 1) * G, Z0 - j * G], WALL) ? 1 : 0;
  }
  return { X0, Z0, nx, nz, inn };
}
const cellRect = (R, c) => [r3(R.X0 + c.i1 * G), r3(R.Z0 - (c.j2 + 1) * G), r3(R.X0 + (c.i2 + 1) * G), r3(R.Z0 - c.j1 * G)];
function largestRect(R, used, minW, minH, accept) {
  let best = null;
  const h = new Int32Array(R.nx);
  for (let j = 0; j < R.nz; j++) {
    for (let i = 0; i < R.nx; i++) h[i] = R.inn[j * R.nx + i] && !used[j * R.nx + i] ? h[i] + 1 : 0;
    for (let a = 0; a < R.nx; a++) {
      let mh = Infinity;
      for (let b = a; b < R.nx; b++) {
        mh = Math.min(mh, h[b]);
        if (!mh) break;
        const w = b - a + 1;
        if (w < minW || mh < minH) continue;
        for (const hh of mh > minH ? [mh, minH] : [mh]) {
          const c = { i1: a, i2: b, j1: j - hh + 1, j2: j, area: w * hh };
          if ((!best || c.area > best.area) && (!accept || accept(c))) best = c;
        }
      }
    }
  }
  return best;
}
function decompose(R, door) {
  const used = new Uint8Array(R.nx * R.nz);
  const cells = [];
  const touches = (c) => cells.some((o) => {
    const ox = Math.min(c.i2, o.i2) - Math.max(c.i1, o.i1) + 1, oz = Math.min(c.j2, o.j2) - Math.max(c.j1, o.j1) + 1;
    return ((c.j1 === o.j2 + 1 || o.j1 === c.j2 + 1) && ox >= 2) || ((c.i1 === o.i2 + 1 || o.i1 === c.i2 + 1) && oz >= 2);
  });
  const mark = (c) => { for (let j = c.j1; j <= c.j2; j++) for (let i = c.i1; i <= c.i2; i++) used[j * R.nx + i] = 1; cells.push(c); };
  const first = largestRect(R, used, 5, 5);
  if (!first) return [];
  mark(first);
  for (let k = 0; k < 6; k++) {
    const c = largestRect(R, used, 3, 3, (q) => q.area * G * G >= 3 && touches(q));
    if (!c) break;
    mark(c);
  }
  // the door needs a room: a small entry rectangle if no rectangle holds it
  const dj = Math.round((R.Z0 + WALL) / G), di1 = Math.floor((door[0] - R.X0) / G), di2 = Math.floor((door[1] - R.X0 - 1e-6) / G);
  const holds = (c) => c.j1 === dj && c.i1 <= di1 && c.i2 >= di2;
  if (!cells.some(holds)) {
    const c = largestRect(R, used, 2, 2, (q) => holds(q) && touches(q));
    if (c) mark(c);
  }
  return cells.map((c) => cellRect(R, c));
}

// Grow each rectangle out to the walls where the grid left a strip (up to 1.6 m).
function growRects(poly, rects) {
  for (const r of rects) {
    for (let side = 0; side < 4; side++) {
      for (let d = 1.6; d >= 0.05; d -= 0.05) {
        const t = r.slice();
        if (side === 0) t[0] -= d; else if (side === 1) t[1] -= d; else if (side === 2) t[2] += d; else if (r[3] < -WALL - 0.01) t[3] = Math.min(-WALL, t[3] + d); else break;
        if (rects.some((q) => q !== r && overlap(q, t) > 0.001) || !rectInside(poly, t, WALL)) continue;
        for (let i = 0; i < 4; i++) r[i] = r3(t[i]);
        break;
      }
    }
  }
}

// ---------- room programme ----------

function item(kind, a, extra = {}) {
  const [min] = ROOM_SIZES[extra.main ? 'main_bedroom' : kind] ?? [1, a];
  return { kind, area: a, min, ...extra };
}
function programme(A, stories, rng, hasGarage) {
  let beds = A < 62 ? 1 : A < 95 ? 2 : A < 150 ? 3 : A < 260 ? 3 + (rng() < 0.5 ? 1 : 0) : A < 400 ? 4 + (rng() < 0.4 ? 1 : 0) : 5;
  const baths = beds <= 2 ? 1 : beds === 3 ? (A >= 110 ? 2 : 1) : 2 + (A > 300 ? 1 : 0);
  const pub = [item('living', clamp(A * 0.16, 12, 30)), item('kitchen', clamp(A * 0.09, 7, 18))];
  if (A >= 105) pub.push(item('dining', clamp(A * 0.07, 7, 16)));
  if (A >= 190) pub.push(item('family', clamp(A * 0.1, 12, 28)));
  if (A >= 170 && rng() < 0.6) pub.push(item('office', clamp(A * 0.045, 7, 11)));
  if ((stories > 1 && A >= 130) || A >= 200) pub.push(item('half_bath', 2.4));
  if (!hasGarage && A >= 70) pub.push(item('utility', 2.6));
  const priv = [];
  for (let i = 0; i < beds; i++) priv.push(i === 0 ? item('bedroom', clamp(A * 0.1, 10, 22), { main: true }) : item('bedroom', clamp(A * 0.065, 8, 13)));
  for (let i = 0; i < baths; i++) priv.push(item('bathroom', i === 1 && beds >= 3 ? 4.4 : 5, i === 1 && beds >= 3 ? { ensuite: true } : {}));
  if (A >= 85) priv.push(item('laundry', clamp(A * 0.025, 3.2, 5)));
  if (A >= 120) priv.push(item('closet', 1.4, { name: 'hall closet' }));
  return { pub, priv, beds };
}

// ---------- 1D splits ----------

// Lengths for items along a line: each gets its min, the rest by its target. null: does not fit.
function lengths(total, items, depth) {
  if (!items.length) return [];
  const mins = items.map((it) => it.min), sm = sum(mins);
  if (sm > total + 1e-6) return null;
  const t = items.map((it) => Math.max(0.1, it.area / depth - it.min)), st = sum(t);
  return items.map((it, i) => mins[i] + ((total - sm) * t[i]) / st);
}
// As lengths(), but item k must hold [lo, hi] (a door range in line units).
function lengthsAnchored(total, items, depth, k, lo, hi) {
  if (k < 0) return lengths(total, items, depth);
  const L = items.slice(0, k), R = items.slice(k + 1), A = items[k];
  const minL = sum(L, (i) => i.min), minR = sum(R, (i) => i.min);
  if (minL > lo + 1e-6 || minR > total - hi + 1e-6 || A.min > total - minL - minR) return null;
  let lenL = clamp(sum(L, (i) => i.area / depth), minL, lo), lenR = clamp(sum(R, (i) => i.area / depth), minR, total - hi);
  let lenA = total - lenL - lenR;
  if (lenA < A.min) { const need = A.min - lenA, cutL = Math.min(need / 2, lenL - minL); lenL -= cutL; lenR -= Math.min(need - cutL, lenR - minR); lenA = total - lenL - lenR; }
  if (lenA < A.min - 1e-6) return null;
  return [...lengths(lenL, L, depth), lenA, ...lengths(lenR, R, depth)];
}
// Drop the least needed items until the line fits.
const DROP = ['closet', 'office', 'utility', 'laundry', 'half_bath', 'family', 'dining', 'bedroom', 'bathroom'];
// With an anchor room: other rooms may go on either side of it (first fit, keeping their order).
function anchoredOrder(total, list, depth, k, lo, hi, ends = (l) => l) {
  const others = list.filter((_, i) => i !== k), n = others.length;
  const pref = others.map((it) => list.indexOf(it) < k);
  const masks = [...Array(1 << Math.min(n, 6)).keys()].sort((p, q) => {
    const diff = (m) => pref.reduce((s, v, i) => s + (((m >> i) & 1) === (v ? 1 : 0) ? 0 : 1), 0);
    return diff(p) - diff(q) || p - q;
  });
  for (const m of masks) {
    const left = others.filter((_, i) => (m >> i) & 1), right = others.filter((_, i) => !((m >> i) & 1));
    const order = [...left, list[k], ...right];
    const L = lengthsAnchored(total, ends(order), depth, left.length, lo, hi);
    if (L) return { list: order, L };
  }
  return null;
}
function fitLine(total, items, depth, anchorKind, lo, hi, dropped, edge = {}) {
  let list = items.filter((it) => it.min <= depth + 1e-6 || it.kind === anchorKind);
  for (const it of items) if (!list.includes(it)) dropped.push(it);
  // rooms in a deep row get longer so they are not thin strips (when the line has room for it)
  const wide = (l) => l.map((it) => ({ ...it, min: Math.max(it.min, Math.min(depth / 2.4, it.kind === 'closet' ? it.min : 9)), _src: it._src ?? it }));
  const ends = (l) => l.map((it, i) => ((i === 0 && edge.first) || (i === l.length - 1 && edge.last) ? { ...it, min: Math.max(it.min, i === 0 && edge.first ? edge.first : edge.last), _src: it._src ?? it } : it));
  const back = (f) => f && { list: f.list.map((it) => it._src ?? it), L: f.L };
  const line = (l, k) => {
    if (k < 0) { for (const v of [wide(l), l]) { const L = lengths(total, ends(v), depth); if (L) return { list: v, L }; } return null; }
    for (const v of [wide(l), l]) { const f = anchoredOrder(total, v, depth, k, lo, hi, ends); if (f) return f; }
    return null;
  };
  for (;;) {
    const k = anchorKind ? list.findIndex((it) => it.kind === anchorKind) : -1;
    const f = back(line(list, k));
    if (f) return f;
    const d = DROP.map((kind) => list.findIndex((it) => it.kind === kind && !it.main && it.kind !== anchorKind)).find((i) => i >= 0);
    if (d === undefined) return null;
    dropped.push(list[d]);
    list = list.filter((_, i) => i !== d);
  }
}

// ---------- layouts ----------

const NEEDED = new Set(['living', 'kitchen', 'bathroom', 'bedroom']);
// Long thin rooms are poor rooms: count them (halls and closets may be long).
const thinRooms = (rooms) => rooms.filter((r) => !['hall', 'closet', 'stairs'].includes(r.kind) && Math.max(W(r.rect), Dp(r.rect)) / Math.min(W(r.rect), Dp(r.rect)) > 2.6).length;

// Rooms in a band: a hall along `axis` with a row of rooms on each side, an end room and stairs.
// u runs along the hall from the connection side (from: 'lo' | 'hi'); v runs across.
function bandLayout(R, o) {
  const ax = o.axis === 'x';
  const along = ax ? W(R) : Dp(R), across = ax ? Dp(R) : W(R);
  const map = (u1, u2, v1, v2) => {
    const base = ax ? (o.from === 'lo' ? R[0] : R[2]) : (o.from === 'lo' ? R[1] : R[3]);
    const a1 = o.from === 'lo' ? base + u1 : base - u2, a2 = o.from === 'lo' ? base + u2 : base - u1;
    return ax ? [a1, R[3] - v2, a2, R[3] - v1] : [R[0] + v1, a1, R[0] + v2, a2];
  };
  const st = o.stairs;
  const stairMin = st ? st.len + 1.0 : 0;
  const maxMin = (l) => Math.max(0, ...l.map((i) => i.min));
  const exp = o.exposure ?? [1, 1];
  const WINDOWED = new Set(['bedroom', 'office', 'family', 'living', 'dining']);
  // one way to lay out the band: { rooms, dropped, hallV } or null
  const attempt = (mode) => {
    const out = [], dropped = [];
    let rows = o.rows.map((r) => r.slice());
    if (mode === 'two') {
      // both rows get rooms; rooms that need windows go to the row with an outside wall
      const anc = o.anchor ? rows[o.anchor.row].find((i) => i.kind === o.anchor.kind) : null;
      const pool = rows.flat().filter((i) => i !== anc);
      if (!rows[0].length || !rows[1].length || Math.min(...exp) < 0.5) {
        const good = exp[0] >= exp[1] ? 0 : 1;
        rows = [[], []];
        if (anc) rows[o.anchor.row].push(anc);
        const lean = Math.min(...exp) < 0.5;
        for (const it of pool.sort((p, q) => q.area - p.area)) {
          let k = sum(rows[0], (i) => i.area) <= sum(rows[1], (i) => i.area) ? 0 : 1;
          if (lean) k = WINDOWED.has(it.kind) ? good : 1 - good;
          rows[k].push(it);
        }
        if (!rows[0].length || !rows[1].length) return null;
      }
    }
    let Lb = along;
    if (o.end && mode !== 'nohall') {
      const ens = o.endEnsuite && across >= o.end.min + 1.6 ? o.endEnsuite : null;
      const dEnd = Math.min(along * 0.45, Math.max(o.end.min, 2.6, (o.end.area + (ens ? ens.area : 0)) / across));
      if (!(st && st.at === 'end') && dEnd >= o.end.min && along - dEnd >= (st ? st.len + 1.0 : 1.2)) {
        Lb = along - dEnd;
        if (ens) {
          const we = clamp(ens.area / dEnd, 1.6, 2.2);
          out.push({ ...o.end, rect: map(Lb, along, 0, across - we) }, { ...ens, rect: map(Lb, along, across - we, across), ensuiteOf: o.end });
        } else out.push({ ...o.end, rect: map(Lb, along, 0, across) });
      } else { rows[0].push(o.end); if (o.endEnsuite) rows[1].push(o.endEnsuite); }
    } else if (o.end) { rows[0].push(o.end); if (o.endEnsuite) rows[0].push(o.endEnsuite); }
    const place = (list, v1, v2, anchor) => {
      const f = fitLine(Lb, list, v2 - v1, anchor?.kind, anchor?.lo, anchor?.hi, dropped, st ? (st.at === 'start' ? { first: stairMin } : { last: stairMin }) : {});
      if (!f) { dropped.push(...list); return; }
      let u = 0;
      f.list.forEach((it, i) => { out.push({ ...it, rect: map(u, u + f.L[i], v1, v2) }); u += f.L[i]; });
    };
    const hall = (v1, v2) => {
      const u1 = st && st.at === 'start' ? st.len : 0, u2 = st && st.at === 'end' ? Lb - st.len : Lb;
      if (st) out.push({ kind: 'stairs', rect: st.at === 'start' ? map(0, st.len, v1, v2) : map(Lb - st.len, Lb, v1, v2), level: st.level });
      if (u2 - u1 >= 0.9) out.push({ kind: 'hall', rect: map(u1, u2, v1, v2) });
      return [v1, v2];
    };
    const all = [...rows[0], ...rows[1]];
    if (mode === 'fixed') {
      const [h1, h2] = o.fixedHall, dep = [h1, across - h2];
      const rr = [[], []];
      for (const [k, list] of rows.entries()) for (const it of list) {
        const fit = [k, 1 - k].find((q) => dep[q] >= 0.9 && it.min <= dep[q] + 1e-6);
        if (fit === undefined) dropped.push(it); else rr[fit].push(it);
      }
      if (rr[0].length) place(rr[0], 0, h1, o.anchor?.row === 0 ? o.anchor : null);
      if (rr[1].length) place(rr[1], h2, across, o.anchor?.row === 1 ? o.anchor : null);
      return { rooms: out, dropped, hallV: hall(h1, h2) };
    }
    if (mode === 'two') {
      const mA = maxMin(rows[0]), mB = maxMin(rows[1]);
      if (!rows[0].length || !rows[1].length || across < mA + HALL + mB) return null;
      let dA = clamp(((across - HALL) * sum(rows[0], (i) => i.area)) / Math.max(1, sum(all, (i) => i.area)), mA, across - HALL - mB);
      if (o.hallAt != null) dA = clamp(o.hallAt, mA, across - HALL - mB);
      // the hall should open into one living-type room, not across two rooms
      if (o.preferV?.length && !o.preferV.some(([p, q]) => dA >= p - 0.05 && dA + HALL <= q + 0.05)) {
        const c = o.preferV.filter(([p, q]) => q - p >= HALL).map(([p, q]) => clamp(dA, Math.max(p, mA), Math.min(q - HALL, across - HALL - mB)))
          .filter((v) => o.preferV.some(([p, q]) => v >= p - 0.05 && v + HALL <= q + 0.05)).sort((p, q) => Math.abs(p - dA) - Math.abs(q - dA));
        if (c.length) dA = c[0];
      }
      for (const b of o.avoidV ?? []) {
        if (b > dA + 0.05 && b < dA + HALL - 0.05) {
          const c = [b, b - HALL].filter((v) => v >= mA && v <= across - HALL - mB).sort((p, q) => Math.abs(p - dA) - Math.abs(q - dA));
          if (c.length) dA = c[0];
        }
      }
      place(rows[0], 0, dA, o.anchor?.row === 0 ? o.anchor : null);
      place(rows[1], dA + HALL, across, o.anchor?.row === 1 ? o.anchor : null);
      return { rooms: out, dropped, hallV: hall(dA, dA + HALL) };
    }
    if (mode === 'one') {
      if (across < Math.max(maxMin(all), 2.4) + HALL - 1e-6) return null;
      const side0 = o.exposure ? exp[0] < exp[1] : o.hallSide === 0;
      place(all, side0 ? HALL : 0, side0 ? across : across - HALL, o.anchor);
      return { rooms: out, dropped, hallV: side0 ? hall(0, HALL) : hall(across - HALL, across) };
    }
    // no hall: rooms side by side, each touching the connection side
    const f = fitLine(across, all, along, null, 0, 0, dropped);
    if (!f) return { rooms: out, dropped: all, hallV: null };
    let v = 0;
    f.list.forEach((it, i) => { out.push({ ...it, rect: map(0, along, v, v + f.L[i]) }); v += f.L[i]; });
    return { rooms: out, dropped, hallV: null };
  };
  if (o.fixedHall) return attempt('fixed');
  const modes = st ? ['two', 'one'] : ['two', 'one', 'nohall'];
  let best = null;
  // rooms that need a window but have no outside wall count as lost too
  const blind = (r) => r.rooms.filter((q) => q.kind === 'bedroom' && o.outside && !o.outside(q.rect)).length;
  for (const m of modes) {
    const r = attempt(m);
    if (!r) continue;
    const lost = r.dropped.filter((i) => NEEDED.has(i.kind)).length * 10 + r.dropped.length + blind(r) * 5 + thinRooms(r.rooms) * 2;
    if (!best || lost < best.lost) best = { ...r, lost };
    if (!lost) break;
  }
  return best ?? { rooms: [], dropped: [...o.rows.flat(), o.end, o.endEnsuite].filter(Boolean), hallV: null };
}

// Rooms in strips across the rect (front strip first), with an anchor room at the door.
// Tries the given strips, then the anchor room alone in front, then one strip; keeps the try that
// loses the fewest needed rooms.
function stripLayout(P, strips, anchor) {
  const flat = strips.flat();
  const ak = anchor?.kind;
  const tries = [strips, ak ? [flat.filter((i) => i.kind === ak), flat.filter((i) => i.kind !== ak)] : null, [flat]].filter(Boolean);
  let best = null;
  for (const t of tries) {
    const r = stripTry(P, t, anchor);
    const lost = r.dropped.filter((i) => NEEDED.has(i.kind)).length * 10 + r.dropped.length + thinRooms(r.rooms) * 2;
    if (!best || lost < best.lost) best = { ...r, lost };
    if (!lost) break;
  }
  return best;
}
function stripTry(P, strips, anchor) {
  const out = [], dropped = [];
  const list = strips.filter((s) => s.length);
  if (!list.length) return { rooms: out, dropped };
  const depthMin = list.map((s) => Math.max(...s.map((i) => i.min)));
  const ds = lengths(Dp(P), list.map((s, k) => ({ min: Math.min(depthMin[k], Dp(P)), area: sum(s, (i) => i.area) })), W(P));
  if (!ds) return { rooms: [], dropped: list.flat() };
  let z = P[3];
  list.forEach((s, k) => {
    const d = ds[k];
    const anc = k === 0 && anchor ? anchor : null;
    const f = fitLine(W(P), s, d, anc?.kind, anc ? anc.lo - P[0] : 0, anc ? anc.hi - P[0] : 0, dropped);
    if (f) {
      let x = P[0];
      f.list.forEach((it, i) => { out.push({ ...it, rect: [x, z - d, x + f.L[i], z] }); x += f.L[i]; });
    } else dropped.push(...s);
    z -= d;
  });
  return { rooms: out, dropped };
}

// Push room sides out to the outer walls (the grid leaves up to 0.5 m).
function snapToWalls(poly, rooms) {
  for (const r of rooms) {
    if (r.kind === 'stairs') continue;
    for (let side = 0; side < 4; side++) {
      const others = rooms.filter((q) => q !== r);
      for (let d = 0.6; d >= 0.05; d -= 0.05) {
        const t = r.rect.slice();
        if (side === 0) t[0] -= d; else if (side === 1) t[1] -= d; else if (side === 2) t[2] += d; else t[3] += d;
        if (others.some((q) => overlap(q.rect, t) > 0.001) || !rectInside(poly, t, WALL)) continue;
        // the side must now face the outside, not more house
        const probe = [];
        const n = 6;
        for (let i = 1; i < n; i++) {
          const f = i / n;
          if (side === 0) probe.push([t[0] - WALL - 0.12, t[1] + f * Dp(t)]);
          if (side === 2) probe.push([t[2] + WALL + 0.12, t[1] + f * Dp(t)]);
          if (side === 1) probe.push([t[0] + f * W(t), t[1] - WALL - 0.12]);
          if (side === 3) probe.push([t[0] + f * W(t), t[3] + WALL + 0.12]);
        }
        if (probe.filter(([x, z]) => !pointInPoly(poly, x, z)).length < 3) continue;
        r.rect = t;
        break;
      }
    }
  }
  for (const r of rooms) r.rect = r.rect.map(r2);
}

// ---------- doors and windows ----------

const CIRC = new Set(['hall', 'entry', 'living', 'family', 'dining', 'kitchen', 'mudroom']);
const OPEN = new Set(['living|dining', 'dining|kitchen', 'family|kitchen', 'living|kitchen', 'dining|family', 'living|family', 'entry|living']);
const SRC_PRIO = { hall: 9, entry: 8, stairs: 7, living: 6, family: 5, dining: 4, kitchen: 3, mudroom: 2 };
function canEnter(s, d) {
  if (d.ensuiteOfId) return s.id === d.ensuiteOfId;
  if (s.kind === 'stairs') return d.kind === 'hall' || d.kind === 'entry' || d.kind === 'stairs';
  if (d.kind === 'stairs') return ['hall', 'entry', 'living', 'family', 'dining', 'kitchen', 'stairs'].includes(s.kind);
  if (CIRC.has(s.kind)) return true;
  if (s.kind === 'bedroom') return d.kind === 'closet';
  if (['garage', 'laundry', 'utility'].includes(s.kind)) return ['garage', 'laundry', 'mudroom', 'utility', 'storage'].includes(d.kind);
  return false;
}
function doorWidth(a, b, len) {
  const k = [a.kind, b.kind].sort().join('|');
  if (OPEN.has(k) && len >= 1.6) return { w: r2(Math.min(2.4, len - 0.3)), kind: 'opening' };
  if (a.kind === 'stairs' || b.kind === 'stairs') return { w: r2(Math.min(1.0, len - 0.1)), kind: 'opening' };
  if ([a.kind, b.kind].some((q) => q === 'closet' || q === 'half_bath' || q === 'bathroom')) return { w: 0.7, kind: 'door' };
  if (a.kind === 'garage' || b.kind === 'garage') return { w: 0.9, kind: 'door' };
  return { w: 0.8, kind: 'door' };
}
// The flight in a stairs room: long axis (0 x, 1 z), the bottom and top ends (plan coordinates on
// that axis). The top is the end where the upper floor joins (its hall, else another way-through
// room); the bottom is the other end.
function flightOf(R, upperRooms) {
  const ax = W(R) >= Dp(R) ? 0 : 1, ends = [R[ax], R[ax + 2]], endWall = ax === 0 ? 'x' : 'z';
  const touches = (q, e) => { const s = shared(R, q.rect); return s && s.wall === endWall && Math.abs(s.at - e) < 0.06 && s.len >= 0.95; };
  let top = null;
  for (const kinds of [['hall'], [...CIRC]]) for (const e of ends) if (top === null && upperRooms.some((q) => q.kind !== 'stairs' && kinds.includes(q.kind) && touches(q, e))) top = e;
  if (top === null) return null;
  const bottom = ends[0] === top ? ends[1] : ends[0];
  return { ax, top, bottom, up: `${top > bottom ? '+' : '-'}${ax === 0 ? 'x' : 'z'}` };
}
// Where a door to the stairs may go: on the lower floor (level 0 of the flight) at the bottom end,
// or on a side within the landing; on the upper floor only at the top end. Returns the shared
// edge cut to that part, or null.
function stairDoor(s, fl, upper, R) {
  if (!s || !fl) return null;
  const endWall = fl.ax === 0 ? 'x' : 'z';
  const end = upper ? fl.top : fl.bottom;
  if (s.wall === endWall) return Math.abs(s.at - end) < 0.06 && s.len >= 0.95 ? s : null;
  if (upper) return null;
  const landing = Math.abs(fl.top - fl.bottom) - (risersFor(fl.rise ?? LIMITS.floorH) - 1) * STAIR.tread;
  if (landing < 0.95) return null;
  const lo = end === R[fl.ax] ? end : end - landing, hi = end === R[fl.ax] ? end + landing : end;
  const from = Math.max(s.from, lo), to = Math.min(s.to, hi);
  return to - from >= 0.95 ? { ...s, from, to, len: to - from } : null;
}

// Doors: a tree from the front room, circulation rooms first; then wide openings in the open plan.
function connect(floors, frontId, repairs) {
  const all = floors.flatMap((f) => f.rooms.map((r) => ({ r, f })));
  const reached = new Set([frontId]);
  const pairs = [];
  for (let i = 0; i < all.length; i++) for (let j = 0; j < all.length; j++) {
    if (i === j) continue;
    const A = all[i], B = all[j];
    if (A.f === B.f) {
      let s = shared(A.r.rect, B.r.rect);
      const st = A.r.kind === 'stairs' ? A.r : B.r.kind === 'stairs' ? B.r : null;
      if (st && st.flight && !(A.r.kind === 'stairs' && B.r.kind === 'stairs')) s = stairDoor(s, st.flight, st.flightLevel > 0, st.rect);
      if (s && s.len >= 0.95) pairs.push({ A, B, s });
    } else if (A.r.kind === 'stairs' && B.r.kind === 'stairs' && A.r.stairId === B.r.stairId) pairs.push({ A, B, s: null });
  }
  const add = (p, forced) => {
    if (p.s) {
      const { w, kind } = doorWidth(p.A.r, p.B.r, p.s.len);
      let c = (p.s.from + p.s.to) / 2;
      if (kind === 'door' && p.s.len >= w + 1.2) {
        // near a corner, as in most houses: the rest of the wall stays free for furniture. The end
        // nearer the middle of the room the door comes from (the shorter walk).
        const lo = p.s.from + 0.15 + w / 2, hi = p.s.to - 0.15 - w / 2, a = p.A.r.rect;
        const ca = p.s.wall === 'x' ? (a[1] + a[3]) / 2 : (a[0] + a[2]) / 2;
        c = Math.abs(lo - ca) <= Math.abs(hi - ca) ? lo : hi;
      }
      p.A.f.doors.push({ a: p.A.r.id, b: p.B.r.id, x: r2(p.s.wall === 'x' ? p.s.at : c), z: r2(p.s.wall === 'x' ? c : p.s.at), w, wall: p.s.wall, kind });
    }
    reached.add(p.B.r.id);
    if (forced) repairs.push(`no hall to ${p.B.r.id} (${p.B.r.kind}): door from ${p.A.r.id} (${p.A.r.kind})`);
  };
  for (let pass = 0; pass < 2; pass++) {
    for (;;) {
      const cand = pairs.filter((p) => reached.has(p.A.r.id) && !reached.has(p.B.r.id) && (pass === 1 || canEnter(p.A.r, p.B.r)));
      if (!cand.length) break;
      cand.sort((a, b) => (SRC_PRIO[b.A.r.kind] ?? 0) - (SRC_PRIO[a.A.r.kind] ?? 0) || b.s?.len - a.s?.len || 0);
      add(cand[0], pass === 1);
      if (pass === 1) break;
    }
    if (pass === 1 && all.some((x) => !reached.has(x.r.id)) && pairs.some((p) => reached.has(p.A.r.id) && !reached.has(p.B.r.id))) pass = -1;
  }
  // open plan: wide openings between public rooms that touch and have no door yet
  for (const p of pairs) {
    if (!p.s || p.A.r.id > p.B.r.id) continue;
    const k = [p.A.r.kind, p.B.r.kind].sort().join('|');
    if (!OPEN.has(k) || p.s.len < 1.6) continue;
    if (p.A.f.doors.some((d) => (d.a === p.A.r.id && d.b === p.B.r.id) || (d.a === p.B.r.id && d.b === p.A.r.id))) continue;
    add(p, false);
  }
  return all.filter((x) => !reached.has(x.r.id)).map((x) => x.r);
}

// Runs of a room side that face the outside: [{ side, from, to }] in plan units.
function outsideRuns(poly, r) {
  const runs = [];
  const [x1, z1, x2, z2] = r;
  const sides = [['z2', x1, x2, (t) => [t, z2 + WALL + 0.12]], ['z1', x1, x2, (t) => [t, z1 - WALL - 0.12]], ['x1', z1, z2, (t) => [x1 - WALL - 0.12, t]], ['x2', z1, z2, (t) => [x2 + WALL + 0.12, t]]];
  for (const [side, a, b, pt] of sides) {
    let start = null;
    const step = 0.1;
    for (let t = a + 0.05; t <= b - 0.05 + 1e-9; t += step) {
      const [px, pz] = pt(t);
      const out = !pointInPoly(poly, px, pz);
      if (out && start === null) start = t;
      if ((!out || t + step > b - 0.05 + 1e-9) && start !== null) { runs.push({ side, from: start, to: out ? t : t - step }); start = null; }
    }
  }
  return runs.filter((q) => q.to - q.from >= 0.5).sort((p, q) => q.to - q.from - (p.to - p.from));
}
const sideWall = (side) => (side[0] === 'z' ? 'z' : 'x');
const sidePoint = (r, side, t) => (side === 'z2' ? [t, r[3]] : side === 'z1' ? [t, r[1]] : side === 'x1' ? [r[0], t] : [r[2], t]);
const sideNormal = (side) => (side === 'z2' ? [0, 1] : side === 'z1' ? [0, -1] : side === 'x1' ? [-1, 0] : [1, 0]);
function sideOf(r, x, z, wall) {
  if (wall === 'z') return Math.abs(z - r[3]) < Math.abs(z - r[1]) ? 'z2' : 'z1';
  return Math.abs(x - r[0]) < Math.abs(x - r[2]) ? 'x1' : 'x2';
}
// A plan opening on a room side to an outer footprint edge: { wall, at } or null.
function toEdge(poly, r, x, z, wall, w) {
  const side = sideOf(r, x, z, wall), [nx, nz] = sideNormal(side);
  const px = x + nx * WALL, pz = z + nz * WALL;
  let best = null;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < w) continue;
    const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
    if (Math.abs(ux * nx + uz * nz) > 0.12) continue;   // edge must run along the room side
    const d = segDist(px, pz, a, b);
    if (d > 0.35) continue;
    let at = (px - a[0]) * ux + (pz - a[1]) * uz;
    if (at - w / 2 < -0.01 || at + w / 2 > L + 0.01) { const c = clamp(at, w / 2, L - w / 2); if (Math.abs(c - at) > 0.12) continue; at = c; }
    if (!best || d < best.d) best = { wall: i, at: r2(at), d };
  }
  return best && { wall: best.wall, at: best.at };
}

// ---------- the plan ----------

// How much of each long side of a band faces the outside: [v = 0 side, v = across side], 0..1.
function exposure(poly, R, axis) {
  const res = [];
  for (const k of [0, 1]) {
    let out = 0;
    for (let i = 1; i < 10; i++) {
      const f = i / 10;
      const [x, z] = axis === 'x' ? [R[0] + f * W(R), k === 0 ? R[3] + WALL + 0.12 : R[1] - WALL - 0.12] : [k === 0 ? R[0] - WALL - 0.12 : R[2] + WALL + 0.12, R[1] + f * Dp(R)];
      if (!pointInPoly(poly, x, z)) out++;
    }
    res.push(out / 9);
  }
  return res;
}

// Room ids (r0, r1... the main bedroom first) and names ("bedroom 2"); ensuites and rooms cut
// from strips are entered only through their owner.
function nameRooms(floors) {
  let n = 0;
  const count = {};
  const NAMES = { living: 'living room', kitchen: 'kitchen', dining: 'dining room', family: 'family room', bedroom: 'bedroom', bathroom: 'bathroom', half_bath: 'half bath', laundry: 'laundry room', hall: 'hall', entry: 'entry', closet: 'closet', garage: 'garage', office: 'office', utility: 'utility room', storage: 'storage room', mudroom: 'mudroom', stairs: 'stairs' };
  const order = (r) => (r.main ? -1 : 0);
  for (const f of floors) {
    f.rooms.sort((p, q) => order(p) - order(q));
  }
  const allRooms = floors.flatMap((f) => f.rooms);
  for (const r of allRooms.filter((q) => q.main).concat(allRooms.filter((q) => !q.main))) {
    r.id = `r${n++}`;
    const base = r.label ?? (r.name && r.kind === 'closet' ? r.name : NAMES[r.kind]);
    count[base] = (count[base] ?? 0) + 1;
    r.name = count[base] > 1 ? `${base} ${count[base]}` : base;
  }
  for (const f of floors) for (const r of f.rooms) {
    if (r.ensuiteOf) { const owner = allRooms.find((q) => q.main); if (owner) r.ensuiteOfId = owner.id; r.name = r.name.replace(/^bathroom( \d+)?$/, 'main bathroom'); }
    if (r.kind === 'stairs') r.stairId = 's0';
    if (r.annexOf) r.ensuiteOfId = r.annexOf.id; // only through the room it was cut from
  }
}

function planHouse(g, a, rng, opt) {
  const poly = g.poly, repairs = [];
  const rects = g.rects.map((r) => r.slice());
  const doorR = [-0.45, 0.45];
  let doorX = 0;
  let fi = -1;
  rects.forEach((r, i) => { if (r[3] >= -1.8 && r[0] <= doorR[0] + 0.01 && r[2] >= doorR[1] - 0.01 && (fi < 0 || r[3] > rects[fi][3])) fi = i; });
  if (fi < 0) {
    const front = rects.map((r, i) => ({ r, i })).filter((q) => q.r[3] >= -1.8 && W(q.r) >= 1.2);
    front.sort((p, q) => Math.abs(clamp(0, p.r[0] + 0.6, p.r[2] - 0.6)) - Math.abs(clamp(0, q.r[0] + 0.6, q.r[2] - 0.6)));
    if (!front.length) return null;
    fi = front[0].i;
    doorX = r2(clamp(0, rects[fi][0] + 0.6, rects[fi][2] - 0.6));
    repairs.push(`front door moved ${Math.abs(doorX).toFixed(2)} m along the wall to open into a room`);
  }
  const door = [doorX - 0.45, doorX + 0.45];
  // core = largest rectangle; garage = a garage-sized wing at the front, or an end bay
  let ci = 0;
  let garage = null, garageWhy = '';
  const wings = rects.map((r, i) => i).filter((i) => i !== ci);
  const cand = wings.filter((i) => i !== fi && Math.min(W(rects[i]), Dp(rects[i])) >= 2.9 && area(rects[i]) >= 17)
    .map((i) => ({ i, s: (rects[i][3] > -WALL - 1.2 ? 2 : 0) + (Math.abs(area(rects[i]) - 36) < 14 ? 1 : 0) }))
    .sort((p, q) => q.s - p.s || area(rects[q.i]) - area(rects[p.i]));
  const C0 = rects[ci];
  if (cand.length && (cand[0].s >= 2 || a.garageWant === 'attached')) {
    garage = { rect: rects[cand[0].i], idx: cand[0].i };
    garageWhy = `the ${W(garage.rect).toFixed(1)} x ${Dp(garage.rect).toFixed(1)} m wing${cand[0].s >= 2 ? ' at the front' : ''} is the size of a garage`;
  } else if (a.garageWant === 'attached' && W(C0) - (W(C0) >= 17 ? 6.0 : 3.6) >= 6.0 && Dp(C0) >= 5.5 && C0[3] >= -1.8
    && (fi === ci || !shared([C0[0], C0[1], C0[0] + 6, C0[3]], rects[fi]) || !shared([C0[2] - 6, C0[1], C0[2], C0[3]], rects[fi]))) {
    const bw = W(C0) >= 17 ? 6.0 : 3.6;
    let left = doorX - C0[0] > C0[2] - doorX;
    const bay = (l) => (l ? [C0[0], C0[0] + bw] : [C0[2] - bw, C0[2]]);
    const gd = Dp(C0) > 8.2 ? 6.6 : Dp(C0);
    const hits = (l) => (fi !== ci && shared([bay(l)[0], C0[3] - gd, bay(l)[1], C0[3]], rects[fi])) || (fi === ci && bay(l)[0] < door[1] && bay(l)[1] > door[0]);
    if (hits(left)) left = !left;
    const gx = bay(left);
    if (!hits(left)) garage = { rect: [gx[0], C0[3] - gd, gx[1], C0[3]], idx: -1 };
  }
  if (garage && garage.idx === -1) {
    const gx = [garage.rect[0], garage.rect[2]], gd = Dp(garage.rect), bw = gx[1] - gx[0], left = gx[0] === C0[0];
    rects[ci] = left ? [C0[0] + bw, C0[1], C0[2], C0[3]] : [C0[0], C0[1], C0[2] - bw, C0[3]];
    if (gd < Dp(C0) - 2.4) rects.push([gx[0], C0[1], gx[1], C0[3] - gd]);
    garageWhy = `no garage wing: a ${bw > 4 ? 2 : 1}-car bay at the end of the main block, away from the door`;
  }
  const C = rects[ci];
  // estimated heated area
  const heated = rects.filter((r, i) => i !== garage?.idx && (garage?.idx !== -1 || true)).reduce((s, r) => s + area(r), 0) - (garage && garage.idx < 0 ? 0 : 0);
  const two = a.stories === 2 && !a.split_level;
  const A = (heated + (two ? area(C) : 0)) * 1.08;
  const prog = programme(A, a.stories, rng, !!garage);
  const pub = prog.pub.slice(), priv = prog.priv.slice();
  const take = (list, kinds) => { for (const k of kinds) { const i = list.findIndex((x) => x.kind === k && !x.main && !x.ensuite); if (i >= 0) return list.splice(i, 1)[0]; } return null; };
  const floors = [{ level: 0, y: 0, h: 2.44, rooms: [], doors: [], windows: [] }];
  if (a.stories === 2) floors.push({ level: 1, y: a.split_level ? 1.35 : LIMITS.floorH, h: a.split_level ? 2.44 : 2.34, rooms: [], doors: [], windows: [] });
  const F0 = floors[0], F1 = floors[1];
  if (garage) F0.rooms.push({ kind: 'garage', rect: garage.rect.slice(), bays: W(garage.rect) >= 5.4 || Dp(garage.rect) >= 5.4 && Math.min(W(garage.rect), Dp(garage.rect)) >= 5.4 ? 2 : 1 });
  // the door rectangle if it is not the core: an entry or a front living wing
  let anchor = { kind: 'living', lo: door[0], hi: door[1] };
  if (fi !== ci) {
    const Fr = rects[fi];
    if (area(Fr) < 14) F0.rooms.push({ kind: 'entry', rect: Fr.slice() });
    else {
      const lv = take(pub, ['living']) ?? item('living', area(Fr));
      const extra = area(Fr) >= 30 ? take(pub, ['office', 'dining']) : null;
      const s = stripLayout(Fr, [[lv, extra].filter(Boolean)], { kind: 'living', lo: door[0], hi: door[1] });
      F0.rooms.push(...s.rooms);
    }
    anchor = null;
  }
  // other wings: rooms by size and by what they touch
  const wingIdx = rects.map((r, i) => i).filter((i) => i !== ci && i !== fi && i !== garage?.idx);
  const wingRooms = [];
  for (const i of wingIdx.sort((p, q) => area(rects[q]) - area(rects[p]))) {
    const r = rects[i], m = Math.min(W(r), Dp(r));
    let it = null;
    if (area(r) >= 9 && m >= 2.4) it = (a.stories === 1 || a.split_level) && rng() < 0.5 ? take(priv, ['bedroom']) ?? take(pub, ['family', 'office', 'dining']) : take(pub, ['family', 'office', 'dining']) ?? take(priv, ['bedroom']);
    else if (area(r) >= 3 && m >= 1.4) it = take(priv, ['laundry']) ?? take(pub, ['utility', 'half_bath']) ?? (garage && shared(r, garage.rect) ? item('mudroom', area(r)) : item('storage', area(r)));
    if (!it && area(r) >= 9 && m >= 2.4) it = item(rng() < 0.5 ? 'office' : 'family', area(r));
    if (it) wingRooms.push({ ...it, rect: r.slice() });
  }
  F0.rooms.push(...wingRooms);
  // the core
  const leftover = [];
  const pubRows = (list) => {
    const front = [], back = [];
    for (const it of list) (['living', 'entry', 'office', 'dining'].includes(it.kind) && front.length < 2 ? front : back).push(it);
    if (!back.length && front.length > 1) back.push(front.pop());
    return [front, back];
  };
  const gSide = garage ? ((garage.rect[0] + garage.rect[2]) / 2 < (C[0] + C[2]) / 2 ? 'lo' : 'hi') : null;
  if (two) {
    // band along the long side, stairs at one end, rooms on both floors along the hall.
    // Try hall layouts until one has a room at the door and keeps the living room and kitchen.
    const ax = W(C) >= Dp(C) ? 'x' : 'z';
    const acrossLen = ax === 'x' ? Dp(C) : W(C);
    const [fr, bk] = pubRows(pub.splice(0));
    const near = Math.abs(C[0] - doorX) <= Math.abs(C[2] - doorX) ? 'lo' : 'hi';
    const tries = [];
    if (ax === 'z') {
      const lo = door[0] - C[0] - 0.1;
      if (anchor && lo >= 2.4 && acrossLen - lo - HALL >= 2.4) tries.push({ from: 'hi', hallAt: lo, stAt: 'end', anc: null });
      const row = door[1] < C[0] + (acrossLen - HALL) / 2 ? 0 : 1;
      for (const stAt of ['start', 'end']) tries.push({ from: 'hi', stAt, anc: anchor ? { row, kind: 'living', lo: 0, hi: 1.2 } : null });
    } else {
      for (const from of [near, near === 'lo' ? 'hi' : 'lo']) for (const stAt of ['start', 'end']) {
        const lo = from === 'lo' ? door[0] - C[0] : C[2] - door[1];
        tries.push({ from, stAt, anc: anchor ? { row: 0, kind: 'living', lo, hi: lo + 0.9 } : null });
      }
    }
    const atDoor = (rooms) => rooms.some((r) => r.kind !== 'stairs' && r.kind !== 'garage' && r.rect[3] >= -1.8 && r.rect[0] <= door[0] + 0.01 && r.rect[2] >= door[1] - 0.01);
    let ground = null, from = null, st = null;
    for (const t of tries) {
      const rowsPub = t.anc?.row === 1 ? [bk, fr] : [fr, bk];
      const s0 = { len: r2(flightLen(LIMITS.floorH, STAIR.landing)), at: t.stAt };
      const gl = bandLayout(C, { axis: ax, from: t.from, rows: rowsPub, stairs: { ...s0, level: 0 }, anchor: t.anc, end: null, hallSide: 1, fixedHall: t.hallAt != null ? [t.hallAt, t.hallAt + HALL] : null });
      if (!gl || !gl.hallV || !gl.rooms.some((r) => r.kind === 'stairs')) continue;
      if (fi === ci && !atDoor(gl.rooms)) continue;
      if (gl.dropped.some((i) => i.kind === 'living' || i.kind === 'kitchen')) continue;
      // a way-through room must open on the landing at the bottom of the flight
      const sr = gl.rooms.find((r) => r.kind === 'stairs'), hr = gl.rooms.find((r) => r.kind === 'hall');
      const fl = sr && hr && flightOf(sr.rect, [hr]);
      if (!fl || !gl.rooms.some((r) => r !== sr && CIRC.has(r.kind) && r.kind !== 'hall' && stairDoor(shared(sr.rect, r.rect), fl, 0, sr.rect))) continue;
      ground = gl; from = t.from; st = s0;
      break;
    }
    if (!ground) return null;
    F0.rooms.push(...ground.rooms);
    leftover.push(...ground.dropped);
    const hv = ground.hallV;
    const main = take(priv, ['__none']) ?? priv.find((x) => x.main);
    const ens = priv.find((x) => x.ensuite);
    const rest = priv.filter((x) => x !== main && x !== ens);
    const rA = [], rB = [];
    for (const it of rest.sort((p, q) => q.area - p.area)) (sum(rA, (i) => i.area) <= sum(rB, (i) => i.area) ? rA : rB).push(it);
    const up = bandLayout(C, { axis: ax, from, rows: [rA, rB], stairs: { ...st, level: 1 }, end: main, endEnsuite: ens, hallSide: 1, fixedHall: hv, exposure: exposure(poly, C, ax), outside: (r) => outsideRuns(poly, r).length > 0 });
    if (!up) return null;
    // the stairs must be the same on both floors
    const s0 = ground.rooms.find((r) => r.kind === 'stairs'), s1 = up.rooms.find((r) => r.kind === 'stairs');
    if (s0 && s1 && s0.rect.some((v, i) => Math.abs(v - s1.rect[i]) > 0.01)) return null;
    F1.rooms.push(...up.rooms);
    leftover.push(...up.dropped);
  } else {
    // one storey (or split-level): public part at the door, private part with a hall
    const privNeed = sum(priv, (i) => i.area) * 1.2 + 3, pubNeed = sum(pub, (i) => i.area);
    const share = privNeed / (privNeed + pubNeed);
    const opts = [];
    const Fr = rects[fi];
    const okP = (P) => (fi === ci ? P[0] <= door[0] + 0.01 && P[2] >= door[1] - 0.01 && Math.abs(P[3] - C[3]) < 0.01 : (shared(P, Fr)?.len ?? 0) >= 1.0);
    const wide = W(C) >= Dp(C) * 1.15;
    for (const side of ['lo', 'hi']) {
      const Rw = clamp(W(C) * share, 2.6, W(C) - 3.4);
      const R = side === 'lo' ? [C[0], C[1], C[0] + Rw, C[3]] : [C[2] - Rw, C[1], C[2], C[3]];
      const P = side === 'lo' ? [C[0] + Rw, C[1], C[2], C[3]] : [C[0], C[1], C[2] - Rw, C[3]];
      if (W(C) - Rw >= 3.4 && Rw >= 2.6 && okP(P)) opts.push({ P, R, axis: 'x', from: side === 'lo' ? 'hi' : 'lo', score: (wide ? 2 : 0) + (gSide && gSide !== side ? 1 : 0) + (opt.flip && side === 'lo' ? 0.5 : 0) });
    }
    {
      const Pd = clamp(Dp(C) * (1 - share), 3.4, Dp(C) - 2.6);
      const P = [C[0], C[3] - Pd, C[2], C[3]], R = [C[0], C[1], C[2], C[3] - Pd];
      if (Dp(C) - Pd >= 2.6 && okP(P)) opts.push({ P, R, axis: 'z', from: 'hi', score: wide ? 0 : 2 });
    }
    opts.sort((p, q) => q.score - p.score);
    const sp = opts[0];
    if (!sp) {
      // too small to split: one set of strips with the bedroom at the back
      const s = stripLayout(C, [pub.splice(0), priv.splice(0)], anchor);
      F0.rooms.push(...s.rooms);
      leftover.push(...s.dropped);
    } else {
      const [fr, bk] = pubRows(pub.splice(0));
      if (gSide && bk.length > 1) bk.sort((p, q) => (p.kind === 'kitchen' ? -1 : 0) - (q.kind === 'kitchen' ? -1 : 0) || 0);
      if (gSide === 'lo') bk.reverse();
      if (sp.axis === 'x') {
        const rLo = sp.from === 'hi';
        for (const l of [fr, bk]) l.sort((p, q) => ((CIRC.has(p.kind) ? 0 : 1) - (CIRC.has(q.kind) ? 0 : 1)) * (rLo ? 1 : -1));
      }
      const Pfr = fr.length ? [fr, bk] : [bk];
      const s = stripLayout(sp.P, Dp(sp.P) >= 6.0 ? Pfr : [[...fr, ...bk]], fi === ci ? anchor : null);
      F0.rooms.push(...s.rooms);
      leftover.push(...s.dropped);
      const main = priv.find((x) => x.main), ens = priv.find((x) => x.ensuite);
      const rest = priv.filter((x) => x !== main && x !== ens);
      const rA = [], rB = [];
      for (const it of rest.sort((p, q) => q.area - p.area)) (sum(rA, (i) => i.area) <= sum(rB, (i) => i.area) ? rA : rB).push(it);
      const st = a.split_level ? { len: 2.0, at: 'start' } : null;
      const cut = sp.axis === 'x' ? (sp.from === 'hi' ? sp.R[2] : sp.R[0]) : sp.R[3];
      const preferV = s.rooms.filter((r) => CIRC.has(r.kind)).map((r) => {
        if (sp.axis === 'x') return Math.abs(r.rect[0] - cut) < 0.06 || Math.abs(r.rect[2] - cut) < 0.06 ? [sp.R[3] - r.rect[3], sp.R[3] - r.rect[1]] : null;
        return Math.abs(r.rect[1] - cut) < 0.06 ? [r.rect[0] - sp.R[0], r.rect[2] - sp.R[0]] : null;
      }).filter(Boolean);
      const b = bandLayout(sp.R, { axis: sp.axis, from: sp.from, rows: [rA, rB], end: main, endEnsuite: ens, stairs: st, hallSide: opt.flip ? 0 : 1, preferV, exposure: exposure(poly, sp.R, sp.axis), outside: (r) => outsideRuns(poly, r).length > 0 });
      const target = a.split_level ? F1 : F0;
      for (const r of b.rooms) {
        if (r.kind === 'stairs' && a.split_level) { F0.rooms.push({ ...r, level: 0 }); F1.rooms.push({ ...r, level: 1 }); } else target.rooms.push(r);
      }
      leftover.push(...b.dropped);
    }
  }
  for (const f of floors) snapToWalls(poly, f.rooms);
  splitStrips(floors, doorX, poly);
  nameRooms(floors);
  // a two-level plan must use its upper level (a split-level that did not split is a failed plan)
  if (floors[1] && !floors[1].rooms.some((r) => r.kind !== 'stairs')) return null;
  const sts = floors.map((f) => f.rooms.find((r) => r.kind === 'stairs'));
  if (sts[0] && sts[1]) {
    const fl = flightOf(sts[0].rect, floors[1].rooms.filter((r) => r !== sts[1]));
    if (!fl) return null;
    fl.rise = floors[1].y;
    sts[0].flight = fl; sts[0].flightLevel = 0;
    sts[1].flight = fl; sts[1].flightLevel = 1;
  }
  return { floors, doorX, garage, garageWhy, repairs, leftover, prog, frontRect: fi };
}

// ---------- no strip rooms ----------
// A room that took the whole depth of its band can come out as a strip (a 1.7 x 6.5 m bathroom,
// a 3 x 10 m bedroom). Cut it in two: the room keeps the end where its way in is, at the length
// its kind needs at that width; the far part becomes a closet, storage room, ensuite or another
// room. Up to 3 cuts a room. LONG: the longest side (m) a room may have when it is more than
// twice as long as wide. KEEP: [area wanted, shortest, longest] length to keep.
const LONG = { bedroom: 5.6, bathroom: 3.8, half_bath: 2.8, kitchen: 6.5, laundry: 3.8, utility: 3.8, office: 5.6, dining: 5.6, living: 8.5, family: 8.5, storage: 4.5 };
const KEEP = { bedroom: [11, 3.0, 4.6], bathroom: [5, 2.2, 3.0], half_bath: [2.4, 1.4, 2.2], kitchen: [12, 3.0, 5.0], laundry: [5, 1.8, 3.0], utility: [5, 1.8, 3.0], office: [10, 2.6, 4.2], dining: [12, 3.0, 4.5], living: [22, 4.5, 6.5], family: [20, 4.2, 6.0], storage: [6, 2.0, 3.0] };
function splitStrips(floors, doorX, poly = null) {
  const has = (k) => floors.some((f) => f.rooms.some((q) => q.kind === k));
  for (const f of floors) {
    for (let pass = 0; pass < 3; pass++) {
      for (const r of [...f.rooms]) {
        const lim = LONG[r.kind];
        if (!lim) continue;
        const ax = W(r.rect) >= Dp(r.rect) ? 0 : 1; // long axis
        const L = ax === 0 ? W(r.rect) : Dp(r.rect), S = ax === 0 ? Dp(r.rect) : W(r.rect);
        if (L <= lim + 1e-6 || L / S <= 2) continue;
        const [k, lo, hi] = KEEP[r.kind];
        const t = Math.min(clamp(k / S, lo, hi), L - 0.95);
        // runs after snapToWalls: sides are in cm, so the cut is too (the far part stays >= 0.9 m)
        const e0 = r.rect[ax], e1 = r.rect[ax + 2];
        const part = (a, b) => (ax === 0 ? [a, r.rect[1], b, r.rect[3]] : [r.rect[0], a, r.rect[2], b]);
        // ways in (circulation, stairs, the owner of an annex or ensuite), then rooms that hang off it
        const owner = r.annexOf ?? (r.ensuiteOf ? f.rooms.find((q) => q.main) : null);
        const ways = f.rooms.filter((q) => q !== r && (CIRC.has(q.kind) || q.kind === 'stairs' || q === owner));
        const deps = f.rooms.filter((q) => q.annexOf === r || (r.main && q.ensuiteOf));
        const touch = (rect, list) => sum(list, (q) => { const sh = shared(rect, q.rect); return sh && sh.len >= 0.95 ? sh.len : 0; });
        // the room with the front door keeps the door (finishPlan looks for it at doorX)
        const front = f === floors[0] && doorX != null && r.kind !== 'garage' && r.rect[3] >= -1.8 && r.rect[0] <= doorX - 0.44 && r.rect[2] >= doorX + 0.44;
        let cA = r2(e0 + t), cB = r2(e1 - t);
        if (front && ax === 0) { cA = Math.max(cA, r2(doorX + 0.5)); cB = Math.min(cB, r2(doorX - 0.5)); }
        const opts = [];
        if (cA <= e1 - 0.95 && !(front && ax === 1)) opts.push({ keep: part(e0, cA), rest: part(cA, e1), a: true });
        if (cB >= e0 + 0.95) opts.push({ keep: part(cB, e1), rest: part(e0, cB), a: false });
        if (!opts.length) continue;
        const score = (x) => touch(x, ways) * 10 + touch(x, deps);
        // the best way in wins; a tie keeps the left end (-x) or the end nearer the street (+z)
        opts.sort((p, q) => score(q.keep) - score(p.keep) || (ax === 0 ? (p.a ? -1 : 1) : (p.a ? 1 : -1)));
        const { keep, rest, a: atA } = opts[0];
        // A bedroom needs a window. When the end with the way in has no outside wall but the far
        // end has one, the bedroom takes the far end: a short hall leads to it, with its closet
        // (or its bathroom) beside the hall.
        if (r.kind === 'bedroom' && poly && f === floors[0] && !outsideRuns(poly, keep).length) {
          const cut = atA ? r2(e1 - t) : r2(e0 + t), far = atA ? part(cut, e1) : part(e0, cut);
          const inner = atA ? part(e0, cut) : part(cut, e1), Li = Math.abs(cut - (atA ? e0 : e1));
          if (outsideRuns(poly, far).length && Li >= 0.95 && deps.every((q) => touch(far, [q]) > 0)) {
            const c0 = inner[1 - ax], c1 = inner[3 - ax];
            const across = (a, b) => (ax === 0 ? [inner[0], a, inner[2], b] : [a, inner[1], b, inner[3]]);
            const sides = S - HALL >= 0.9 ? [[across(c0, r2(c0 + HALL)), across(r2(c0 + HALL), c1)], [across(r2(c1 - HALL), c1), across(c0, r2(c1 - HALL))]] : [[inner, null]];
            sides.sort((p, q) => touch(q[0], ways) - touch(p[0], ways));
            const [hallR, side] = sides[0];
            r.rect = far;
            f.rooms.push({ kind: 'hall', rect: hallR });
            if (side) {
              const As = area(side), Ms = Math.min(W(side), Dp(side));
              const ens = (r.main && f.rooms.some((q) => q.ensuiteOf)) || f.rooms.some((q) => q.annexOf === r && q.kind === 'bathroom');
              const n = { kind: 'closet', rect: side, annexOf: r, label: 'walk-in closet' };
              if (!ens && Li >= 2.0 && Ms >= 1.5 && As >= 3.5) { n.kind = 'bathroom'; delete n.label; }
              else if (As >= 12 && Ms >= 2.4) { n.kind = 'family'; n.label = 'sitting room'; }
              f.rooms.push(n);
            }
            continue;
          }
        }
        r.rect = keep;
        const Ln = W(rest) * (ax === 0 ? 1 : 0) + Dp(rest) * ax, An = Ln * S;
        const open = touch(rest, ways.filter((q) => q !== owner).concat(CIRC.has(r.kind) ? [r] : [])) >= 0.95;
        const n = { kind: 'closet', rect: rest };
        if (open) {
          if (Math.min(S, Ln) >= 2.4 && An >= 7.5) {
            const pub = ['living', 'family', 'dining', 'kitchen'].includes(r.kind);
            n.kind = pub && !has('dining') && has('kitchen') ? 'dining' : pub && !has('family') ? 'family' : 'office';
          } else if (An >= 4.5 && Math.min(S, Ln) >= 1.5) n.kind = 'storage';
        } else {
          n.annexOf = r;
          if (r.kind === 'bedroom') {
            const ens = (r.main && f.rooms.some((q) => q.ensuiteOf)) || f.rooms.some((q) => q.annexOf === r && q.kind === 'bathroom');
            if (!ens && Ln >= 2.0 && Math.min(S, Ln) >= 1.5 && An >= 3.5) n.kind = 'bathroom';
            else if (An >= 12 && Math.min(S, Ln) >= 2.4) { n.kind = 'family'; n.label = 'sitting room'; }
            else n.label = 'walk-in closet';
          } else if (r.kind === 'bathroom' || r.kind === 'half_bath') {
            // A linen closet. A bathroom narrower than 2 m cannot be a way through (no room for
            // the toilet beside the path): the closet needs a hall or a bedroom next to it for its
            // door. If there is none, a short hall leads to the bathroom at the far end instead.
            n.label = 'linen closet';
            if (S < 2.0) {
              delete n.annexOf;
              if (touch(rest, f.rooms.filter((q) => q !== r && (CIRC.has(q.kind) || q.kind === 'bedroom'))) < 0.95) {
                const cut = atA ? r2(e1 - t) : r2(e0 + t);
                r.rect = atA ? part(cut, e1) : part(e0, cut);
                n.kind = 'hall'; delete n.label; n.rect = atA ? part(e0, cut) : part(cut, e1);
              }
            }
          }
          else if (r.kind === 'kitchen') { n.kind = Ln <= 2.6 ? 'closet' : 'storage'; n.label = 'pantry'; }
          else if (r.kind === 'laundry' || r.kind === 'utility') n.kind = 'storage';
        }
        f.rooms.push(n);
      }
    }
  }
  // A public room narrower than a person can use (a 1 m deep "living room" along the front) is a
  // hall: the entry when the front door opens into it. The family room then is the living room.
  const NARROW = { living: 2.2, family: 2.2, dining: 2.0 };
  for (const f of floors) for (const r of f.rooms) {
    if (!NARROW[r.kind] || Math.min(W(r.rect), Dp(r.rect)) >= NARROW[r.kind] - 1e-6) continue;
    const front = f === floors[0] && doorX != null && r.rect[3] >= -1.8 && r.rect[0] <= doorX - 0.44 && r.rect[2] >= doorX + 0.44;
    r.kind = front ? 'entry' : 'hall';
  }
  if (!has('living')) {
    const fam = floors.flatMap((f) => f.rooms).filter((q) => q.kind === 'family').sort((p, q) => area(q.rect) - area(p.rect))[0];
    if (fam) fam.kind = 'living';
  }
}

// A footprint too small or odd for the planner (a 45 m2 cottage, an eight-sided house): one
// storey on the biggest rectangle at the front. Front band: living room at the door and the
// kitchen; back band: bedroom and bathroom (a studio when no bedroom fits). Null if even that
// does not fit. A small front part (an eight-sided house) is the entry, the rooms go behind it.
function cottagePlan(g) {
  const byArea = (p, q) => area(q) - area(p);
  const fronts = g.rects.filter((r) => r[3] >= -1.8 && W(r) >= 1.2).sort(byArea);
  let R = fronts.find((r) => W(r) >= 3.0 && area(r) >= 20) ?? null;
  // a small part in front of it, nearer the street: the entry
  let entry = R ? fronts.find((e) => e !== R && e[3] > R[3] + 0.5 && (shared(e, R)?.len ?? 0) >= 0.95) ?? null : null;
  if (!R) {
    // a small front part (an eight-sided house): an entry there, the rooms in the big rectangle behind
    for (const e of fronts) {
      const big = g.rects.filter((r) => r !== e && (shared(e, r)?.len ?? 0) >= 0.95).sort(byArea)[0];
      if (big && area(big) > area(e)) { entry = e; R = big; break; }
    }
    R ??= fronts.find((r) => W(r) >= 3.0) ?? null;
    if (!R) return null;
  }
  const D = entry ?? R;
  const doorX = r2(clamp(0, D[0] + 0.6, D[2] - 0.6));
  const w = W(R), d = Dp(R), rooms = entry ? [{ kind: 'entry', rect: entry.slice() }] : [];
  const left = doorX - R[0] <= R[2] - doorX; // the door is in the left half
  // a row of rooms across [z1, z2]: [kind, width] from the door side; the first keeps the rest
  const row = (z1, z2, list, fromLeft) => {
    const rest = w - sum(list.slice(1), (q) => q[1]);
    let x = fromLeft ? R[0] : R[2];
    list.forEach(([kind, wd], k) => {
      const ww = k === 0 ? rest : wd;
      const rect = fromLeft ? [x, z1, x + ww, z2] : [x - ww, z1, x, z2];
      rooms.push({ kind, rect, ...(kind === 'bedroom' ? { main: true } : {}) });
      x += fromLeft ? ww : -ww;
    });
  };
  if (d >= 4.8) {
    const dB = clamp(d * 0.45, 2.4, 3.4), zc = R[1] + dB;
    const kw = clamp(w * 0.4, 2.4, 3.4), bw = clamp(5 / dB, 1.6, 2.4);
    const kitchenFront = w - kw >= 3.0 && (entry || (left ? doorX + 0.5 <= R[2] - kw : doorX - 0.5 >= R[0] + kw));
    row(zc, R[3], kitchenFront ? [['living'], ['kitchen', kw]] : [['living']], left);
    const back = kitchenFront ? [['bathroom', bw]] : [['kitchen', kw], ['bathroom', bw]];
    const bedW = w - sum(back, (q) => q[1]);
    if (bedW >= 2.4 && bedW * dB >= 6.5) row(R[1], zc, [['bedroom'], ...back], !left);
    else if (kitchenFront) row(R[1], zc, [['bathroom'], ['storage', Math.min(1.6, w - 1.6)]], !left);
    else if (w >= kw + 1.6) row(R[1], zc, [['kitchen'], ['bathroom', bw]], !left);
    else return null;
  } else {
    if (w < 7.0) return null;
    const bw = clamp(5 / d, 1.6, 2.4), kw = 2.4;
    if (!entry && (left ? doorX + 0.5 > R[2] - kw - bw : doorX - 0.5 < R[0] + kw + bw)) return null;
    row(R[1], R[3], [['living'], ['kitchen', kw], ['bathroom', bw]], left);
  }
  const floors = [{ level: 0, y: 0, h: 2.44, rooms, doors: [], windows: [] }];
  snapToWalls(g.poly, rooms);
  nameRooms(floors);
  return { floors, doorX, garage: null, garageWhy: 'no garage: a small house', repairs: ['small or odd footprint: the simple cottage plan'], leftover: [], prog: { pub: [], priv: [], beds: rooms.filter((q) => q.kind === 'bedroom').length }, frontRect: -1 };
}

// Front door, doors between rooms, outside doors and windows.
function finishPlan(g, a, P, rng) {
  const poly = g.poly;
  const F0 = P.floors[0];
  let front = null;
  for (const r of F0.rooms) if (r.kind !== 'garage' && r.kind !== 'stairs' && r.rect[3] >= -1.8 && r.rect[0] <= P.doorX - 0.44 && r.rect[2] >= P.doorX + 0.44 && (!front || r.rect[3] > front.rect[3])) front = r;
  if (!front) return false;
  P.front = front;
  F0.doors.push({ a: 'out', b: front.id, x: P.doorX, z: front.rect[3], w: 0.9, wall: 'z', kind: 'front' });
  const lost = connect(P.floors, front.id, P.repairs);
  if (lost.some((r) => r.kind === 'stairs' || P.floors.indexOf(P.floors.find((f) => f.rooms.includes(r))) > 0)) return false;
  for (const r of lost) {
    for (const f of P.floors) f.rooms = f.rooms.filter((q) => q !== r);
    P.repairs.push(`${r.name}: no way in, left out`);
  }
  // A utility room, storage room or mudroom entered only through a bathroom trades places with
  // the bathroom when it is big enough for one: the bathroom is then a dead end and the way
  // through is the other room (a small bathroom has no room for a path past the toilet).
  for (const f of P.floors) {
    const ways = (r) => f.doors.filter((o) => o.a === r.id || o.b === r.id);
    for (const B of f.rooms.filter((q) => (q.kind === 'bathroom' || q.kind === 'half_bath') && !q.ensuiteOf && !q.ensuiteOfId)) {
      if (ways(B).length < 2) continue;
      const [m, A] = B.kind === 'half_bath' ? [1.0, 2.2] : [1.5, 3.5];
      const D = f.rooms.find((q) => ['utility', 'storage', 'mudroom'].includes(q.kind) && ways(q).length === 1 && [ways(q)[0].a, ways(q)[0].b].includes(B.id)
        && Math.min(W(q.rect), Dp(q.rect)) >= m && area(q.rect) >= A);
      if (!D) continue;
      [B.kind, D.kind] = [D.kind, B.kind]; [B.name, D.name] = [D.name, B.name]; [B.label, D.label] = [D.label, B.label];
      P.repairs.push(`${B.id} (${B.kind}) was entered only through ${D.id} (${D.kind}): they trade places`);
    }
  }
  // outside doors: garage door, back door
  const used = [];
  const e0 = poly[g.doorEdge], e1 = poly[(g.doorEdge + 1) % poly.length], eL = Math.hypot(e1[0] - e0[0], e1[1] - e0[1]);
  const fw = Math.min(0.9, eL - 0.05);
  const fat = clamp(((P.doorX - e0[0]) * (e1[0] - e0[0]) + (0 - e0[1]) * (e1[1] - e0[1])) / eL, fw / 2, eL - fw / 2);
  const ext = { doors: [{ wall: g.doorEdge, at: r2(fat), w: r2(fw), h: 2.03, kind: 'front' }], windows: [] };
  used.push({ room: front.id, side: 'z2', from: P.doorX - 0.45, to: P.doorX + 0.45 });
  const gar = F0.rooms.find((r) => r.kind === 'garage');
  if (gar) {
    const runs = outsideRuns(poly, gar.rect).filter((q) => q.to - q.from >= 2.7);
    runs.sort((p, q) => (q.side === 'z2' ? 1 : 0) - (p.side === 'z2' ? 1 : 0) || q.to - q.from - (p.to - p.from));
    const run = runs[0];
    if (run) {
      const w = run.to - run.from >= 5.3 && gar.bays === 2 ? 4.9 : 2.7;
      const t = (run.from + run.to) / 2;
      const [x, z] = sidePoint(gar.rect, run.side, t);
      const e = toEdge(poly, gar.rect, x, z, sideWall(run.side), w);
      if (e) { ext.doors.push({ ...e, w, h: 2.13, kind: 'garage' }); F0.doors.push({ a: 'out', b: gar.id, x: r2(x), z: r2(z), w, wall: sideWall(run.side), kind: 'garage' }); used.push({ room: gar.id, side: run.side, from: t - w / 2, to: t + w / 2 }); }
    }
  }
  const backRoom = ['family', 'dining', 'kitchen', 'laundry', 'mudroom', 'living'].map((k) => F0.rooms.find((r) => r.kind === k)).filter(Boolean)
    .map((r) => ({ r, runs: outsideRuns(poly, r.rect).filter((q) => q.side !== 'z2' && q.to - q.from >= 1.2) })).find((q) => q.runs.length);
  if (backRoom) {
    const run = backRoom.runs[0], slider = ['family', 'dining', 'living'].includes(backRoom.r.kind) && run.to - run.from >= 2.2;
    const w = slider ? 1.8 : 0.9, t = (run.from + run.to) / 2;
    const [x, z] = sidePoint(backRoom.r.rect, run.side, t);
    const e = toEdge(poly, backRoom.r.rect, x, z, sideWall(run.side), w);
    if (e) { ext.doors.push({ ...e, w, h: 2.03, kind: slider ? 'patio' : 'back' }); F0.doors.push({ a: 'out', b: backRoom.r.id, x: r2(x), z: r2(z), w, wall: sideWall(run.side), kind: slider ? 'patio' : 'back' }); used.push({ room: backRoom.r.id, side: run.side, from: t - w / 2, to: t + w / 2 }); }
  }
  // windows
  for (const f of P.floors) {
    for (const r of f.rooms) {
      const spec = ROOM_WINDOWS[r.kind];
      if (!spec) continue;
      const kindW = r.kind === 'living' && a.windows.style === 'picture' ? 'picture' : a.windows.style;
      const runs = outsideRuns(poly, r.rect);
      const want = r.kind === 'living' || r.kind === 'family' ? 2 : r.kind === 'bedroom' && r.main ? 2 : 1;
      let made = 0;
      for (const run of runs) {
        if (made >= want) break;
        const busy = used.filter((u) => u.room === r.id && u.side === run.side);
        const free = [[run.from, run.to]];
        for (const u of busy) for (let i = free.length - 1; i >= 0; i--) {
          const [p, q] = free[i];
          if (u.to + 0.3 <= p || u.from - 0.3 >= q) continue;
          free.splice(i, 1, ...[[p, u.from - 0.3], [u.to + 0.3, q]].filter(([s, e]) => e - s >= 0.5));
        }
        for (const [p, q] of free.sort((m, n2) => n2[1] - n2[0] - (m[1] - m[0]))) {
          if (made >= want) break;
          const w = Math.min(spec[0], q - p - 0.2);
          if (w < 0.45 || (r.kind === 'bedroom' && w < 0.6)) continue;
          const t = (p + q) / 2;
          const [x, z] = sidePoint(r.rect, run.side, t);
          const e = toEdge(poly, r.rect, x, z, sideWall(run.side), w);
          if (!e) continue;
          f.windows.push({ room: r.id, x: r2(x), z: r2(z), w: r2(w), h: spec[1], sill: spec[2], kind: r.kind === 'living' && made === 0 ? kindW : a.windows.style, wall: sideWall(run.side) });
          ext.windows.push({ ...e, floor: f.level, w: r2(w), h: spec[1], sill: spec[2], style: r.kind === 'living' && made === 0 ? kindW : a.windows.style });
          used.push({ room: r.id, side: run.side, from: t - w / 2, to: t + w / 2 });
          made++;
        }
      }
    }
  }
  P.ext = ext;
  return true;
}

// ---------- checks ----------

const roomsOf = (d) => d.plan.floors.flatMap((f) => f.rooms);
/** Check a house DNA. Returns { ok, errors, warnings }. */
export function validate(d) {
  const errors = [], warnings = [];
  const poly = d.exterior?.footprint ?? [];
  if (poly.length < 3) errors.push('no footprint');
  const byId = {};
  for (const f of d.plan.floors) {
    for (const r of f.rooms) {
      byId[r.id] = r;
      const [x1, z1, x2, z2] = r.rect;
      // 1e-6: sides are rounded to mm, so 6.8 - 5.9 can come out as 0.8999999
      if (x2 - x1 < 0.9 - 1e-6 || z2 - z1 < 0.9 - 1e-6) errors.push(`${r.name} smaller than 0.9 m`);
      if (r.kind === 'bedroom' && (Math.min(x2 - x1, z2 - z1) < 2.1 || (x2 - x1) * (z2 - z1) < 6.5)) errors.push(`${r.name} too small for a bedroom`);
      const pts = [];
      for (let i = 0; i <= 4; i++) { const t = i / 4; pts.push([x1 + 0.05 + t * (x2 - x1 - 0.1), z1 + 0.05], [x1 + 0.05 + t * (x2 - x1 - 0.1), z2 - 0.05], [x1 + 0.05, z1 + 0.05 + t * (z2 - z1 - 0.1)], [x2 - 0.05, z1 + 0.05 + t * (z2 - z1 - 0.1)]); }
      if (pts.some(([x, z]) => !pointInPoly(poly, x, z))) errors.push(`${r.name} outside the footprint`);
      if (r.kind === 'bedroom' && !f.windows.some((w) => w.room === r.id)) errors.push(`${r.name} has no window`);
    }
    for (let i = 0; i < f.rooms.length; i++) for (let j = i + 1; j < f.rooms.length; j++) {
      if (overlap(f.rooms[i].rect, f.rooms[j].rect) > 0.02) errors.push(`${f.rooms[i].name} and ${f.rooms[j].name} overlap`);
    }
  }
  // every room can be reached from the front door
  const front = d.plan.floors[0].doors.find((x) => x.a === 'out' && x.kind === 'front');
  if (!front) errors.push('no front door');
  else {
    const adj = {};
    const link = (p, q) => { (adj[p] ??= []).push(q); (adj[q] ??= []).push(p); };
    for (const f of d.plan.floors) for (const x of f.doors) if (x.a !== 'out') link(x.a, x.b);
    const st = roomsOf(d).filter((r) => r.kind === 'stairs');
    for (let i = 0; i < st.length; i++) for (let j = i + 1; j < st.length; j++) if (st[i].stair === st[j].stair) link(st[i].id, st[j].id);
    const seen = new Set([front.b]), q = [front.b];
    while (q.length) for (const n of adj[q.shift()] ?? []) if (!seen.has(n)) { seen.add(n); q.push(n); }
    for (const r of roomsOf(d)) if (!seen.has(r.id)) errors.push(`${r.name} cannot be reached`);
  }
  const rooms = roomsOf(d);
  if (!rooms.some((r) => r.kind === 'kitchen')) errors.push('no kitchen');
  if (!rooms.some((r) => r.kind === 'bathroom')) errors.push('no bathroom');
  if (!rooms.some((r) => r.kind === 'bedroom')) warnings.push('no bedroom');
  if (d.arch.floor_area_m2 < 90 && rooms.filter((r) => r.kind === 'bedroom').length > 2) errors.push('small house with more than 2 bedrooms');
  for (const o of [...d.exterior.windows, ...d.exterior.doors]) {
    const a = poly[o.wall], b = poly[(o.wall + 1) % poly.length];
    if (!a || o.at - o.w / 2 < -0.01 || o.at + o.w / 2 > Math.hypot(b[0] - a[0], b[1] - a[1]) + 0.01) errors.push('opening off its wall');
  }
  if (!d.exterior.doors.some((o) => o.kind === 'front')) errors.push('no outside front door');
  const sr = d.search_rooms;
  if (sr.length < 3 || sr.length > 12 || new Set(sr).size !== sr.length) errors.push('search room list');
  return { ok: errors.length === 0, errors, warnings };
}

// ---------- the variation score ----------

const same = (p, q) => (p === q ? 1 : 0);
const ratio = (p, q) => (Math.max(p, q) > 0 ? Math.min(p, q) / Math.max(p, q) : 1);
/** How alike two houses look: { score 0..1, by_part }. Weights: SCORE_WEIGHTS (Adam's spec). */
export function similarity(a, b) {
  const A = a.arch, B = b.arch;
  const by = {
    silhouette: 0.35 * ratio(A.footprint.area_m2, B.footprint.area_m2) + 0.25 * same(A.footprint.shape, B.footprint.shape) + 0.2 * ratio(A.footprint.poly.length, B.footprint.poly.length) + 0.2 * ratio(A.footprint.aspect, B.footprint.aspect),
    roof: 0.5 * same(A.roof.type, B.roof.type) + 0.2 * (1 - Math.min(1, Math.abs(A.roof.pitch_deg - B.roof.pitch_deg) / 20)) + 0.15 * same(A.roof.material, B.roof.material) + 0.15 * same(A.roof.colour, B.roof.colour),
    openings: 0.35 * same(A.windows.style, B.windows.style) + 0.15 * same(A.windows.frame, B.windows.frame) + 0.3 * same(A.entrance.type, B.entrance.type) + 0.2 * ratio(a.exterior.windows.length, b.exterior.windows.length),
    details: 0.3 * (1 - Math.abs(A.decoration - B.decoration)) + 0.2 * same(!!a.exterior.porch, !!b.exterior.porch) + 0.2 * same(!!a.exterior.chimney, !!b.exterior.chimney) + 0.15 * same(A.windows.shutters, B.windows.shutters) + 0.15 * same(A.garage.type, B.garage.type),
    materials: 0.6 * same(A.materials.primary, B.materials.primary) + 0.25 * same(A.materials.secondary, B.materials.secondary) + 0.15 * same(A.materials.accent, B.materials.accent),
    proportions: 0.4 * same(A.stories, B.stories) + 0.4 * ratio(A.floor_area_m2, B.floor_area_m2) + 0.2 * same(A.split_level, B.split_level),
    colours: 0.4 * same(A.colours.family, B.colours.family) + 0.3 * same(A.colours.wall, B.colours.wall) + 0.15 * same(A.colours.trim, B.colours.trim) + 0.15 * same(A.colours.door, B.colours.door),
  };
  for (const k of Object.keys(by)) by[k] = r3(clamp(by[k], 0, 1));
  return { score: r3(sum(Object.keys(SCORE_WEIGHTS), (k) => SCORE_WEIGHTS[k] * by[k])), by_part: by };
}

// ---------- neighbourhood and the look ----------

const slug = (s) => String(s ?? 'no street').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
function neighbourhood(g, nbs, mean) {
  const key = `nb:${g.h.door.cell}:${slug(g.h.door.street)}`;
  if (nbs[key]) return nbs[key];
  // A street that crosses a cell line is one development: copy the look of its first part.
  const street = g.h.door.street;
  const root = street ? Object.values(nbs).find((n) => n.street === street && !n.inherited_from) : null;
  if (root) {
    nbs[key] = {
      ...root, id: key, cell: g.h.door.cell, template: { ...root.template }, mix: { ...root.mix },
      mean_footprint_m2: Math.round(mean), reasons: [...root.reasons, `same street as ${root.id}: one development`],
      inherited_from: root.id,
    };
    return nbs[key];
  }
  const rng = rngFor(key);
  const pattern = !g.h.door.street ? 'none' : CULDESAC.test(g.h.door.street) ? 'culdesac' : 'grid';
  const period = wpick(rng, STREET_ERAS[pattern]);
  const E = ERAS[period];
  const template = wpick(rng, E.styles);
  const nb = {
    id: key, cell: g.h.door.cell, street: g.h.door.street ?? null, pattern, period,
    base_year: Math.round(E.from + (E.to - E.from) * (0.2 + 0.6 * rng())),
    template: { style: template, material: wpick(rng, STYLES[template].materials), colours: wpick(rng, STYLE_COLOURS[template]) },
    mix: { inherit: NEIGHBOURHOOD.inherit, remodeled: NEIGHBOURHOOD.remodeled, outlier: NEIGHBOURHOOD.outlier },
    maintenance: r2(0.45 + 0.35 * rng()), mean_footprint_m2: Math.round(mean),
    reasons: [`${pattern === 'culdesac' ? 'cul-de-sac street name' : pattern === 'grid' ? 'through street' : 'no street name'}: built ${period} (no year-built data yet)`, `template ${template}: the most common style of that time here`],
  };
  nbs[key] = nb;
  return nb;
}
const STORY_NAMES = { 1: 'one storey', 2: 'two storeys' };
const ROOF_DATA = { 0: 'flat', 1: 'gabled', 2: 'hipped' };
function lookFor(g, attempt, nb, memory, prev) {
  const rng = rngFor(`house:${g.id}:${attempt}`);
  const fp = g.fp, reasons = {};
  const wall = Math.max(0, fp.h - fp.rise);
  const flat = fp.roofCode === 0;
  // storeys from the map heights
  const storeyRule = flat ? (fp.h >= 5.5 ? 2 : 1) : wall < 3.0 ? 1 : 2;
  reasons.stories = flat ? `flat roof, map height ${fp.h.toFixed(1)} m: ${STORY_NAMES[storeyRule]}` : `map height ${fp.h.toFixed(1)} m less roof rise ${fp.rise.toFixed(1)} m: walls ${wall.toFixed(1)} m, ${STORY_NAMES[storeyRule]}`;
  // era and style
  const E = ERAS[nb.period];
  const fits = (s) => STYLES[s].stories.includes(storeyRule) || (storeyRule === 2 && wall < 4.6 && ['cape_cod', 'bungalow', 'cottage', 'craftsman', 'split_level'].includes(s)) ? STYLES[s].roofs.some((r) => ROOFS[r].data === fp.roofCode) : false;
  const use = (k) => memory.counts[`${nb.id}|${k}`] ?? 0;
  const roll = rng();
  let style, why;
  const weighted = (w) => { const o = {}; for (const [s, v] of Object.entries(w)) if (fits(s)) o[s] = v / (1 + 0.7 * use(`style:${s}`)); return Object.keys(o).length ? wpick(rng, o) : null; };
  if (roll < nb.mix.inherit && fits(nb.template.style) && use(`style:${nb.template.style}`) < 4) { style = nb.template.style; why = `follows the street template (${nb.template.style})`; }
  else if (roll > 1 - nb.mix.outlier) { const other = ERAS[pickArr(rng, Object.keys(ERAS))]; style = weighted(other.styles); why = `outlier: a later or earlier house on this street`; }
  if (!style) { style = weighted(E.styles); why = why ?? `${nb.period} mix, less of what the street has already`; }
  if (!style) { style = Object.keys(STYLES).find(fits) ?? 'contemporary'; why = 'only style that fits the map heights and roof'; }
  const S = STYLES[style];
  const split = storeyRule === 2 && !!S.split && wall < 4.6;
  const stories = storeyRule;
  reasons.style = `${style}: ${why}; fits ${STORY_NAMES[stories]} and a ${ROOF_DATA[fp.roofCode]} roof`;
  const remodeled = roll >= nb.mix.inherit && roll < nb.mix.inherit + nb.mix.remodeled;
  const built = roll > 1 - nb.mix.outlier ? Math.round(span(rng, [1950, 2015])) : clamp(nb.base_year + Math.round(span(rng, [-4, 4])), E.from, E.to);
  reasons.era = `no year-built data: ${nb.reasons[0]}; this house about ${built}`;
  // materials
  const mw = {};
  for (const [m, v] of Object.entries(S.materials)) if (MATERIALS[m].era <= built + 5) mw[m] = (v * (m === nb.template.material ? 1.5 : 1)) / (1 + 0.6 * use(`mat:${m}`));
  let primary = Object.keys(mw).length ? wpick(rng, mw) : 'siding_lap_wood';
  const secondary = rng() < 0.35 ? pickArr(rng, ACCENTS.filter((x) => x !== primary && MATERIALS[x].era <= built + 5)) ?? null : null;
  const accent = rng() < 0.2 ? pickArr(rng, ['siding_shingle', 'siding_batten', 'stone_veneer'].filter((x) => x !== primary && x !== secondary)) : null;
  const renov = [];
  if (built < 1995 && rng() < (remodeled ? 0.9 : 0.45)) renov.push({ year: Math.round(span(rng, [Math.max(built + 15, 1990), 2020])), what: 'windows', to: 'vinyl' });
  if (built < 2001) renov.push({ year: Math.round(span(rng, [Math.max(built + 18, 2000), 2024])), what: 'roof', to: 'roof_comp' });
  if ((remodeled || rng() < 0.12) && built < 1990) { const to = rng() < 0.5 ? 'siding_lap_wood' : 'siding_lap_vinyl'; renov.push({ year: Math.round(span(rng, [2000, 2022])), what: 'siding', from: primary, to }); primary = to; }
  if (remodeled || rng() < 0.3) renov.push({ year: Math.round(span(rng, [Math.max(built + 10, 1995), 2024])), what: 'kitchen' });
  reasons.materials = `${primary.replace(/_/g, ' ')}: common for ${style} in ${nb.period}${renov.some((r) => r.what === 'siding') ? ' (new siding in a remodel)' : ''}${secondary ? `; ${secondary.replace(/_/g, ' ')} lower band` : ''}`;
  // colours
  const cw = {};
  for (const [c, v] of Object.entries(STYLE_COLOURS[style])) cw[c] = (v * (c === nb.template.colours ? 1.3 : 1)) / (1 + 0.8 * use(`col:${c}`));
  const family = wpick(rng, cw), CF = COLOUR_FAMILIES[family];
  const colours = { family, wall: pickArr(rng, CF.wall), trim: pickArr(rng, CF.trim), door: pickArr(rng, CF.door) };
  if (secondary) colours.secondary = pickArr(rng, COLOUR_FAMILIES[pickArr(rng, ['earth', 'red', 'grey'])].wall);
  // windows and entrance
  const winRenov = renov.some((r) => r.what === 'windows');
  const frame = winRenov || built >= 1986 ? 'vinyl' : built < 1960 || style === 'craftsman' ? 'wood' : 'aluminium';
  const windows = { style: pickArr(rng, S.windows), frame, shutters: ['colonial', 'cape_cod', 'traditional'].includes(style) && rng() < 0.6, grids: ['colonial', 'cape_cod', 'craftsman', 'farmhouse'].includes(style) ? 'top' : 'none' };
  const entrance = { type: S.entrance, door_style: pickArr(rng, built < 1980 ? ['flush', 'six_panel', 'three_light'] : ['six_panel', 'craftsman', 'half_light', 'flush']), covered: S.entrance !== 'stoop' };
  return { rng, style, stories, split, built, primary, secondary, accent, colours, windows, entrance, renov, remodeled, reasons, wall };
}

function makeHouse(g, attempt, nbs, memory, meanArea) {
  const L = lookFor(g, attempt, neighbourhood(g, nbs, meanArea), memory);
  const { rng, reasons } = L;
  const nb = nbs[`nb:${g.h.door.cell}:${slug(g.h.door.street)}`];
  let S = STYLES[L.style];
  const garageWant = wpick(rng, S.garage);
  const a = { stories: L.stories, split_level: L.split, garageWant, windows: L.windows };
  let P = null;
  for (let k = 0; k < 4 && !P; k++) {
    P = planHouse(g, a, rngFor(`plan:${g.id}:${attempt}:${k}`), { flip: (attempt + k) % 2 === 1 });
    if (P && !finishPlan(g, L, P, rng)) P = null;
    // a plan that lost its kitchen or bathroom is no plan
    if (P && !['kitchen', 'bathroom'].every((kd) => P.floors.some((f) => f.rooms.some((r) => r.kind === kd)))) P = null;
    if (!P && k === 1 && a.stories === 2) {
      a.stories = 1; a.split_level = false; reasons.stories += '; the footprint is too small for a stair, so one storey';
      if (!STYLES[L.style].stories.includes(1)) {
        // a split-level, cape cod or colonial needs two levels: take the era's most common one-storey style
        const E = ERAS[nb.period].styles;
        const one = Object.keys(E).filter((k2) => STYLES[k2].stories.includes(1) && STYLES[k2].roofs.some((r) => ROOFS[r].data === g.fp.roofCode)).sort((p2, q2) => E[q2] - E[p2] || (p2 < q2 ? -1 : 1));
        const was = L.style;
        L.style = one[0] ?? 'ranch';
        reasons.style = `${L.style}: one storey in the end, so not a ${was.replace('_', ' ')}; the most common one-storey style of ${nb.period}`;
      }
    }
  }
  if (!P) {
    P = cottagePlan(g);
    if (P && !finishPlan(g, L, P, rng)) P = null;
    if (P) {
      reasons.plan = 'small or odd footprint: the simple cottage plan';
      if (a.stories === 2) {
        a.stories = 1; a.split_level = false; reasons.stories += '; a small house: one storey';
        if (!STYLES[L.style].stories.includes(1)) {
          const E = ERAS[nb.period].styles;
          const one = Object.keys(E).filter((k2) => STYLES[k2].stories.includes(1) && STYLES[k2].roofs.some((r) => ROOFS[r].data === g.fp.roofCode)).sort((p2, q2) => E[q2] - E[p2] || (p2 < q2 ? -1 : 1));
          const was = L.style;
          L.style = one[0] ?? 'ranch';
          reasons.style = `${L.style}: one storey in the end, so not a ${was.replace('_', ' ')}; the most common one-storey style of ${nb.period}`;
        }
      }
    }
  }
  if (!P) throw new Error(`no plan for ${g.id}`);
  S = STYLES[L.style];   // the style can change when the plan falls back to one storey
  // repairs: bedrooms with no window trade places with a windowed office, or become offices;
  // small houses keep 2 bedrooms
  const rooms = P.floors.flatMap((f) => f.rooms);
  windowBedrooms(P.floors, P.repairs);
  const garageRoom = rooms.find((r) => r.kind === 'garage');
  const heated = sum(rooms.filter((r) => r.kind !== 'garage'), (r) => area(r.rect)) * 1.08;
  let beds = rooms.filter((r) => r.kind === 'bedroom');
  if (heated < 90) for (const r of beds.slice(2)) { r.kind = 'office'; P.repairs.push(`${r.id} (bedroom): a small house keeps 2 bedrooms, made it an office`); r.name = 'office'; }
  // rename after repairs so names stay unique
  nameRoles(rooms);
  beds = rooms.filter((r) => r.kind === 'bedroom');
  const floorArea = Math.round(heated);
  const sizeClass = Object.keys(SIZE_CLASSES).find((k) => floorArea < SIZE_CLASSES[k].max);
  reasons.size = `${floorArea} m2 (${Math.round(floorArea * 10.764)} ft2) heated: ${sizeClass}, ${beds.length} bedroom${beds.length === 1 ? '' : 's'}`;
  // roof
  const fp = g.fp, C = g.rects[0];
  const wings = g.rects.length > 1 && g.rects.slice(1).some((r) => area(r) >= 9);
  const shape = shapeOf(g.rects, fp.area);
  const roofOpts = S.roofs.filter((r) => ROOFS[r].data === fp.roofCode);
  let roofType = roofOpts.find((r) => ROOFS[r].wings === wings && wings) ?? roofOpts.find((r) => !ROOFS[r].wings) ?? roofOpts[0] ?? (fp.roofCode === 0 ? 'flat' : fp.roofCode === 2 ? 'hip' : 'gable');
  if (attempt > 0 && roofOpts.length > 1 && rng() < 0.5) roofType = pickArr(rng, roofOpts);
  const spanM = Math.min(W(C), Dp(C)) + 2 * WALL;
  const pitchData = fp.roofCode === 0 ? 2 : (Math.atan2(fp.rise, spanM / 2) * 180) / Math.PI;
  const pitch = Math.round(fp.roofCode === 0 ? (roofType === 'flat' ? 2 : 8) : clamp(pitchData, S.pitch[0] - 4, S.pitch[1] + 4));
  reasons.roof = `map roof ${ROOF_DATA[fp.roofCode]}${wings ? `, ${shape} footprint with wings` : ''}: ${roofType.replace('_', ' ')}; pitch ${pitch} deg from rise ${fp.rise.toFixed(1)} m over ${spanM.toFixed(1)} m`;
  const roofing = fp.roofCode === 0 ? 'roof_membrane' : L.style === 'craftsman' && rng() < 0.3 ? 'roof_shake' : L.style === 'modern' ? 'roof_metal' : 'roof_comp';
  const roofColour = pickArr(rng, roofing === 'roof_metal' ? ['#3a3d40', '#5a5e61'] : ['#3b3b3a', '#4a4a48', '#55504a', '#3f4448', '#5b4a3e']);
  // garage
  let garage;
  if (garageRoom) { garage = { type: 'attached', bays: garageRoom.bays, rect: garageRoom.rect, door_wall: P.ext.doors.find((d) => d.kind === 'garage')?.wall ?? null }; reasons.garage = P.garageWhy; }
  else if (garageWant === 'attached') { garage = { type: 'none', bays: 0, rect: null, door_wall: null }; reasons.garage = `${L.style} would have a garage, but the footprint has no room for one: driveway parking`; }
  else { garage = { type: garageWant, bays: garageWant === 'none' ? 0 : 1, rect: null, door_wall: null }; reasons.garage = garageWant === 'detached' ? 'detached garage: look for a shed or garage building on the lot' : garageWant === 'carport' ? `${L.style}: a carport beside the house (${S.garage.carport} % of these)` : `no garage wing in the footprint, and ${S.garage.none} % of ${L.style} houses have none: driveway parking`; }
  // value, condition, details
  const rel = floorArea / Math.max(60, nb.mean_footprint_m2);
  const vi = clamp(Math.round(1 + (rel - 1) * 3 + (sum([L.primary], (m) => MATERIALS[m].cost) - 2) * 0.5 + (rng() < 0.2 ? (rng() < 0.5 ? -1 : 1) : 0) + (floorArea > 300 ? 1 : 0)), 0, 4);
  const maintenance = r2(clamp(nb.maintenance + span(rng, [-0.3, 0.3]), 0.1, 0.95));
  const decoration = r2(span(rng, S.decoration));
  const chimneyOn = (L.built < 2000 ? 0.6 : 0.3) * (['craftsman', 'bungalow', 'cape_cod', 'colonial', 'traditional'].includes(L.style) ? 1.3 : L.style === 'modern' ? 0.4 : 1) > rng();
  const place = { x: r3(fp.wall[0]), z: r3(fp.wall[1]), yaw_deg: Math.round((fp.yaw * 180) / Math.PI * 10000) / 10000, ground_y: null };
  const poly = g.poly.map(([x, z]) => [r3(x), r3(z)]);
  const exterior = {
    footprint: poly, stories: a.stories, floor_h: LIMITS.floorH, foundation_h: LIMITS.foundation, split_level: a.split_level,
    roof: { type: roofType, pitch_deg: pitch, ridge_deg: W(C) >= Dp(C) ? 0 : 90, overhang_m: S.overhang, material: roofing, colour: roofColour,
      parts: g.rects.filter((r) => area(r) >= 3).map((r, i) => ({ rect: r.map(r2), type: i === 0 ? roofType.replace('cross_', '') : roofType.startsWith('cross') ? roofType.replace('cross_', '') : 'shed', ridge_deg: W(r) >= Dp(r) ? 0 : 90 })) },
    windows: P.ext.windows, doors: P.ext.doors,
    garage: garageRoom ? { type: 'attached', bays: garageRoom.bays, rect: garageRoom.rect, door: P.ext.doors.find((d) => d.kind === 'garage') ?? null } : null,
    porch: null, chimney: null, dormers: [],
  };
  const fd = P.ext.doors.find((d) => d.kind === 'front');
  if (fd && L.entrance.type !== 'recessed') {
    const e0 = poly[fd.wall], e1 = poly[(fd.wall + 1) % poly.length], Le = Math.hypot(e1[0] - e0[0], e1[1] - e0[1]);
    const wide = L.entrance.type === 'covered_porch' ? 2.6 : 1.3;
    exterior.porch = { wall: fd.wall, from: r2(Math.max(0, fd.at - wide)), to: r2(Math.min(Le, fd.at + wide)), depth: L.entrance.type === 'covered_porch' ? 2.2 : 1.2, roof: L.entrance.covered, steps: Math.round(LIMITS.foundation / 0.18) };
  }
  if (chimneyOn) {
    const host = rooms.find((r) => r.kind === 'family') ?? rooms.find((r) => r.kind === 'living');
    const run = host && outsideRuns(g.poly, host.rect).find((q) => q.side !== 'z2' && q.to - q.from >= 1.6);
    if (run) {
      const [x, z] = sidePoint(host.rect, run.side, (run.from + run.to) / 2);
      const [nx, nz] = sideNormal(run.side);
      exterior.chimney = { x: r2(x + nx * (WALL + 0.3)), z: r2(z + nz * (WALL + 0.3)), w: 0.9, d: 0.6, above_roof: 0.9, room: host.id };
      host.fireplace = true;
    }
  }
  if (a.stories === 2 && ['cape_cod', 'craftsman', 'bungalow', 'cottage'].includes(L.style) && L.wall < 4.6 && fd) exterior.dormers = [{ wall: fd.wall, at: fd.at, w: 1.6 }];
  const landscape = {
    lawn: 'front_back', trees: Math.round(clamp((2025 - L.built) / 20 + span(rng, [-1, 2]), 0, 5)), shrubs: Math.round(span(rng, [2, 8])), beds: Math.round(span(rng, [0, 3]) * maintenance),
    fence: rng() < 0.8 ? 'back' : 'none', driveway: garage.type === 'none' ? (rng() < 0.5 ? 'gravel' : 'concrete') : 'concrete', path: 'front',
  };
  const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]);
  const gx = garageRoom ? (garageRoom.rect[0] + garageRoom.rect[2]) / 2 : null;
  // plan output
  const roomOut = (r) => ({ id: r.id, name: r.name, kind: r.kind, rect: r.rect.map(r2), ...(r.fireplace ? { fireplace: true } : {}), ...(r.ensuiteOfId ? { ensuite_of: r.ensuiteOfId } : {}), ...(r.kind === 'stairs' ? { stair: r.stairId } : {}) });
  const floors = P.floors.filter((f) => f.rooms.length).map((f) => ({ level: f.level, y: f.y, h: f.h, rooms: f.rooms.map(roomOut), doors: f.doors, windows: f.windows }));
  const stairs = [];
  const sts = floors.flatMap((f) => f.rooms.filter((r) => r.kind === 'stairs').map((r) => ({ f: f.level, r })));
  if (sts.length >= 2) {
    const fl = P.floors[0].rooms.find((r) => r.kind === 'stairs').flight;
    const R = sts[0].r.rect, L = R[fl.ax + 2] - R[fl.ax];
    const side = floors[0].doors.some((o) => (o.a === sts[0].r.id || o.b === sts[0].r.id) && o.wall !== (fl.ax === 0 ? 'x' : 'z'));
    const landing = side ? r2(L - (risersFor(floors[1].y) - 1) * STAIR.tread) : 0;
    stairs.push({ from: sts[0].f, to: sts[1].f, rect: R, rooms: [sts[0].r.id, sts[1].r.id], rise: floors[1].y, up: fl.up, landing, risers: risersFor(floors[1].y) });
  }
  const search = searchRooms(floors);
  const d = {
    schema: 'house-dna/1', id: g.id, building: g.h.building[10] ?? g.id, cell: g.h.door.cell, seed: hashString(`house:${g.id}:${attempt}`), attempt,
    world: { ref: 'portland-metro/1', door: [r3(g.h.door.x), r3(g.h.door.z)], normal: [r3(g.h.door.nx), r3(g.h.door.nz)], ground_m: null },
    place, neighbourhood: nb.id,
    property: { lot: { w: r2(Math.max(...xs) - Math.min(...xs) + 6), d: r2(Math.max(...zs) - Math.min(...zs) + 14) }, slope_pct: null, street_side: 'front', driveway_side: gx == null ? 'none' : gx < 0 ? 'left' : 'right' },
    arch: {
      style: L.style, era: { built: L.built, period: nb.period, source: 'inferred' }, size_class: sizeClass, floor_area_m2: floorArea, stories: a.stories, split_level: a.split_level,
      footprint: { shape, poly, main: C.map(r2), wings: g.rects.slice(1).map((r) => r.map(r2)), area_m2: r2(fp.area), aspect: r2(Math.max(W(C), Dp(C)) / Math.min(W(C), Dp(C))) },
      roof: { type: roofType, pitch_deg: pitch, ridge: W(C) >= Dp(C) ? 'x' : 'z', overhang_m: S.overhang, material: roofing, colour: roofColour, dormers: exterior.dormers.length, chimney: exterior.chimney ? [exterior.chimney.x, exterior.chimney.z] : null, skylights: L.style === 'contemporary' || L.style === 'modern' ? Math.round(span(rng, [0, 2])) : 0, gutters: true, solar: L.built > 2005 && rng() < 0.15 },
      symmetry: S.symmetry, materials: { primary: L.primary, secondary: L.secondary, accent: L.accent }, colours: L.colours, windows: L.windows,
      entrance: { ...L.entrance, x: P.doorX, z: 0, w: 0.9, steps: Math.round(LIMITS.foundation / 0.18), porch: exterior.porch ? [r2(exterior.porch.from), exterior.porch.depth] : null },
      garage, decoration, renovations: L.renov.sort((p, q) => p.year - q.year), condition: { maintenance, weathering: r2(clamp((2026 - L.built) / 60 * (1.2 - maintenance), 0, 1)) },
      value: VALUES[vi], landscape, reasons,
    },
    plan: { floors, stairs },
    exterior,
    search_rooms: search,
    scores: null,
    validation: null,
  };
  // short blocks in the shape other threads read (textures: game/texture_dna.py, yard: game/landscape.py)
  const yaw = (place.yaw_deg * Math.PI) / 180;
  const north = [];
  poly.forEach((p0, i) => {
    const p1 = poly[(i + 1) % poly.length], L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
    if (L < 0.5) return;
    let nx = (p1[1] - p0[1]) / L, nz = -(p1[0] - p0[0]) / L;
    if (pointInPoly(poly, (p0[0] + p1[0]) / 2 + nx * 0.1, (p0[1] + p1[1]) / 2 + nz * 0.1)) { nx = -nx; nz = -nz; }
    if (nx * Math.sin(yaw) + nz * Math.cos(yaw) < -0.5) north.push(i);   // world z points south
  });
  const RENOV = { siding: 'reside', roof: 'reroof' };
  const runDown = r2(1 - maintenance); // these blocks count the other way: 0 kept up .. 1 run down
  d.texture = {
    id: d.id, year: L.built, condition: runDown, walls: { primary: L.primary, accent: L.secondary ?? L.accent ?? null },
    roof: { material: roofing, colour: roofColour },
    renovations: L.renov.filter((r) => RENOV[r.what]).map((r) => ({ year: r.year, what: RENOV[r.what], material: r.what === 'roof' ? roofing : r.to })),
    north_faces: north, avoid_colors: [],
  };
  const gw = garageRoom ? r2(Math.min(W(garageRoom.rect), Dp(garageRoom.rect))) : 0;
  d.yard = { id: d.id, w: r2(Math.max(...xs) - Math.min(...xs)), d: r2(-Math.min(...zs)), x1: r2(Math.min(...xs)), x2: r2(Math.max(...xs)), year: L.built,
    z_front: r2(Math.max(0, ...zs)), garage: gx == null ? null : gx < 0 ? 'left' : 'right', garage_w: gw, door_x: P.doorX, upkeep: runDown };
  d.validation = { ...validate(d), repairs: P.repairs };
  return d;
}

function shapeOf(rects, fpArea) {
  const C = rects[0], big = rects.slice(1).filter((r) => area(r) >= 6);
  if (!big.length) return area(C) / fpArea > 0.85 ? 'rect' : 'irregular';
  if (big.length === 1) {
    const w = big[0], s = shared(C, w);
    if (!s) return 'irregular';
    const ends = s.wall === 'x' ? [C[1], C[3]] : [C[0], C[2]];
    return Math.abs(s.from - ends[0]) < 0.6 || Math.abs(s.to - ends[1]) < 0.6 ? 'L' : 'T';
  }
  if (big.length === 2) {
    const s1 = shared(C, big[0]), s2 = shared(C, big[1]);
    if (s1 && s2 && s1.wall === s2.wall && Math.abs(s1.at - s2.at) < 0.1) return 'U';
    if (s1 && s2 && s1.wall === s2.wall) return 'H';
  }
  return 'irregular';
}

const SEARCH_ORDER = ['kitchen', 'living', 'bedroom', 'bathroom', 'garage', 'laundry', 'dining', 'family', 'office', 'half_bath', 'utility', 'mudroom', 'storage', 'closet'];
// A bedroom needs a window. A bedroom with no outside wall trades places with a windowed office
// that has one way in (so the bedroom is not a way through), an office off a hall first. With
// none, it becomes an office, or a storage room when small. `dark`: for a saved plan, the ids of
// rooms that an older repair made offices. Returns the ids of the rooms that traded places.
function windowBedrooms(floors, repairs, dark = null) {
  const own = (q) => q.ensuite_of ?? q.ensuiteOfId, moved = [];
  for (const f of floors) {
    const lit = (r) => f.windows.some((w) => w.room === r.id);
    const ways = (r) => [...new Set(f.doors.filter((o) => o.a === r.id || o.b === r.id).map((o) => (o.a === r.id ? o.b : o.a)))]
      .filter((id) => !f.rooms.some((q) => q.id === id && own(q) === r.id));
    const kindOf = (id) => f.rooms.find((q) => q.id === id)?.kind;
    const near = (q) => { const k = kindOf(ways(q)[0]); return k === 'hall' || k === 'stairs' ? 2 : k === 'entry' ? 1 : 0; };
    for (const r of f.rooms) {
      if (dark ? !dark.has(r.id) : r.kind !== 'bedroom' || lit(r)) continue;
      const c = f.rooms.filter((q) => q !== r && q.kind === 'office' && !dark?.has(q.id) && lit(q) && Math.min(W(q.rect), Dp(q.rect)) >= 2.4 && area(q.rect) >= 7 && ways(q).length === 1)
        .sort((p, q) => near(q) - near(p) || area(q.rect) - area(p.rect) || (p.id < q.id ? -1 : 1))[0];
      if (c) {
        c.kind = 'bedroom'; c.name = 'bedroom';
        if (r.main) { c.main = true; delete r.main; }
        r.kind = 'office'; r.name = 'office';
        repairs.push(`${r.id} (bedroom) has no outside wall: it trades places with ${c.id} (office), which has a window`);
        moved.push(r.id);
      } else if (!dark) {
        r.kind = area(r.rect) >= 6 ? 'office' : 'storage'; r.name = r.kind === 'office' ? 'office' : 'storage room';
        repairs.push(`${r.id} (bedroom) has no outside wall: made it a ${r.kind}`);
      }
    }
  }
  return moved;
}

// Names after the repairs, unique: bedroom, bedroom 2... Offices after the first get the names of
// rooms that real houses have; an office of 16 m2 or more is a family room (sofa and TV), and
// family rooms after the first are a bonus room and a game room.
const MORE = { office: ['den', 'study', 'hobby room', 'library', 'craft room'], family: ['bonus room', 'game room'] };
function nameRoles(rooms) {
  const big = rooms.filter((r) => r.kind === 'office' && area(r.rect) >= 16 - 1e-6);
  for (const r of big) r.kind = 'family';
  const count = {};
  const list = rooms.filter((q) => ['bedroom', 'office', 'bathroom'].includes(q.kind) || (q.kind === 'family' && q.name !== 'sitting room'));
  list.sort((p, q) => big.includes(p) - big.includes(q)); // stable: the family rooms of the plan first
  for (const r of list) {
    const base = r.kind === 'bathroom' && r.name === 'main bathroom' ? 'main bathroom' : r.kind === 'family' ? 'family room' : r.kind;
    const n = (count[base] = (count[base] ?? 0) + 1), more = MORE[r.kind] ?? [];
    r.name = n === 1 ? base : more[n - 2] ?? `${base} ${n - more.length}`;
  }
}

// Brings a saved plan up to the room rules above, with no change to its outside (walls, windows,
// doors, roof): windowless bedrooms that an older repair made offices trade places with windowed
// offices, a walk-in closet of 12 m2 or more is a sitting room, then the names and the rooms to
// search. Returns true if the plan changed.
export function reviseRooms(d) {
  const look = () => JSON.stringify([d.plan.floors.map((f) => f.rooms.map((r) => [r.kind, r.name])), d.search_rooms]);
  const was = look();
  const old = /^(r\d+) \(bedroom\) has no outside wall: made it a office$/;
  const dark = new Set(d.validation.repairs.map((t) => old.exec(t)?.[1]).filter(Boolean));
  const moved = windowBedrooms(d.plan.floors, d.validation.repairs, dark);
  d.validation.repairs = d.validation.repairs.filter((t) => !moved.includes(old.exec(t)?.[1]));
  for (const f of d.plan.floors) for (const r of f.rooms) {
    if (r.kind === 'closet' && r.name === 'walk-in closet' && area(r.rect) >= 12 - 1e-6 && Math.min(W(r.rect), Dp(r.rect)) >= 2.4) { r.kind = 'family'; r.name = 'sitting room'; }
  }
  nameRoles(d.plan.floors.flatMap((f) => f.rooms));
  d.search_rooms = searchRooms(d.plan.floors);
  const beds = d.plan.floors.flatMap((f) => f.rooms).filter((r) => r.kind === 'bedroom').length;
  d.arch.reasons.size = d.arch.reasons.size.replace(/\d+ bedrooms?$/, `${beds} bedroom${beds === 1 ? '' : 's'}`);
  return look() !== was;
}

function searchRooms(floors) {
  const rooms = floors.flatMap((f) => f.rooms).filter((r) => SEARCH_ORDER.includes(r.kind));
  rooms.sort((p, q) => SEARCH_ORDER.indexOf(p.kind) - SEARCH_ORDER.indexOf(q.kind) || p.name.localeCompare(q.name));
  const out = [];
  for (const r of rooms) if (!out.includes(r.name) && out.length < 12) out.push(r.name);
  return out;
}

// ---------- the area ----------

function prepare(h, fix) {
  const fp = footprintOf(h.building, h.door, fix);
  const poly = fp.local;
  let de = 0, dd = Infinity;
  poly.forEach((a, i) => { const d = segDist(0, 0, a, poly[(i + 1) % poly.length]); if (d < dd) { dd = d; de = i; } });
  const ras = raster(poly, de);
  const rects = decompose(ras, [-0.45, 0.45]);
  growRects(poly, rects);
  return { h, id: h.door.id, fp, poly, doorEdge: de, rects };
}
function memoryAdd(memory, d, k) {
  const keys = [`style:${d.arch.style}`, `mat:${d.arch.materials.primary}`, `col:${d.arch.colours.family}`, `combo:${d.arch.style}|${d.arch.materials.primary}|${d.arch.colours.family}`];
  for (const key of keys) for (const scope of [d.neighbourhood, 'area']) {
    const c = `${scope}|${key}`;
    memory.counts[c] = (memory.counts[c] ?? 0) + k;
  }
}
function scoreOne(d, list, byId) {
  const others = list.filter((o) => o.id !== d.id).map((o) => ({ o, dist: Math.hypot(o.world.door[0] - d.world.door[0], o.world.door[1] - d.world.door[1]) }))
    .sort((p, q) => p.dist - q.dist || (p.o.id < q.o.id ? -1 : 1)).slice(0, LIMITS.nearest);
  const near = others.map(({ o }) => ({ id: o.id, ...similarity(d, o) }));
  const top = near.reduce((m, q) => (q.score > m.score ? q : m), { score: 0, by_part: null });
  return { max_similarity: top.score, nearest: near.map((q) => ({ id: q.id, score: q.score })), by_part: top.by_part };
}

/** Make DNA for a list of houses: { houses, neighbourhoods, variety }. */
// opts.frozen: DNA of houses made in an earlier batch. They are not changed and not returned,
// but new houses are scored against them and count them for variety. opts.neighbourhoods: the
// neighbourhoods of the earlier batches (neighbourhoods.json); a street there keeps its look.
export function generateAreaFull(houses, opts = {}) {
  const fix = opts.fix ?? { D: 0.1, cell_m: 256 };
  const memory = { counts: {}, regenerated: [] };
  const old = opts.neighbourhoods ?? {};
  const nbs = { ...old };
  const frozen = opts.frozen ?? [];
  for (const d of frozen) memoryAdd(memory, d, 1);
  const geo = houses.map((h) => prepare(h, fix));
  // mean footprint per street, for value (a street from an earlier batch keeps its mean)
  const means = {};
  const keyOf = (g) => `nb:${g.h.door.cell}:${slug(g.h.door.street)}`;
  for (const g of geo) (means[keyOf(g)] ??= []).push(g.fp.area);
  const meanOf = (g) => { const k = keyOf(g); return old[k] ? old[k].mean_footprint_m2 : sum(means[k]) / means[k].length; };
  const n0 = frozen.length;
  const out = [...frozen];
  for (const g of geo) { const d = makeHouse(g, 0, nbs, memory, meanOf(g)); memoryAdd(memory, d, 1); out.push(d); }
  for (let round = 0; round < LIMITS.maxAttempts; round++) {
    const bad = [];
    for (let i = n0; i < out.length; i++) { const s = scoreOne(out[i], out); if (s.max_similarity > LIMITS.similar) bad.push({ d: out[i], i }); }
    if (!bad.length) break;
    for (const { d, i } of bad) {
      memoryAdd(memory, d, -1);
      const nd = makeHouse(geo[i - n0], d.attempt + 1, nbs, memory, meanOf(geo[i - n0]));
      memoryAdd(memory, nd, 1);
      memory.regenerated.push({ id: d.id, attempt: nd.attempt });
      out[i] = nd;
    }
  }
  const made = out.slice(n0);
  for (const d of made) {
    d.scores = scoreOne(d, out);
    // the two nearest houses' wall colours, so the textures step does not repeat them
    d.texture.avoid_colors = d.scores.nearest.slice(0, 2).map((q) => out.find((o) => o.id === q.id).arch.colours.wall);
    if (d.scores.max_similarity > LIMITS.similar) d.validation.similarity_exception = `kept after ${d.attempt + 1} tries: tract houses on one street`;
  }
  const variety = { counts: Object.fromEntries(Object.entries(memory.counts).filter(([, v]) => v > 0).sort()), regenerated: memory.regenerated };
  return { houses: made, neighbourhoods: nbs, variety };
}

/** DNA for each house (see generateAreaFull). */
export const generateArea = (houses, opts) => generateAreaFull(houses, opts).houses;

// For tools and tests only.
export const _debug = { prepare, planHouse, finishPlan, lookFor };
