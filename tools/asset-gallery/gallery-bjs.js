// Dev gallery, Babylon.js version (M4): the same procedural assets as gallery.js, made by
// props3d.js and turned into Babylon meshes by src/render/babylon/fromThree.js, in the same
// grid, light and camera. Screenshots of both side by side show if the look is kept.
// Open gallery-bjs.html?group=item|prop|fixture&from=0&n=24&yaw=0.6
import { Engine } from '@babylonjs/core/Engines/engine.js';
import { Scene } from '@babylonjs/core/scene.js';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js';
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color.js';
import { Viewport } from '@babylonjs/core/Maths/math.viewport.js';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight.js';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight.js';
import { ImageProcessingConfiguration } from '@babylonjs/core/Materials/imageProcessingConfiguration.js';
import { makeItemModel, makeProp, makeFixture, ITEM_MODEL_IDS, PROP_KINDS, FIXTURE_TYPES, setAssetDetail } from '../../src/ui/props3d.js';
import { createConverter } from '../../src/render/babylon/fromThree.js';

const q = new URLSearchParams(location.search);
if (q.get('detail') === 'low') setAssetDetail('low');
const group = q.get('group') || 'item';
const only = q.get('ids') ? q.get('ids').split(',') : null;
const ids = only || (group === 'item' ? ITEM_MODEL_IDS : group === 'prop' ? PROP_KINDS : FIXTURE_TYPES);
const from = +(q.get('from') || 0), n = +(q.get('n') || 24);
const list = ids.slice(from, from + n);
const cols = +(q.get('cols') || 6), tile = +(q.get('tile') || 260);
const rowsN = Math.ceil(list.length / cols);
const W = cols * tile, H = rowsN * tile;
document.body.style.margin = '0';
document.body.style.background = '#2b2722';
const canvas = document.createElement('canvas');
canvas.width = W; canvas.height = H;
canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
document.body.appendChild(canvas);
const engine = new Engine(canvas, true, { preserveDrawingBuffer: true, stencil: true }, false);
engine.setHardwareScalingLevel(1);
const scene = new Scene(engine);
scene.useRightHandedSystem = true;
const lin = (hex) => Color3.FromHexString(hex).toLinearSpace();
const bg = Color3.FromHexString('#e9dfcf'); // the clear color is not tone mapped
scene.clearColor = new Color4(bg.r, bg.g, bg.b, 1);
const ip = scene.imageProcessingConfiguration;
ip.toneMappingEnabled = true;
ip.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
ip.exposure = 1;
const hemi = new HemisphericLight('hemi', new Vector3(0, 1, 0), scene);
hemi.diffuse = lin('#fff4e0'); hemi.groundColor = lin('#6a5a48'); hemi.specular = new Color3(0, 0, 0); hemi.intensity = 1.6;
const sun = new DirectionalLight('sun', new Vector3(-2, -4, -3).normalize(), scene);
sun.diffuse = lin('#ffe8c8'); sun.intensity = 2.2;

const conv = createConverter(scene);
const yaw = +(q.get('yaw') || 0.6);
const cams = [];
const SPACING = 40; // metres between models, so each camera sees only its own
list.forEach((id, i) => {
  let obj;
  if (group === 'item') obj = makeItemModel(id, 1);
  else if (group === 'prop') obj = makeProp(id, 1);
  else obj = makeFixture(id, 1.6, 0.7, id === 'fridge' || id === 'locker' || id === 'rack' || id === 'coolers' ? 1.9 : 0.95, 1);
  obj.rotation.y = yaw;
  const node = conv.convert(obj);
  const off = new Vector3((i % cols) * SPACING, 0, Math.floor(i / cols) * SPACING);
  node.position.addInPlace(off);
  node.computeWorldMatrix(true);
  node.getChildMeshes().forEach((m) => m.computeWorldMatrix(true));
  const { min, max } = node.getHierarchyBoundingVectors(true);
  const c = min.add(max).scale(0.5); const s = max.subtract(min);
  const R = Math.max(s.x, s.y, s.z) * 0.5 || 0.1;
  const dist = R / Math.sin(15 * Math.PI / 180) * 1.05;
  const cam = new FreeCamera('cam' + i, new Vector3(c.x + dist * 0.45, c.y + dist * 0.45, c.z + dist * 0.77), scene);
  cam.fov = 30 * Math.PI / 180; cam.fovMode = FreeCamera.FOVMODE_VERTICAL_FIXED;
  cam.minZ = R * 0.05; cam.maxZ = R * 40;
  cam.setTarget(c);
  const col = i % cols, row = Math.floor(i / cols);
  cam.viewport = new Viewport(col / cols, 1 - (row + 1) / rowsN, 1 / cols, 1 / rowsN);
  cams.push(cam);
  const lab = document.createElement('div');
  lab.textContent = id;
  Object.assign(lab.style, { position: 'absolute', left: col * tile + 6 + 'px', top: (row * tile + 4) + 'px', font: '12px sans-serif', color: '#333', background: 'rgba(255,255,255,.6)', padding: '1px 4px' });
  document.body.appendChild(lab);
});
scene.activeCameras = cams;
scene.executeWhenReady(() => {
  scene.render();
  scene.render();
  window.__stats = { ...conv.stats };
  window.__done = list.length;
});
