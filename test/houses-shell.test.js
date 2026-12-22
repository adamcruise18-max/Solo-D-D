import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildShell, roofParts, roofHeightAt, edge, panelRects, houseGlb } from '../tools/houses/shell.mjs';
import { readGlb } from '../tools/blender/glb.mjs';

const dna = JSON.parse(fs.readFileSync(new URL('./fixtures/houses/sample-ranch.json', import.meta.url)));
const ex = dna.exterior;
const meshes = () => buildShell(ex).meshes();
const tris = (m) => { const out = []; for (let k = 0; k < m.indices.length; k += 3) out.push([0, 1, 2].map((q) => [...m.positions.slice(m.indices[k + q] * 3, m.indices[k + q] * 3 + 3)])); return out; };
const sub = (a, b) => a.map((v, i) => v - b[i]);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
// Ray-triangle test (Moller-Trumbore).
function hits(o, d, [a, b, c]) {
  const e1 = sub(b, a), e2 = sub(c, a), p = cross(d, e2), det = e1[0] * p[0] + e1[1] * p[1] + e1[2] * p[2];
  if (Math.abs(det) < 1e-12) return false;
  const t0 = sub(o, a), u = (t0[0] * p[0] + t0[1] * p[1] + t0[2] * p[2]) / det;
  if (u < 0 || u > 1) return false;
  const q = cross(t0, e1), v = (d[0] * q[0] + d[1] * q[1] + d[2] * q[2]) / det;
  if (v < 0 || u + v > 1) return false;
  return (e2[0] * q[0] + e2[1] * q[1] + e2[2] * q[2]) / det > 0;
}

// Distance along the ray to the triangle, or null.
function hitT(o, d, [a, b, c]) {
  const e1 = sub(b, a), e2 = sub(c, a), p = cross(d, e2), det = e1[0] * p[0] + e1[1] * p[1] + e1[2] * p[2];
  if (Math.abs(det) < 1e-12) return null;
  const t0 = sub(o, a), u = (t0[0] * p[0] + t0[1] * p[1] + t0[2] * p[2]) / det;
  if (u < 0 || u > 1) return null;
  const q = cross(t0, e1), v = (d[0] * q[0] + d[1] * q[1] + d[2] * q[2]) / det;
  if (v < 0 || u + v > 1) return null;
  const k = (e2[0] * q[0] + e2[1] * q[1] + e2[2] * q[2]) / det;
  return k > 0 ? k : null;
}

test('house shell: panel rectangles leave the holes open and cover the rest', () => {
  const r = panelRects(0, 10, 0, 3, [{ s0: 2, s1: 4, y0: 1, y1: 2 }]);
  const area = r.reduce((s, [a, b, c, d]) => s + (b - a) * (d - c), 0);
  assert.ok(Math.abs(area - (30 - 2)) < 1e-9);
});

test('house shell: every window, door and garage door is a real hole in the walls', () => {
  const walls = tris(meshes().find((m) => m.name === 'walls')).concat(tris(meshes().find((m) => m.name === 'foundation')));
  const fh = ex.foundation_h, flh = ex.floor_h;
  const open = [
    ...ex.windows.map((w) => ({ wall: w.wall, at: w.at, y: fh + w.floor * flh + w.sill + w.h / 2 })),
    ...ex.doors.map((d) => ({ wall: d.wall, at: d.at, y: fh + 1 })),
    { wall: ex.garage.wall, at: ex.garage.at, y: 1 },
  ];
  for (const h of open) {
    const { A, a, n } = edge(ex.footprint, h.wall);
    const o = [A[0] + a[0] * h.at + n[0] * 1, h.y, A[1] + a[1] * h.at + n[1] * 1];
    const d = [-n[0], 0, -n[1]];
    // From 1 m outside to 0.5 m inside: no wall in the way.
    const blocked = walls.some((t) => hits(o, d, t) && (() => { // hit point within 1.5 m
      return true; })());
    const near = walls.filter((t) => hits(o, d, t)).some((t) => {
      const c = [0, 1, 2].map((i) => (t[0][i] + t[1][i] + t[2][i]) / 3);
      return Math.hypot(c[0] - o[0], c[2] - o[2]) < 1.5 && Math.abs((c[0] - o[0]) * a[0] + (c[2] - o[2]) * a[1]) < 0.3;
    });
    assert.equal(near, false, `opening on wall ${h.wall} at ${h.at} is blocked (${blocked})`);
  }
});

test('house shell: walls face out, roofs face up', () => {
  const fp = ex.footprint;
  for (const m of meshes()) {
    if (m.name === 'roof') for (const t of tris(m)) assert.ok(cross(sub(t[1], t[0]), sub(t[2], t[0]))[1] > -1e-9, 'roof triangle faces down');
  }
  // Each outer wall panel faces away from the footprint.
  for (let i = 0; i < fp.length; i++) {
    const { A, a, n, L } = edge(fp, i);
    const wall = tris(meshes().find((m) => m.name === 'walls')).filter((t) => t.every((p) => Math.abs((p[0] - A[0]) * n[0] + (p[2] - A[1]) * n[1]) < 1e-6) && t.every((p) => { const s = (p[0] - A[0]) * a[0] + (p[2] - A[1]) * a[1]; return s > -1e-6 && s < L + 1e-6; }));
    assert.ok(wall.length > 0, `wall ${i} has panels`);
    for (const t of wall) { const nn = cross(sub(t[1], t[0]), sub(t[2], t[0])); assert.ok(nn[0] * n[0] + nn[2] * n[1] > 0, `wall ${i} faces in`); }
  }
});

test('house shell: roof covers the footprint, ridge height, chimney above the roof', () => {
  const parts = roofParts(ex);
  const top = ex.foundation_h + ex.floor_h;
  const main = parts[0], t = Math.tan((26 * Math.PI) / 180);
  assert.ok(Math.abs(roofHeightAt(parts, top, 0, -4.5) - (top + 4.5 * t)) < 1e-6, 'ridge of the main part');
  for (const [x, z] of ex.footprint) assert.ok(roofHeightAt(parts, top, x * 0.99, z * 0.99 - 0.01) >= top - 1e-6);
  const roof = meshes().find((m) => m.name === 'roof').positions;
  let minX = Infinity, maxX = -Infinity;
  for (let k = 0; k < roof.length; k += 3) { minX = Math.min(minX, roof[k]); maxX = Math.max(maxX, roof[k]); }
  assert.ok(minX <= -6 - 0.45 + 1e-6 && maxX >= 6 + 0.45 - 1e-6, 'overhang');
  const ch = meshes().find((m) => m.name === 'chimney').positions;
  let chTop = -Infinity; for (let k = 1; k < ch.length; k += 3) chTop = Math.max(chTop, ch[k]);
  assert.ok(chTop > roofHeightAt(parts, top, -4, -5) + 0.9);
  assert.ok(main.hw > 0);
});

test('house shell: every roof type builds, and the glb has the named parts', () => {
  for (const type of ['gable', 'hip', 'flat', 'shed', 'gambrel', 'mansard', 'cross_gable', 'cross_hip']) {
    const e2 = { ...ex, roof: { type, pitch_deg: 30, ridge_deg: 0 }, dormers: [] };
    const roof = buildShell(e2).meshes().find((m) => m.name === 'roof');
    assert.ok(roof && roof.indices.length >= 6, type);
  }
  const { glb, parts } = houseGlb(dna);
  const names = readGlb(glb).json.meshes.map((m) => m.name);
  for (const n of ['foundation', 'walls', 'roof', 'trim', 'glass', 'door', 'garage_door', 'porch', 'chimney']) assert.ok(names.includes(n) && parts.includes(n), n);
});

test('house shell: plan frame to world follows the DNA schema formula', async () => {
  const { planToWorld } = await import('../tools/houses/shell.mjs');
  const place = { x: 10, z: 20, yaw_deg: 90 };
  const [x0, z0] = planToWorld(place, 0, 0);
  assert.ok(Math.abs(x0 - 10) < 1e-9 && Math.abs(z0 - 20) < 1e-9);
  const [x, z] = planToWorld(place, 0, -5); // yaw 90: plan -z goes to world +x
  assert.ok(Math.abs(x - 15) < 1e-9 && Math.abs(z - 20) < 1e-9);
});

test('house shell: a real DNA file (interiors schema): rect roof parts, garage door kind, porch roof flag, ground', async () => {
  const { houseGround } = await import('../tools/houses/shell.mjs');
  const real = JSON.parse(fs.readFileSync(new URL('./fixtures/houses/07bdcbdfe078.json', import.meta.url)));
  const e = real.exterior;
  const sh = buildShell(e, { low: -0.8 });
  const m = Object.fromEntries(sh.meshes().map((q) => [q.name, q]));
  for (const n of ['walls', 'roof', 'garage_door', 'door', 'glass', 'chimney']) assert.ok(m[n], n);
  assert.equal(roofParts(e).length, e.roof.parts.length);
  // Foundation reaches the low ground.
  let minY = Infinity; for (let k = 1; k < m.foundation.positions.length; k += 3) minY = Math.min(minY, m.foundation.positions[k]);
  assert.ok(minY <= -1.1 + 1e-6);
  // The garage door hole goes down to the floor of the garage (ground level, not the house floor).
  const g = e.doors.find((d) => d.kind === 'garage');
  const { A, a, n } = edge(e.footprint, g.wall);
  const gd = m.garage_door.positions; let gy = Infinity; for (let k = 1; k < gd.length; k += 3) gy = Math.min(gy, gd[k]);
  assert.ok(Math.abs(gy) < 1e-6);
  // Ground: a slope of 1 m per 10 m along world x.
  const hf = (x) => x / 10;
  const gr = houseGround(real, hf);
  assert.ok(gr.low <= 0);
  assert.ok(A && a && n);
});

// ---- Non-house buildings (ring 2): spec tools/houses/README.md "Non-house buildings" ----
const shop = {
  use: 'shop',
  // L shape in the plan frame; edge 0 runs along z = 0 (the street front), door at x 0
  footprint: [[-6, 0], [10, 0], [10, -12], [2, -12], [2, -20], [-6, -20]],
  stories: 1, floor_h: 4.2, foundation_h: 0.15,
  roof: { type: 'flat', parapet_m: 0.9 },
  windows: [{ wall: 0, at: 11, floor: 0, w: 6, h: 3.2, sill: 0.3, style: 'storefront' }],
  doors: [
    { wall: 0, at: 6, w: 1.8, h: 2.2, kind: 'double' },
    { wall: 0, at: 2.5, w: 1.0, h: 2.2, kind: 'glass' },
    { wall: 3, at: 4, w: 0.9, h: 2.1, kind: 'service' },
    { wall: 1, at: 6, w: 3.0, h: 3.0, kind: 'rollup' },
  ],
  sign: { wall: 0, from: 1, to: 15, y: 3.7, h: 0.6 },
  awning: [{ wall: 0, from: 7.5, to: 14.5, y: 3.6, depth: 1.5 }],
};
const shopM = () => buildShell(shop).meshes();
const part = (ms, name) => ms.find((m) => m.name === name);
const down = (ms, name, x, z) => tris(part(ms, name)).some((t) => hits([x, 50, z], [0, -1, 0], t));
const ys = (m) => { const out = []; for (let k = 1; k < m.positions.length; k += 3) out.push(m.positions[k]); return out; };

test('non-house shell: a flat roof with a parapet follows the real footprint', () => {
  const ms = shopM();
  assert.ok(down(ms, 'roof', 0, -10) && down(ms, 'roof', -2, -18), 'roof inside the L');
  assert.ok(!down(ms, 'roof', 6, -16), 'no roof over the empty corner of the L');
  const top = 0.15 + 4.2;
  assert.ok(Math.abs(Math.max(...ys(part(ms, 'roof'))) - top) < 0.11, 'roof slab at the wall top');
  assert.ok(Math.abs(Math.max(...ys(part(ms, 'walls'))) - (top + 0.9)) < 1e-6, 'walls go up to the parapet top');
  assert.ok(Math.max(...ys(part(ms, 'trim'))) > top + 0.9, 'a cap on the parapet');
});

test('non-house shell: storefront and the new door kinds are real holes', () => {
  const ms = shopM();
  const walls = tris(part(ms, 'walls'));
  const holes = [
    { wall: 0, at: 11, y: 0.15 + 0.3 + 1.6 }, { wall: 0, at: 6.45, y: 1.2 }, { wall: 0, at: 2.5, y: 1.2 },
    { wall: 3, at: 4, y: 1.2 }, { wall: 1, at: 6, y: 1.5 },
  ];
  for (const h of holes) {
    const { A, a, n } = edge(shop.footprint, h.wall);
    const o = [A[0] + a[0] * h.at + n[0], h.y, A[1] + a[1] * h.at + n[1]];
    // from 1 m outside to 0.5 m inside: no wall in the way (walls further in do not count)
    assert.ok(!walls.some((t) => { const k = hitT(o, [-n[0], 0, -n[1]], t); return k !== null && k < 1.5; }), `hole at wall ${h.wall}, ${h.at} m`);
  }
  // mullions: upright trim bars inside the 6 m storefront (x 2 to 8 on the front)
  const tall = tris(part(ms, 'trim')).filter((t) => t.every(([x, , z]) => x > 2.2 && x < 7.8 && Math.abs(z) < 0.3) && Math.max(...t.map((p) => p[1])) - Math.min(...t.map((p) => p[1])) > 2.5);
  const bars = new Set(tall.map((t) => Math.round((t[0][0] + t[1][0] + t[2][0]) / 3 * 5)));
  assert.ok(bars.size >= 3, `at least 3 mullions (${bars.size})`);
  const mid = (t) => [0, 1, 2].map((i) => (t[0][i] + t[1][i] + t[2][i]) / 3);
  assert.ok(tris(part(ms, 'glass')).map(mid).some(([x, y, z]) => Math.abs(x - (2.5 - 6)) < 0.5 && y > 0.15 && y < 2.35 && Math.abs(z) < 0.3), 'glass leaf in the glass door');
  assert.ok(Math.min(...ys(part(ms, 'garage_door'))) < 0.01, 'rollup door from the ground up');
});

test('non-house shell: sign band and awning on the wall face', () => {
  const ms = shopM();
  const sp = tris(part(ms, 'sign')).flat();
  assert.ok(sp.every(([x, y, z]) => x >= -5.01 && x <= 9.01 && y >= 3.69 && y <= 4.31 && z >= -0.01 && z <= 0.13), 'sign on the front, 0.12 m out');
  const ap = tris(part(ms, 'awning')).flat();
  const far = Math.max(...ap.map((p) => p[2]));
  assert.ok(Math.abs(far - 1.5) < 0.01, 'awning reaches its depth');
  assert.ok(Math.min(...ap.map((p) => p[1])) < 3.6 - 0.4, 'awning slopes down and has a front drop');
});

test('non-house shell: a big footprint with many corners builds, and the glb names the new parts', () => {
  const n = 160, fp = [];
  for (let i = 0; i < n; i++) { const t = (2 * Math.PI * i) / n, r = i % 2 ? 60 : 64; fp.push([r * Math.cos(t), -64 + r * Math.sin(t)]); }
  const big = { use: 'school', footprint: fp.reverse(), stories: 1, floor_h: 4, foundation_h: 0.15, roof: { type: 'flat', parapet_m: 0.6 }, windows: [], doors: [] };
  const t0 = Date.now();
  const ms = buildShell(big).meshes();
  assert.ok(Date.now() - t0 < 3000, 'fast');
  assert.ok(down(ms, 'roof', 0, -64) && down(ms, 'roof', 50, -64) && !down(ms, 'roof', 70, -64));
  const { parts } = houseGlb({ id: 'shop', exterior: shop });
  for (const name of ['sign', 'awning', 'roof', 'walls', 'trim', 'glass', 'door', 'garage_door']) assert.ok(parts.includes(name), name);
});

test('non-house shell: an annex is built in the same plan frame', () => {
  const two = { ...shop, annexes: [{ footprint: [[10, 0], [30, 0], [30, -10], [10, -10]], stories: 2, floor_h: 3.5, foundation_h: 0.15, roof: { type: 'flat', parapet_m: 0.6 }, windows: [], doors: [{ wall: 1, at: 5, w: 1.8, h: 2.2, kind: 'double' }] }] };
  const ms = buildShell(two).meshes();
  assert.ok(down(ms, 'roof', 20, -5) && down(ms, 'roof', 0, -10));
  assert.ok(Math.abs(Math.max(...ys(part(ms, 'walls'))) - (0.15 + 7 + 0.6)) < 1e-6, 'the annex walls are higher');
});
