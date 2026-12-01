// M4 of the Babylon.js plan (builder): the room view drawn by Babylon.js.
// The room is still made by the existing code (inside3d.js with props3d, shell3d and look3d), as a
// three.js scene graph that is never drawn by three.js. This mirror keeps a Babylon copy of it:
// it converts each new part (fromThree.js), follows moves, hides, color and light changes each
// frame, and draws with Babylon. Babylon built-ins do the effects: SSAO2 (soft contact shadows,
// in place of N8AO), FXAA (edge smoothing, in place of SMAA) and shadow maps for the lights.
// When the builders make Babylon meshes themselves (M6), the mirror goes away.
//
//   const m = mirrorRoom({ canvas, scene: threeScene, camera: threeCamera, renderer: threeRenderer, quality })
//   m.render()        // each frame, in place of renderer.render(scene, camera)
//   m.setSize(w, h)
//   m.dispose()
import { Engine } from '@babylonjs/core/Engines/engine.js';
import { Scene } from '@babylonjs/core/scene.js';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js';
import { Camera } from '@babylonjs/core/Cameras/camera.js';
import { Vector3, Quaternion, Matrix } from '@babylonjs/core/Maths/math.vector.js';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color.js';
import { Light } from '@babylonjs/core/Lights/light.js';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight.js';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight.js';
import { PointLight } from '@babylonjs/core/Lights/pointLight.js';
import { SpotLight } from '@babylonjs/core/Lights/spotLight.js';
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator.js';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent.js';
import { ImageProcessingConfiguration } from '@babylonjs/core/Materials/imageProcessingConfiguration.js';
import { DefaultRenderingPipeline } from '@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline.js';
import { SSAO2RenderingPipeline } from '@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/ssao2RenderingPipeline.js';
import '@babylonjs/core/Rendering/prePassRendererSceneComponent.js';
import '@babylonjs/core/Rendering/geometryBufferRendererSceneComponent.js';
import '@babylonjs/core/PostProcesses/RenderPipeline/postProcessRenderPipelineManagerSceneComponent.js';
import { createConverter } from './fromThree.js';

const toSrgb = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);

// Effects by 3D quality, as the three.js room (ao3d.js): Low none, Medium half-size AO, High full.
export const EFFECTS = {
  low: { ssao: null, fxaa: false, shadows: 0 },
  medium: { ssao: { ratio: 0.5, samples: 8 }, fxaa: true, shadows: 1024 },
  high: { ssao: { ratio: 1, samples: 16 }, fxaa: true, shadows: 2048 },
};

export function mirrorRoom({ canvas, scene: T, camera: tcam, renderer, quality = 'medium' }) {
  const engine = new Engine(canvas, true, { preserveDrawingBuffer: false, stencil: true, antialias: false }, false);
  const ratio = Math.min(globalThis.devicePixelRatio || 1, quality === 'low' ? 1 : quality === 'medium' ? 1.5 : 2);
  engine.setHardwareScalingLevel(1 / ratio);
  const scene = new Scene(engine);
  scene.useRightHandedSystem = true;
  scene.skipPointerMovePicking = true;
  scene.autoClear = true;
  const ip = scene.imageProcessingConfiguration;
  ip.toneMappingEnabled = true;
  ip.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;

  const cam = new FreeCamera('eye', new Vector3(0, 1.6, 0), scene);
  cam.inputs.clear();
  cam.fovMode = Camera.FOVMODE_VERTICAL_FIXED;
  cam.rotationQuaternion = new Quaternion();

  const fx = EFFECTS[quality] || EFFECTS.medium;
  let ssao = null; let post = null;
  try {
    if (fx.ssao) {
      ssao = new SSAO2RenderingPipeline('ao', scene, { ssaoRatio: fx.ssao.ratio, blurRatio: fx.ssao.ratio }, [cam], true);
      Object.assign(ssao, { radius: 0.6, totalStrength: 1.1, samples: fx.ssao.samples, maxZ: 40, minZAspect: 0.5, expensiveBlur: quality === 'high', base: 0.1 });
    }
    if (fx.fxaa) { post = new DefaultRenderingPipeline('post', true, scene, [cam]); post.fxaaEnabled = true; }
  } catch (e) { console.warn('Babylon room effects are off on this device.', e); }

  const conv = createConverter(scene);
  const nodes = new Map(); // three object -> { node, frame }
  const lights = new Map(); // three light -> { light, shadow }
  const meshesOf = new Map(); // three mesh -> Babylon mesh (for shadow casters)
  let stamp = 0;
  const tmpM = Matrix.Identity();
  const s = new Vector3(), q = new Quaternion(), p = new Vector3();

  function placeFrom(node, o) {
    if (o.matrixAutoUpdate) o.updateMatrix();
    Matrix.FromArrayToRef(o.matrix.elements, 0, tmpM);
    tmpM.decompose(s, q, p);
    node.position.copyFrom(p); node.scaling.copyFrom(s);
    if (!node.rotationQuaternion) node.rotationQuaternion = new Quaternion();
    node.rotationQuaternion.copyFrom(q);
  }

  // ---------- lights ----------
  function makeLight(o) {
    let l = null;
    const name = `${o.type}:${o.id}`;
    if (o.isHemisphereLight) {
      l = new HemisphericLight(name, new Vector3(0, 1, 0), scene);
    } else if (o.isAmbientLight) {
      l = new HemisphericLight(name, new Vector3(0, 1, 0), scene);
    } else if (o.isDirectionalLight) {
      l = new DirectionalLight(name, new Vector3(0, -1, 0), scene);
    } else if (o.isSpotLight) {
      l = new SpotLight(name, new Vector3(), new Vector3(0, -1, 0), 1, 1, scene);
      l.falloffType = Light.FALLOFF_GLTF;
    } else if (o.isPointLight) {
      l = new PointLight(name, new Vector3(), scene);
      l.falloffType = Light.FALLOFF_GLTF;
    }
    if (!l) return null;
    l.specular = new Color3(1, 1, 1);
    let shadow = null;
    if (o.castShadow && fx.shadows && (o.isSpotLight || o.isDirectionalLight)) {
      shadow = new ShadowGenerator(fx.shadows, l);
      shadow.usePercentageCloserFiltering = true;
      shadow.bias = 0.0008; shadow.normalBias = 0.02;
      shadow.filteringQuality = quality === 'high' ? ShadowGenerator.QUALITY_HIGH : ShadowGenerator.QUALITY_MEDIUM;
    }
    return { light: l, shadow };
  }
  const wp = new Vector3(), wt = new Vector3();
  function syncLight(o, L) {
    const l = L.light;
    const on = o.visible && visibleUp(o) && o.intensity > 0;
    l.setEnabled(on);
    if (!on) return;
    const c = o.color;
    l.diffuse.set(c.r, c.g, c.b);
    l.intensity = o.intensity;
    if (o.isAmbientLight) { l.groundColor = new Color3(c.r, c.g, c.b); return; }
    if (o.isHemisphereLight) { l.groundColor = new Color3(o.groundColor.r, o.groundColor.g, o.groundColor.b); return; }
    const e = o.matrixWorld.elements;
    wp.set(e[12], e[13], e[14]);
    if (o.isPointLight || o.isSpotLight) { l.position.copyFrom(wp); l.range = o.distance > 0 ? o.distance : Number.MAX_VALUE; }
    if (o.isSpotLight || o.isDirectionalLight) {
      o.target.updateMatrixWorld();
      const te = o.target.matrixWorld.elements;
      wt.set(te[12] - wp.x, te[13] - wp.y, te[14] - wp.z);
      if (wt.lengthSquared() > 1e-9) l.direction.copyFrom(wt.normalize());
      if (o.isDirectionalLight) l.position.copyFrom(wp);
    }
    if (o.isSpotLight) {
      if (o.map && !L.cookie) { L.cookie = conv.texture(o.map); if (L.cookie) l.projectionTexture = L.cookie; }
      l.angle = o.angle * 2;
      l.innerAngle = o.angle * 2 * (1 - (o.penumbra || 0));
    }
  }
  function visibleUp(o) { for (let n = o; n; n = n.parent) if (!n.visible) return false; return true; }

  // ---------- the scene graph ----------
  // Walks the three.js tree each frame: converts new parts, follows the old ones, drops the gone.
  function sync(o, parentNode) {
    let rec = nodes.get(o);
    if (o.isLight) {
      let L = lights.get(o);
      if (!L) { L = makeLight(o); lights.set(o, L || false); }
      if (L) { L.frame = stamp; syncLight(o, L); }
    } else if (o !== T && !o.isCamera) {
      if (!rec) {
        const node = convertOne(o, parentNode);
        rec = { node };
        nodes.set(o, rec);
      }
      rec.frame = stamp;
      if (rec.node) {
        placeFrom(rec.node, o);
        if (rec.node.isEnabled(false) !== o.visible) rec.node.setEnabled(o.visible);
        if (!o.visible) { keep(o); return; } // nothing under a hidden part is drawn: keep its children as they are
      }
    }
    const kids = o.isLOD ? (o.levels.length ? [o.levels[0].object] : []) : o.children;
    const here = rec?.node || parentNode;
    for (const ch of kids) sync(ch, here);
  }
  function keep(o) {
    for (const ch of o.children) {
      const r = nodes.get(ch); if (r) r.frame = stamp;
      const L = lights.get(ch); if (L) { L.frame = stamp; L.light.setEnabled(false); }
      keep(ch);
    }
  }
  function convertOne(o, parentNode) {
    // one object, without its children (they come through sync)
    const kids = o.children; o.children = [];
    const lod = o.isLOD; if (lod) o.isLOD = false;
    let node = null;
    try {
      const unsupported = o.isMesh && (Array.isArray(o.material) ? o.material : [o.material]).some((m) => m?.isShaderMaterial || m?.isPointsMaterial);
      if (!unsupported) node = conv.convert(o, parentNode);
      else conv.stats.skipped++;
    } finally { o.children = kids; if (lod) o.isLOD = true; }
    if (node && node.getClassName?.() === 'Mesh') {
      meshesOf.set(o, node);
      node.receiveShadows = true;
    }
    return node;
  }
  function prune() {
    for (const [o, rec] of nodes) if (rec.frame !== stamp) { rec.node?.dispose(true, false); nodes.delete(o); meshesOf.delete(o); }
    for (const [o, L] of lights) if (L && L.frame !== stamp) { L.shadow?.dispose(); L.light.dispose(); lights.delete(o); }
    for (const [o, L] of lights) if (L === false && !o.parent) lights.delete(o);
  }
  // materials change in play (item glow, fade, flicker): copy the values that move
  const MATS = new Map();
  function syncMaterials() {
    T.traverseVisible((o) => {
      if (!o.isMesh || !o.material) return;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) MATS.set(m.uuid, m);
    });
    for (const m of MATS.values()) {
      const bm = conv.material(m);
      if (!bm) continue;
      if (m.color) bm.albedoColor.set(m.color.r, m.color.g, m.color.b);
      if (m.emissive && bm.emissiveColor) { const k = m.emissiveIntensity ?? 1; bm.emissiveColor.set(m.emissive.r * k, m.emissive.g * k, m.emissive.b * k); }
      if (bm.alpha !== m.opacity) bm.alpha = m.opacity;
    }
    MATS.clear();
  }
  let castersDirty = true;
  function syncShadows() {
    if (!castersDirty) return;
    for (const L of lights.values()) {
      if (!L || !L.shadow) continue;
      const list = L.shadow.getShadowMap().renderList;
      list.length = 0;
      for (const [o, m] of meshesOf) if (o.castShadow && !(o.material?.transparent)) list.push(m);
    }
    castersDirty = false;
  }

  function syncScene() {
    // fog, background and exposure from the three.js scene and renderer
    const f = T.fog;
    if (f && f.isFogExp2) { scene.fogMode = Scene.FOGMODE_EXP2; scene.fogDensity = f.density; scene.fogColor.set(f.color.r, f.color.g, f.color.b); }
    else if (f) { scene.fogMode = Scene.FOGMODE_LINEAR; scene.fogStart = f.near; scene.fogEnd = f.far; scene.fogColor.set(f.color.r, f.color.g, f.color.b); }
    else scene.fogMode = Scene.FOGMODE_NONE;
    const bg = T.background;
    if (bg && bg.isColor) scene.clearColor = new Color4(toSrgb(bg.r), toSrgb(bg.g), toSrgb(bg.b), 1);
    if (renderer) ip.exposure = renderer.toneMappingExposure ?? 1;
    // camera
    tcam.updateMatrixWorld();
    Matrix.FromArrayToRef(tcam.matrixWorld.elements, 0, tmpM);
    tmpM.decompose(s, q, p);
    cam.position.copyFrom(p);
    cam.rotationQuaternion.copyFrom(q);
    cam.fov = (tcam.fov * Math.PI) / 180;
    cam.minZ = tcam.near; cam.maxZ = tcam.far;
  }

  function render() {
    stamp++;
    T.updateMatrixWorld();
    const before = nodes.size;
    sync(T, null);
    prune();
    if (nodes.size !== before) castersDirty = true;
    syncMaterials();
    syncShadows();
    syncScene();
    scene.render();
  }

  function setSize(w, h) {
    canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio);
    engine.resize();
  }

  function dispose() {
    ssao?.dispose(); post?.dispose();
    scene.dispose(); conv.dispose(); engine.dispose();
    nodes.clear(); lights.clear(); meshesOf.clear();
  }

  return {
    render, setSize, dispose, scene, engine,
    stats: () => ({ ...conv.stats, nodes: nodes.size, lights: [...lights.values()].filter(Boolean).length, active: scene.getActiveMeshes().length }),
  };
}
