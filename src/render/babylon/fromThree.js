// M4 of the Babylon.js plan (builder): turns the code-made three.js object trees (props3d items,
// props and fixtures, shell3d trim, the inside3d room parts) into Babylon nodes, so the insides
// keep their shapes and the warm soft-3D look in the Babylon scene. Goes away step by step as
// the builders make plain arrays themselves (M6 removes three.js).
//
//   const conv = createConverter(scene)
//   const node = conv.convert(threeObject, parentNode?)   // TransformNode tree
//   conv.stats  // { meshes, thin, skipped, materials, geometries }
//   conv.dispose()
//
// No three.js import here: the objects are read through their own fields (isMesh, geometry ...).
// The scene runs right-handed (scene.useRightHandedSystem), so positions and triangle order stay.
// Colors: three.js keeps material and vertex colors linear; Babylon PBR colors are linear too, so
// they go across as they are. Canvas textures are sRGB in both.
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { Geometry } from '@babylonjs/core/Meshes/geometry.js';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
import { SubMesh } from '@babylonjs/core/Meshes/subMesh.js';
import { Matrix, Vector3, Quaternion } from '@babylonjs/core/Maths/math.vector.js';
import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial.js';
import { MultiMaterial } from '@babylonjs/core/Materials/multiMaterial.js';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture.js';
import { Texture } from '@babylonjs/core/Materials/Textures/texture.js';
import { Material } from '@babylonjs/core/Materials/material.js';
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase.js';
import '@babylonjs/core/Meshes/thinInstanceMesh.js';

// three.js constants (kept here so this file does not import three)
const FRONT = 0, BACK = 1, DOUBLE = 2;
const REPEAT = 1000, MIRROR = 1002;

// The soft rim of props3d (softRim): edges that turn away from you glow a little in the
// object's own color, so shapes read clearly and look painted. Same formula as the three.js one.
export class SoftRimPlugin extends MaterialPluginBase {
  constructor(material) {
    super(material, 'LLSoftRim', 200, { LL_SOFTRIM: false });
    this._isEnabled = false;
  }
  get isEnabled() { return this._isEnabled; }
  set isEnabled(v) { if (this._isEnabled === v) return; this._isEnabled = v; this.markAllDefinesAsDirty(); this._enable(v); }
  prepareDefines(defines) { defines.LL_SOFTRIM = this._isEnabled; }
  getClassName() { return 'LLSoftRimPlugin'; }
  getCustomCode(shaderType) {
    if (shaderType !== 'fragment') return null;
    return {
      CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION: `
        #ifdef LL_SOFTRIM
        float llRim = pow(1.0 - clamp(dot(normalW, viewDirectionW), 0.0, 1.0), 2.5);
        finalEmissive += surfaceAlbedo.rgb * (0.06 + 0.32 * llRim);
        #endif`,
    };
  }
}

const isRim = (m) => typeof m.customProgramCacheKey === 'function' && m.customProgramCacheKey() === 'llSoftRim';

export function createConverter(scene, opts = {}) {
  const mats = new Map(); // three material uuid -> Babylon material
  const texs = new Map(); // three texture uuid -> Babylon texture
  const geos = new Map(); // three geometry uuid -> Babylon Geometry
  const stats = { meshes: 0, thin: 0, skipped: 0, materials: 0, geometries: 0, textures: 0 };
  let n = 0;
  const name = (o, k) => `${k}:${o.name || o.type || ''}:${n++}`;

  function texture(t) {
    if (!t) return null;
    let bt = texs.get(t.uuid);
    if (bt) return bt;
    const img = t.image;
    if (img && img.width && img.height) { // canvas, image or bitmap
      const w = img.width || 64, h = img.height || 64;
      const dt = new DynamicTexture(`tex:${t.uuid}`, { width: w, height: h }, scene, t.generateMipmaps !== false, Texture.TRILINEAR_SAMPLINGMODE);
      dt.getContext().drawImage(img, 0, 0, w, h);
      dt.update(t.flipY !== false);
      bt = dt;
    } else return null;
    bt.hasAlpha = false;
    bt.gammaSpace = t.colorSpace === 'srgb'; // as three.js: only sRGB maps are decoded
    const wrap = (v) => (v === REPEAT ? Texture.WRAP_ADDRESSMODE : v === MIRROR ? Texture.MIRROR_ADDRESSMODE : Texture.CLAMP_ADDRESSMODE);
    bt.wrapU = wrap(t.wrapS); bt.wrapV = wrap(t.wrapT);
    if (t.repeat) { bt.uScale = t.repeat.x; bt.vScale = t.repeat.y; }
    if (t.offset) { bt.uOffset = t.offset.x; bt.vOffset = t.offset.y; }
    if (t.anisotropy > 1) bt.anisotropicFilteringLevel = Math.min(8, t.anisotropy);
    texs.set(t.uuid, bt); stats.textures++;
    return bt;
  }

  function material(m) {
    if (!m) return null;
    let bm = mats.get(m.uuid);
    if (bm) return bm;
    bm = new PBRMaterial(`mat:${m.name || m.type}:${m.uuid.slice(0, 8)}`, scene);
    const c = m.color || { r: 1, g: 1, b: 1 };
    bm.albedoColor = new Color3(c.r, c.g, c.b);
    bm.albedoTexture = texture(m.map);
    if (m.type === 'MeshBasicMaterial') {
      bm.unlit = true;
    } else {
      bm.metallic = m.metalness ?? 0;
      bm.roughness = m.roughness ?? 1;
      if (m.emissive) {
        const k = m.emissiveIntensity ?? 1;
        bm.emissiveColor = new Color3(m.emissive.r * k, m.emissive.g * k, m.emissive.b * k);
        if (m.emissiveMap) bm.emissiveTexture = texture(m.emissiveMap);
      }
      if (m.normalMap) { bm.bumpTexture = texture(m.normalMap); if (bm.bumpTexture) bm.bumpTexture.gammaSpace = false; }
      // three.js scales the environment light by envMapIntensity; there is no environment map here,
      // so the lights do the work, as in the three.js rooms
      bm.environmentIntensity = 0;
    }
    if (m.vertexColors) bm.useVertexColors = true;
    bm.alpha = m.opacity ?? 1;
    if (m.transparent) {
      bm.transparencyMode = PBRMaterial.MATERIAL_ALPHABLEND;
      if (m.depthWrite !== false) bm.forceDepthWrite = true; // as three.js: see-through parts still hide what is behind
      if (bm.albedoTexture) { bm.albedoTexture.hasAlpha = true; bm.useAlphaFromAlbedoTexture = true; }
    } else if (m.alphaTest > 0) {
      bm.transparencyMode = PBRMaterial.MATERIAL_ALPHATEST;
      bm.alphaCutOff = m.alphaTest;
      if (bm.albedoTexture) { bm.albedoTexture.hasAlpha = true; bm.useAlphaFromAlbedoTexture = true; }
    } else bm.transparencyMode = PBRMaterial.MATERIAL_OPAQUE;
    // three.js front faces wind counter-clockwise
    bm.sideOrientation = Material.CounterClockWiseSideOrientation;
    bm.backFaceCulling = m.side === FRONT || m.side === undefined;
    if (m.side === DOUBLE || m.side === BACK) bm.twoSidedLighting = true;
    if (m.depthWrite === false) bm.disableDepthWrite = true;
    if (m.depthTest === false) bm.disableDepthTest = true;
    if (m.polygonOffset) bm.zOffset = m.polygonOffsetFactor || -1;
    if (m.fog === false) bm.fogEnabled = false;
    if (isRim(m) || opts.rimAll) { const p = new SoftRimPlugin(bm); p.isEnabled = true; }
    mats.set(m.uuid, bm); stats.materials++;
    return bm;
  }

  function geometry(g) {
    let bg = geos.get(g.uuid);
    if (bg) return bg;
    const a = g.attributes;
    if (!a.position) return null;
    const vd = new VertexData();
    vd.positions = a.position.array instanceof Float32Array && a.position.itemSize === 3 && !a.position.isInterleavedBufferAttribute
      ? a.position.array : Float32Array.from({ length: a.position.count * 3 }, (_, i) => a.position.getComponent(Math.floor(i / 3), i % 3));
    const count = a.position.count;
    if (a.normal) vd.normals = a.normal.array instanceof Float32Array && !a.normal.isInterleavedBufferAttribute ? a.normal.array
      : Float32Array.from({ length: count * 3 }, (_, i) => a.normal.getComponent(Math.floor(i / 3), i % 3));
    if (a.uv) vd.uvs = a.uv.array instanceof Float32Array && !a.uv.isInterleavedBufferAttribute ? a.uv.array
      : Float32Array.from({ length: count * 2 }, (_, i) => a.uv.getComponent(Math.floor(i / 2), i % 2));
    if (a.color) {
      const k = a.color.itemSize; const cs = new Float32Array(count * 4);
      for (let i = 0; i < count; i++) { cs[i * 4] = a.color.getX(i); cs[i * 4 + 1] = a.color.getY(i); cs[i * 4 + 2] = a.color.getZ(i); cs[i * 4 + 3] = k === 4 ? a.color.getW(i) : 1; }
      vd.colors = cs;
    }
    if (g.index) vd.indices = g.index.array instanceof Uint32Array || g.index.array instanceof Uint16Array ? g.index.array : Uint32Array.from(g.index.array);
    else { const ix = new Uint32Array(count); for (let i = 0; i < count; i++) ix[i] = i; vd.indices = ix; }
    if (!vd.normals) { const nn = []; VertexData.ComputeNormals(vd.positions, vd.indices, nn); vd.normals = nn; }
    bg = new Geometry(`geo:${g.uuid.slice(0, 8)}`, scene, vd, false);
    geos.set(g.uuid, bg); stats.geometries++;
    return bg;
  }

  const tmpM = Matrix.Identity();
  function place(node, o) {
    if (o.matrixAutoUpdate) o.updateMatrix();
    Matrix.FromArrayToRef(o.matrix.elements, 0, tmpM);
    const s = new Vector3(), q = new Quaternion(), p = new Vector3();
    tmpM.decompose(s, q, p);
    node.position = p; node.rotationQuaternion = q; node.scaling = s;
  }

  function mesh(o, parent) {
    const g = geometry(o.geometry);
    if (!g) { stats.skipped++; return null; }
    const bm = new Mesh(name(o, 'mesh'), scene);
    g.applyToMesh(bm);
    if (Array.isArray(o.material)) {
      const mm = new MultiMaterial(`multi:${n}`, scene);
      mm.subMaterials = o.material.map(material);
      bm.material = mm;
      bm.subMeshes = [];
      const total = o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count;
      const vcount = o.geometry.attributes.position.count;
      const groups = o.geometry.groups.length ? o.geometry.groups : [{ start: 0, count: total, materialIndex: 0 }];
      for (const gr of groups) new SubMesh(gr.materialIndex, 0, vcount, gr.start, Math.min(gr.count, total - gr.start), bm);
    } else bm.material = material(o.material);
    if (o.isInstancedMesh) {
      const arr = o.instanceMatrix.array.slice(0, o.count * 16);
      bm.thinInstanceSetBuffer('matrix', arr, 16, true);
      if (o.instanceColor) {
        const c = o.instanceColor.array; const cs = new Float32Array(o.count * 4);
        for (let i = 0; i < o.count; i++) { cs[i * 4] = c[i * 3]; cs[i * 4 + 1] = c[i * 3 + 1]; cs[i * 4 + 2] = c[i * 3 + 2]; cs[i * 4 + 3] = 1; }
        bm.thinInstanceSetBuffer('color', cs, 4, true);
      }
      stats.thin++;
    }
    bm.parent = parent;
    stats.meshes++;
    return bm;
  }

  // Convert `o` and its children; returns the Babylon node for `o`.
  function convert(o, parent = null) {
    if (o.isLine || o.isPoints || o.isSprite || o.isLight || o.isCamera) { stats.skipped++; return null; }
    let node;
    if (o.isMesh) node = mesh(o, parent);
    else { node = new TransformNode(name(o, 'node'), scene); node.parent = parent; }
    if (!node) return null;
    place(node, o);
    if (o.visible === false) node.setEnabled(false);
    if (o.userData && Object.keys(o.userData).length) node.metadata = { ...o.userData };
    node.metadata = { ...(node.metadata || {}), castShadow: !!o.castShadow, receiveShadow: !!o.receiveShadow };
    // A LOD shows only its nearest level here (the close-up look); far levels come with M5 culling.
    const kids = o.isLOD ? (o.levels.length ? [o.levels[0].object] : []) : o.children;
    for (const ch of kids) convert(ch, node);
    return node;
  }

  function dispose() {
    for (const m of mats.values()) m.dispose(false, false);
    for (const t of texs.values()) t.dispose();
    for (const g of geos.values()) g.dispose();
    mats.clear(); texs.clear(); geos.clear();
  }

  return { convert, material, geometry, texture, stats, dispose };
}
