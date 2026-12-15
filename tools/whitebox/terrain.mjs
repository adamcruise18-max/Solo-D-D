// Ground height for the white box: the USGS 10 m DEM of the 15-mile area (tools/topo/).
// No dependencies: a small reader for 16-bit greyscale PNG files.
import fs from 'node:fs';
import zlib from 'node:zlib';

/** Read a 16-bit greyscale, non-interlaced PNG. Returns { w, h, data: Uint16Array }. */
export function readPng16Gray(buf) {
  let pos = 8, w = 0, h = 0;
  const idat = [];
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos), type = buf.toString('ascii', pos + 4, pos + 8), d = buf.subarray(pos + 8, pos + 8 + len);
    if (type === 'IHDR') {
      w = d.readUInt32BE(0); h = d.readUInt32BE(4);
      if (d[8] !== 16 || d[9] !== 0 || d[12] !== 0) throw new Error('Only 16-bit greyscale, non-interlaced PNG files are read.');
    } else if (type === 'IDAT') idat.push(d);
    else if (type === 'IEND') break;
    pos += 12 + len;
  }
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = w * 2, bpp = 2, data = new Uint16Array(w * h);
  let prev = Buffer.alloc(stride), cur = Buffer.alloc(stride);
  for (let y = 0; y < h; y++) {
    const o = y * (stride + 1), f = raw[o];
    for (let i = 0; i < stride; i++) {
      const x = raw[o + 1 + i], a = i >= bpp ? cur[i - bpp] : 0, b = prev[i], c = i >= bpp ? prev[i - bpp] : 0;
      let v;
      if (f === 0) v = x;
      else if (f === 1) v = x + a;
      else if (f === 2) v = x + b;
      else if (f === 3) v = x + ((a + b) >> 1);
      else { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v = x + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c); }
      cur[i] = v & 255;
    }
    for (let i = 0; i < w; i++) data[y * w + i] = (cur[2 * i] << 8) | cur[2 * i + 1];
    [prev, cur] = [cur, prev];
  }
  return { w, h, data };
}

/**
 * Height function (x east, z south, metres from home) -> metres above the home ground.
 * meta is the DEM .json (x_range_m, z_range_m, spacing_m, height_m.min/max). Bilinear; clamps at the edge.
 */
export function makeHeight(img, meta, zero) {
  const x0 = meta.x_range_m[0], z0 = meta.z_range_m[0], s = meta.spacing_m;
  const k = (meta.height_m.max - meta.height_m.min) / 65535, base = meta.height_m.min - zero;
  const at = (i, j) => img.data[Math.min(img.h - 1, Math.max(0, j)) * img.w + Math.min(img.w - 1, Math.max(0, i))];
  return (x, z) => {
    const fx = (x - x0) / s, fz = (z - z0) / s, i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
    const top = at(i, j) * (1 - u) + at(i + 1, j) * u, bot = at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u;
    return base + (top * (1 - v) + bot * v) * k;
  };
}

/** Load the DEM from files. Returns null if the files are not there. */
export function loadHeight(pngPath, jsonPath, zero) {
  if (!fs.existsSync(pngPath) || !fs.existsSync(jsonPath)) return null;
  return makeHeight(readPng16Gray(fs.readFileSync(pngPath)), JSON.parse(fs.readFileSync(jsonPath, 'utf8')), zero);
}
