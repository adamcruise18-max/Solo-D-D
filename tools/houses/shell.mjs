// House shells (outside of a house) from the `exterior` block of a DNA file. Spec: tools/houses/README.md
// node tools/houses/shell.mjs DNA_DIR OUT_DIR
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ShapeUtils, Vector2 } from 'three';
import { writeGlb } from '../blender/glb.mjs';

const COLORS = {
  foundation: [0.42, 0.41, 0.39, 1], walls: [0.78, 0.76, 0.7, 1], roof: [0.2, 0.2, 0.22, 1], trim: [0.92, 0.92, 0.9, 1],
  glass: [0.08, 0.12, 0.18, 1], door: [0.35, 0.2, 0.12, 1], garage_door: [0.85, 0.85, 0.83, 1], porch: [0.5, 0.42, 0.33, 1],
  chimney: [0.45, 0.25, 0.2, 1], sign: [0.86, 0.84, 0.78, 1], awning: [0.3, 0.36, 0.32, 1],
};
const T = 0.2; // wall thickness
const DEF = { floor_h: 2.7, foundation_h: 0.45, stories: 1 };

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Mesh buckets by part name. face(name, points, want) adds a flat convex face that looks toward `want`. */
export class Shell {
  constructor() { this.parts = new Map(); }
  face(name, pts, want) {
    if (!this.parts.has(name)) this.parts.set(name, { pos: [], idx: [] });
    const m = this.parts.get(name);
    const nrm = cross(sub(pts[1], pts[0]), sub(pts[2], pts[0]));
    const P = dot(nrm, want) < 0 ? [...pts].reverse() : pts;
    const o = m.pos.length / 3;
    for (const p of P) m.pos.push(p[0], p[1], p[2]);
    for (let k = 1; k < P.length - 1; k++) m.idx.push(o, o + k, o + k + 1);
  }
  box(name, x0, x1, y0, y1, z0, z1) {
    const c = (x, y, z) => [x, y, z];
    this.face(name, [c(x0, y1, z0), c(x1, y1, z0), c(x1, y1, z1), c(x0, y1, z1)], [0, 1, 0]);
    this.face(name, [c(x0, y0, z0), c(x1, y0, z0), c(x1, y0, z1), c(x0, y0, z1)], [0, -1, 0]);
    this.face(name, [c(x0, y0, z1), c(x1, y0, z1), c(x1, y1, z1), c(x0, y1, z1)], [0, 0, 1]);
    this.face(name, [c(x0, y0, z0), c(x1, y0, z0), c(x1, y1, z0), c(x0, y1, z0)], [0, 0, -1]);
    this.face(name, [c(x1, y0, z0), c(x1, y0, z1), c(x1, y1, z1), c(x1, y1, z0)], [1, 0, 0]);
    this.face(name, [c(x0, y0, z0), c(x0, y0, z1), c(x0, y1, z1), c(x0, y1, z0)], [-1, 0, 0]);
  }
  // A box in a turned frame: origin o (x, z), axes a (along) and n (out), ranges s, y, t (along n).
  obox(name, o, a, n, s0, s1, y0, y1, t0, t1) {
    const P = (s, y, t) => [o[0] + a[0] * s + n[0] * t, y, o[1] + a[1] * s + n[1] * t];
    const A = [a[0], 0, a[1]], N = [n[0], 0, n[1]];
    this.face(name, [P(s0, y1, t0), P(s1, y1, t0), P(s1, y1, t1), P(s0, y1, t1)], [0, 1, 0]);
    this.face(name, [P(s0, y0, t0), P(s1, y0, t0), P(s1, y0, t1), P(s0, y0, t1)], [0, -1, 0]);
    this.face(name, [P(s0, y0, t1), P(s1, y0, t1), P(s1, y1, t1), P(s0, y1, t1)], N);
    this.face(name, [P(s0, y0, t0), P(s1, y0, t0), P(s1, y1, t0), P(s0, y1, t0)], N.map((v) => -v));
    this.face(name, [P(s1, y0, t0), P(s1, y0, t1), P(s1, y1, t1), P(s1, y1, t0)], A);
    this.face(name, [P(s0, y0, t0), P(s0, y0, t1), P(s0, y1, t1), P(s0, y1, t0)], A.map((v) => -v));
  }
  meshes() {
    return [...this.parts].filter(([, m]) => m.idx.length).map(([name, m]) => ({ name, color: COLORS[name] ?? [0.6, 0.6, 0.6, 1], positions: new Float32Array(m.pos), indices: new Uint32Array(m.idx) }));
  }
}

export function inside(fp, x, z) {
  let c = false;
  for (let i = 0, j = fp.length - 1; i < fp.length; j = i++) {
    const [xi, zi] = fp[i], [xj, zj] = fp[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
}

/** Edge i of the footprint: start A, unit direction a, outward unit normal n, length L. */
export function edge(fp, i) {
  const A = fp[i], B = fp[(i + 1) % fp.length];
  const L = Math.hypot(B[0] - A[0], B[1] - A[1]);
  const a = [(B[0] - A[0]) / L, (B[1] - A[1]) / L];
  let n = [a[1], -a[0]];
  const mx = (A[0] + B[0]) / 2, mz = (A[1] + B[1]) / 2;
  if (inside(fp, mx + n[0] * 0.05, mz + n[1] * 0.05)) n = [-n[0], -n[1]];
  return { A, a, n, L };
}

// Rectangles of a wall panel [s0, s1] x [y0, y1] with rectangular holes cut out.
export function panelRects(s0, s1, y0, y1, holes) {
  const xs = [...new Set([s0, s1, ...holes.flatMap((h) => [h.s0, h.s1])].map((v) => Math.min(s1, Math.max(s0, v))))].sort((p, q) => p - q);
  const out = [];
  for (let k = 0; k < xs.length - 1; k++) {
    const a = xs[k], b = xs[k + 1];
    if (b - a < 1e-6) continue;
    const cut = holes.filter((h) => h.s0 <= a + 1e-6 && h.s1 >= b - 1e-6).map((h) => [Math.max(y0, h.y0), Math.min(y1, h.y1)]).filter(([p, q]) => q > p).sort((p, q) => p[0] - q[0]);
    let y = y0;
    for (const [p, q] of cut) { if (p > y + 1e-6) out.push([a, b, y, p]); y = Math.max(y, q); }
    if (y1 > y + 1e-6) out.push([a, b, y, y1]);
  }
  return out;
}

// ---------- roofs ----------
/** Roof part box: centre, ridge axis a, across axis b, half length hl, half width hw (no overhang). */
export function roofBox(fp, ridgeDeg) {
  const r = (ridgeDeg * Math.PI) / 180, a = [Math.cos(r), Math.sin(r)], b = [-a[1], a[0]];
  const us = fp.map(([x, z]) => x * a[0] + z * a[1]), vs = fp.map(([x, z]) => x * b[0] + z * b[1]);
  const u0 = Math.min(...us), u1 = Math.max(...us), v0 = Math.min(...vs), v1 = Math.max(...vs);
  const cu = (u0 + u1) / 2, cv = (v0 + v1) / 2;
  return { c: [a[0] * cu + b[0] * cv, a[1] * cu + b[1] * cv], a, b, hl: (u1 - u0) / 2, hw: (v1 - v0) / 2 };
}

const GAMBREL_LOW = Math.tan((60 * Math.PI) / 180), MANSARD_LOW = Math.tan((70 * Math.PI) / 180);

/** Height of a roof part above its eave line e at local (u, v), or null outside. */
function partHeight(p, u, v) {
  const { hl, hw, t, type, o } = p;
  if (Math.abs(u) > hl + o + 1e-6 || Math.abs(v) > hw + o + 1e-6) return null;
  const av = Math.abs(v), au = Math.abs(u);
  switch (type) {
    case 'flat': return 0.3;
    case 'shed': return (v + hw) * t;
    case 'hip': return Math.min(hw - av, hl - au) * t;
    case 'gambrel': { const k = hw / 2; return hw - av <= k ? (hw - av) * GAMBREL_LOW : k * GAMBREL_LOW + (k - av) * t; }
    case 'mansard': { const k = hw * 0.3, d = Math.min(hw - av, hl - au); return d <= k ? d * MANSARD_LOW : k * MANSARD_LOW; }
    default: return (hw - av) * t; // gable
  }
}

/** Build one roof part into the shell. e = eave (wall top) height. */
function roofPart(sh, p, e) {
  const { c, a, b, hl, hw, t, o, type } = p;
  const W = (u, v, y) => [c[0] + a[0] * u + b[0] * v, y, c[1] + a[1] * u + b[1] * v];
  const up = [0, 1, 0];
  const HL = hl + o, HW = hw + o, ye = e - o * t;
  const A3 = [a[0], 0, a[1]], B3 = [b[0], 0, b[1]];
  const neg = (v) => v.map((q) => -q);
  if (type === 'flat') {
    const ob = 0.15;
    const P = (u, v) => [c[0] + a[0] * u + b[0] * v, c[1] + a[1] * u + b[1] * v];
    sh.obox('roof', P(0, 0), a, b, -(hl + ob), hl + ob, e, e + 0.3, -(hw + ob), hw + ob);
    return;
  }
  if (type === 'shed') {
    const yh = e + 2 * hw * t; // high side at v = +hw
    sh.face('roof', [W(-HL, -HW, ye), W(HL, -HW, ye), W(HL, HW, yh + o * t), W(-HL, HW, yh + o * t)], up);
    for (const s of [-1, 1]) sh.face('walls', [W(s * hl, -hw, e), W(s * hl, hw, e), W(s * hl, hw, yh)], s > 0 ? A3 : neg(A3));
    sh.face('walls', [W(-hl, hw, e), W(hl, hw, e), W(hl, hw, yh), W(-hl, hw, yh)], B3);
    return;
  }
  if (type === 'hip' || type === 'mansard') {
    const r = type === 'mansard' ? hw * 0.3 : Math.min(hw, hl); // inset of the top
    const tl = type === 'mansard' ? MANSARD_LOW : t;
    const yt = e + r * tl, ri = HW - (r + o), li = HL - (r + o); // top rectangle half sizes
    const top = [W(-li, -ri, yt), W(li, -ri, yt), W(li, ri, yt), W(-li, ri, yt)];
    const eave = [W(-HL, -HW, e - o * tl), W(HL, -HW, e - o * tl), W(HL, HW, e - o * tl), W(-HL, HW, e - o * tl)];
    for (let k = 0; k < 4; k++) {
      const q = [eave[k], eave[(k + 1) % 4], top[(k + 1) % 4], top[k]];
      if (Math.hypot(q[2][0] - q[3][0], q[2][2] - q[3][2]) < 1e-6) q.pop();
      sh.face('roof', q, up);
    }
    if (li > 1e-6 && ri > 1e-6) sh.face('roof', top, up);
    return;
  }
  // gable and gambrel: profile across v, the same along u; end walls at u = +-hl.
  const prof = type === 'gambrel'
    ? [[-HW, e - o * GAMBREL_LOW], [-hw / 2, e + (hw / 2) * GAMBREL_LOW], [0, e + (hw / 2) * GAMBREL_LOW + (hw / 2) * t], [hw / 2, e + (hw / 2) * GAMBREL_LOW], [HW, e - o * GAMBREL_LOW]]
    : [[-HW, ye], [0, e + hw * t], [HW, ye]];
  for (let k = 0; k < prof.length - 1; k++) {
    const [v0, y0] = prof[k], [v1, y1] = prof[k + 1];
    sh.face('roof', [W(-HL, v0, y0), W(HL, v0, y0), W(HL, v1, y1), W(-HL, v1, y1)], up);
  }
  // End walls (gable triangles or gambrel pentagons), between the walls (no overhang).
  const end = prof.map(([v, y]) => [Math.max(-hw, Math.min(hw, v)), Math.abs(v) > hw ? e : y]);
  for (const s of [-1, 1]) sh.face('walls', [[-hw, e], ...end.slice(1, -1), [hw, e]].map(([v, y]) => W(s * hl, v, y)), s > 0 ? A3 : neg(A3));
}

/** Roof parts of a house: [{c, a, b, hl, hw, t, o, type}]. */
export function roofParts(ex) {
  const roof = ex.roof ?? { type: 'gable', pitch_deg: 30, ridge_deg: 0 };
  const o = roof.overhang_m ?? 0.45;
  const base = (type) => (type === 'cross_gable' ? 'gable' : type === 'cross_hip' ? 'hip' : type);
  const list = roof.parts?.length ? roof.parts : [{ footprint: ex.footprint, type: roof.type, pitch_deg: roof.pitch_deg, ridge_deg: roof.ridge_deg }];
  const poly = (q) => q.footprint ?? (([x1, z1, x2, z2]) => [[x1, z1], [x2, z1], [x2, z2], [x1, z2]])(q.rect);
  const parts = list.map((q) => ({ ...roofBox(poly(q), q.ridge_deg ?? roof.ridge_deg ?? 0), t: Math.tan(((q.pitch_deg ?? roof.pitch_deg ?? 30) * Math.PI) / 180), o, type: base(q.type ?? roof.type ?? 'gable') }));
  // A wing's ridge runs on into the bigger roof until it meets that roof's slope (cross gable).
  for (const p of parts) {
    if (p.type === 'flat' || p.type === 'shed') continue;
    const ridge = p.hw * p.t, others = parts.filter((q) => q !== p);
    for (const sgn of [-1, 1]) {
      let ext = 0;
      for (let d = 0.1; d < 30; d += 0.1) {
        const x = p.c[0] + p.a[0] * sgn * (p.hl + d), z = p.c[1] + p.a[1] * sgn * (p.hl + d);
        const under = others.some((q) => { const dx = x - q.c[0], dz = z - q.c[1]; const y = partHeight(q, dx * q.a[0] + dz * q.a[1], dx * q.b[0] + dz * q.b[1]); return y !== null && y < ridge; });
        if (!under) break;
        ext = d;
      }
      if (ext > 0) { p.hl += ext / 2; p.c = [p.c[0] + p.a[0] * sgn * (ext / 2), p.c[1] + p.a[1] * sgn * (ext / 2)]; }
    }
  }
  return parts;
}

/** Highest roof point at local (x, z), or the eave height if no roof part is there. */
export function roofHeightAt(parts, e, x, z) {
  let h = null;
  for (const p of parts) {
    const dx = x - p.c[0], dz = z - p.c[1];
    const y = partHeight(p, dx * p.a[0] + dz * p.a[1], dx * p.b[0] + dz * p.b[1]);
    if (y !== null) h = Math.max(h ?? -Infinity, e + y);
  }
  return h ?? e;
}

// ---------- the house ----------
/** Build the shell of one house from its `exterior` block. Returns a Shell. */
export function buildShell(ex, { low = 0 } = {}) {
  const sh = new Shell();
  for (const b of [ex, ...(ex.annexes ?? [])]) buildBlock(sh, b, low);
  return sh;
}

const list = (v) => (v == null ? [] : Array.isArray(v) ? v : [v]);
const MULLION = 1.6; // storefront: mullions at most this far apart (m)

/** One block (a house, or one part of a non-house building) into the shell. */
function buildBlock(sh, ex, low) {
  const fbot = Math.min(0, low) - 0.3; // foundation reaches the lowest ground under the house
  const fp = ex.footprint;
  const fh = ex.foundation_h ?? DEF.foundation_h, flh = ex.floor_h ?? DEF.floor_h, st = ex.stories ?? DEF.stories;
  const top = fh + st * flh;
  // Flat roof on the real footprint, with a parapet (non-house buildings): roof.parapet_m set.
  const par = ex.roof?.type === 'flat' && ex.roof?.parapet_m != null ? ex.roof.parapet_m : null;
  const holes = fp.map(() => []);
  const fholes = fp.map(() => []);
  for (const w of ex.windows ?? []) {
    const y0 = fh + (w.floor ?? 0) * flh + (w.sill ?? 0.9);
    holes[w.wall].push({ s0: w.at - w.w / 2, s1: w.at + w.w / 2, y0, y1: y0 + w.h, kind: 'window', w });
  }
  // Garage doors: doors of kind "garage", else garage.door, else the garage itself ({wall, at, w, h}).
  const ground = (d) => d.kind === 'garage' || d.kind === 'rollup'; // doors from the ground up
  const gdoors = (ex.doors ?? []).filter(ground);
  if (!gdoors.length && ex.garage) gdoors.push(ex.garage.door ?? ex.garage);
  for (const d of ex.doors ?? []) if (!ground(d)) holes[d.wall].push({ s0: d.at - d.w / 2, s1: d.at + d.w / 2, y0: fh, y1: fh + (d.h ?? 2.1), kind: 'door', d });
  for (const g of gdoors) {
    if (g.wall === undefined) continue;
    const h = { s0: g.at - g.w / 2, s1: g.at + g.w / 2, y0: 0, y1: g.h ?? 2.15, kind: 'garage', g };
    holes[g.wall].push(h); fholes[g.wall].push({ ...h, y0: fbot });
  }
  for (let i = 0; i < fp.length; i++) {
    const { A, a, n, L } = edge(fp, i);
    const P = (s, y, t = 0) => [A[0] + a[0] * s + n[0] * t, y, A[1] + a[1] * s + n[1] * t];
    const N = [n[0], 0, n[1]];
    for (const [s0, s1, y0, y1] of panelRects(0, L, fbot, fh, fholes[i])) sh.face('foundation', [P(s0, y0), P(s1, y0), P(s1, y1), P(s0, y1)], N);
    for (const [s0, s1, y0, y1] of panelRects(0, L, fh, top + (par ?? 0), holes[i])) sh.face('walls', [P(s0, y0), P(s1, y0), P(s1, y1), P(s0, y1)], N);
    if (par > 0) { // parapet: inner face above the roof, and a cap
      sh.face('walls', [P(0, top, -T), P(L, top, -T), P(L, top + par, -T), P(0, top + par, -T)], N.map((v) => -v));
      sh.obox('trim', A, a, n, 0, L, top + par, top + par + 0.08, -T - 0.04, 0.04);
    }
    for (const h of holes[i]) {
      const { s0, s1, y0, y1 } = h;
      // Reveals (the sides of the hole, T deep), facing into the hole.
      const A3 = [a[0], 0, a[1]];
      sh.face('walls', [P(s0, y0), P(s0, y1), P(s0, y1, -T), P(s0, y0, -T)], A3);
      sh.face('walls', [P(s1, y0), P(s1, y1), P(s1, y1, -T), P(s1, y0, -T)], A3.map((v) => -v));
      sh.face('walls', [P(s0, y1), P(s1, y1), P(s1, y1, -T), P(s0, y1, -T)], [0, -1, 0]);
      if (y0 > 0.01) sh.face('walls', [P(s0, y0), P(s1, y0), P(s1, y0, -T), P(s0, y0, -T)], [0, 1, 0]);
      const f = 0.08; // frame width
      if (h.kind === 'window') {
        sh.face('glass', [P(s0, y0, -0.1), P(s1, y0, -0.1), P(s1, y1, -0.1), P(s0, y1, -0.1)], N);
        sh.obox('trim', A, a, n, s0 - f, s1 + f, y1, y1 + f, -0.02, 0.04);
        const style = h.w.style ?? 'double_hung';
        if (style === 'storefront') { // no sill ledge; mullions and a level bar
          sh.obox('trim', A, a, n, s0 - f, s1 + f, y0 - f, y0, -0.02, 0.04);
          const k = Math.ceil((s1 - s0) / MULLION - 1e-9);
          for (let q = 1; q < k; q++) { const m = s0 + ((s1 - s0) * q) / k; sh.obox('trim', A, a, n, m - 0.03, m + 0.03, y0, y1, -0.1, -0.02); }
          if (y1 - y0 > 2.8) sh.obox('trim', A, a, n, s0, s1, y0 + 2.2 - 0.03, y0 + 2.2 + 0.03, -0.1, -0.02);
        } else sh.obox('trim', A, a, n, s0 - f, s1 + f, y0 - f, y0, -0.02, 0.06); // sill
        sh.obox('trim', A, a, n, s0 - f, s0, y0, y1, -0.02, 0.04);
        sh.obox('trim', A, a, n, s1, s1 + f, y0, y1, -0.02, 0.04);
        if (['double_hung', 'single_hung', 'slider', 'casement'].includes(style) && s1 - s0 > 0.5) {
          const mid = style.endsWith('_hung') ? [(y0 + y1) / 2, 0] : [0, (s0 + s1) / 2];
          if (mid[0]) sh.obox('trim', A, a, n, s0, s1, mid[0] - 0.025, mid[0] + 0.025, -0.1, -0.05);
          else sh.obox('trim', A, a, n, mid[1] - 0.025, mid[1] + 0.025, y0, y1, -0.1, -0.05);
        }
      } else if (h.kind === 'door') {
        const kind = h.d.kind;
        sh.face(kind === 'glass' ? 'glass' : 'door', [P(s0, y0, -0.06), P(s1, y0, -0.06), P(s1, y1, -0.06), P(s0, y1, -0.06)], N);
        if (kind === 'glass') { // glass leaf in a frame, with a push bar
          sh.obox('trim', A, a, n, s0, s1, y0, y0 + 0.25, -0.08, -0.02);
          sh.obox('trim', A, a, n, s0, s1, y0 + 0.98, y0 + 1.04, -0.08, -0.02);
        }
        if (kind === 'double') { const m = (s0 + s1) / 2; sh.obox('trim', A, a, n, m - 0.025, m + 0.025, y0, y1, -0.08, -0.02); }
        sh.obox('trim', A, a, n, s0 - f, s1 + f, y1, y1 + f, -0.02, 0.04);
        sh.obox('trim', A, a, n, s0 - f, s0, y0, y1, -0.02, 0.04);
        sh.obox('trim', A, a, n, s1, s1 + f, y0, y1, -0.02, 0.04);
      } else {
        sh.face('garage_door', [P(s0, y0, -0.1), P(s1, y0, -0.1), P(s1, y1, -0.1), P(s0, y1, -0.1)], N);
        const slats = h.g.kind === 'rollup' ? Math.max(2, Math.round((y1 - y0) / 0.3)) : 4;
        for (let k = 1; k < slats; k++) { const y = y0 + ((y1 - y0) * k) / slats; sh.obox('trim', A, a, n, s0, s1, y - 0.015, y + 0.015, -0.1, -0.08); }
        sh.obox('trim', A, a, n, s0 - f, s1 + f, y1, y1 + f, -0.02, 0.04);
      }
    }
  }
  // Roof.
  const parts = roofParts(ex);
  if (par != null) flatRoof(sh, fp, top);
  else for (const p of parts) roofPart(sh, p, top);
  // Sign bands and awnings (non-house buildings).
  for (const g of list(ex.sign)) {
    const { A, a, n } = edge(fp, g.wall);
    sh.obox('sign', A, a, n, g.from, g.to, g.y, g.y + g.h, 0, 0.12);
  }
  for (const w of list(ex.awning)) {
    const { A, a, n } = edge(fp, w.wall), D = w.depth ?? 1.2, y = w.y, yl = y - 0.4, yd = yl - 0.25;
    const P = (s, yy, t) => [A[0] + a[0] * s + n[0] * t, yy, A[1] + a[1] * s + n[1] * t];
    const N = [n[0], 0, n[1]], A3 = [a[0], 0, a[1]];
    sh.face('awning', [P(w.from, y, 0), P(w.to, y, 0), P(w.to, yl, D), P(w.from, yl, D)], [0, 1, 0]);
    sh.face('awning', [P(w.from, yl, D), P(w.to, yl, D), P(w.to, yd, D), P(w.from, yd, D)], N);
    sh.face('awning', [P(w.from, y, 0), P(w.from, yl, D), P(w.from, yd, D), P(w.from, yd, 0)], A3.map((v) => -v));
    sh.face('awning', [P(w.to, y, 0), P(w.to, yl, D), P(w.to, yd, D), P(w.to, yd, 0)], A3);
  }
  // Flat-top cap where a roof part does not cover the walls is not needed: parts cover their footprints.
  // Porch.
  const porchCover = [];
  if (ex.porch) {
    const pr = ex.porch, { A, a, n } = edge(fp, pr.wall), D = pr.depth ?? 1.8;
    sh.obox('porch', A, a, n, pr.from, pr.to, fbot, fh, 0, D);
    const ph = fh + flh - 0.1;
    const proof = pr.roof === true ? 'shed' : pr.roof === false ? 'none' : pr.roof ?? 'shed';
    if (proof !== 'none') for (const s of [pr.from + 0.1, pr.to - 0.1]) sh.obox('trim', A, a, n, s - 0.08, s + 0.08, fh, ph, D - 0.25, D - 0.09);
    if (proof !== 'none') {
      const P = (s, y, t) => [A[0] + a[0] * s + n[0] * t, y, A[1] + a[1] * s + n[1] * t];
      if (proof === 'gable') {
        const mid = (pr.from + pr.to) / 2, hw = (pr.to - pr.from) / 2 + 0.2, rise = Math.min(1.2, hw * 0.6);
        sh.face('roof', [P(pr.from - 0.2, ph, 0), P(pr.from - 0.2, ph, D + 0.3), P(mid, ph + rise, D + 0.3), P(mid, ph + rise, 0)], [0, 1, 0]);
        sh.face('roof', [P(pr.to + 0.2, ph, 0), P(pr.to + 0.2, ph, D + 0.3), P(mid, ph + rise, D + 0.3), P(mid, ph + rise, 0)], [0, 1, 0]);
        sh.face('walls', [P(pr.from, ph, D), P(pr.to, ph, D), P(mid, ph + rise - 0.1, D)], [n[0], 0, n[1]]);
      } else {
        sh.face('roof', [P(pr.from - 0.2, ph + 0.35, 0), P(pr.to + 0.2, ph + 0.35, 0), P(pr.to + 0.2, ph, D + 0.3), P(pr.from - 0.2, ph, D + 0.3)], [0, 1, 0]);
      }
    }
    porchCover.push({ wall: pr.wall, from: pr.from, to: pr.to, D });
    steps(sh, A, a, n, (pr.from + pr.to) / 2, D, fh, pr.steps);
  }
  // Landing and steps at every door with no porch in front of it.
  for (const d of ex.doors ?? []) {
    if (ground(d) || porchCover.some((c) => c.wall === d.wall && d.at >= c.from && d.at <= c.to)) continue;
    const wide = ['double', 'glass', 'service'].includes(d.kind); // non-house doors: landing as wide as the door
    const { A, a, n } = edge(fp, d.wall), hw = wide ? Math.max(0.75, d.w / 2 + 0.3) : 0.75;
    sh.obox('porch', A, a, n, d.at - hw, d.at + hw, fbot, fh, 0, 1.0);
    steps(sh, A, a, n, d.at, 1.0, fh);
  }
  // Chimney.
  if (ex.chimney) {
    const c = ex.chimney, x0 = c.x - c.w / 2, x1 = c.x + c.w / 2, z0 = c.z - c.d / 2, z1 = c.z + c.d / 2;
    const rh = Math.max(...[[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => roofHeightAt(parts, top, x, z)));
    sh.box('chimney', x0, x1, fbot, rh + (c.above_roof ?? 1.0), z0, z1);
  }
  // Dormers: a small box with a window, standing on the roof slope above a wall.
  for (const dm of ex.dormers ?? []) {
    const { A, a, n } = edge(fp, dm.wall), w = dm.w ?? 1.4, inset = 0.9;
    const P = (s, y, t) => [A[0] + a[0] * s + n[0] * t, y, A[1] + a[1] * s + n[1] * t];
    const fx = A[0] - n[0] * inset + a[0] * dm.at, fz = A[1] - n[1] * inset + a[1] * dm.at;
    const yb = roofHeightAt(parts, top, fx, fz), rise = dm.type === 'shed' ? 0.15 : w * 0.35;
    // Walk in to the ridge: the dormer must fit under it, and its back end stays under the roof.
    let ridgeD = 0, hR = yb;
    for (let d = 0.1; d < 30; d += 0.1) {
      const h = roofHeightAt(parts, top, fx - n[0] * d, fz - n[1] * d);
      if (h < hR + 1e-6) break;
      hR = h; ridgeD = d;
    }
    const H = Math.min(1.4, hR - yb - rise - 0.1);
    if (H < 0.8) continue; // no room for a dormer on this roof
    const depth = Math.min(ridgeD - 0.05, ((H + rise + 0.1) / (hR - yb)) * ridgeD);
    sh.obox('walls', A, a, n, dm.at - w / 2, dm.at + w / 2, yb - 0.3, yb + H, -inset - depth, -inset);
    sh.face('glass', [P(dm.at - w / 2 + 0.2, yb + 0.25, -inset + 0.01), P(dm.at + w / 2 - 0.2, yb + 0.25, -inset + 0.01), P(dm.at + w / 2 - 0.2, yb + H - 0.2, -inset + 0.01), P(dm.at - w / 2 + 0.2, yb + H - 0.2, -inset + 0.01)], [n[0], 0, n[1]]);
    const yr = yb + H + (dm.type === 'shed' ? 0.15 : w * 0.35);
    if (dm.type === 'shed') sh.face('roof', [P(dm.at - w / 2 - 0.1, yb + H, -inset + 0.2), P(dm.at + w / 2 + 0.1, yb + H, -inset + 0.2), P(dm.at + w / 2 + 0.1, yr, -inset - depth), P(dm.at - w / 2 - 0.1, yr, -inset - depth)], [0, 1, 0]);
    else for (const sgn of [-1, 1]) sh.face('roof', [P(dm.at + sgn * (w / 2 + 0.1), yb + H, -inset + 0.2), P(dm.at, yr, -inset + 0.2), P(dm.at, yr, -inset - depth), P(dm.at + sgn * (w / 2 + 0.1), yb + H, -inset - depth)], [0, 1, 0]);
  }
}

/** Flat roof slab on the real footprint (any shape; three.js earcut), top 5 cm over the wall top. */
function flatRoof(sh, fp, top) {
  const pts = fp.map(([x, z]) => new Vector2(x, z));
  for (const [i, j, k] of ShapeUtils.triangulateShape(pts, [])) {
    sh.face('roof', [i, j, k].map((q) => [fp[q][0], top + 0.05, fp[q][1]]), [0, 1, 0]);
  }
}

function steps(sh, A, a, n, at, from, fh, count) {
  const k = count ?? Math.max(1, Math.round(fh / 0.18));
  const rise = fh / (k + 0), run = 0.3;
  for (let q = 1; q < k; q++) sh.obox('porch', A, a, n, at - 0.6, at + 0.6, Math.min(-0.3, fh - q * rise - 0.3), fh - q * rise, from + (q - 1) * run, from + q * run);
}

/** Plan frame -> world (x east, z south), from the DNA `place` block (design/house-dna-schema.md). */
export function planToWorld(place, x, z) {
  const y = (place.yaw_deg * Math.PI) / 180, c = Math.cos(y), s = Math.sin(y);
  return [place.x + x * c - z * s, place.z + x * s + z * c];
}

/** One house file -> glb buffer and its manifest entry. opts.low: lowest ground under the house, relative to the door. */
export function houseGlb(dna, opts = {}) {
  const sh = buildShell(dna.exterior, opts);
  return { glb: writeGlb({ name: `house_${dna.id ?? ''}`, meshes: sh.meshes() }), parts: [...sh.parts.keys()] };
}

/** Ground under a house from a height function hf(x, z) in game metres: door ground and lowest corner. */
export function houseGround(dna, hf) {
  const at = (x, z) => { const [wx, wz] = planToWorld(dna.place, x, z); return hf(wx, wz); };
  const door = at(0, 0.9); // just outside the front wall
  const corners = [dna.exterior, ...(dna.exterior.annexes ?? [])].flatMap((b) => b.footprint);
  const low = Math.min(...corners.map(([x, z]) => at(x, z))) - door;
  return { ground_y: door, low };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [dir, out, ...more] = process.argv.slice(2);
  fs.mkdirSync(out, { recursive: true });
  // --cell CX_CZ: only the doors of game/interiors/cells/<CX_CZ>.json (a ring 2 batch); --ids a,b: only these.
  const opt = (k) => (more.includes(k) ? more[more.indexOf(k) + 1] : null);
  const cellFile = opt('--cell') && path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'game', 'interiors', 'cells', `${opt('--cell')}.json`);
  const only = opt('--ids') ? new Set(opt('--ids').split(','))
    : cellFile ? new Set(JSON.parse(fs.readFileSync(cellFile, 'utf8')).doors.map((d) => d.id)) : null;
  // Ground: 1 m lidar of the 6 km area (as game/world), else the 10 m DEM, minus the home ground.
  const { loadHeight } = await import('../whitebox/terrain.mjs');
  const { ZERO_M } = await import('../whitebox/whitebox.mjs');
  const T = '/mnt/project-files/topo/';
  const lidar = loadHeight(T + 'aloha-6km-1m-16bit.png', T + 'aloha-6km-1m.json', ZERO_M);
  const dem = lidar ? null : loadHeight(T + 'portland-15mi-10m-16bit.png', T + 'portland-15mi-10m.json', ZERO_M);
  const raw = lidar ?? dem;
  // A 3 x 3 m mean takes out single bumps (game/world smooths the lidar by 3 m).
  const hf = raw && ((x, z) => { let s = 0; for (const dx of [-1, 0, 1]) for (const dz of [-1, 0, 1]) s += raw(x + dx, z + dz); return s / 9; });
  const manifest = { made: 'tools/houses/shell.mjs', spec: 'tools/houses/README.md', frame: 'plan frame: front door at 0,0, house toward -z; world = place + turn(yaw_deg) (design/house-dna-schema.md); y = ground_y + local y', ground: lidar ? 'USGS 1 m lidar, 3 m mean, minus zero_m' : dem ? 'USGS 10 m DEM minus zero_m' : 'none', houses: [] };
  for (const f of fs.readdirSync(dir).filter((q) => q.endsWith('.json') && (!only || only.has(q.replace(/\.json$/, ''))))) {
    const dna = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
    if (!dna.exterior) continue;
    const id = dna.id ?? f.replace(/\.json$/, '');
    const g = hf && dna.place ? houseGround(dna, hf) : { ground_y: dna.place?.ground_y ?? 0, low: 0 };
    const { glb, parts } = houseGlb(dna, { low: g.low });
    fs.writeFileSync(path.join(out, `${id}.glb`), glb);
    manifest.houses.push({ id, file: `${id}.glb`, use: dna.exterior.use ?? 'house', place: dna.place ? { ...dna.place, ground_y: dna.place.ground_y ?? +g.ground_y.toFixed(3) } : null, low: +g.low.toFixed(3), parts });
  }
  fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify(manifest, null, 1));
  console.log(`House shells: ${manifest.houses.length} written to ${out}`);
}
