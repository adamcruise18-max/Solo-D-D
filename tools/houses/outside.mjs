// Outside blocks of the non-house buildings (shops, civic buildings, schools) from the map.
// Spec: tools/houses/README.md "Outside files from the map". No random numbers.
//   node tools/houses/outside.mjs [--ring 2] [OUT_DIR]     (default OUT_DIR game/interiors/outside)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { edge, inside, planToWorld } from './shell.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const THIN = 1.3; // m: no window where the building is thinner than this behind it (README: Outside files)
const KIND = { house: 0, shed: 1, commercial: 2, apartments: 3, school: 4, civic: 5, industrial: 6 };
const PARAPET = 0.6, END = 0.6, NEAR_DOOR = 0.4, EDGE_MIN = 0.3;
const r2 = (v) => Math.round(v * 100) / 100;
const r3 = (v) => Math.round(v * 1000) / 1000;

/** Use of a building from its map kind and area (m2). */
export function useOf(kind, area) {
  if (kind === KIND.commercial) return area < 600 ? 'shop' : 'office';
  if (kind === KIND.school) return area < 150 ? 'portable' : 'school';
  if (kind === KIND.civic) return 'civic';
  return 'office';
}

const area2 = (p) => { let s = 0; for (let i = 0; i < p.length; i++) { const [x0, z0] = p[i], [x1, z1] = p[(i + 1) % p.length]; s += x0 * z1 - x1 * z0; } return s / 2; };

/** Nearest edge of a polygon to (x, z): edge number, metres along it, distance, foot point, outward normal. */
function nearestEdge(poly, x, z) {
  const sg = Math.sign(area2(poly)) || 1;
  let best = null;
  for (let i = 0; i < poly.length; i++) {
    const [ax, az] = poly[i], [bx, bz] = poly[(i + 1) % poly.length];
    const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz);
    if (L < 1e-9) continue;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (L * L)));
    const qx = ax + dx * t, qz = az + dz * t, d = Math.hypot(x - qx, z - qz);
    if (!best || d < best.d) best = { i, t: t * L, L, d, a: [dx / L, dz / L], A: [ax, az], n: [(sg * dz) / L, (-sg * dx) / L] };
  }
  return best;
}

const DOOR = { glass: [1.0, 2.2], double: [1.8, 2.2], service: [0.9, 2.1] };
const MAIN_DOOR = { shop: 'glass', office: 'double', civic: 'double', school: 'double', portable: 'service' };
// Window rules: w, h, sill, style, every (m), shortest wall (m); portable: two per wall.
const WIN = {
  office: { w: 1.8, h: 1.5, sill: 0.9, style: 'picture', every: 3.5, min: 4 },
  civic: { w: 1.0, h: 2.4, sill: 0.9, style: 'picture', every: 3.5, min: 4 },
  school: { w: 2.4, h: 1.5, sill: 0.9, style: 'slider', every: 4.5, min: 6 },
  portable: { w: 1.2, h: 1.0, sill: 1.0, style: 'slider', two: true, min: 6 },
  shopUpper: { w: 1.2, h: 1.4, sill: 0.9, style: 'double_hung', every: 3, min: 3 },
};

/** Heights, stories and roof of one map record (as the street builder: h = top, rise = roof). */
function frameOf(rec, use, yawDeg) {
  const [, roofType, hdm, risedm, , , , box] = rec;
  const h = hdm / 10, rise = risedm / 10, fh = use === 'portable' ? 0.6 : 0.15;
  if (roofType === 0 || rise <= 0) {
    const wallH = Math.max(2.7, h - fh - PARAPET), stories = Math.max(1, Math.round(wallH / 3.6));
    return { stories, floor_h: r3(wallH / stories), foundation_h: fh, roof: { type: 'flat', parapet_m: PARAPET } };
  }
  const wallH = Math.max(2.3, h - rise - fh), stories = Math.max(1, Math.round(wallH / 3.0));
  const pitch = (Math.atan(rise / (box[3] / 10)) * 180) / Math.PI;
  const ridge = ((((box[4] / 1000) * 180) / Math.PI - yawDeg) % 180 + 180) % 180;
  return { stories, floor_h: r3(wallH / stories), foundation_h: fh, roof: { type: roofType === 2 ? 'hip' : 'gable', pitch_deg: r2(pitch), ridge_deg: r2(ridge), overhang_m: 0.3 } };
}

/** Even window centres along a wall of length L (or none). */
function centres(L, w, every) {
  const lo = END + w / 2, hi = L - END - w / 2;
  if (hi < lo) return [];
  const k = Math.floor((hi - lo) / every) + 1, mid = (lo + hi) / 2;
  return Array.from({ length: k }, (_, j) => mid + every * (j - (k - 1) / 2));
}

/**
 * Outside file of one building id: doors = its door records (order.json, world metres, in order),
 * recs = its building records (street cell), cell = [cx, cz]. Returns {schema, id, place, exterior, source}.
 */
export function outsideFor(doors, recs, cell, bis = null) {
  const off = [cell[0] * 256, cell[1] * 256];
  const polys = recs.map((r) => { const f = r[6], p = []; for (let k = 0; k < f.length; k += 2) p.push([f[k] / 10 + off[0], f[k + 1] / 10 + off[1]]); return p; });
  const area = Math.abs(polys.reduce((s, p) => s + area2(p), 0));
  const use = useOf(recs[0][0], area);
  // Main door onto the nearest wall of the nearest record: the plan origin.
  const d0 = doors[0];
  const hits = polys.map((p) => nearestEdge(p, d0.x, d0.z));
  const mainK = hits.reduce((b, h, k) => (h.d < hits[b].d ? k : b), 0);
  const me = hits[mainK], mkind = MAIN_DOOR[use], [mw] = DOOR[mkind];
  const t0 = me.L < mw + 2 * EDGE_MIN ? me.L / 2 : Math.max(EDGE_MIN + mw / 2, Math.min(me.L - EDGE_MIN - mw / 2, me.t));
  const q = [me.A[0] + me.a[0] * t0, me.A[1] + me.a[1] * t0];
  const yaw = (Math.atan2(-me.n[0], me.n[1]) * 180) / Math.PI;
  const place = { x: r3(q[0]), z: r3(q[1]), yaw_deg: r2(yaw), ground_y: null };
  const y = (place.yaw_deg * Math.PI) / 180, c = Math.cos(y), s = Math.sin(y);
  const toPlan = ([x, z]) => { const dx = x - place.x, dz = z - place.z; return [r2(dx * c + dz * s), r2(-dx * s + dz * c)]; };
  const order = [mainK, ...polys.map((_, k) => k).filter((k) => k !== mainK)];
  // Plan footprints (cm); corners that fall together after rounding are one corner.
  const plan = (p) => p.map(toPlan).filter((v, i, all) => { const w = all[(i + 1) % all.length]; return Math.hypot(v[0] - w[0], v[1] - w[1]) > 0.005; });
  const blocks = order.map((k) => ({ ...frameOf(recs[k], use, place.yaw_deg), footprint: plan(polys[k]), windows: [], doors: [] }));
  // Doors: every door record onto its nearest wall of any block.
  doors.forEach((d, m) => {
    const kind = m === 0 ? mkind : 'double', [w, h] = DOOR[kind];
    if (m === 0) { // on the wall found above, at the plan origin
      blocks[0].doors.push({ wall: me.i, at: r2(plan0(blocks[0].footprint, me.i)), w, h: use === 'portable' ? 2.0 : h, kind, map: 0 });
      return;
    }
    let best = null;
    const [px, pz] = toPlan([d.x, d.z]);
    blocks.forEach((b, k) => { const e = nearestEdge(b.footprint, px, pz); if (!best || e.d < best.e.d) best = { k, e }; });
    const L = best.e.L;
    blocks[best.k].doors.push({ wall: best.e.i, at: r2(L < w + 2 * EDGE_MIN ? L / 2 : Math.max(EDGE_MIN + w / 2, Math.min(L - EDGE_MIN - w / 2, best.e.t))), w, h, kind, map: m });
  });
  const main = blocks[0], front = main.doors.find((d) => d.map === 0);
  // A shop also gets a service door in the middle of its longest back wall.
  if (use === 'shop') {
    const fn = edge(main.footprint, front.wall).n;
    let back = null;
    main.footprint.forEach((_, i) => { const e = edge(main.footprint, i); if (e.n[0] * fn[0] + e.n[1] * fn[1] < -0.7 && e.L >= 2 && (!back || e.L > back.L)) back = { i, L: e.L }; });
    if (back) main.doors.push({ wall: back.i, at: r2(back.L / 2), w: 0.9, h: 2.1, kind: 'service' });
  }
  // Sign and awning.
  const fe = edge(main.footprint, front.wall), hs = Math.min(3.0, main.floor_h - 0.5);
  let noWin = null; // a front span with no ground floor windows (under the sign of civic buildings and schools)
  if (use === 'shop') {
    const sy = main.foundation_h + 0.3 + hs + 0.15;
    main.sign = { wall: front.wall, from: 0.5, to: r2(fe.L - 0.5), y: r2(sy), h: 0.6 };
    const ay = Math.min(main.foundation_h + front.h + 0.7, sy - 0.05);
    main.awning = [{ wall: front.wall, from: r2(Math.max(0.3, front.at - 1.2)), to: r2(Math.min(fe.L - 0.3, front.at + 1.2)), y: r2(ay), depth: 1.2 }];
  } else if (use === 'office') {
    main.sign = { wall: front.wall, from: r2(Math.max(0.3, front.at - 1.5)), to: r2(Math.min(fe.L - 0.3, front.at + 1.5)), y: r2(main.foundation_h + front.h + 0.3), h: 0.5 };
  } else if (use === 'civic' || use === 'school') {
    main.sign = { wall: front.wall, from: r2(Math.max(0.3, front.at - 2)), to: r2(Math.min(fe.L - 0.3, front.at + 2)), y: r2(main.foundation_h + front.h + 0.4), h: 0.6 };
    noWin = { wall: front.wall, s0: main.sign.from, s1: main.sign.to };
  }
  // Windows.
  blocks.forEach((b, k) => {
    const others = blocks.filter((_, j) => j !== k);
    const free = (i, at, w, floor) => {
      if (floor === 0 && b.doors.some((d) => d.wall === i && Math.abs(d.at - at) < d.w / 2 + w / 2 + NEAR_DOOR)) return false;
      if (k === 0 && floor === 0 && noWin && noWin.wall === i && at + w / 2 > noWin.s0 && at - w / 2 < noWin.s1) return false;
      const e = edge(b.footprint, i), x = e.A[0] + e.a[0] * at + e.n[0] * 0.5, z = e.A[1] + e.a[1] * at + e.n[1] * 0.5;
      if (others.some((o) => inside(o.footprint, x, z))) return false;
      // a part thinner than THIN behind the window: no room fits there
      const xi = e.A[0] + e.a[0] * at - e.n[0] * THIN, zi = e.A[1] + e.a[1] * at - e.n[1] * THIN;
      return blocks.some((o) => inside(o.footprint, xi, zi));
    };
    for (let f = 0; f < b.stories; f++) {
      b.footprint.forEach((_, i) => {
        const { L } = edge(b.footprint, i);
        if (use === 'shop') {
          if (k !== 0 || i !== front.wall) return;
          if (f === 0) { // storefront between the doors
            const cuts = b.doors.filter((d) => d.wall === i).map((d) => [d.at - d.w / 2 - NEAR_DOOR, d.at + d.w / 2 + NEAR_DOOR]).sort((p, q2) => p[0] - q2[0]);
            let s0 = END;
            for (const [c0, c1] of [...cuts, [L - END, L - END]]) {
              const s1 = Math.min(c0, L - END);
              if (s1 - s0 >= 1.2 && free(i, (s0 + s1) / 2, 0, 1)) b.windows.push({ wall: i, at: r2((s0 + s1) / 2), floor: 0, w: r2(s1 - s0), h: r2(hs), sill: 0.3, style: 'storefront' });
              s0 = Math.max(s0, c1);
            }
            return;
          }
          const R = WIN.shopUpper;
          for (const at of centres(L, R.w, R.every)) if (free(i, at, R.w, f)) b.windows.push({ wall: i, at: r2(at), floor: f, w: R.w, h: R.h, sill: R.sill, style: R.style });
          return;
        }
        const R = WIN[use];
        if (L < R.min) return;
        const h = Math.min(R.h, b.floor_h - R.sill - 0.2);
        if (h < 0.6) return;
        const list = R.two ? [L / 3, (2 * L) / 3] : centres(L, R.w, R.every);
        for (const at of list) if (at - R.w / 2 >= END - 1e-9 && at + R.w / 2 <= L - END + 1e-9 && free(i, at, R.w, f)) b.windows.push({ wall: i, at: r2(at), floor: f, w: R.w, h: r2(h), sill: R.sill, style: R.style });
      });
    }
  });
  const exterior = { use, ...main, annexes: blocks.slice(1) };
  if (!exterior.annexes.length) delete exterior.annexes;
  const id = recs[0][10];
  return { schema: 'outside/1', id, made: 'tools/houses/outside.mjs', spec: 'tools/houses/README.md', place, exterior,
    source: { cell: `${cell[0]},${cell[1]}`, records: bis, kind: recs[0][0], h: recs.map((r) => r[2] / 10), rise: recs.map((r) => r[3] / 10), roof: recs.map((r) => r[1]) } };
}

/** Metres along edge i of a plan footprint to the foot of the plan origin. */
function plan0(fp, i) {
  const e = edge(fp, i);
  return Math.max(0, Math.min(e.L, -(e.A[0] * e.a[0] + e.A[1] * e.a[1])));
}

/** Outside files of all non-house buildings of a ring (reads game/interiors/order.json and docs/data/streets). */
/** Buildings whose footprint lies inside another one's (within 0.1 m): Map(id -> id of the smallest such other). */
export function partOf(list, tol = 0.1) {
  const world = (o) => o.exterior.footprint.map(([x, z]) => planToWorld(o.place, x, z));
  const area = (fp) => Math.abs(fp.reduce((s, [x, z], i) => { const [x2, z2] = fp[(i + 1) % fp.length]; return s + x * z2 - x2 * z; }, 0)) / 2;
  const near = (fp, x, z) => fp.some((A, i) => {
    const B = fp[(i + 1) % fp.length], dx = B[0] - A[0], dz = B[1] - A[1], L2 = dx * dx + dz * dz || 1e-12;
    const t = Math.max(0, Math.min(1, ((x - A[0]) * dx + (z - A[1]) * dz) / L2));
    return Math.hypot(A[0] + dx * t - x, A[1] + dz * t - z) <= tol;
  });
  const fps = list.filter((o) => o.exterior).map((o) => ({ id: o.id, fp: world(o) })).map((b) => ({ ...b, area: area(b.fp) }));
  const out = new Map();
  for (const a of fps) {
    const outer = fps.filter((b) => b !== a && b.area > a.area && a.fp.every(([x, z]) => inside(b.fp, x, z) || near(b.fp, x, z)));
    if (outer.length) out.set(a.id, outer.sort((p, q) => p.area - q.area)[0].id);
  }
  return out;
}

export function ringOutsides(ring = 2, root = ROOT) {
  const doors = JSON.parse(fs.readFileSync(path.join(root, 'game/interiors/order.json'), 'utf8'));
  const by = new Map();
  for (const d of doors) {
    if (d.ring !== ring || d.kind === KIND.house || d.kind === KIND.shed) continue;
    if (!by.has(d.id)) by.set(d.id, []);
    by.get(d.id).push(d);
  }
  const cells = new Map();
  const out = [];
  for (const [id, ds] of by) {
    const key = ds[0].cell.replace(',', '_');
    if (!cells.has(key)) cells.set(key, JSON.parse(fs.readFileSync(path.join(root, 'docs/data/streets', `${key}.json`), 'utf8')));
    const b = cells.get(key).b ?? [];
    const bis = b.map((r, bi) => (r[10] === id ? bi : -1)).filter((bi) => bi >= 0);
    if (!bis.length) continue;
    out.push(outsideFor(ds, bis.map((bi) => b[bi]), ds[0].cell.split(',').map(Number), bis));
  }
  // A building inside another one is a part of it: no shell of its own (README: Outside files from the map).
  const parts = partOf(out);
  return out.map((o) => (parts.has(o.id) ? { schema: o.schema, id: o.id, made: o.made, spec: o.spec, part_of: parts.get(o.id), source: o.source } : o));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2);
  const ri = a.indexOf('--ring'), ring = ri >= 0 ? Number(a.splice(ri, 2)[1]) : 2;
  const dir = a[0] ?? path.join(ROOT, 'game/interiors/outside');
  fs.mkdirSync(dir, { recursive: true });
  const list = ringOutsides(ring);
  for (const o of list) fs.writeFileSync(path.join(dir, `${o.id}.json`), JSON.stringify(o, null, 1) + '\n');
  const n = (k) => list.filter((o) => o.exterior).reduce((s, o) => s + [o.exterior, ...(o.exterior.annexes ?? [])].reduce((t, b) => t + b[k].length, 0), 0);
  console.log(`Outside files: ${list.length} (ring ${ring}) in ${dir}: ${list.filter((o) => o.part_of).length} parts of others, ${n('doors')} doors, ${n('windows')} windows`);
}
