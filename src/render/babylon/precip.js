// Rain and snow around the player in the Babylon.js world. The drops move in
// ../streets/precipsim.js (shared with the three.js street view); this draws them:
// rain as a line list, snow as a point cloud. Two meshes, one shown at a time.
//
//   const p = createBabylonPrecip(scene, { count })
//   p.set(sc); p.update(dt, cameraPos); p.dispose()
import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer.js';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
import { Material } from '@babylonjs/core/Materials/material.js';
import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import { createPrecipSim } from '../streets/precipsim.js';

function dropMesh(name, scene, positions, mode, color, alpha) {
  const mesh = new Mesh(name, scene);
  const vd = new VertexData();
  vd.positions = positions;
  vd.indices = Uint32Array.from({ length: positions.length / 3 }, (_, i) => i);
  vd.applyToMesh(mesh, true);
  const mat = new StandardMaterial(`${name} mat`, scene);
  mat.disableLighting = true; mat.emissiveColor = color; mat.diffuseColor = new Color3(0, 0, 0);
  mat.alpha = alpha; mat.fillMode = mode; mat.backFaceCulling = false; mat.disableDepthWrite = true;
  if (mode === Material.PointListDrawMode) mat.pointSize = 3;
  mesh.material = mat;
  mesh.isPickable = false; mesh.alwaysSelectAsActiveMesh = true; mesh.setEnabled(false);
  return mesh;
}

export function createBabylonPrecip(scene, { count = 1000 } = {}) {
  const sim = createPrecipSim({ count });
  const rain = dropMesh('rain', scene, sim.rain, Material.LineListDrawMode, new Color3(0.73, 0.78, 0.82), 0.45);
  const snow = dropMesh('snow', scene, sim.snow, Material.PointListDrawMode, new Color3(1, 1, 1), 0.9);
  return {
    set(sc) {
      sim.set(sc);
      rain.setEnabled(sim.kind === 'rain');
      snow.setEnabled(sim.kind === 'snow');
    },
    update(dt, cam) {
      if (!sim.step(dt, cam)) return;
      if (sim.kind === 'rain') rain.updateVerticesData(VertexBuffer.PositionKind, sim.rain, false, false);
      else snow.updateVerticesData(VertexBuffer.PositionKind, sim.snow, false, false);
    },
    kind: () => sim.kind,
    dispose() { rain.material.dispose(); snow.material.dispose(); rain.dispose(); snow.dispose(); },
  };
}
