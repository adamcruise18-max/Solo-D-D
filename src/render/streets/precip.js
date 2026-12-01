// Rain and snow around the player in the three.js street view. One draw call: rain is short
// lines, snow is soft points. The drops move in precipsim.js (shared with the Babylon.js world).
// set(sc) takes the scene values (src/engine/scene.js); update(dt, cameraPos) moves them.
import { BufferGeometry, BufferAttribute, LineSegments, LineBasicMaterial, Points, PointsMaterial, Group, CanvasTexture } from 'three';
import { createPrecipSim } from './precipsim.js';

function flake() {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.5, 'rgba(255,255,255,.6)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 32, 32);
  return new CanvasTexture(c);
}

export function createPrecip({ count = 1000 } = {}) {
  const sim = createPrecipSim({ count });
  const rainGeo = new BufferGeometry();
  const rainPos = new BufferAttribute(sim.rain, 3);
  rainGeo.setAttribute('position', rainPos);
  const rainMat = new LineBasicMaterial({ color: 0xb9c6d2, transparent: true, opacity: 0.45, depthWrite: false, fog: true });
  const rain = new LineSegments(rainGeo, rainMat);
  const snowGeo = new BufferGeometry();
  const snowPos = new BufferAttribute(sim.snow, 3);
  snowGeo.setAttribute('position', snowPos);
  const snowMat = new PointsMaterial({ color: 0xffffff, size: 0.13, map: flake(), transparent: true, opacity: 0.9, depthWrite: false, sizeAttenuation: true });
  const snow = new Points(snowGeo, snowMat);
  rain.frustumCulled = snow.frustumCulled = false;
  rain.visible = snow.visible = false;
  const object = new Group();
  object.add(rain, snow);

  function set(sc) {
    sim.set(sc);
    rain.visible = sim.kind === 'rain';
    snow.visible = sim.kind === 'snow';
  }
  function update(dt, cam) {
    if (!sim.step(dt, cam)) return;
    (sim.kind === 'rain' ? rainPos : snowPos).needsUpdate = true;
  }
  function dispose() {
    rainGeo.dispose(); snowGeo.dispose(); rainMat.dispose(); snowMat.map?.dispose(); snowMat.dispose();
  }
  return { object, set, update, dispose, kind: () => sim.kind };
}
