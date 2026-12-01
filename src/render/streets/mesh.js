// Small mesh tools for the street cell builder, with no three.js and no Babylon.js
// (milestone 3 of the Babylon.js plan). The builder makes plain arrays; each view turns
// them into its own meshes (src/render/streets/threegeo.js for three.js, the Babylon
// world uses them directly).
//
// The names and calls copy the small part of three.js that the builder used (Color,
// Matrix4, box/cone/cylinder/icosahedron shapes, merge), so the builder code reads the
// same. All shapes are non-indexed triangle lists; normals are flat (one per triangle),
// made at the end by toArrays().

// ---------- colour (linear values, from sRGB hex, as three.js does) ----------
const toLinear = (c) => (c < 0.04045 ? c * 0.0773993808 : Math.pow(c * 0.9478672986 + 0.0521327014, 2.4));
export const toSrgb = (c) => (c < 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 0.41666) - 0.055);
export class Color {
  constructor(hex = 0xffffff) {
    this.r = toLinear(((hex >> 16) & 255) / 255);
    this.g = toLinear(((hex >> 8) & 255) / 255);
    this.b = toLinear((hex & 255) / 255);
  }
  clone() { const c = new Color(); c.r = this.r; c.g = this.g; c.b = this.b; return c; }
  lerp(o, k) { this.r += (o.r - this.r) * k; this.g += (o.g - this.g) * k; this.b += (o.b - this.b) * k; return this; }
  getHex() {
    const h = (v) => Math.max(0, Math.min(255, Math.round(toSrgb(Math.max(0, v)) * 255)));
    return (h(this.r) << 16) | (h(this.g) << 8) | h(this.b);
  }
}

// ---------- 4x4 matrix (column-major, as three.js) ----------
export class Matrix4 {
  constructor() { this.e = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; }
  set(m) { this.e = m; return this; }
  makeTranslation(x, y, z) { return this.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]); }
  makeScale(x, y, z) { return this.set([x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1]); }
  makeRotationX(a) { const c = Math.cos(a), s = Math.sin(a); return this.set([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); }
  makeRotationY(a) { const c = Math.cos(a), s = Math.sin(a); return this.set([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]); }
  makeRotationZ(a) { const c = Math.cos(a), s = Math.sin(a); return this.set([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); }
  // this = this × m
  multiply(m) {
    const a = this.e, b = m.e, o = new Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    }
    this.e = o;
    return this;
  }
}

export class Float32BufferAttribute {
  constructor(array, itemSize) { this.array = array instanceof Float32Array ? array : new Float32Array(array); this.itemSize = itemSize; this.count = this.array.length / itemSize; }
}

// ---------- a triangle list ----------
export class Geo {
  constructor(positions) {
    this.attributes = {};
    this.index = null;
    if (positions) this.setAttribute('position', new Float32BufferAttribute(positions, 3));
  }
  setAttribute(name, attr) { this.attributes[name] = attr; return this; }
  deleteAttribute(name) { delete this.attributes[name]; return this; }
  toNonIndexed() { return this; }
  clone() {
    const g = new Geo();
    for (const [k, a] of Object.entries(this.attributes)) g.setAttribute(k, new Float32BufferAttribute(a.array.slice(), a.itemSize));
    return g;
  }
  applyMatrix4(m) {
    const p = this.attributes.position.array, e = m.e;
    for (let i = 0; i < p.length; i += 3) {
      const x = p[i], y = p[i + 1], z = p[i + 2];
      p[i] = e[0] * x + e[4] * y + e[8] * z + e[12];
      p[i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
      p[i + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
    }
    // A mirror (negative scale) turns triangles inside out: swap two corners.
    const det = e[0] * (e[5] * e[10] - e[9] * e[6]) - e[4] * (e[1] * e[10] - e[9] * e[2]) + e[8] * (e[1] * e[6] - e[5] * e[2]);
    if (det < 0) {
      for (const a of Object.values(this.attributes)) {
        const s = a.itemSize, arr = a.array;
        for (let t = 0; t < arr.length; t += 3 * s) for (let k = 0; k < s; k++) { const v = arr[t + s + k]; arr[t + s + k] = arr[t + 2 * s + k]; arr[t + 2 * s + k] = v; }
      }
    }
    return this;
  }
  rotateX(a) { return this.applyMatrix4(new Matrix4().makeRotationX(a)); }
  rotateY(a) { return this.applyMatrix4(new Matrix4().makeRotationY(a)); }
  rotateZ(a) { return this.applyMatrix4(new Matrix4().makeRotationZ(a)); }
  computeVertexNormals() { return this; } // flat normals come from toArrays()
}

// ---------- shapes (centred on the origin, as three.js makes them) ----------
// Triangles are counter-clockwise seen from outside.
export function BoxGeometry(w = 1, h = 1, d = 1) {
  const x = w / 2, y = h / 2, z = d / 2;
  const P = [];
  const quad = (a, b, c, dd) => P.push(...a, ...b, ...c, ...a, ...c, ...dd);
  quad([x, -y, z], [x, -y, -z], [x, y, -z], [x, y, z]); // +x
  quad([-x, -y, -z], [-x, -y, z], [-x, y, z], [-x, y, -z]); // -x
  quad([-x, y, z], [x, y, z], [x, y, -z], [-x, y, -z]); // +y
  quad([-x, -y, -z], [x, -y, -z], [x, -y, z], [-x, -y, z]); // -y
  quad([-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z]); // +z
  quad([x, -y, -z], [-x, -y, -z], [-x, y, -z], [x, y, -z]); // -z
  return new Geo(P);
}
export function CylinderGeometry(rTop = 1, rBot = 1, h = 1, seg = 8) {
  const y = h / 2, P = [];
  const pt = (r, i, yy) => { const a = (i / seg) * Math.PI * 2; return [r * Math.sin(a), yy, r * Math.cos(a)]; };
  for (let i = 0; i < seg; i++) {
    const b0 = pt(rBot, i, -y), b1 = pt(rBot, i + 1, -y), t0 = pt(rTop, i, y), t1 = pt(rTop, i + 1, y);
    if (rTop > 0) P.push(...t0, ...b0, ...t1);
    if (rBot > 0) P.push(...t1, ...b0, ...b1);
    if (rTop > 0) P.push(0, y, 0, ...t0, ...t1); // top cap
    if (rBot > 0) P.push(0, -y, 0, ...b1, ...b0); // bottom cap
  }
  return new Geo(P);
}
export function ConeGeometry(r = 1, h = 1, seg = 8) { return CylinderGeometry(0, r, h, seg); }
const T = (1 + Math.sqrt(5)) / 2;
const ICO_V = [[-1, T, 0], [1, T, 0], [-1, -T, 0], [1, -T, 0], [0, -1, T], [0, 1, T], [0, -1, -T], [0, 1, -T], [T, 0, -1], [T, 0, 1], [-T, 0, -1], [-T, 0, 1]];
const ICO_F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
  [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
export function IcosahedronGeometry(r = 1) {
  const n = Math.hypot(1, T);
  const P = [];
  for (const f of ICO_F) for (const i of f) P.push(...ICO_V[i].map((v) => (v / n) * r));
  return new Geo(P);
}

export function mergeGeometries(list) {
  const parts = list.filter((g) => g && g.attributes.position);
  if (!parts.length) return null;
  const names = Object.keys(parts[0].attributes).filter((k) => parts.every((g) => g.attributes[k]));
  const out = new Geo();
  for (const k of names) {
    const size = parts[0].attributes[k].itemSize;
    const arr = new Float32Array(parts.reduce((n, g) => n + g.attributes[k].array.length, 0));
    let o = 0;
    for (const g of parts) { arr.set(g.attributes[k].array, o); o += g.attributes[k].array.length; }
    out.setAttribute(k, new Float32BufferAttribute(arr, size));
  }
  return out;
}

// ---------- polygon to triangles (ear clipping; for footprints and areas) ----------
// pts: [[x, z], ...] (no repeated last point). Returns [[i, j, k], ...].
export function triangulate(pts) {
  const n = pts.length;
  if (n < 3) return [];
  let area = 0;
  for (let i = 0, j = n - 1; i < n; j = i++) area += pts[j][0] * pts[i][1] - pts[i][0] * pts[j][1];
  const idx = [...Array(n).keys()];
  if (area < 0) idx.reverse(); // work counter-clockwise (in x/z: positive area)
  const cross = (a, b, c) => (pts[b][0] - pts[a][0]) * (pts[c][1] - pts[a][1]) - (pts[b][1] - pts[a][1]) * (pts[c][0] - pts[a][0]);
  const inTri = (p, a, b, c) => {
    const x = pts[p][0], z = pts[p][1];
    const s = (u, v) => (pts[v][0] - pts[u][0]) * (z - pts[u][1]) - (pts[v][1] - pts[u][1]) * (x - pts[u][0]);
    return s(a, b) >= 0 && s(b, c) >= 0 && s(c, a) >= 0;
  };
  const out = [];
  let guard = 0;
  while (idx.length > 3 && guard++ < n * n) {
    let cut = false;
    for (let i = 0; i < idx.length; i++) {
      const a = idx[(i + idx.length - 1) % idx.length], b = idx[i], c = idx[(i + 1) % idx.length];
      const cr = cross(a, b, c);
      if (cr <= 1e-12) { if (Math.abs(cr) <= 1e-12) { idx.splice(i, 1); cut = true; break; } continue; } // reflex (or a straight point: drop it)
      let ear = true;
      for (const p of idx) { if (p !== a && p !== b && p !== c && inTri(p, a, b, c)) { ear = false; break; } }
      if (!ear) continue;
      out.push([a, b, c]);
      idx.splice(i, 1);
      cut = true;
      break;
    }
    if (!cut) { // a bad ring (self-crossing): close the rest with a fan
      for (let i = 1; i < idx.length - 1; i++) out.push([idx[0], idx[i], idx[i + 1]]);
      return out;
    }
  }
  if (idx.length === 3) out.push([idx[0], idx[1], idx[2]]);
  return out;
}

// ---------- the plain arrays every view uses ----------
// { positions, normals, colors (sRGB, r g b a), uvs | null, indices } — typed arrays,
// one triangle per three indices, counter-clockwise from the front (right-handed, y up).
export function toArrays(geo) {
  if (!geo || !geo.attributes.position) return null;
  const p = geo.attributes.position.array;
  const n = p.length / 3;
  if (!n) return null;
  const normals = new Float32Array(n * 3);
  for (let i = 0; i < n; i += 3) {
    const ax = p[i * 3], ay = p[i * 3 + 1], az = p[i * 3 + 2];
    const ux = p[i * 3 + 3] - ax, uy = p[i * 3 + 4] - ay, uz = p[i * 3 + 5] - az;
    const vx = p[i * 3 + 6] - ax, vy = p[i * 3 + 7] - ay, vz = p[i * 3 + 8] - az;
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    for (let k = 0; k < 3; k++) { normals[(i + k) * 3] = nx; normals[(i + k) * 3 + 1] = ny; normals[(i + k) * 3 + 2] = nz; }
  }
  let colors = null;
  const c = geo.attributes.color;
  if (c) {
    colors = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      colors[i * 4] = toSrgb(c.array[i * 3]); colors[i * 4 + 1] = toSrgb(c.array[i * 3 + 1]); colors[i * 4 + 2] = toSrgb(c.array[i * 3 + 2]); colors[i * 4 + 3] = 1;
    }
  }
  const indices = new Uint32Array(n);
  for (let i = 0; i < n; i++) indices[i] = i;
  const uv = geo.attributes.uv;
  return { positions: p instanceof Float32Array ? p : new Float32Array(p), normals, colors, uvs: uv ? uv.array : null, indices };
}
