// Interior layouts for Blender/UPBGE (design/interiors-pass-plan.md).
//   node tools/interiors/layout.mjs [--doors /mnt/project-files/blender/streets/doors.json]
// Writes game/interiors/home.json (ring 0) and game/interiors/order.json (all building doors in
// the 3 x 3 cells round home, nearest first). Rooms come from the game's own floor plans
// (src/engine/interior.js); room props use tools/interiors/sets.json and a fixed seed.
// Units: metres, plan frame (x across, z into the building is negative, door at 0,0).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildHome, buildInterior } from '../../src/engine/interior.js';
import { dressDna } from './dnadress.mjs';
import { hashString, mulberry32 } from '../../src/rng.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SETS = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/interiors/sets.json'), 'utf8'));

const r3 = (v) => Math.round(v * 1000) / 1000;
// Write to a temp file, then rename: a failed write never leaves a half file in place.
function writeAtomic(file, text) {
  fs.writeFileSync(`${file}.tmp`, text);
  fs.renameSync(`${file}.tmp`, file);
}
const sizeOf = (group, kind) => SETS.sizes[group]?.[kind] || [0.4, 0.4, 0.4];

// One plan -> a list of parts. Each part: { group, model, x, y, z, rot, w, h, d, room, ghost }.
// model is the .glb name ("fixtures/sofa") or null for shell parts. Whitebox draws w x h x d boxes.
export function dress(plan, key) {
  const parts = [];
  const add = (p) => parts.push({ ...p, x: r3(p.x), y: r3(p.y || 0), z: r3(p.z), rot: r3(p.rot || 0), w: r3(p.w), h: r3(p.h), d: r3(p.d) });
  const { w: W, d: D, h: H } = plan.size;
  const roomAt = (x, z) => plan.spots.find((s) => s.area && x >= s.area.x1 && x <= s.area.x2 && z >= s.area.z1 && z <= s.area.z2)?.label || 'hall';

  // shell
  add({ group: 'shell', model: null, kind: 'floor', x: 0, y: -0.1, z: -D / 2, w: W + 0.4, h: 0.1, d: D + 0.4 });
  add({ group: 'shell', model: null, kind: 'ceiling', x: 0, y: H, z: -D / 2, w: W + 0.4, h: 0.1, d: D + 0.4, color: SETS.finish.ceiling });
  // QA fix: the plan has room walls that lie inside the outer walls (same plane). Two faces in
  // one place flicker in UPBGE and render black in Cycles: keep only the outer one.
  const inside = (a, b) => a !== b && Math.abs(a.x - b.x) + a.w / 2 <= b.w / 2 + 0.001 && Math.abs(a.z - b.z) + a.d / 2 <= b.d / 2 + 0.001;
  const walls = plan.walls.filter((a, i) => !plan.walls.some((b, j) => inside(a, b) && (!inside(b, a) || j < i)));
  for (const b of walls) add({ group: 'shell', model: null, kind: 'wall', x: b.x, y: 0, z: b.z, w: b.w, h: H, d: b.d, color: SETS.finish.wall });
  // detail stage: a floor finish per room (tile, wood, carpet, concrete), 5 mm on the floor
  const F = SETS.finish.floor;
  for (const s of plan.spots) {
    if (!s.area || !F[s.label]) continue;
    const a = s.area;
    add({ group: 'finish', model: null, kind: 'floor', x: (a.x1 + a.x2) / 2, y: 0.001, z: (a.z1 + a.z2) / 2, w: a.x2 - a.x1, h: 0.004, d: Math.abs(a.z2 - a.z1), room: s.label, finish: s.label, color: F[s.label] });
  }
  if (plan.kind === 'rooms') {
    const hw = Math.min(...plan.spots.filter((s) => s.area).map((s) => Math.min(Math.abs(s.area.x1), Math.abs(s.area.x2)))) * 2;
    add({ group: 'finish', model: null, kind: 'floor', x: 0, y: 0.001, z: -D / 2, w: hw, h: 0.004, d: D, room: 'hall', finish: 'hall', color: F.hall });
  }

  // fixtures and home projects
  const occ = []; // [x, z, rad, y0, y1]
  const occupied = (x, z, rad, y0 = 0, y1 = 9) => occ.some((o) => Math.hypot(o[0] - x, o[1] - z) < o[2] + rad && y0 < o[4] && y1 > o[3]);
  // QA fix: some planned pieces reach a few cm into the room's front or back wall (the plan
  // slides only pieces that hit other pieces). Move the model inside; the rules' plan stays.
  const inRoom = (f) => {
    const a = f.zone != null ? plan.spots.find((p) => p.zone === f.zone)?.area : null;
    if (!a) return f.z;
    const lo = Math.min(a.z1, a.z2) + 0.1 + f.d / 2 + 0.01;
    const hi = Math.max(a.z1, a.z2) - 0.1 - f.d / 2 - 0.01;
    return lo <= hi ? Math.min(hi, Math.max(lo, f.z)) : f.z;
  };
  for (const f of plan.fixtures) {
    if (f.type === 'proj') {
      const s = sizeOf('props', `proj_${f.proj}`);
      add({ group: 'proj', model: `props/proj_${f.proj}`, kind: f.proj, x: f.x, y: f.y || 0, z: inRoom(f), w: f.w, h: f.h, d: f.d, room: roomAt(f.x, f.z), ghost: !f.built, size: s });
      continue;
    }
    const spot = f.zone != null ? plan.spots.find((p) => p.zone === f.zone) : null;
    const tx = spot ? spot.x - f.x : 0;
    const tz = spot ? spot.z - f.z : 1;
    const front = f.w >= f.d ? tz : tx;
    let fz = inRoom(f);
    let fd = f.d;
    // A piece that now meets an earlier piece on the same wall gets shorter (the model is
    // scaled to its box), so it fits the gap between that piece and the wall.
    const a = spot?.area;
    for (const q of parts) {
      if (q.group !== 'fixture' || !a || Math.abs(q.x - f.x) > 0.05 || q.room !== roomAt(f.x, f.z)) continue;
      if (Math.abs(q.z - fz) >= (q.d + fd) / 2) continue;
      const wallZ = fz < q.z ? Math.min(a.z1, a.z2) + 0.1 : Math.max(a.z1, a.z2) - 0.1;
      const qEdge = fz < q.z ? q.z - q.d / 2 : q.z + q.d / 2;
      fd = Math.abs(qEdge - wallZ) - 0.04;
      fz = (qEdge + wallZ) / 2;
    }
    add({ group: 'fixture', model: `fixtures/${f.type}`, kind: f.type, x: f.x, y: 0, z: fz, rot: front < 0 ? Math.PI : 0, w: f.w, h: f.h, d: fd, room: roomAt(f.x, f.z) });
  }

  // room props: same rules as the web game (src/ui/inside3d.js), seeded by the building key
  const rnd = mulberry32(hashString(`dress:${key}`));
  // solid = the walls and the furniture where it was put (after the QA moves above)
  const solid = parts.filter((p) => (p.group === 'shell' && p.kind === 'wall') || p.group === 'fixture' || (p.group === 'proj' && !p.ghost && p.y < 0.5))
    .map((p) => (Math.abs(Math.abs(p.rot) - Math.PI / 2) < 0.3 ? { ...p, w: p.d, d: p.w } : p));
  const taken = [];
  // QA fix: keep standing props out of each room's door gap (the gap is in the wall to the
  // hall, 1 m from the room's spot). A box stack stood in the garage door.
  const gaps = plan.spots.filter((s) => s.area).map((s) => ({ x: s.x > 0 ? s.area.x1 : s.area.x2, z: s.z }));
  // free(x, z, hx, hz): a box of half sizes hx (across) and hz (along z) fits here. Wall pieces
  // use their real box (turned to the wall), other pieces a square of their largest size.
  const boxHit = (x, z, hx, hz, b) => Math.abs(x - b.x) < b.w / 2 + hx && Math.abs(z - b.z) < b.d / 2 + hz;
  const free = (x, z, hx, hz) => !solid.some((b) => boxHit(x, z, hx, hz, b))
    && !(Math.abs(x) < 1.6 && z > -3) && !gaps.some((g) => Math.abs(g.x - x) < 0.9 + hx && Math.abs(g.z - z) < 0.7 + hz)
    && !taken.some((t) => boxHit(x, z, hx, hz, t)) && !occupied(x, z, Math.min(hx, hz))
    && x > -W / 2 + hx && x < W / 2 - hx && z < -hz && z > -D + hz;
  const place = (kind, nearWall, A, room) => {
    const [sw, sh, sd] = sizeOf('props', kind);
    const rad = Math.min(1.2, Math.max(sw, sd) / 2 + 0.1);
    // turned to the wall: depth goes across. The turn has up to JIT of play, so take the box
    // round the piece at that turn (review: a TV at 0.15 rad reached 4 cm into the wall).
    const JIT = 0.15;
    const hx = nearWall ? (sd / 2) * Math.cos(JIT) + (sw / 2) * Math.sin(JIT) + 0.03 : rad;
    const hz = nearWall ? (sw / 2) * Math.cos(JIT) + (sd / 2) * Math.sin(JIT) + 0.03 : rad;
    const flat = SETS.flat.includes(kind);
    for (let i = 0; i < 80; i++) {
      let x = A.x1 + hx + rnd() * Math.max(0, A.x2 - A.x1 - 2 * hx);
      if (nearWall) x = rnd() < 0.5 ? A.x1 + hx + 0.1 : A.x2 - hx - 0.1; // 0.1 = half a wall (the web value put every piece in the wall)
      const z = A.z1 + hz + 0.1 + rnd() * Math.max(0, A.z2 - A.z1 - 2 * hz - 0.2);
      if (flat) {
        // flat things lie on the floor under furniture: keep them off walls and the door only
        if (!(x > -W / 2 + rad && x < W / 2 - rad && z < -rad && z > -D + rad) || (Math.abs(x) < 1.6 && z > -3)) continue;
        add({ group: 'prop', model: `props/${kind}`, kind, x, y: 0, z, rot: rnd() * Math.PI, w: sw, h: sh, d: sd, room });
        return true;
      }
      if (!free(x, z, hx, hz)) continue;
      const rot = nearWall ? (x > (A.x1 + A.x2) / 2 ? -Math.PI / 2 : Math.PI / 2) + (rnd() - 0.5) * 2 * JIT : rnd() * Math.PI * 2;
      add({ group: 'prop', model: `props/${kind}`, kind, x, y: 0, z, rot, w: sw, h: sh, d: sd, room });
      taken.push({ x, z, w: 2 * hx, d: 2 * hz });
      occ.push([x, z, Math.min(hx, hz), 0, sh]);
      return true;
    }
    return false;
  };
  for (const sp of plan.spots) {
    if (!sp.area) continue;
    const A = { x1: sp.area.x1, x2: sp.area.x2, z1: Math.min(sp.area.z1, sp.area.z2), z2: Math.max(sp.area.z1, sp.area.z2) };
    for (const [kind, n, wall] of SETS.room[sp.label] || []) {
      if (plan.home && SETS.mess.includes(kind)) continue;
      for (let i = 0; i < n; i++) place(kind, !!wall, A, sp.label);
    }
    (SETS.wall[sp.label] || []).forEach((kind, i) => {
      const [sw, sh, sd] = sizeOf('props', kind);
      const back = i % 2 === 0;
      const wz = back ? A.z1 + 0.09 : A.z2 - 0.09;
      for (let k = 0; k < 10; k++) {
        const tx = A.x1 + 0.6 + rnd() * Math.max(0, A.x2 - A.x1 - 1.2);
        if (occupied(tx, wz, 0.4, 1.45, 2.85)) continue;
        occ.push([tx, wz, 0.4, 1.45, 2.85]);
        add({ group: 'prop', model: `props/${kind}`, kind, x: tx, y: 1.45, z: wz, rot: back ? 0 : Math.PI, w: sw, h: sh, d: sd, room: sp.label });
        break;
      }
    });
  }
  // things on tables and kitchen counters
  for (const f of plan.fixtures) {
    if (f.type === 'table') {
      for (const [kind, dx] of SETS.table_top) {
        if (rnd() < 0.3) continue;
        const [sw, sh, sd] = sizeOf('props', kind);
        const x = f.x + dx;
        const z = f.z + (rnd() - 0.5) * 0.4;
        const rad = Math.max(0.12, Math.max(sw, sd) / 2);
        if (occupied(x, z, rad, f.h, f.h + 0.3)) continue;
        occ.push([x, z, rad, f.h, f.h + sh]);
        add({ group: 'prop', model: `props/${kind}`, kind, x, y: f.h, z, rot: rnd() * Math.PI, w: sw, h: sh, d: sd, room: roomAt(f.x, f.z) });
      }
    }
    if (f.type === 'counter' && plan.cat === 'house') {
      const kind = SETS.counter_top;
      const [sw, sh, sd] = sizeOf('props', kind);
      add({ group: 'prop', model: `props/${kind}`, kind, x: f.x, y: f.h, z: f.z, rot: 0, w: sw, h: sh, d: sd, room: roomAt(f.x, f.z) });
    }
  }
  return {
    key, cat: plan.cat, size: { w: W, d: D, h: H },
    start: plan.start, exit: plan.exit,
    rooms: plan.spots.filter((s) => s.area).map((s) => ({ label: s.label, area: s.area, door: { x: r3(s.x), z: r3(s.z) } })),
    parts,
  };
}

// All building doors in the 3 x 3 cells, nearest first (ring 0 = home, 1 = home cell, 2 = rest).
export function order(doors, homeId) {
  const home = doors.find((d) => d.id === homeId);
  return doors
    .filter((d) => d.kind !== 'car' && ['-1', '0', '1'].includes(d.cell.split(',')[0]) && ['-1', '0', '1'].includes(d.cell.split(',')[1]))
    .map((d) => ({ id: d.id, cell: d.cell, kind: d.kind, placeId: d.placeId, name: d.name, street: d.street,
      x: r3(d.x), z: r3(d.z), nx: r3(d.nx), nz: r3(d.nz), dist: r3(Math.hypot(d.x - home.x, d.z - home.z)),
      ring: d.id === homeId ? 0 : d.cell === '0,0' ? 1 : 2, stage: d.id === homeId ? 'detail' : 'none' }))
    .sort((a, b) => a.ring - b.ring || a.dist - b.dist);
}

// Stream index per cell (design/interiors-pass-plan.md, "Ring 2"): every built door of the
// cell, nearest home first, with the size of its layout file, and the totals.
export function cellIndex(list, homeId, home, homeText, houses, texts) {
  const lays = new Map(houses.map((h) => [h.door, h]));
  const cells = {};
  const seen = new Set();
  for (const d of list) {
    const lay = d.id === homeId ? home : lays.get(d.id);
    if (!lay || seen.has(d.id)) continue;
    seen.add(d.id);
    const text = d.id === homeId ? homeText : texts.get(d.id);
    const groups = {};
    for (const p of lay.parts) groups[p.group] = (groups[p.group] ?? 0) + 1;
    const c = (cells[d.cell] ??= { cell: d.cell, doors: [], totals: { doors: 0, bytes: 0, parts: 0, groups: {}, models: {} } });
    c.doors.push({ id: d.id, cat: lay.cat ?? 'house', file: d.id === homeId ? 'home.json' : `houses/${d.id}.json`, bytes: Buffer.byteLength(text), parts: lay.parts.length, rooms: lay.rooms.length, floors: lay.floors?.length ?? 1, groups });
    const t = c.totals;
    t.doors++; t.bytes += Buffer.byteLength(text); t.parts += lay.parts.length;
    for (const [g, n] of Object.entries(groups)) t.groups[g] = (t.groups[g] ?? 0) + n;
    for (const p of lay.parts) if (p.model) t.models[p.model] = (t.models[p.model] ?? 0) + 1;
  }
  for (const c of Object.values(cells)) c.totals.models = Object.fromEntries(Object.entries(c.totals.models).sort());
  return cells;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = path.join(ROOT, 'game/interiors');
  fs.mkdirSync(out, { recursive: true });
  const spawn = JSON.parse(fs.readFileSync(path.join(ROOT, 'game/world/spawn.json'), 'utf8'));
  const home = dress(buildHome(() => false), 'home');
  home.door = spawn.door;
  writeAtomic(path.join(out, 'home.json'), JSON.stringify(home, null, 1));
  console.log(`home: ${home.parts.length} parts`);
  const i = process.argv.indexOf('--doors');
  const doorsFile = i > 0 ? process.argv[i + 1] : '/mnt/project-files/blender/streets/doors.json';
  if (fs.existsSync(doorsFile)) {
    const list = order(JSON.parse(fs.readFileSync(doorsFile, 'utf8')), spawn.door);
    // Every door with a DNA file (tools/interiors/dna.mjs; ring 1 and the ring 2 batches) is
    // built from its own plan (dnadress.mjs). A ring 1 house without one falls back to the
    // rules' six-room plan. Key 'b:<door id>' (src/ui/app.js enterHouse). Bodies are rolled by
    // the rules on the first visit, so the engine adds them at runtime.
    fs.mkdirSync(path.join(out, 'houses'), { recursive: true });
    // Make every layout first, then write: a failure part way leaves the old files as they were.
    const houses = [];
    const done = new Set();
    // Shops, the school and civic buildings: place DNA (tools/interiors/placedna.mjs) in
    // game/interiors/places/. A door that is part of another building opens into it (part_of).
    const parts = fs.existsSync(path.join(out, 'places', 'parts.json')) ? JSON.parse(fs.readFileSync(path.join(out, 'places', 'parts.json'), 'utf8')) : {};
    for (const d of list) {
      if (parts[d.id]) { d.part_of = parts[d.id]; continue; }
      const placeFile = path.join(out, 'places', `${d.id}.json`);
      if (d.ring === 0 || done.has(d.id) || !fs.existsSync(placeFile)) continue;
      const lay = dressDna(JSON.parse(fs.readFileSync(placeFile, 'utf8')));
      houses.push(lay);
      done.add(d.id);
    }
    for (const d of list) {
      if (d.ring === 0 || d.placeId || done.has(d.id)) continue;
      const dnaFile = path.join(out, 'dna', `${d.id}.json`);
      const dna = fs.existsSync(dnaFile) ? JSON.parse(fs.readFileSync(dnaFile, 'utf8')) : null;
      if (dna?.schema !== 'house-dna/1' && d.ring !== 1) continue;
      const key = `b:${d.id}`;
      const lay = dna?.schema === 'house-dna/1' ? dressDna(dna) : dress(buildInterior('house', key, 6, {}), key);
      lay.door = d.id;
      houses.push(lay);
      done.add(d.id);
      d.stage = 'detail';
    }
    // every door with an inside is at the detail stage (the school has two doors with one id).
    // A door that is part of another building has no inside of its own: it keeps stage 'none'
    // and part_of names the building it opens into (the engine sends the player there).
    for (const d of list) if (done.has(d.id)) d.stage = 'detail';
    const texts = new Map(houses.map((lay) => [lay.door, JSON.stringify(lay)]));
    for (const [id, text] of texts) writeAtomic(path.join(out, 'houses', `${id}.json`), text);
    writeAtomic(path.join(out, 'order.json'), JSON.stringify(list).replace(/\},\{/g, '},\n{'));
    // Stream index: the insides of each cell, so the engine can load a cell at a time.
    fs.mkdirSync(path.join(out, 'cells'), { recursive: true });
    const homeText = JSON.stringify(home, null, 1);
    for (const [cell, idx] of Object.entries(cellIndex(list, spawn.door, home, homeText, houses, texts))) {
      writeAtomic(path.join(out, 'cells', `${cell.replace(',', '_')}.json`), `${JSON.stringify(idx, null, 1)}\n`);
    }
    const byRing = (r) => houses.filter((h) => list.find((d) => d.id === h.door).ring === r).length;
    console.log(`houses: ${byRing(1)} ring 1, ${byRing(2)} ring 2 (${houses.filter((h) => h.source === 'dna').length} from DNA, ${houses.filter((h) => h.source === 'place-dna').length} shops, school and civic buildings)`);
    console.log(`order: ${list.length} doors in the 3 x 3 cells`);
  }
}
