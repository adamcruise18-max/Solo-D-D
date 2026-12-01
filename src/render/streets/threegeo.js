// The plain cell arrays (geometry.js / mesh.js) as a three.js BufferGeometry, for the
// three.js street view. three.js keeps vertex colours linear, so the sRGB colours go back
// to linear here. Goes away when the Babylon.js view is the default (milestone 5).
import { BufferGeometry, Float32BufferAttribute } from 'three';

const toLinear = (c) => (c < 0.04045 ? c * 0.0773993808 : Math.pow(c * 0.9478672986 + 0.0521327014, 2.4));

export function threeGeometry(a) {
  if (!a || !a.positions || !a.positions.length) return null;
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(a.positions, 3));
  if (a.normals) g.setAttribute('normal', new Float32BufferAttribute(a.normals, 3));
  if (a.colors) {
    const n = a.colors.length / 4, c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { c[i * 3] = toLinear(a.colors[i * 4]); c[i * 3 + 1] = toLinear(a.colors[i * 4 + 1]); c[i * 3 + 2] = toLinear(a.colors[i * 4 + 2]); }
    g.setAttribute('color', new Float32BufferAttribute(c, 3));
  }
  if (a.uvs) g.setAttribute('uv', new Float32BufferAttribute(a.uvs, 2));
  return g; // non-indexed: the indices are 0, 1, 2, ...
}
