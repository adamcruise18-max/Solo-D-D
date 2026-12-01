// Babylon.js world view (Adam, 2026-11-27: real-time first-person survival built with Babylon.js).
// Milestone 2 of the migration plan: the engine-owned base. A full-screen Babylon scene, a
// first-person walker on the real streets (cells from docs/data/streets/ through the engine
// streamer), and the real-time clock: game time runs while the view is open, as a live game does.
// Content stays with its owners: street cells come as plain arrays from the cell builder, and
// streets.js (streets thread, M3) adds textures, rain and snow, and doors. Insides and props: M4.
//
//   const view = openWorld({ canvas, state, cells, start: { x, z }, onSave, onExit })
//   view.dispose()
import { Engine } from '@babylonjs/core/Engines/engine.js';
import { Scene } from '@babylonjs/core/scene.js';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js';
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color.js';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight.js';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight.js';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import { buildCell, collide } from '../streets/geometry.js';
import { createStreamer } from '../../core/streamer.js';
import { classify } from '../../core/cells.js';
import { WORLD_GRID } from '../../engine/worldgrid.js';
import { createGameRealtime } from '../../engine/realtime.js';
import { sceneEnv } from '../../engine/scene.js';

const CELL = WORLD_GRID.cellMeters;
const RINGS = { active: 0, near: 1, mid: 2, edge: 3, far: 3 };
export const EYE = 1.62; // metres
export const WALK_SPEED = 2.6; // m/s, the same as the three.js views
export const SPRINT_SPEED = 4.4;
const RADIUS = 0.35;
const PARTS = ['ground', 'wallsHouse', 'wallsShop', 'wallsPlain', 'roofs', 'props'];

export function openWorld(opts) {
  const { canvas, state } = opts;
  const engine = new Engine(canvas, true, { preserveDrawingBuffer: false, stencil: false }, true);
  engine.setHardwareScalingLevel(1 / Math.min(window.devicePixelRatio || 1, 1.5));
  const scene = new Scene(engine);
  scene.useRightHandedSystem = true; // same axes and triangle order as the three.js cell builder
  scene.skipPointerMovePicking = true;
  const camera = new FreeCamera('eye', new Vector3(opts.start.x, EYE, opts.start.z), scene);
  camera.minZ = 0.1; camera.maxZ = 900; camera.fov = 70 * Math.PI / 180; camera.inputs.clear();
  const hemi = new HemisphericLight('sky', new Vector3(0, 1, 0), scene);
  hemi.groundColor = new Color3(0.3, 0.3, 0.24);
  const sun = new DirectionalLight('sun', new Vector3(-0.2, -1, -0.5), scene);
  scene.fogMode = Scene.FOGMODE_LINEAR;

  // One material per part, colors from the cells (vertex colors).
  const mats = {};
  for (const k of PARTS) {
    const m = new StandardMaterial(k, scene);
    m.specularColor = new Color3(0, 0, 0);
    m.backFaceCulling = k !== 'props' && k !== 'ground';
    if (k === 'ground') { m.zOffset = 1; }
    mats[k] = m;
  }

  // ---------- light from the game time and weather ----------
  let lastLook = '';
  function applyLight() {
    const sc = sceneEnv(state);
    const day = sc.daylight; const cloud = sc.cloud ?? 0.5;
    const key = `${day.toFixed(2)}|${cloud.toFixed(2)}|${sc.precip}|${sc.fog}`;
    if (key === lastLook) return;
    lastLook = key;
    const night = new Color3(0.05, 0.07, 0.12); const clear = new Color3(0.66, 0.78, 0.89); const gray = new Color3(0.62, 0.65, 0.68);
    const skyDay = Color3.Lerp(clear, gray, Math.min(1, cloud * 1.2));
    const sky = Color3.Lerp(night, skyDay, day);
    scene.clearColor = new Color4(sky.r, sky.g, sky.b, 1);
    scene.fogColor = sky;
    const wet = sc.precip === 'rain';
    scene.fogStart = sc.fog ? 30 : wet ? 60 : 90; scene.fogEnd = sc.fog ? 220 : wet ? 380 : 520;
    hemi.intensity = 0.25 + 0.75 * day;
    sun.intensity = day * 1.1 * (1 - 0.55 * cloud);
    const h = Math.max(0.15, sc.sunHeight ?? 0.5);
    sun.direction = new Vector3(-0.3, -(0.3 + h), -0.8);
  }

  // ---------- cells ----------
  const known = new Set(opts.cells || []);
  const shown = new Map();
  const look = opts.look || { season: 'winter' };
  async function load(key) {
    if (!known.has(key)) return { empty: true };
    const res = await fetch(`${opts.base || 'data/streets/'}${key.replace(',', '_')}.json`);
    if (!res.ok) throw new Error(`cell ${key}: ${res.status}`);
    const m = buildCell(await res.json(), { lod: 0, look, fine: opts.fine ?? true });
    const [cx, cz] = key.split(',').map(Number);
    const root = new TransformNode(`cell ${key}`, scene);
    root.position.set(cx * CELL, 0, cz * CELL);
    let props = null; let tris = 0;
    for (const k of PARTS) {
      const v = m[k]; // plain arrays from the cell builder (positions, normals, sRGB colors, uvs, indices)
      if (!v || !v.positions.length) continue;
      const mesh = new Mesh(`${key} ${k}`, scene);
      const vd = new VertexData();
      vd.positions = v.positions; vd.indices = v.indices;
      if (v.normals) vd.normals = v.normals; if (v.colors) vd.colors = v.colors; if (v.uvs) vd.uvs = v.uvs;
      vd.applyToMesh(mesh, false);
      mesh.material = mats[k]; mesh.parent = root; mesh.isPickable = false;
      mesh.freezeWorldMatrix(); mesh.doNotSyncBoundingInfo = true;
      if (k === 'props') props = mesh;
      tris += v.indices.length / 3;
    }
    root.setEnabled(false);
    return { root, props, colliders: m.colliders, doors: m.doors, x0: cx * CELL, z0: cz * CELL, tris };
  }
  function unload(key, d) {
    if (!d || d.empty) return;
    d.root.dispose(false, false);
    shown.delete(key);
  }
  const streamer = createStreamer({ load, unload, maxLoaded: 40, maxInFlight: 4, cost: (k, d) => (d && !d.empty ? 1 : 0.1) });
  let snap = opts.snapToDoor !== false; // start at the nearest door, outside (not inside a house)
  streamer.on((ev) => {
    if (ev.type === 'loaded' && ev.data && !ev.data.empty) { ev.data.root.setEnabled(true); shown.set(ev.key, ev.data); }
    if (snap && ev.type === 'loaded' && ev.key === lastCellKey) {
      snap = false;
      let best = null, bd = 60;
      for (const d of shown.values()) {
        for (const door of d.doors) {
          const dd = Math.hypot(door.x + d.x0 - pos.x, door.z + d.z0 - pos.z);
          if (dd < bd) { bd = dd; best = { x: door.x + d.x0 + door.nx * 1.2, z: door.z + d.z0 + door.nz * 1.2, nx: door.nx, nz: door.nz }; }
        }
      }
      if (best) { pos.x = best.x; pos.z = best.z; yaw = Math.atan2(best.nx, best.nz); }
    }
  });
  let lastCellKey = '';
  function updateCells(force) {
    const ll = WORLD_GRID.toLatLon({ x: pos.x, z: pos.z });
    const here = WORLD_GRID.cellAt(ll);
    if (!force && here.key === lastCellKey) return;
    lastCellKey = here.key;
    const tiers = classify(WORLD_GRID, ll, { rings: RINGS });
    streamer.update(tiers);
    for (const [key, d] of shown) if (d.props) d.props.setEnabled(tiers.get(key) === 'active' || tiers.get(key) === 'near');
  }

  // ---------- player ----------
  const pos = { x: opts.start.x, z: opts.start.z };
  let yaw = opts.yaw ?? 0, pitch = 0;
  const keys = new Set();
  const onKey = (e) => {
    if (e.type === 'keydown') keys.add(e.code); else keys.delete(e.code);
    if (e.type === 'keydown' && e.code === 'Escape' && opts.onExit) opts.onExit();
  };
  const onMouse = (e) => {
    if (document.pointerLockElement !== canvas) return;
    yaw -= e.movementX * 0.0025;
    pitch = Math.max(-1.45, Math.min(1.45, pitch - e.movementY * 0.0025));
  };
  const onClick = () => { if (document.pointerLockElement !== canvas) canvas.requestPointerLock?.(); };
  window.addEventListener('keydown', onKey); window.addEventListener('keyup', onKey);
  document.addEventListener('mousemove', onMouse); canvas.addEventListener('click', onClick);
  const onVis = () => { if (document.hidden) rt.pause('hidden'); else rt.resume('hidden'); };
  document.addEventListener('visibilitychange', onVis);

  function collidersNear() {
    const out = [];
    const cx = Math.floor(pos.x / CELL), cz = Math.floor(pos.z / CELL);
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const d = shown.get(`${cx + dx},${cz + dz}`);
      if (!d) continue;
      for (const [a, b, c, e] of d.colliders) {
        const x0 = a + d.x0, z0 = b + d.z0, x1 = c + d.x0, z1 = e + d.z0;
        if (Math.min(x0, x1) > pos.x + 6 || Math.max(x0, x1) < pos.x - 6 || Math.min(z0, z1) > pos.z + 6 || Math.max(z0, z1) < pos.z - 6) continue;
        out.push([x0, z0, x1, z1]);
      }
    }
    return out;
  }

  // ---------- real time ----------
  const rt = createGameRealtime();
  let walkedM = 0; let saveAcc = 0;
  function frame() {
    const dtMs = engine.getDeltaTime(); // the real-time driver caps long frames itself
    const dt = Math.min(dtMs, 100) / 1000; // walking: at most 0.1 s a frame (no jumps through walls)
    let fx = 0, fz = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) fz -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) fz += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) fx -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) fx += 1;
    const moving = (fx || fz) && !state.dead;
    if (moving) {
      const len = Math.hypot(fx, fz); fx /= len; fz /= len;
      const speed = keys.has('ShiftLeft') || keys.has('ShiftRight') ? SPRINT_SPEED : WALK_SPEED;
      const s = Math.sin(yaw), c = Math.cos(yaw);
      // forward is -z at yaw 0 (right-handed, as in the three.js views)
      const dx = (fx * c + fz * s) * speed * dt, dz = (-fx * s + fz * c) * speed * dt;
      const [nx, nz] = collide(pos.x + dx, pos.z + dz, RADIUS, collidersNear());
      walkedM += Math.hypot(nx - pos.x, nz - pos.z);
      pos.x = nx; pos.z = nz;
      updateCells(false);
    }
    rt.setMode(moving ? 'walk' : 'rest');
    rt.tick(state, dtMs);
    if (walkedM > 1) { const mi = walkedM / 1609.34; state.stats.miles = (state.stats.miles || 0) + mi; walkedM = 0; }
    state.pos = WORLD_GRID.toLatLon({ x: pos.x, z: pos.z });
    camera.position.set(pos.x, EYE, pos.z);
    camera.rotation.set(-pitch, yaw, 0);
    applyLight();
    saveAcc += dtMs;
    if (saveAcc > 10000 && opts.onSave) { saveAcc = 0; opts.onSave(state); }
    if (opts.onFrame) opts.onFrame({ state, fps: engine.getFps(), rt });
  }
  scene.onBeforeRenderObservable.add(frame);
  updateCells(true);
  applyLight();
  engine.runRenderLoop(() => scene.render());
  const onResize = () => engine.resize();
  window.addEventListener('resize', onResize);

  const api = {
    engine, scene, camera, rt, pos,
    mats, // one material per cell part: content modules (../babylon/streets.js) dress them
    // doors in the loaded cells, in world metres (wx, wz); kind: 0 house, 'car', ... or all
    doors: (kind) => [...shown.values()].flatMap((d) => d.doors.filter((x) => kind === undefined || x.kind === kind).map((x) => ({ ...x, wx: x.x + d.x0, wz: x.z + d.z0 }))),
    // the dev tools (src/dev/devtools.js) and browser checks look for these
    info: () => ({ fps: engine.getFps(), meshes: scene.meshes.length, cells: [...shown.keys()], minutes: rt.total(), time: state.time }),
    walk(dx, dz) { const n = Math.ceil(Math.hypot(dx, dz) / 2); for (let i = 0; i < n; i++) { const [nx, nz] = collide(pos.x + dx / n, pos.z + dz / n, RADIUS, collidersNear()); pos.x = nx; pos.z = nz; } updateCells(false); },
    idle: () => streamer.idle({ timeoutMs: 15000 }),
    look: (y, p = 0) => { yaw = y; pitch = p; },
    dispose() {
      if (opts.onSave) opts.onSave(state);
      window.removeEventListener('keydown', onKey); window.removeEventListener('keyup', onKey);
      document.removeEventListener('mousemove', onMouse); canvas.removeEventListener('click', onClick);
      document.removeEventListener('visibilitychange', onVis); window.removeEventListener('resize', onResize);
      engine.stopRenderLoop(); scene.dispose(); engine.dispose();
    },
  };
  return api;
}
