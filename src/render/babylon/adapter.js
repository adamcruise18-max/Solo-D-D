// Bridge for the move from three.js (milestone 2 of the Babylon.js plan): turns a three.js
// BufferGeometry from the existing street cell builder into Babylon VertexData arrays.
// The scene runs right-handed (scene.useRightHandedSystem), so positions and triangle order stay.
// three.js keeps vertex colors linear and converts at output; Babylon's StandardMaterial works in
// gamma space, so colors are converted to sRGB here. Goes away when the cell builder (M3) makes
// plain arrays itself.
const toSrgb = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);

export function vertexArrays(geo) {
  if (!geo) return null;
  const a = geo.attributes || {};
  const positions = a.position ? Array.from(a.position.array) : [];
  const n = positions.length / 3;
  const normals = a.normal ? Array.from(a.normal.array) : null;
  const uvs = a.uv ? Array.from(a.uv.array) : null;
  let colors = null;
  if (a.color) {
    colors = new Array(n * 4);
    const c = a.color.array; const k = a.color.itemSize || 3;
    for (let i = 0; i < n; i++) {
      colors[i * 4] = toSrgb(c[i * k]); colors[i * 4 + 1] = toSrgb(c[i * k + 1]); colors[i * 4 + 2] = toSrgb(c[i * k + 2]); colors[i * 4 + 3] = 1;
    }
  }
  let indices;
  if (geo.index) indices = Array.from(geo.index.array);
  else { indices = new Array(n); for (let i = 0; i < n; i++) indices[i] = i; }
  return { positions, normals, uvs, colors, indices };
}
