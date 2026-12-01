// Street content for the Babylon.js world (migration milestone 3, streets thread). The engine
// owns the base (world.js: engine, camera, walker, cells, real-time clock); this dresses it:
// the wall and roof textures, rain and snow, wet and snowy streets, and doors with an E prompt.
//
//   const look = streetLook(state)                 season, overgrowth, snow cover now
//   const world = openWorld({ ..., look })
//   const streets = dressStreets(world, { getScene, describeDoor, onDoor, onPrompt })
//   streets.dispose()
//
// Uses these world hooks: scene, camera, pos, mats (one material per cell part), doors(kind).
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture.js';
import { Texture } from '@babylonjs/core/Materials/Textures/texture.js';
import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import { TEXTURES, surfaceShade } from '../streets/textures.js';
import { snowFromScene } from '../streets/snow.js';
import { createBabylonPrecip } from './precip.js';
import { doorAhead, DOOR_REACH } from '../streets/doors.js';
import { sceneEnv } from '../../engine/scene.js';
import { overgrowth } from '../../engine/season.js';
import { WORLD_GRID } from '../../engine/worldgrid.js';

export function streetLook(state) {
  const sc = sceneEnv(state);
  return { season: sc.season, growth: overgrowth(state.time), snow: snowFromScene(sc) };
}

function canvasTexture(part, scene) {
  const { w, h, draw } = TEXTURES[part];
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new DynamicTexture(`${part} tex`, c, scene, true, Texture.TRILINEAR_SAMPLINGMODE);
  t.update(); // the same way up as the three.js canvas textures
  t.wrapU = t.wrapV = Texture.WRAP_ADDRESSMODE;
  t.anisotropicFilteringLevel = 4;
  return t;
}

export function dressStreets(world, opts = {}) {
  const { scene, camera, mats } = world;
  const getScene = opts.getScene || (() => null);
  const look = opts.look || { snow: 0 };
  const texs = [];
  for (const part of Object.keys(TEXTURES)) {
    if (!mats[part]) continue;
    const t = canvasTexture(part, scene);
    mats[part].diffuseTexture = t;
    texs.push(t);
  }
  const touch = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
  const precip = createBabylonPrecip(scene, { count: touch ? 450 : 1100 });

  let sceneAt = -1e9, promptAt = 0, promptDoor = null, promptHtml = null;
  function every() {
    const now = performance.now();
    if (now - sceneAt > 1000) { // weather changes slowly: once a second is enough
      sceneAt = now;
      const sc = getScene();
      precip.set(sc);
      const shade = surfaceShade(sc, look.snow);
      if (mats.ground) mats.ground.diffuseColor = new Color3(shade.ground, shade.ground, shade.ground);
      if (mats.roofs) mats.roofs.diffuseColor = new Color3(shade.roofs, shade.roofs, shade.roofs);
    }
    precip.update(Math.min(scene.getEngine().getDeltaTime(), 100) / 1000, camera.position);
    if (now - promptAt > 150) {
      promptAt = now;
      const near = world.doors().filter((d) => Math.abs(d.wx - world.pos.x) < DOOR_REACH + 1 && Math.abs(d.wz - world.pos.z) < DOOR_REACH + 1);
      promptDoor = doorAhead(near, world.pos, camera.rotation.y);
      const html = promptDoor ? (opts.describeDoor ? opts.describeDoor(promptDoor, toLatLon(promptDoor)) : '<kbd>E</kbd> Door') : null;
      if (html !== promptHtml) { promptHtml = html; if (opts.onPrompt) opts.onPrompt(html); }
    }
  }
  const toLatLon = (d) => WORLD_GRID.toLatLon({ x: d.wx, z: d.wz });
  const obs = scene.onBeforeRenderObservable.add(every);
  function use() {
    if (!promptDoor || !opts.onDoor) return null;
    return opts.onDoor(promptDoor, toLatLon(promptDoor));
  }
  const onKey = (e) => { if (e.code === 'KeyE' && !e.repeat) use(); };
  window.addEventListener('keydown', onKey);
  return {
    precip, use,
    door: () => promptDoor,
    dispose() {
      window.removeEventListener('keydown', onKey);
      scene.onBeforeRenderObservable.remove(obs);
      precip.dispose();
      for (const t of texs) t.dispose();
    },
  };
}
