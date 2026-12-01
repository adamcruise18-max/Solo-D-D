// Fast room queries on a flat grid of boxes (M4 of the Babylon.js plan: replaces three-mesh-bvh,
// so the aim and wall tests need no 3D library and work the same under three.js and Babylon).
// The solid boxes of a room (walls, shelves, counters, a closed gate) go into 1 m grid cells.
// - blockedFast: is a box between the eye and an item? (item aim and pick-up)
// - boxesNear: only the boxes near the player, for wall collision each frame.
// Same answers as the plain loops (src/engine/interior.js collide, blockedSlab below):
// test/roomgrid.test.js checks this on real rooms.

const CELL = 1; // metres

// inset: the slab test uses boxes 2 cm smaller.
export function boxLimits(b, inset = 0.02) {
  return {
    lo: [b.x - b.w / 2 + inset, 0, b.z - b.d / 2 + inset],
    hi: [b.x + b.w / 2 - inset, (b.h || 9) - inset, b.z + b.d / 2 - inset],
  };
}

export function roomIndex(boxes) {
  const lim = boxes.map((b) => boxLimits(b));
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const { lo, hi } of lim) { x0 = Math.min(x0, lo[0]); z0 = Math.min(z0, lo[2]); x1 = Math.max(x1, hi[0]); z1 = Math.max(z1, hi[2]); }
  if (!boxes.length) return { boxes, lim, cells: null };
  const nx = Math.max(1, Math.ceil((x1 - x0) / CELL)), nz = Math.max(1, Math.ceil((z1 - z0) / CELL));
  const cells = Array.from({ length: nx * nz }, () => []);
  lim.forEach(({ lo, hi }, i) => {
    const [a, b, c, d] = span({ x0, z0, nx, nz }, lo[0], lo[2], hi[0], hi[2]);
    for (let iz = c; iz <= d; iz++) for (let ix = a; ix <= b; ix++) cells[iz * nx + ix].push(i);
  });
  return { boxes, lim, cells, x0, z0, nx, nz, mark: new Uint32Array(boxes.length), stamp: 0 };
}
function span(G, xa, za, xb, zb) {
  const cl = (v, n) => Math.min(n - 1, Math.max(0, v));
  return [cl(Math.floor((xa - G.x0) / CELL), G.nx), cl(Math.floor((xb - G.x0) / CELL), G.nx), cl(Math.floor((za - G.z0) / CELL), G.nz), cl(Math.floor((zb - G.z0) / CELL), G.nz)];
}
// Box numbers whose grid cells meet the rectangle, each once, in their first order.
function near(R, xa, za, xb, zb) {
  if (!R.cells) return [];
  if (xb < R.x0 || zb < R.z0 || xa > R.x0 + R.nx * CELL || za > R.z0 + R.nz * CELL) return [];
  const st = ++R.stamp;
  const out = [];
  const [a, b, c, d] = span(R, xa, za, xb, zb);
  for (let iz = c; iz <= d; iz++) for (let ix = a; ix <= b; ix++) {
    for (const i of R.cells[iz * R.nx + ix]) if (R.mark[i] !== st) { R.mark[i] = st; out.push(i); }
  }
  return out.sort((p, q) => p - q);
}

// Is a box between `from` and `to` (both {x,y,z}), on the part of the line up to `end`
// (0..1 of the way)? A start point inside a box counts as blocked, as in the slab test.
export function blockedFast(R, from, to, end = 1) {
  const ex = from.x + (to.x - from.x) * end, ez = from.z + (to.z - from.z) * end;
  const list = near(R, Math.min(from.x, ex), Math.min(from.z, ez), Math.max(from.x, ex), Math.max(from.z, ez));
  for (const i of list) if (slab(R.lim[i], from, to, end)) return true;
  return false;
}

// The boxes that come within `r` of (x, z), in their first order (collide() needs it).
export function boxesNear(R, x, z, r) {
  const m = r + 0.05;
  return near(R, x - m, z - m, x + m, z + m).filter((i) => {
    const { lo, hi } = R.lim[i];
    return hi[0] >= x - m && lo[0] <= x + m && hi[2] >= z - m && lo[2] <= z + m;
  }).map((i) => R.boxes[i]);
}

function slab({ lo, hi }, from, to, end) {
  const p0 = [from.x, from.y, from.z];
  const v = [to.x - from.x, to.y - from.y, to.z - from.z];
  let t0 = 0;
  let t1 = end;
  for (let k = 0; k < 3; k++) {
    if (Math.abs(v[k]) < 1e-9) { if (p0[k] < lo[k] || p0[k] > hi[k]) return false; continue; }
    let a = (lo[k] - p0[k]) / v[k];
    let c = (hi[k] - p0[k]) / v[k];
    if (a > c) [a, c] = [c, a];
    t0 = Math.max(t0, a);
    t1 = Math.min(t1, c);
    if (t0 > t1) return false;
  }
  return true;
}

// The plain loop over every box (the slab test the 3D view used first). Tests compare with it.
export function blockedSlab(boxes, from, to, end = 1) {
  for (const b of boxes) if (slab(boxLimits(b), from, to, end)) return true;
  return false;
}
