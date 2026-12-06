// Small glTF 2.0 binary (.glb) writer for the Blender export. No dependencies.
// writeGlb({ meshes: [{ name, positions, normals?, colors? (RGBA), uvs?, indices?, color? [r,g,b,a],
//   translation? [x,y,z] }] }) -> Buffer. One node + mesh + material per entry; null/empty skipped.
// objectToMeshes(object3d) bakes a three.js object tree into such entries (world transforms applied).

const ALIGN = (n) => (n + 3) & ~3;

export function writeGlb({ meshes = [], name = 'scene' } = {}) {
  const texCache = new Map(); // same PNG -> one image
  const json = { asset: { version: '2.0', generator: 'Last Light: Portland export' }, scene: 0, scenes: [{ name, nodes: [] }], nodes: [], meshes: [], materials: [], accessors: [], bufferViews: [], buffers: [] };
  const chunks = [];
  let offset = 0;
  const view = (typed, target) => {
    const bytes = Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength);
    chunks.push(bytes);
    const pad = ALIGN(bytes.length) - bytes.length;
    if (pad) chunks.push(Buffer.alloc(pad));
    json.bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: bytes.length, ...(target ? { target } : {}) });
    offset += bytes.length + pad;
    return json.bufferViews.length - 1;
  };
  const accessor = (typed, type, size, target, withBounds) => {
    const a = { bufferView: view(typed, target), componentType: typed instanceof Uint32Array ? 5125 : 5126, count: typed.length / size, type };
    if (withBounds) {
      const min = new Array(size).fill(Infinity), max = new Array(size).fill(-Infinity);
      for (let i = 0; i < typed.length; i += size) for (let k = 0; k < size; k++) { const v = typed[i + k]; if (v < min[k]) min[k] = v; if (v > max[k]) max[k] = v; }
      a.min = min; a.max = max;
    }
    json.accessors.push(a);
    return json.accessors.length - 1;
  };
  function texture(map) {
    let t = texCache.get(map.png);
    if (t === undefined) {
      json.images ||= []; json.textures ||= []; json.samplers ||= [];
      json.images.push({ bufferView: view(new Uint8Array(map.png.buffer, map.png.byteOffset, map.png.length)), mimeType: 'image/png' });
      const wrap = map.wrap ? 10497 : 33071; // REPEAT : CLAMP_TO_EDGE
      json.samplers.push({ magFilter: 9729, minFilter: 9987, wrapS: wrap, wrapT: wrap });
      json.textures.push({ source: json.images.length - 1, sampler: json.samplers.length - 1 });
      t = json.textures.length - 1; texCache.set(map.png, t);
    }
    const ref = { index: t };
    const [sx, sy] = map.repeat || [1, 1]; const [ox, oy] = map.offset || [0, 0];
    if (sx !== 1 || sy !== 1 || ox || oy) {
      ref.extensions = { KHR_texture_transform: { offset: [ox, oy], scale: [sx, sy] } };
      json.extensionsUsed ||= []; if (!json.extensionsUsed.includes('KHR_texture_transform')) json.extensionsUsed.push('KHR_texture_transform');
    }
    return ref;
  }
  for (let m of meshes) {
    if (!m || !m.positions || m.positions.length < 9) continue;
    m = weld(m);
    const f32 = (a) => (a instanceof Float32Array ? a : new Float32Array(a));
    const attributes = { POSITION: accessor(f32(m.positions), 'VEC3', 3, 34962, true) };
    if (m.normals) attributes.NORMAL = accessor(unitNormals(m.normals), 'VEC3', 3, 34962);
    if (m.uvs) attributes.TEXCOORD_0 = accessor(f32(m.uvs), 'VEC2', 2, 34962);
    // Colours go out as RGB: an alpha channel makes Blender's importer switch the material to
    // alpha blending, and the game's vertex colours are always opaque.
    if (m.colors) attributes.COLOR_0 = accessor(rgb(m.colors, m.positions.length / 3), 'VEC3', 3, 34962);
    const prim = { attributes, mode: 4 };
    if (m.indices && m.indices.length) prim.indices = accessor(m.indices instanceof Uint32Array ? m.indices : new Uint32Array(m.indices), 'SCALAR', 1, 34963);
    const pbr = { baseColorFactor: m.color || [1, 1, 1, 1], metallicFactor: 0, roughnessFactor: m.roughness ?? 0.9 };
    if (m.map && m.map.png && m.uvs) pbr.baseColorTexture = texture(m.map);
    json.materials.push({ name: (m.name || 'part') + '_mat', doubleSided: m.doubleSided !== false, pbrMetallicRoughness: pbr });
    prim.material = json.materials.length - 1;
    json.meshes.push({ name: m.name || 'part', primitives: [prim] });
    const node = { name: m.name || 'part', mesh: json.meshes.length - 1 };
    if (m.translation) node.translation = m.translation;
    json.nodes.push(node);
    json.scenes[0].nodes.push(json.nodes.length - 1);
  }
  const bin = Buffer.concat(chunks);
  json.buffers.push({ byteLength: bin.length });
  let js = Buffer.from(JSON.stringify(json));
  js = Buffer.concat([js, Buffer.alloc(ALIGN(js.length) - js.length, 0x20)]);
  const head = Buffer.alloc(12);
  head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + js.length + 8 + bin.length, 8);
  const ch = (len, type) => { const b = Buffer.alloc(8); b.writeUInt32LE(len, 0); b.writeUInt32LE(type, 4); return b; };
  return Buffer.concat([head, ch(js.length, 0x4e4f534a), js, ch(bin.length, 0x004e4942), bin]);
}

function rgb(c, count) {
  if (c.length === count * 3) return c instanceof Float32Array ? c : new Float32Array(c);
  const o = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) { o[i * 3] = c[i * 4]; o[i * 3 + 1] = c[i * 4 + 1]; o[i * 3 + 2] = c[i * 4 + 2]; }
  return o;
}

// Merge vertices that are the same in every attribute (the game's arrays repeat each corner per
// triangle). Same triangles, smaller files.
function weld(m) {
  const n = m.positions.length / 3;
  const cs = m.colors ? m.colors.length / n : 0;
  const parts = [[m.positions, 3], [m.normals, 3], [m.colors, cs], [m.uvs, 2]].filter(([a]) => a);
  const map = new Map(); const remap = new Uint32Array(n); let next = 0; const keep = [];
  for (let i = 0; i < n; i++) {
    let key = '';
    for (const [a, s] of parts) for (let k = 0; k < s; k++) key += Math.fround(a[i * s + k]) + ',';
    let j = map.get(key);
    if (j === undefined) { j = next++; map.set(key, j); keep.push(i); }
    remap[i] = j;
  }
  if (next === n) return m;
  const pick = (a, s) => { if (!a) return a; const o = new Float32Array(next * s); keep.forEach((i, j) => { for (let k = 0; k < s; k++) o[j * s + k] = a[i * s + k]; }); return o; };
  const src = m.indices && m.indices.length ? m.indices : Uint32Array.from({ length: n }, (_, i) => i);
  return { ...m, positions: pick(m.positions, 3), normals: pick(m.normals, 3), colors: pick(m.colors, cs), uvs: pick(m.uvs, 2), indices: src.map((i) => remap[i]) };
}

// glTF needs unit normals; flat (zero-area) triangles give zero vectors: point those up.
function unitNormals(src) {
  const n = new Float32Array(src);
  for (let i = 0; i < n.length; i += 3) {
    const l = Math.hypot(n[i], n[i + 1], n[i + 2]);
    if (l < 1e-8) { n[i] = 0; n[i + 1] = 1; n[i + 2] = 0; } else if (Math.abs(l - 1) > 1e-6) { n[i] /= l; n[i + 1] /= l; n[i + 2] /= l; }
  }
  return n;
}

export function readGlb(buf) {
  const jl = buf.readUInt32LE(12);
  const json = JSON.parse(buf.subarray(20, 20 + jl).toString());
  const bl = buf.readUInt32LE(20 + jl);
  return { json, bin: buf.subarray(28 + jl, 28 + jl + bl) };
}

// three.js object tree -> mesh entries in the root's space. Materials give one base colour each;
// geometry groups with an array of materials take the first material.
export function objectToMeshes(root, prefix = '') {
  const out = [];
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert();
  let n = 0;
  root.traverse((o) => {
    if (!o.isMesh || !o.geometry?.attributes?.position) return;
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    const mat = o.matrixWorld.clone().premultiply(inv);
    g.applyMatrix4(mat);
    if (o.isInstancedMesh) {
      const parts = [];
      const im = o.instanceMatrix; const M = mat.clone();
      for (let i = 0; i < o.count; i++) { const gi = g.clone(); M.fromArray(im.array, i * 16); gi.applyMatrix4(M); parts.push(gi); }
      if (!parts.length) return;
      g = parts[0]; // keep it simple: merge by hand below
      const pos = []; const nor = [];
      for (const p of parts) { pos.push(...p.attributes.position.array); if (p.attributes.normal) nor.push(...p.attributes.normal.array); }
      out.push(entry(o, new Float32Array(pos), nor.length ? new Float32Array(nor) : null, null, null, prefix + (o.name || `part${n++}`)));
      return;
    }
    const a = g.attributes;
    out.push(entry(o, a.position.array, a.normal?.array, a.color?.array, a.uv?.array, prefix + (o.name || `part${n++}`)));
  });
  return out;
}

// three.js texture -> { png, repeat, offset, wrap } when its image can give a PNG (node canvas).
// three's flipY default and glTF's top-left UV origin cancel: three samples (u, 1-v) of the image
// as drawn, glTF samples (u, v) from the top, so v is flipped when the texture is flipY.
const pngCache = new WeakMap();
function mapOf(t) {
  const img = t?.image;
  if (!img || typeof img.toBuffer !== 'function') return null;
  let png = pngCache.get(img);
  if (!png) { png = img.toBuffer('image/png'); pngCache.set(img, png); }
  return { png, repeat: [t.repeat.x, t.repeat.y], offset: [t.offset.x, t.offset.y], wrap: t.wrapS === 1000, flipY: t.flipY !== false };
}

function entry(o, positions, normals, colors, uvs, name) {
  const m = Array.isArray(o.material) ? o.material[0] : o.material;
  const c = m?.color ? [m.color.r, m.color.g, m.color.b, m.opacity ?? 1] : [1, 1, 1, 1];
  const count = positions.length / 3;
  let col = null;
  if (colors) {
    const sz = colors.length / count;
    col = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) { col[i * 4] = colors[i * sz]; col[i * 4 + 1] = colors[i * sz + 1]; col[i * 4 + 2] = colors[i * sz + 2]; col[i * 4 + 3] = sz === 4 ? colors[i * 4 + 3] : 1; }
  }
  const idx = new Uint32Array(count);
  for (let i = 0; i < count; i++) idx[i] = i;
  const map = mapOf(m?.map);
  let uv = uvs ? new Float32Array(uvs) : null;
  if (map && uv && map.flipY) {
    // glTF v = 1 - three v, and the transform offset moves with it: 1 - (v*ry + oy) = (1-v)*ry + (1 - ry - oy)
    for (let i = 1; i < uv.length; i += 2) uv[i] = 1 - uv[i];
    map.offset = [map.offset[0], 1 - map.repeat[1] - map.offset[1]];
  }
  return { name, positions: new Float32Array(positions), normals: normals ? new Float32Array(normals) : null, colors: col, uvs: uv, indices: idx, color: c, roughness: m?.roughness, map };
}
