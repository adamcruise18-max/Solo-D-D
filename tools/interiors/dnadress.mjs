// Insides from the house DNA plans (design/interiors-pass-plan.md, "Houses from their DNA plans")
// and the place DNA plans of shops, the school and civic buildings ("Shops, the school and civic
// buildings": place-dna/1, the same plan shape).
//   import { dressDna } from './dnadress.mjs';  const layout = dressDna(dna);
// The layout is in the DNA plan frame: x across, y up, z to the street (the front wall line is
// z = 0, the house is at -z). Parts are base-centred boxes as in layout.mjs dress():
// { group, model, kind, x, y, z, rot, w, h, d, room, color, base }. `base` is the floor that a
// piece stands on (0 on the ground floor). A floor part with `poly` is a prism of that outline.
// Models are linked by name ("fixtures/sofa"), so the asset thread can replace them.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { hashString, mulberry32 } from '../../src/rng.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SETS = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/interiors/sets.json'), 'utf8'));

// Shell sizes (metres). Inner walls stand on the shared room side (0.05 into each room); outer
// walls stand outside the room side, as the DNA rooms stop 0.15 inside the outer wall line.
export const SHELL = { inner: 0.1, outer: 0.15, slab: 0.1, doorH: 2.03, openH: 2.1, glass: 0.02, panel: 0.05 };
const GAP = 0.06;      // a piece to a room side (clear of the inner wall)
const ZONE = 0.9;      // clear floor in front of each door gap, on both sides
const ZMIN = 0.55;     // the smaller zone for a key piece (bed, fridge...) that fits nowhere else
const PMIN = 0.3;      // and the smaller path half-width for it (the player capsule radius is 0.3 m)
const PASS = 0.35;     // half the width that a person needs between pieces
const TOL = 0.02;      // room sides this close are on one wall line
const COLOR = {
  wall: SETS.finish.wall, ceiling: SETS.finish.ceiling, glass: [0.62, 0.72, 0.78], step: [0.36, 0.25, 0.16],
};
// floor finish per room kind (keys of sets.json finish.floor)
const FLOOR_OF = {
  living: 'living room', family: 'living room', dining: 'living room', kitchen: 'kitchen', bedroom: 'bedroom',
  bathroom: 'bathroom', half_bath: 'bathroom', laundry: 'bathroom', utility: 'garage', garage: 'garage',
  office: 'second bedroom', closet: 'hall', hall: 'hall', entry: 'hall', stairs: 'hall',
};
// in shops, the school and civic buildings: tile in halls and rooms for many people, concrete in
// store rooms and shops, wood in the gym, carpet in offices, the library and meeting rooms
const PLACE_FLOOR = {
  hall: 'kitchen', entry: 'kitchen', lobby: 'kitchen', stairs: 'kitchen', sales: 'kitchen', classroom: 'kitchen', lab: 'kitchen',
  cafeteria: 'kitchen', kitchen: 'kitchen', restroom: 'bathroom', locker_room: 'bathroom', half_bath: 'bathroom', bathroom: 'bathroom',
  stock: 'garage', storage: 'garage', closet: 'garage', workshop: 'garage', gym: 'living room', music: 'living room',
  assembly: 'living room', library: 'bedroom', meeting: 'second bedroom', office: 'second bedroom',
};
// a pantry has the kitchen floor, a walk-in closet the bedroom floor (rooms cut from strips); a
// flat over a shop has house floors
const floorOf = (r, place = false) => (place ? PLACE_FLOOR[r.kind] || 'kitchen'
  : /^pantry/.test(r.name) ? 'kitchen' : /^walk-in closet/.test(r.name) ? 'bedroom' : FLOOR_OF[r.kind] || 'hall');
// the rooms of a place have place floors, but the flat over a shop has house floors
const placeFloor = (dna, r) => isPlace(dna) && !(dna.use === 'shop' && r.level > 0);
const isPlace = (dna) => dna.schema === 'place-dna/1';
// the blocks of a building: the main block and its annexes (a house has one)
const blocksOf = (dna) => [dna.exterior, ...(dna.exterior.annexes || [])];
// The way each model faces in its own file ('+x' or '+z'), found from the models.
export const FRONT = {
  sofa: '+x', bed: '+x', bench: '+x', cabinet: '+x', counter: '+x', dresser: '+x', rack: '+x', tub: '+x',
  fridge: '+x', locker: '+x', toilet: '+x', sink: '+x', washer: '+x', dryer: '+x', dining_chair: '+z', desk: '+z', table: '+z', tv: '+z', bookshelf: '+z', office_chair: '+z',
  box_stack: '+z', wall_frame: '+z', wall_clock: '+z', potted_plant_dead: '+z', lamp: '+z',
  checkout: '+x', locker_row: '-z',
};
const ANG = { '+x': Math.PI / 2, '-x': -Math.PI / 2, '+z': 0, '-z': Math.PI };
const FACE = { x1: '+x', x2: '-x', z1: '+z', z2: '-z' }; // a piece against this room side faces
const r3 = (v) => Math.round(v * 1000) / 1000;
const turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const sizeOf = (group, kind) => SETS.sizes[group]?.[kind] || [0.4, 0.4, 0.4];
const isFlat = (kind) => SETS.flat.includes(kind) || kind === 'mail_pile';
// overlap of two boxes [x1, z1, x2, z2]; m > 0 keeps them m apart
const over = (a, b, m = 0) => a[0] < b[2] + m && b[0] < a[2] + m && a[1] < b[3] + m && b[1] < a[3] + m;
// plan box of a piece at its turn (the same as test/dnadress.test.js)
export function foot(p) {
  const c = Math.abs(Math.cos(p.rot || 0)), s = Math.abs(Math.sin(p.rot || 0));
  const hw = (p.w / 2) * c + (p.d / 2) * s, hd = (p.w / 2) * s + (p.d / 2) * c;
  return [p.x - hw, p.z - hd, p.x + hw, p.z + hd];
}
// '#rrggbb' (sRGB) -> linear [r, g, b], the colour space of the layout colours
function linear(hex, fallback) {
  if (typeof hex !== 'string' || !/^#[0-9a-f]{6}$/i.test(hex)) return fallback;
  return [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return r3(c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  });
}

// Every room of the plan with its floor height.
function roomsOf(dna) {
  return dna.plan.floors.flatMap((f) => f.rooms.map((r) => ({ ...r, level: f.level, y: f.y, h: f.h })));
}

// ---- shell -----------------------------------------------------------------------------------
// Walls: every room side is cut into lengths by what is across it. A length with rooms on both
// sides is an inner wall; a length with rooms on one side only is an outer wall. One stair shaft
// (the lower and the upper stairs room) counts as one tall room, so its walls go up to the upper
// floor. A wall goes from the lowest floor slab to the highest ceiling of the rooms beside it.
function walls(dna, R, add) {
  const units = [];
  const inShaft = new Set();
  for (const s of dna.plan.stairs || []) {
    const lo = R.find((r) => r.id === s.rooms[0]), hi = R.find((r) => r.id === s.rooms[1]);
    s.rooms.forEach((id) => inShaft.add(id));
    units.push({ rect: s.rect, y0: Math.min(lo.y, hi.y), y1: Math.max(lo.y + lo.h, hi.y + hi.h) });
  }
  for (const r of R) if (!inShaft.has(r.id)) units.push({ rect: r.rect, y0: r.y, y1: r.y + r.h });

  // wall lines: room sides within TOL of each other are on one line
  const snap = {};
  for (const [ax, i, j] of [['x', 0, 2], ['z', 1, 3]]) {
    const v = [...new Set(units.flatMap((u) => [u.rect[i], u.rect[j]]))].sort((a, b) => a - b);
    const m = new Map();
    let rep = null;
    for (const c of v) { if (rep === null || c - rep > TOL) rep = c; m.set(c, rep); }
    snap[ax] = (c) => {
      if (m.has(c)) return m.get(c);
      let best = null;
      for (const [k, r] of m) if (Math.abs(k - c) <= 0.03 && (!best || Math.abs(k - c) < Math.abs(best[0] - c))) best = [k, r];
      return best ? best[1] : c;
    };
  }
  const lines = new Map();
  const side = (ax, c, t0, t1, s, u) => {
    const k = `${ax}:${snap[ax](c)}`;
    if (!lines.has(k)) lines.set(k, { ax, c: snap[ax](c), segs: [], holes: [] });
    lines.get(k).segs.push({ t0, t1, s, u });
  };
  for (const u of units) {
    const [x1, z1, x2, z2] = u.rect;
    side('x', x1, z1, z2, 1, u); side('x', x2, z1, z2, -1, u);
    side('z', z1, x1, x2, 1, u); side('z', z2, x1, x2, -1, u);
  }
  const lineAt = (ax, c) => lines.get(`${ax}:${snap[ax](c)}`);

  // holes: every plan door and window cuts its wall line
  const extDoors = {};
  for (const e of dna.exterior.doors) (extDoors[e.kind] ||= []).push(e); // a house: by kind, in order
  const used = {};
  const panes = [];
  for (const fl of dna.plan.floors) {
    for (const o of fl.doors) {
      const ax = o.wall, c = ax === 'x' ? o.x : o.z, t = ax === 'x' ? o.z : o.x;
      let h = o.kind === 'opening' ? SHELL.openH : SHELL.doorH;
      if (o.a === 'out') {
        let e, type = o.kind;
        if (o.ext !== undefined) { e = blocksOf(dna)[o.block || 0]?.doors[o.ext]; type = e?.kind || o.kind; } // a place: the outside door itself
        else { const k = used[o.kind] = (used[o.kind] || 0) + 1; e = extDoors[o.kind]?.[k - 1]; }
        if (e?.h) h = e.h;
        panes.push({ kind: 'door', ax, c, t, w: o.w, y0: fl.y, y1: fl.y + h, room: o.b, type });
      }
      lineAt(ax, c)?.holes.push({ t0: t - o.w / 2, t1: t + o.w / 2, y0: fl.y, y1: fl.y + h });
    }
    for (const w of fl.windows || []) {
      const ax = w.wall, c = ax === 'x' ? w.x : w.z, t = ax === 'x' ? w.z : w.x;
      const y0 = fl.y + w.sill, y1 = y0 + w.h;
      panes.push({ kind: 'glass', ax, c, t, w: w.w, y0, y1, room: w.room });
      lineAt(ax, c)?.holes.push({ t0: t - w.w / 2, t1: t + w.w / 2, y0, y1 });
    }
  }

  const where = new Map(); // line key -> runs, to put panes in the middle of their wall
  const boxes = []; // wall boxes { x1, x2, y1, y2, z1, z2 } before the corner cuts
  for (const [key, L] of lines) {
    const ts = [...new Set(L.segs.flatMap((g) => [g.t0, g.t1]))].sort((a, b) => a - b);
    const runs = [];
    for (let i = 0; i < ts.length - 1; i++) {
      const a = ts[i], b = ts[i + 1];
      if (b - a < 0.005) continue;
      const at = L.segs.filter((g) => g.t0 <= a + 1e-6 && g.t1 >= b - 1e-6);
      if (!at.length) continue;
      const neg = at.some((g) => g.s < 0), pos = at.some((g) => g.s > 0);
      const dir = neg && pos ? 0 : neg ? 1 : -1; // 0 inner, else the outward side
      const y0 = Math.min(...at.map((g) => (g.u.y0 > 0 ? g.u.y0 - SHELL.slab : 0)));
      const y1 = Math.max(...at.map((g) => g.u.y1)) + SHELL.slab;
      const last = runs.at(-1);
      if (last && last.dir === dir && last.y0 === y0 && last.y1 === y1 && Math.abs(last.b - a) < 1e-6) last.b = b;
      else runs.push({ a, b, dir, y0, y1, units: at.map((g) => g.u) });
    }
    where.set(key, runs);
    for (const run of runs) {
      const thick = run.dir ? SHELL.outer : SHELL.inner;
      const off = run.dir * thick / 2;
      // ends: inner walls reach 0.05 into the next wall; outer walls close an outside corner
      const ext = [-1, 1].map((e) => {
        if (!run.dir) return SHELL.inner / 2;
        const t = e < 0 ? run.a : run.b;
        const sq = L.ax === 'x'
          ? [Math.min(L.c, L.c + run.dir * thick), Math.min(t, t + e * thick), Math.max(L.c, L.c + run.dir * thick), Math.max(t, t + e * thick)]
          : [Math.min(t, t + e * thick), Math.min(L.c, L.c + run.dir * thick), Math.max(t, t + e * thick), Math.max(L.c, L.c + run.dir * thick)];
        const blocked = units.some((u) => u.y0 < run.y1 && u.y1 > run.y0 && over(sq, u.rect, -0.001));
        return blocked ? 0 : thick;
      });
      const holes = L.holes.filter((h) => h.t1 > run.a && h.t0 < run.b);
      for (const p of solid(run.a - ext[0], run.b + ext[1], run.y0, run.y1, holes)) {
        for (const [y0, y1] of p.ranges) {
          const [c0, c1] = [L.c + off - thick / 2, L.c + off + thick / 2];
          boxes.push(L.ax === 'x' ? { x1: c0, x2: c1, z1: p.a, z2: p.b, y1: y0, y2: y1, outer: !!run.dir }
            : { x1: p.a, x2: p.b, z1: c0, z2: c1, y1: y0, y2: y1, outer: !!run.dir });
        }
      }
    }
  }
  // Walls that meet overlap at the corners. Cut each wall by the walls before it, so that no two
  // faces lie in one plane (such faces flicker in the game and show black lines in renders).
  boxes.sort((a, b) => b.outer - a.outer);
  const done = [];
  for (const b of boxes) {
    let pieces = [b];
    for (const q of done) pieces = pieces.flatMap((p) => minus(p, q));
    done.push(...pieces);
  }
  for (const b of done) {
    add({ group: 'shell', model: null, kind: 'wall', x: (b.x1 + b.x2) / 2, y: b.y1, z: (b.z1 + b.z2) / 2, w: b.x2 - b.x1, h: b.y2 - b.y1, d: b.z2 - b.z1, color: COLOR.wall });
  }

  // glass in each window, a closed panel in each outside door (in the middle of the wall)
  const door = linear(dna.arch?.colours?.door, [0.2, 0.15, 0.1]);
  const trim = linear(dna.arch?.colours?.trim, [0.8, 0.8, 0.78]);
  for (const q of panes) {
    const run = (where.get(`${q.ax}:${snap[q.ax](q.c)}`) || []).find((r) => r.a <= q.t && r.b >= q.t);
    const dir = run ? run.dir : 0;
    const off = dir * (dir ? SHELL.outer : SHELL.inner) / 2;
    const see = q.kind === 'glass' || q.type === 'patio' || q.type === 'glass'; // a glass door (shops)
    const thin = see ? SHELL.glass : SHELL.panel;
    const color = see ? COLOR.glass : q.type === 'garage' ? trim : door;
    const c = snap[q.ax](q.c) + off;
    const e = 0.002; // a little smaller than the hole: no face in the plane of the hole's sides
    add(q.ax === 'x'
      ? { group: 'shell', model: null, kind: q.kind, x: c, y: q.y0 + e, z: q.t, w: thin, h: q.y1 - q.y0 - 2 * e, d: q.w - 2 * e, color, room: q.room }
      : { group: 'shell', model: null, kind: q.kind, x: q.t, y: q.y0 + e, z: c, w: q.w - 2 * e, h: q.y1 - q.y0 - 2 * e, d: thin, color, room: q.room });
  }
}

// box a minus box b ({ x1, x2, y1, y2, z1, z2 }): the parts of a outside b (at most 6 boxes)
function minus(a, b) {
  const E = 1e-6;
  if (a.x1 >= b.x2 - E || b.x1 >= a.x2 - E || a.y1 >= b.y2 - E || b.y1 >= a.y2 - E || a.z1 >= b.z2 - E || b.z1 >= a.z2 - E) return [a];
  const out = [];
  const r = { ...a };
  for (const [lo, hi] of [['x1', 'x2'], ['z1', 'z2'], ['y1', 'y2']]) {
    if (r[lo] < b[lo]) { out.push({ ...r, [hi]: b[lo] }); r[lo] = b[lo]; }
    if (r[hi] > b[hi]) { out.push({ ...r, [lo]: b[hi] }); r[hi] = b[hi]; }
  }
  return out.filter((q) => q.x2 - q.x1 > 1e-3 && q.y2 - q.y1 > 1e-3 && q.z2 - q.z1 > 1e-3);
}

// [a, b] x [y0, y1] minus the holes: vertical strips, each with its solid height ranges
function solid(a, b, y0, y1, holes) {
  const cuts = [...new Set([a, b, ...holes.flatMap((h) => [h.t0, h.t1])])].filter((t) => t >= a && t <= b).sort((p, q) => p - q);
  const out = [];
  for (let i = 0; i < cuts.length - 1; i++) {
    const p = cuts[i], q = cuts[i + 1];
    if (q - p < 1e-3) continue;
    const mid = (p + q) / 2;
    const cut = holes.filter((h) => h.t0 < mid && h.t1 > mid).map((h) => [Math.max(y0, h.y0), Math.min(y1, h.y1)])
      .filter(([s, e]) => e > s).sort((s, e) => s[0] - e[0]);
    const ranges = [];
    let y = y0;
    for (const [s, e] of cut) { if (s > y + 1e-3) ranges.push([y, s]); y = Math.max(y, e); }
    if (y1 > y + 1e-3) ranges.push([y, y1]);
    const last = out.at(-1);
    if (last && JSON.stringify(last.ranges) === JSON.stringify(ranges)) last.b = q;
    else out.push({ a: p, b: q, ranges });
  }
  return out;
}

// Floors, ceilings, floor finishes and the steps.
function slabs(dna, R, add) {
  for (const b of blocksOf(dna)) {
    const fp = b.footprint;
    const xs = fp.map((p) => p[0]), zs = fp.map((p) => p[1]);
    const [x1, x2, z1, z2] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
    add({ group: 'shell', model: null, kind: 'floor', x: (x1 + x2) / 2, y: -SHELL.slab, z: (z1 + z2) / 2, w: x2 - x1, h: SHELL.slab, d: z2 - z1, poly: fp.map(([x, z]) => [r3(x), r3(z)]) });
  }
  const st = dna.plan.stairs || [];
  const lower = new Set(st.map((s) => s.rooms[0])), upper = new Set(st.map((s) => s.rooms[1]));
  const box = (r, kind, y, h, extra) => {
    const [a, b, c, d] = r.rect;
    add({ model: null, kind, x: (a + c) / 2, y, z: (b + d) / 2, w: c - a, h, d: d - b, room: r.name, ...extra });
  };
  for (const r of R) {
    if (r.y > 0 && !upper.has(r.id)) box(r, 'floor', r.y - SHELL.slab, SHELL.slab, { group: 'shell' });
    if (!lower.has(r.id)) box(r, 'ceiling', r.y + r.h, SHELL.slab, { group: 'shell', color: COLOR.ceiling });
    const fin = floorOf(r, placeFloor(dna, r));
    if (!upper.has(r.id)) box(r, 'floor', r.y + 0.001, 0.004, { group: 'finish', finish: fin, color: SETS.finish.floor[fin], base: r.y });
  }
  // a straight flight: flat landing at the bottom end, then risers - 1 steps; the last riser is
  // the edge of the upper floor
  for (const s of st) {
    const lo = R.find((r) => r.id === s.rooms[0]);
    const [a, b, c, d] = s.rect;
    const n = s.risers - 1, riser = s.rise / s.risers;
    const alongX = s.up[1] === 'x', sign = s.up[0] === '+' ? 1 : -1;
    const [lo0, hi0] = alongX ? [a, c] : [b, d];
    const bottom = sign > 0 ? lo0 : hi0, L = hi0 - lo0;
    const tread = (L - (s.landing || 0)) / n;
    for (let i = 1; i <= n; i++) {
      const p0 = bottom + sign * ((s.landing || 0) + (i - 1) * tread), p1 = p0 + sign * tread;
      const mid = (p0 + p1) / 2, top = lo.y + i * riser;
      add(alongX
        ? { group: 'shell', model: null, kind: 'step', x: mid, y: lo.y, z: (b + d) / 2, w: tread, h: top - lo.y, d: d - b, color: COLOR.step, room: lo.name }
        : { group: 'shell', model: null, kind: 'step', x: (a + c) / 2, y: lo.y, z: mid, w: c - a, h: top - lo.y, d: tread, color: COLOR.step, room: lo.name });
    }
  }
}

// ---- furniture -------------------------------------------------------------------------------
// One floor at a time. Every piece stands against a room side, front to the room, or free on the
// floor. Nothing goes in the door zones (ZONE into each room at each door gap) or the entry inside
// the front door; tall pieces keep out of the windows; the doors of a room stay joined by a path
// PASS * 2 wide.
function furnish(dna, R, add, rnd, parts = []) {
  const place = isPlace(dna);
  const front = dna.plan.floors[0].doors.find((o) => o.a === 'out' && o.kind === 'front');
  const ex = front ? front.x : dna.arch.entrance.x;
  const hasDining = R.some((r) => r.kind === 'dining');
  const hasLaundry = R.some((r) => r.kind === 'laundry'), hasUtility = R.some((r) => r.kind === 'utility');
  // a shop's checkout: in the sales room at the front door, or the biggest sales room when that
  // one is too small for it
  const sales = R.filter((r) => r.kind === 'sales' && r.level === 0);
  const big = (r) => Math.min(r.rect[2] - r.rect[0], r.rect[3] - r.rect[1]) >= 2.6;
  const atFront = sales.find((r) => front && r.id === front.b && big(r));
  const checkoutRoom = atFront || sales.slice().sort((a, b) => (b.rect[2] - b.rect[0]) * (b.rect[3] - b.rect[1]) - (a.rect[2] - a.rect[0]) * (a.rect[3] - a.rect[1]))[0];
  for (const fl of dna.plan.floors) {
    const zones = fl.doors.map((o) => (o.wall === 'z'
      ? [o.x - o.w / 2, o.z - ZONE, o.x + o.w / 2, o.z + ZONE] : [o.x - ZONE, o.z - o.w / 2, o.x + ZONE, o.z + o.w / 2]));
    const tight = fl.doors.map((o) => (o.wall === 'z'
      ? [o.x - o.w / 2, o.z - ZMIN, o.x + o.w / 2, o.z + ZMIN] : [o.x - ZMIN, o.z - o.w / 2, o.x + ZMIN, o.z + o.w / 2]));
    if (fl.y === 0 && place) {
      // an entry inside every outside door: 1.6 m wide, 2 m into the room
      for (const o of fl.doors.filter((q) => q.a === 'out')) {
        const r = fl.rooms.find((q) => q.id === o.b);
        if (!r) continue;
        const s = o.wall === 'z' ? Math.sign((r.rect[1] + r.rect[3]) / 2 - o.z) : Math.sign((r.rect[0] + r.rect[2]) / 2 - o.x);
        const z = o.wall === 'z' ? [o.x - 0.8, Math.min(o.z, o.z + 2 * s), o.x + 0.8, Math.max(o.z, o.z + 2 * s)]
          : [Math.min(o.x, o.x + 2 * s), o.z - 0.8, Math.max(o.x, o.x + 2 * s), o.z + 0.8];
        zones.push(z); tight.push(z);
      }
    } else if (fl.y === 0) { zones.push([ex - 0.8, -2, ex + 0.8, 0]); tight.push(zones[zones.length - 1]); }
    const wins = (fl.windows || []).map((w) => ({
      sill: w.sill, box: w.wall === 'z' ? [w.x - w.w / 2, w.z - 0.7, w.x + w.w / 2, w.z + 0.7] : [w.x - 0.7, w.z - w.w / 2, w.x + 0.7, w.z + w.w / 2],
    }));
    const placed = []; // { box, h } of fixtures and standing props on this floor
    // walls and steps of this floor: no piece goes into one (a footprint jog can bring an outer
    // wall a few cm into a room corner)
    const walls = parts.filter((p) => (p.kind === 'wall' || p.kind === 'step') && p.y < fl.y + fl.h && p.y + p.h > fl.y + 0.01)
      .map((p) => ({ y: p.y, h: p.h, box: foot(p) }));
    for (const r of fl.rooms.filter((q) => q.kind !== 'stairs')) {
      const room = { ...r, y: fl.y, h: fl.h };
      const doors = fl.doors.filter((o) => o.a === r.id || o.b === r.id);
      // only what is near the room can touch a piece in it (a big floor has thousands of walls)
      const [X1, Z1, X2, Z2] = r.rect;
      const near = (b) => b[0] < X2 + 0.5 && b[2] > X1 - 0.5 && b[1] < Z2 + 0.5 && b[3] > Z1 - 0.5;
      const nearWin = (w) => near(w.wall === 'z' ? [w.x - w.w / 2, w.z, w.x + w.w / 2, w.z] : [w.x, w.z - w.w / 2, w.x, w.z + w.w / 2]);
      dressRoom(room, {
        dna, fl, zones: zones.filter(near), tight: tight.filter(near), wins: wins.filter((w) => near(w.box)), placed: placed.filter((p) => near(p.box)),
        all: placed, walls: walls.filter((w) => near(w.box)), flWins: (fl.windows || []).filter(nearWin), doors, rnd, add, hasDining, hasLaundry, hasUtility,
        place, use: dna.use, front: front && front.b === r.id ? front : null, checkout: checkoutRoom?.id === r.id ? front || doors[0] : null,
      });
    }
  }
}

function dressRoom(r, ctx) {
  const { zones, tight, wins, placed, walls, doors, rnd, add } = ctx;
  let relaxed = false; // true: the small door zones (must)
  const [X1, Z1, X2, Z2] = r.rect;
  const inner = [X1 + GAP, Z1 + GAP, X2 - GAP, Z2 - GAP];
  const mine = []; // pieces in this room (for the path check)
  const hung = []; // things on the walls of this room
  const pts = doors.map((o) => {
    const t = 0.45;
    if (o.wall === 'x') return [Math.abs(o.x - X1) < Math.abs(o.x - X2) ? o.x + t : o.x - t, o.z];
    return [o.x, Math.abs(o.z - Z1) < Math.abs(o.z - Z2) ? o.z + t : o.z - t];
  });
  // a person (radius 0.3) can pass a door anywhere across its middle w - 0.6: points there
  const spans = doors.map((o, n) => {
    const a = Math.max(0, o.w / 2 - 0.3);
    return [-a, 0, a].map((u) => (o.wall === 'x' ? [pts[n][0], pts[n][1] + u] : [pts[n][0] + u, pts[n][1]]));
  });
  // the doors stay joined: a grid of 0.1 m cells, a cell is free when a person fits there
  const joined = (extra) => {
    if (pts.length < 2) return true;
    const pass = relaxed ? PMIN : PASS; // a key piece may leave the 0.6 m the player capsule needs
    const m = 0.05 + pass, s = ctx.place && area > 40 ? 0.2 : 0.1; // a coarser grid in big rooms of places
    const nx = Math.floor((X2 - X1 - 2 * m) / s) + 1, nz = Math.floor((Z2 - Z1 - 2 * m) / s) + 1;
    if (nx < 1 || nz < 1) return true;
    const ob = [...mine, extra].map((b) => [b[0] - pass, b[1] - pass, b[2] + pass, b[3] + pass]);
    const free = (i, k) => { const x = X1 + m + i * s, z = Z1 + m + k * s; return !ob.some((b) => x > b[0] && x < b[2] && z > b[1] && z < b[3]); };
    const cell = ([x, z]) => [Math.min(nx - 1, Math.max(0, Math.round((x - X1 - m) / s))), Math.min(nz - 1, Math.max(0, Math.round((z - Z1 - m) / s)))];
    const seen = new Uint8Array(nx * nz);
    const q = [];
    for (const p of spans[0]) { const [i0, k0] = cell(p); if (free(i0, k0) && !seen[k0 * nx + i0]) { seen[k0 * nx + i0] = 1; q.push([i0, k0]); } }
    if (!q.length) return false;
    while (q.length) {
      const [i, k] = q.pop();
      for (const [di, dk] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const a = i + di, b = k + dk;
        if (a < 0 || b < 0 || a >= nx || b >= nz || seen[b * nx + a] || !free(a, b)) continue;
        seen[b * nx + a] = 1;
        q.push([a, b]);
      }
    }
    return spans.slice(1).every((sp) => sp.some((p) => { const [i, k] = cell(p); return seen[k * nx + i]; }));
  };
  const fits = (box, h) => box[0] >= inner[0] - 1e-6 && box[2] <= inner[2] + 1e-6 && box[1] >= inner[1] - 1e-6 && box[3] <= inner[3] + 1e-6
    && !(relaxed ? tight : zones).some((z) => over(box, z, 0.02)) && !placed.some((p) => over(box, p.box, 0.02))
    && !wins.some((w) => h > w.sill + 0.1 && over(box, w.box, 0.02))
    && !walls.some((w) => w.y < r.y + h && w.y + w.h > r.y + 0.01 && over(box, w.box, -0.02)) && joined(box);
  const put = (p, standing = true) => {
    const q = { ...p, room: r.name, base: r.y, y: r.y + (p.y || 0) };
    add(q);
    if (standing) { const b = foot(q), e = { box: b, h: q.h }; placed.push(e); ctx.all.push(e); mine.push(b); }
    return q;
  };
  const sides = () => {
    const s = ['x1', 'x2', 'z1', 'z2'];
    for (let i = s.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [s[i], s[j]] = [s[j], s[i]]; }
    return s;
  };
  // upright chairs round a table, each facing it (props/chair is a fallen chair, for mess)
  const seat = (t, n) => {
    const [w, h, d] = sizeOf('props', 'dining_chair');
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (let i = dirs.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [dirs[i], dirs[j]] = [dirs[j], dirs[i]]; }
    let k = 0;
    for (const [dx, dz] of dirs) {
      if (k >= n) break;
      const off = (dx ? t.w : t.d) / 2 + d / 2 + 0.03;
      const q = { x: r3(t.x + dx * off), z: r3(t.z + dz * off), w, d, rot: turn(Math.atan2(-dx, -dz)) };
      if (fits(foot(q), h)) { put({ group: 'prop', model: 'props/dining_chair', kind: 'dining_chair', ...q, h }); k++; }
    }
    return k;
  };
  // washer, and the dryer next to it; stacked on the washer when there is no room beside it
  const laundry = () => {
    const wa = must(() => wall('fixture', 'washer'));
    if (!wa) return null;
    const dr = must(() => wall('fixture', 'dryer', { prefer: [wa.x, wa.z] }));
    if (dr) return dr;
    const [, h] = sizeOf('fixtures', 'dryer');
    return put({ group: 'fixture', model: 'fixtures/dryer', kind: 'dryer', x: wa.x, z: wa.z, rot: wa.rot, w: wa.w, h, d: wa.d, y: wa.h, side: wa.side }, false);
  };
  // toilet in the corner farthest from the doors, the vanity sink next to it
  const wc = () => {
    const corners = [[inner[0], inner[1]], [inner[2], inner[1]], [inner[0], inner[3]], [inner[2], inner[3]]];
    const far = corners.map((c) => [Math.min(...doors.map((o) => Math.hypot(c[0] - o.x, c[1] - o.z)), 99), c]).sort((a, b) => b[0] - a[0])[0][1];
    const t = must(() => wall('fixture', 'toilet', { prefer: far }));
    const near = t ? [t.x, t.z] : far;
    // a narrow room (a 1 m half bath) gets a small wall sink, 0.32 m deep, clear of the door
    return must(() => wall('fixture', 'sink', { widths: [0.76, 0.6, 0.5], prefer: near })) ?? must(() => wall('fixture', 'sink', { widths: [0.5, 0.45], depth: 0.32, prefer: near }));
  };
  // a key piece that fits nowhere: try again with the small door zones (the path stays clear)
  const must = (f) => {
    const q = f();
    if (q) return q;
    relaxed = true;
    try { return f(); } finally { relaxed = false; }
  };
  // a piece with its back to a room side; widths: the lengths to try along the wall
  const wall = (group, kind, o = {}) => {
    const [w0, h, d0] = sizeOf(group === 'fixture' ? 'fixtures' : 'props', kind);
    const nat = o.nat || FRONT[kind] || '+z'; // o.nat '+z' on a bed: its long side to the wall
    for (const W of o.widths || [nat === '+x' ? d0 : w0]) {
      // o.depth: a shallower piece than the model (the model is scaled to fit)
      const D = o.depth ?? (nat === '+x' ? w0 : d0);
      const w = nat === '+x' ? D : W, d = nat === '+x' ? W : D;
      if (o.prefer) {
        // o.prefer [x, z]: the free spot nearest that point, on any side (a sink next to the
        // toilet, the dryer next to the washer, a toilet far from the door)
        const cands = [];
        for (const sd of o.sides || ['x1', 'x2', 'z1', 'z2']) {
          const alongX = sd[0] === 'z';
          const lo = (alongX ? inner[0] : inner[1]) + W / 2, hi = (alongX ? inner[2] : inner[3]) - W / 2;
          const c = { x1: inner[0] + D / 2, x2: inner[2] - D / 2, z1: inner[1] + D / 2, z2: inner[3] - D / 2 }[sd];
          const rot = turn(ANG[FACE[sd]] - ANG[nat]);
          if (hi < lo - 1e-6) continue;
          const ts = [];
          const st = ctx.place && hi - lo > 6 ? 0.05 : 0.02;
          for (let t = lo; t <= hi + 1e-6; t += st) ts.push(t); // fine steps: a gap beside a piece can be 4 cm wide
          if (hi - lo > 1e-6) ts.push(hi);
          for (const t of ts) {
            const x = r3(alongX ? t : c), z = r3(alongX ? c : t);
            cands.push({ sd, x, z, rot, k: Math.hypot(x - o.prefer[0], z - o.prefer[1]) });
          }
        }
        cands.sort((a, b) => a.k - b.k);
        for (const q of cands) {
          if (fits(foot({ x: q.x, z: q.z, w, d, rot: q.rot }), h)) return put({ group, model: `${group === 'fixture' ? 'fixtures' : 'props'}/${kind}`, kind, x: q.x, z: q.z, rot: q.rot, w, h, d, side: q.sd });
        }
        continue;
      }
      for (const sd of o.sides || sides()) {
        const alongX = sd[0] === 'z';
        const lo = (alongX ? inner[0] : inner[1]) + W / 2, hi = (alongX ? inner[2] : inner[3]) - W / 2;
        if (hi < lo - 1e-6) continue;
        const ts = [];
        const st = ctx.place && hi - lo > 8 ? 0.25 : 0.1; // long walls of places: coarser steps
        for (let t = lo; t <= hi + 1e-6; t += st) ts.push(t);
        if (hi - lo > 1e-6) ts.push(hi);
        const mid = (lo + hi) / 2;
        const key = o.centre ? (t) => Math.abs(t - mid) : () => rnd();
        const order = ts.map((t) => [key(t), t]).sort((a, b) => a[0] - b[0]).map((e) => e[1]);
        for (const t of order) {
          const c = { x1: inner[0] + D / 2, x2: inner[2] - D / 2, z1: inner[1] + D / 2, z2: inner[3] - D / 2 }[sd];
          const x = alongX ? t : c, z = alongX ? c : t;
          const rot = turn(ANG[FACE[sd]] - ANG[nat]);
          const box = foot({ x, z, w, d, rot });
          if (!fits(box, h)) continue;
          return put({ group, model: `${group === 'fixture' ? 'fixtures' : 'props'}/${kind}`, kind, x, z, rot, w, h, d, side: sd });
        }
      }
    }
    return null;
  };
  // a piece away from the walls, nearest the room middle first (tables)
  const middle = (group, kind, sizes) => {
    for (const [w, h, d] of sizes) {
      const cx = (X1 + X2) / 2, cz = (Z1 + Z2) / 2, c = [];
      const st = ctx.place ? Math.max(0.1, Math.sqrt(area) / 40) : 0.1;
      for (let x = inner[0] + w / 2; x <= inner[2] - w / 2 + 1e-6; x += st) for (let z = inner[1] + d / 2; z <= inner[3] - d / 2 + 1e-6; z += st) c.push([Math.hypot(x - cx, z - cz) + rnd() * 0.05, x, z]);
      c.sort((a, b) => a[0] - b[0]);
      for (const [, x, z] of c) {
        const box = foot({ x, z, w, d, rot: 0 });
        if (fits(box, h)) return put({ group, model: `${group === 'fixture' ? 'fixtures' : 'props'}/${kind}`, kind, x, z, rot: 0, w, h, d });
      }
    }
    return null;
  };
  // pieces in rows over the middle of the room (tables, benches, racks), centred, with aisles of
  // gx and gz m between them, up to n; dir: the way a piece with a FRONT faces; size: [w, h, d]
  // when the model is scaled (a table for two)
  const grid = (group, kind, n, o = {}) => {
    const lib = group === 'fixture' ? 'fixtures' : 'props';
    const [w0, h, d0] = o.size || sizeOf(lib, kind);
    const rot = o.dir ? turn(ANG[o.dir] - ANG[FRONT[kind] || '+z']) : 0;
    const c = Math.abs(Math.cos(rot)), sn = Math.abs(Math.sin(rot));
    const fw = w0 * c + d0 * sn, fd = w0 * sn + d0 * c;
    const m = o.margin ?? 1.0;
    const box = o.box || inner; // o.box: only this part of the room
    const gx = fw + (o.gx ?? 1.0), gz = fd + (o.gz ?? 1.0);
    const nx = Math.floor((box[2] - box[0] - 2 * m - fw) / gx) + 1, nz = Math.floor((box[3] - box[1] - 2 * m - fd) / gz) + 1;
    const out = [];
    if (nx < 1 || nz < 1) return out;
    const x0 = (box[0] + box[2]) / 2 - ((nx - 1) * gx) / 2, z0 = (box[1] + box[3]) / 2 - ((nz - 1) * gz) / 2;
    const tried = new Set();
    const tryAt = (x, z) => {
      const key = `${r3(x)},${r3(z)}`;
      if (tried.has(key) || out.length >= n) return;
      tried.add(key);
      const q = { x: r3(x), z: r3(z), w: w0, d: d0, rot };
      if (fits(foot(q), h)) out.push(put({ group, model: `${lib}/${kind}`, kind, ...q, h }));
    };
    const at = (c, k, g, i) => (c > 1 ? (i * (k - 1) * g) / (c - 1) : ((k - 1) * g) / 2);
    if (o.rows) {
      // shelf rows: runs of o.rows pieces side by side with a 2-place aisle between runs; the
      // rows spread evenly over the box
      const cols = [...Array(nx).keys()].filter((i) => i % (o.rows + 2) < o.rows);
      const cz = Math.min(nz, Math.max(1, Math.ceil(n / cols.length)));
      const off = ((nx - 1) - cols[cols.length - 1]) / 2; // centre the runs in the row
      for (let k = 0; k < cz; k++) for (const i of cols) tryAt(x0 + (i + off) * gx, z0 + at(cz, nz, gz, k));
      return out;
    }
    // fewer pieces than places: cx x cz rows spread evenly over the whole room (with the room's
    // shape), not the first rows only; then any place left, if some did not fit
    let cx = nx, cz = nz;
    if (n < nx * nz) {
      cz = Math.min(nz, Math.max(1, Math.round(Math.sqrt((n * nz) / nx))));
      cx = Math.min(nx, Math.ceil(n / cz));
      cz = Math.min(nz, Math.ceil(n / cx));
    }
    for (let k = 0; k < cz; k++) for (let i = 0; i < cx; i++) tryAt(x0 + at(cx, nx, gx, i), z0 + at(cz, nz, gz, k));
    for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) tryAt(x0 + i * gx, z0 + k * gz);
    return out;
  };
  // a chair at a desk, facing it
  const deskChair = (desk) => {
    const ang = desk.rot; // desk front (+z) in the plan: (sin, cos)
    const fx = Math.sin(ang), fz = Math.cos(ang);
    const [w, h, d] = sizeOf('props', 'office_chair');
    const off = desk.d / 2 + d / 2 + 0.1;
    const q = { x: desk.x + fx * off, z: desk.z + fz * off, w, d, rot: turn(ang + Math.PI) };
    if (fits(foot(q), h)) put({ group: 'prop', model: 'props/office_chair', kind: 'office_chair', ...q, h });
  };
  // the long way of the room, and the way that faces its far end from the main door of the room
  const facing = () => {
    const o = doors.find((q) => q.a === 'out') || doors[0];
    const alongX = X2 - X1 >= Z2 - Z1;
    if (!o) return alongX ? '+x' : '+z';
    return alongX ? (o.x < (X1 + X2) / 2 ? '+x' : '-x') : (o.z < (Z1 + Z2) / 2 ? '+z' : '-z');
  };
  // a small thing free on the floor (near a point when given)
  const loose = (kind, near = null, tries = 40) => {
    const [w, h, d] = sizeOf('props', kind);
    const flat = isFlat(kind);
    for (let i = 0; i < tries; i++) {
      const rot = r3(rnd() * Math.PI * 2 - Math.PI);
      const e = foot({ x: 0, z: 0, w, d, rot });
      const hx = e[2], hz = e[3];
      let x, z;
      if (near) { x = near[0] + (rnd() - 0.5) * near[2]; z = near[1] + (rnd() - 0.5) * near[2]; }
      else { x = inner[0] + hx + rnd() * (inner[2] - inner[0] - 2 * hx); z = inner[1] + hz + rnd() * (inner[3] - inner[1] - 2 * hz); }
      const box = foot({ x, z, w, d, rot });
      if (box[0] < inner[0] || box[2] > inner[2] || box[1] < inner[1] || box[3] > inner[3]) continue;
      if (!flat && !fits(box, h)) continue;
      return put({ group: 'prop', model: `props/${kind}`, kind, x, z, rot, w, h, d }, !flat);
    }
    return null;
  };
  // a thing on top of a piece (y over the floor)
  // dz: along the piece's own z axis (the long side of a dresser or counter)
  const onTop = (kind, f, dz = 0, turnBy = 0) => {
    const [w, h, d] = sizeOf('props', kind);
    put({ group: 'prop', model: `props/${kind}`, kind, x: f.x + dz * Math.sin(f.rot), z: f.z + dz * Math.cos(f.rot), y: f.h, rot: turn(f.rot + turnBy), w, h, d }, false);
  };
  // a thing on a wall at eye height, clear of doors, windows and tall pieces
  const hang = (kind, y = 1.45) => {
    const [w, h, d] = sizeOf('props', kind);
    for (const sd of sides()) {
      const alongX = sd[0] === 'z';
      const lo = (alongX ? X1 : Z1) + 0.3 + w / 2, hi = (alongX ? X2 : Z2) - 0.3 - w / 2;
      if (hi < lo) continue;
      const t = lo + rnd() * (hi - lo);
      const c = { x1: X1 + 0.05 + d / 2, x2: X2 - 0.05 - d / 2, z1: Z1 + 0.05 + d / 2, z2: Z2 - 0.05 - d / 2 }[sd];
      const x = alongX ? t : c, z = alongX ? c : t;
      const rot = turn(ANG[FACE[sd]] - ANG['+z']);
      const box = foot({ x, z, w, d, rot });
      const near = (b) => over(box, b, 0.35);
      const glass = (wi) => (wi.wall === 'z' ? [wi.x - wi.w / 2, wi.z - 0.1, wi.x + wi.w / 2, wi.z + 0.1] : [wi.x - 0.1, wi.z - wi.w / 2, wi.x + 0.1, wi.z + wi.w / 2]);
      if (zones.some(near) || ctx.flWins.some((wi) => near(glass(wi)))) continue;
      if (placed.some((p) => p.h > y - 0.2 && over(box, p.box, 0.1)) || hung.some((b) => over(box, b, 0.3))) continue;
      hung.push(box);
      return put({ group: 'prop', model: `props/${kind}`, kind, x, z, y, rot, w, h, d }, false);
    }
    return null;
  };
  const maybe = (p) => rnd() < p;
  const area = (X2 - X1) * (Z2 - Z1);
  const narrow = Math.min(X2 - X1, Z2 - Z1) < 1.6;

  switch (r.kind) {
    case 'living':
    case 'family': {
      const sofa = must(() => wall('fixture', 'sofa', { widths: [2.0, 1.6, 1.3] }));
      if (sofa) {
        const opp = { x1: 'x2', x2: 'x1', z1: 'z2', z2: 'z1' }[sofa.side];
        wall('prop', 'tv', { sides: [opp, ...sides().filter((s) => s !== opp && s !== sofa.side)] });
      }
      if (area > 12) wall('prop', 'bookshelf');
      wall('prop', 'potted_plant_dead');
      loose('rug', [(X1 + X2) / 2, (Z1 + Z2) / 2, 0.6]);
      hang('wall_frame'); if (area > 14) hang('wall_frame');
      if (maybe(0.6)) loose('magazine');
      if (maybe(0.5)) loose('kids_toy');
      if (maybe(0.4)) loose('shoes');
      break;
    }
    case 'kitchen': {
      // the fridge first: it is short, and the counter has short sizes to fall back on
      must(() => wall('fixture', 'fridge', { widths: [0.8, 0.7] }));
      const counter = must(() => wall('fixture', 'counter', { widths: [2.0, 1.6, 1.2, 0.9] }));
      if (counter) onTop('kitchen_counter_items', counter, 0, Math.PI / 2);
      if (area > 10) wall('fixture', 'counter', { widths: [1.6, 1.2] });
      if (!ctx.hasDining && area > 9) {
        const t = middle('fixture', 'table', [[1.2, 0.75, 1.2], [0.9, 0.75, 0.9]]);
        if (t) { onTop('dish_stack', t, 0.25); seat(t, 2); }
      }
      if (ctx.place && area > 20) {
        wall('fixture', 'counter', { widths: [2.0, 1.6] });
        wall('fixture', 'rack', { widths: [2.2, 1.6] });
        wall('fixture', 'sink', { widths: [0.76, 0.6] });
      }
      if (maybe(0.7)) loose('trash_bag');
      hang('wall_clock', 1.7);
      break;
    }
    case 'dining': {
      // a key piece: a dining room with doors on all four sides may bring it closer to a door
      const t = must(() => middle('fixture', 'table', [[1.2, 0.75, 1.2], [0.9, 0.75, 0.9]]));
      if (t) {
        onTop('mail_pile', t, -0.25); onTop('dish_stack', t, 0.25);
        seat(t, 4);
        if (maybe(0.3)) loose('chair', [t.x, t.z, t.w + 1.1], 25); // one knocked over
      }
      if (area > 9) wall('fixture', 'cabinet', { widths: [1.0, 0.8] });
      hang('wall_frame');
      break;
    }
    case 'bedroom': {
      // head to the wall; in a narrow room, or one you walk through, the long side to the wall
      must(() => wall('fixture', 'bed', { centre: true })) ?? must(() => wall('fixture', 'bed', { nat: '+z' }));
      const dr = wall('fixture', 'dresser', { widths: [1.2, 0.9] });
      if (dr) onTop('lamp', dr, 0.35);
      loose('rug', [(X1 + X2) / 2, (Z1 + Z2) / 2, 0.8]);
      if (maybe(0.7)) loose('clothes_pile');
      if (maybe(0.5)) loose('shoes');
      if (maybe(0.4)) loose('cardboard_box');
      hang('wall_frame');
      break;
    }
    case 'bathroom': {
      // toilet and vanity sink first (every bathroom has them), then the tub, then a cabinet
      wc();
      const tub = (X2 - X1) * (Z2 - Z1) > 3.2 ? wall('fixture', 'tub') : null;
      if (!tub || maybe(0.4)) wall('fixture', 'cabinet', { widths: [0.6] });
      if (maybe(0.5)) loose('basket');
      if (maybe(0.4)) loose('clothes_pile');
      break;
    }
    case 'half_bath':
      wc();
      break;
    case 'laundry':
    case 'utility':
      // the washer and dryer go in the laundry room, else in the utility room, else the garage
      if (r.kind === 'laundry' || !ctx.hasLaundry) laundry();
      wall('fixture', 'cabinet', { widths: [1.0, 0.8, 0.6] });
      if (area > 6) wall('fixture', 'rack', { widths: [1.6, 1.0] });
      if (maybe(0.6)) loose('mop_bucket');
      if (maybe(0.6)) loose('basket');
      break;
    case 'closet':
      if (!wall('fixture', 'rack', { widths: [1.6, 1.0] })) wall('fixture', 'cabinet', { widths: [0.8, 0.6] });
      if (maybe(0.5)) loose('cardboard_box');
      if (maybe(0.4)) loose('shoes');
      break;
    case 'office': {
      const desk = must(() => wall('fixture', 'desk', { widths: [2.4, 1.8, 1.4, 1.1] }));
      if (desk) deskChair(desk);
      if (area > 8) wall('prop', 'bookshelf');
      if (maybe(0.5)) loose('cardboard_box');
      if (maybe(0.5)) loose('paper_scatter');
      break;
    }
    case 'storage': {
      // storage room or a big pantry: shelves on the walls, boxes on the floor
      if (!wall('fixture', 'rack', { widths: [1.6, 1.0] })) wall('fixture', 'cabinet', { widths: [0.8, 0.6] });
      if (area > 4 && maybe(0.6)) wall('fixture', /^pantry/.test(r.name) ? 'cabinet' : 'rack', { widths: [1.0, 0.8] });
      if (!/^pantry/.test(r.name)) wall('prop', 'box_stack');
      loose('cardboard_box');
      if (maybe(0.4)) loose(/^pantry/.test(r.name) ? 'trash_bag' : 'cardboard_box');
      break;
    }
    case 'garage': {
      if (!ctx.hasLaundry && !ctx.hasUtility) laundry();
      const rack = wall('fixture', 'rack', { widths: [2.2, 1.6, 1.0] });
      const bench = wall('fixture', 'bench', { widths: [2.0, 1.4] });
      if (!rack && !bench) wall('fixture', 'cabinet', { widths: [1.0, 0.6] });
      wall('prop', 'box_stack');
      for (let i = 0; i < 2; i++) loose('cardboard_box');
      if (maybe(0.6)) loose('hose_reel');
      if (maybe(0.5)) loose('traffic_cone');
      if (maybe(0.5)) loose('trash_bag');
      break;
    }
    case 'hall':
    case 'entry':
      if (ctx.place) {
        // school halls have lockers on the walls; others a bench; paper and trash on the floor
        if (ctx.use === 'school' && !narrow) for (let i = 0; i < Math.min(8, Math.floor(area / 25)); i++) wall('prop', 'locker_row');
        else if (!narrow && area > 8 && maybe(0.5)) wall('fixture', 'bench', { widths: [2.0, 1.4] });
        if (maybe(0.6)) loose('paper_scatter');
        if (maybe(0.3)) loose('trash_pile');
        if (area > 6) hang('fire_extinguisher', 1.1);
        break;
      }
      if (maybe(0.5)) loose('mail_pile');
      if (!narrow && maybe(0.5)) loose('shoes');
      if (area > 3) hang('wall_frame');
      break;
    // ---- shops, the school and civic buildings ----
    case 'sales': {
      // the checkout by the front door, shelves in rows (the aisles), shelves on the walls
      if (ctx.checkout) {
        const co = must(() => wall('fixture', 'checkout', { prefer: [ctx.checkout.x, ctx.checkout.z] }));
        if (co) onTop('register', co, 0.5);
      }
      const rows = grid('fixture', 'rack', Math.max(1, Math.floor(area / 12)), { dir: '+x', gx: 1.3, gz: 1.2, margin: 1.2 });
      if (!rows.length) must(() => wall('fixture', 'rack', { widths: [2.2, 1.6, 1.0] }));
      wall('fixture', 'rack', { widths: [2.2, 1.6] });
      if (area > 30) wall('fixture', 'rack', { widths: [2.2, 1.6] });
      if (maybe(0.7)) loose('shopping_cart');
      if (maybe(0.4)) loose('wet_floor_sign');
      if (maybe(0.6)) loose('cardboard_box');
      if (maybe(0.5)) loose('trash_pile');
      break;
    }
    case 'stock': {
      must(() => wall('fixture', 'rack', { widths: [2.2, 1.6, 1.0] }));
      for (let i = 0; i < Math.min(5, Math.floor(area / 10)); i++) wall('fixture', 'rack', { widths: [2.2, 1.6] });
      wall('prop', 'box_stack');
      if (area > 8) loose('pallet');
      for (let i = 0; i < 2; i++) loose('cardboard_box');
      if (maybe(0.5)) loose('trash_bag');
      break;
    }
    case 'classroom': {
      // the teacher's desk on a wall, tables for two in rows, a bookshelf
      const desk = must(() => wall('fixture', 'desk', { widths: [1.8, 1.4, 1.1] }));
      if (desk) deskChair(desk);
      const ts = grid('fixture', 'table', Math.max(1, Math.min(8, Math.floor(area / 7))), { size: [1.2, 0.75, 0.6], gx: 0.6, gz: 1.0, margin: 0.9 });
      if (!ts.length) must(() => middle('fixture', 'table', [[1.2, 0.75, 0.6], [0.9, 0.75, 0.6]]));
      for (const t of ts) seat(t, 1);
      wall('prop', 'bookshelf');
      hang('wall_clock', 2.0);
      if (maybe(0.6)) loose('paper_scatter');
      if (maybe(0.3)) loose('chair');
      break;
    }
    case 'lab': {
      must(() => wall('fixture', 'counter', { widths: [2.0, 1.6, 1.2] }));
      wall('fixture', 'counter', { widths: [2.0, 1.6] });
      wall('fixture', 'sink', { widths: [0.76, 0.6] });
      wall('fixture', 'cabinet', { widths: [1.0, 0.8] });
      const ts = grid('fixture', 'table', Math.min(6, Math.floor(area / 12)), { size: [1.8, 0.9, 0.75], gx: 1.0, gz: 1.2, margin: 1.2 });
      for (const t of ts) seat(t, 2);
      if (maybe(0.5)) loose('paper_scatter');
      if (maybe(0.4)) loose('glass_shards');
      break;
    }
    case 'restroom': {
      // toilets along the walls (the first in the far corner), sinks by the door
      wc();
      for (let i = 0; i < Math.min(3, Math.floor(area / 8)); i++) wall('fixture', 'toilet');
      wall('fixture', 'sink', { widths: [0.76, 0.6] });
      if (maybe(0.5)) loose('trash_pile');
      if (maybe(0.3)) loose('wet_floor_sign');
      break;
    }
    case 'gym': {
      must(() => wall('fixture', 'bench', { widths: [2.0, 1.4] }));
      for (let i = 0; i < Math.min(5, Math.floor(area / 150)); i++) wall('fixture', 'bench', { widths: [2.0] });
      wall('prop', 'box_stack');
      if (maybe(0.6)) loose('cardboard_box');
      if (maybe(0.5)) loose('traffic_cone');
      if (maybe(0.5)) loose('paper_scatter');
      hang('wall_clock', 3.0);
      break;
    }
    case 'cafeteria': {
      // the serving line on a wall, long tables in rows, chairs at some
      must(() => wall('fixture', 'counter', { widths: [2.0, 1.6, 1.2] }));
      wall('fixture', 'counter', { widths: [2.0, 1.6] });
      const ts = grid('fixture', 'table', Math.max(1, Math.min(60, Math.floor(area / 14))), { size: [2.4, 0.75, 0.9], gx: 1.4, gz: 1.6, margin: 1.4 });
      if (!ts.length) must(() => middle('fixture', 'table', [[1.2, 0.75, 1.2], [0.9, 0.75, 0.9]]));
      ts.forEach((t, i) => { if (i % 2 === 0) seat(t, 2); });
      if (maybe(0.7)) loose('trash_pile');
      if (maybe(0.5)) loose('trash_bag');
      hang('wall_clock', 2.4);
      break;
    }
    case 'library': {
      must(() => wall('prop', 'bookshelf'));
      for (let i = 0; i < Math.min(16, Math.floor(area / 8)); i++) wall('prop', 'bookshelf');
      const desk = wall('fixture', 'desk', { widths: [2.4, 1.8] });
      if (desk) deskChair(desk);
      // a big library: reading tables in one half, shelf rows (the stacks) in the other
      const big = area >= 60;
      const [ix1, iz1, ix2, iz2] = inner, longX = ix2 - ix1 >= iz2 - iz1;
      const mx = (ix1 + ix2) / 2, mz = (iz1 + iz2) / 2;
      const halves = longX ? [[ix1, iz1, mx, iz2], [mx, iz1, ix2, iz2]] : [[ix1, iz1, ix2, mz], [ix1, mz, ix2, iz2]];
      const ts = grid('fixture', 'table', Math.min(12, Math.floor(area / 25)), { size: [1.8, 0.75, 0.9], gx: 1.6, gz: 1.6, margin: 1.6, box: big ? halves[0] : undefined });
      for (const t of ts) seat(t, 2);
      if (big) grid('prop', 'bookshelf', Math.min(120, Math.floor(area / 10)), { dir: '+z', gx: 0.05, gz: 1.4, margin: 1.2, box: halves[1], rows: 8 });
      if (maybe(0.6)) loose('paper_scatter');
      break;
    }
    case 'lobby': {
      must(() => wall('fixture', 'bench', { widths: [2.0, 1.4] }));
      if (area > 20) wall('fixture', 'bench', { widths: [2.0, 1.4] });
      wall('prop', 'potted_plant_dead');
      if (maybe(0.5)) loose('trash_pile');
      if (maybe(0.4)) loose('wet_floor_sign');
      hang('fire_extinguisher', 1.1);
      break;
    }
    case 'meeting': {
      const t = must(() => middle('fixture', 'table', [[2.4, 0.75, 1.2], [1.8, 0.75, 0.9], [1.2, 0.75, 1.2]]));
      if (t) seat(t, 4);
      wall('fixture', 'cabinet', { widths: [1.0, 0.8] });
      if (maybe(0.5)) loose('paper_scatter');
      hang('wall_clock', 2.0);
      break;
    }
    case 'locker_room': {
      must(() => wall('prop', 'locker_row'));
      for (let i = 0; i < Math.min(6, Math.floor(area / 8)); i++) wall('prop', 'locker_row');
      must(() => middle('fixture', 'bench', [sizeOf('fixtures', 'bench'), [0.592, 0.88, 1.4]]));
      if (maybe(0.6)) loose('clothes_pile');
      if (maybe(0.5)) loose('shoes');
      break;
    }
    case 'assembly': {
      // rows of benches that face the far end (the stage)
      const dir = facing();
      const rows = grid('fixture', 'bench', Math.max(1, Math.min(120, Math.floor(area / 6))), { dir, gx: 0.3, gz: 0.3, margin: 1.4 });
      if (!rows.length) must(() => wall('fixture', 'bench', { widths: [2.0, 1.4] }));
      if (maybe(0.6)) loose('paper_scatter');
      if (maybe(0.4)) loose('trash_pile');
      break;
    }
    case 'workshop': {
      must(() => wall('fixture', 'counter', { widths: [2.0, 1.6, 1.2] }));
      wall('fixture', 'counter', { widths: [2.0, 1.6] });
      wall('fixture', 'rack', { widths: [2.2, 1.6] });
      wall('fixture', 'cabinet', { widths: [1.0, 0.8] });
      wall('prop', 'box_stack');
      if (maybe(0.6)) loose('cardboard_box');
      if (maybe(0.5)) loose('traffic_cone');
      break;
    }
    case 'music': {
      const dir = facing();
      grid('prop', 'dining_chair', Math.min(20, Math.floor(area / 3)), { dir, gx: 0.5, gz: 0.8, margin: 1.2 });
      wall('fixture', 'cabinet', { widths: [1.0, 0.8] });
      wall('prop', 'bookshelf');
      if (maybe(0.6)) loose('paper_scatter');
      break;
    }
    default:
      break;
  }
}

// ---- layout ----------------------------------------------------------------------------------
export function dressDna(dna) {
  const parts = [];
  const add = (p) => {
    const q = { ...p, x: r3(p.x), y: r3(p.y || 0), z: r3(p.z), rot: r3(p.rot || 0), w: r3(p.w), h: r3(p.h), d: r3(p.d) };
    delete q.side;
    if (q.base !== undefined) q.base = r3(q.base);
    if (q.model === undefined) q.model = null;
    parts.push(q);
  };
  const R = roomsOf(dna);
  slabs(dna, R, add);
  walls(dna, R, add);
  furnish(dna, R, add, mulberry32(hashString(`dress:b:${dna.id}`)), parts);

  const fp = dna.exterior.footprint;
  const all = blocksOf(dna).flatMap((b) => b.footprint);
  const xs = all.map((p) => p[0]), zs = all.map((p) => p[1]);
  const bbox = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)].map(r3);
  const top = Math.max(...R.map((r) => r.y + r.h)) + SHELL.slab;
  const front = dna.plan.floors[0].doors.find((o) => o.a === 'out' && o.kind === 'front');
  const doorOf = (r) => {
    for (const f of dna.plan.floors) for (const o of f.doors) if (o.a === r.id || o.b === r.id) return { x: o.x, z: o.z };
    return { x: (r.rect[0] + r.rect[2]) / 2, z: (r.rect[1] + r.rect[3]) / 2 };
  };
  const out = {
    key: `b:${dna.id}`, door: dna.id, cat: 'house', source: 'dna',
    size: { w: r3(bbox[2] - bbox[0]), d: r3(bbox[3] - bbox[1]), h: r3(top) },
    bbox, footprint: fp,
    floors: dna.plan.floors.map((f) => ({ level: f.level, y: f.y, h: f.h })),
    start: { x: front.x, z: r3(front.z - 0.85) }, exit: { x: front.x, z: r3(Math.min(0, front.z + 0.15)) }, // the outer face of the front wall
    rooms: R.map((r) => ({
      label: r.name, id: r.id, kind: r.kind, floor: r.level, y: r.y, h: r.h,
      area: { x1: r.rect[0], x2: r.rect[2], z1: r.rect[1], z2: r.rect[3] }, door: doorOf(r),
    })),
    stairs: dna.plan.stairs || [],
    parts,
  };
  if (!isPlace(dna)) return out;
  // a place: its use, where it stands, its blocks, and a way in at every outside door (start: 0.85 m
  // inside the door; exit: the outer face of the wall). entries[0] is the front door.
  const entries = dna.plan.floors[0].doors.filter((o) => o.a === 'out').map((o) => {
    const r = R.find((q) => q.id === o.b);
    const s = o.wall === 'z' ? Math.sign((r.rect[1] + r.rect[3]) / 2 - o.z) : Math.sign((r.rect[0] + r.rect[2]) / 2 - o.x);
    const at = (d) => (o.wall === 'z' ? { x: o.x, z: r3(o.z + s * d) } : { x: r3(o.x + s * d), z: o.z });
    return { kind: o.kind, block: o.block || 0, ext: o.ext, room: r.name, start: at(0.85), exit: at(-0.15), face: o.wall === 'z' ? (s > 0 ? '+z' : '-z') : (s > 0 ? '+x' : '-x') };
  }).sort((a, b) => (b.kind === 'front') - (a.kind === 'front'));
  return {
    ...out, cat: dna.use, source: 'place-dna', place: dna.place,
    footprints: blocksOf(dna).map((b) => b.footprint),
    start: entries[0].start, exit: entries[0].exit, entries,
  };
}
