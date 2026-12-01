// The wall and roof textures of the street cells, drawn on a 2D canvas. No 3D library here:
// the three.js street view (view.js) and the Babylon.js world (../babylon/streets.js) both
// use these. White base: the vertex colour of each wall or roof paints it.
//
//   TEXTURES[part] = { w, h, draw(g, w, h) }   part: wallsHouse | wallsShop | wallsPlain | roofs

// One tile = 3 m of wall by one 2.8 m floor.
function siding(g, w, h) {
  g.fillStyle = '#f4f1ea'; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(0,0,0,.07)'; g.lineWidth = 1;
  for (let y = 4; y < h; y += 8) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  // window with a light frame
  g.fillStyle = '#fbf8f0'; g.fillRect(36, 34, 56, 50);
  g.fillStyle = '#3c4a55'; g.fillRect(40, 38, 48, 42);
  g.fillStyle = 'rgba(190,215,230,.35)'; g.fillRect(40, 38, 20, 42);
  g.fillStyle = '#fbf8f0'; g.fillRect(62, 38, 3, 42);
}
function shop(g, w) {
  g.fillStyle = '#f2efe8'; g.fillRect(0, 0, w, w);
  g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(0, 0, w, 10); // band at the top of each floor
  g.fillStyle = '#34424c'; g.fillRect(6, 40, w - 12, 82);
  g.fillStyle = 'rgba(200,220,232,.28)'; g.fillRect(6, 40, 40, 82);
  g.fillStyle = '#d9d5cc'; g.fillRect(w / 2 - 2, 40, 4, 82);
}
function plain(g, w, h) {
  g.fillStyle = '#f1eee7'; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(0,0,0,.08)';
  for (let x = 0; x < w; x += 8) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
}
function roof(g, w, h) {
  g.fillStyle = '#eeeeee'; g.fillRect(0, 0, w, h);
  let s = 3;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let y = 0; y < h; y += 8) {
    g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(0, y, w, 1);
    for (let x = (y / 8) % 2 ? 4 : 0; x < w; x += 8) { g.fillStyle = `rgba(0,0,0,${0.03 + r() * 0.07})`; g.fillRect(x, y + 1, 7, 7); }
  }
}

export const TEXTURES = {
  wallsHouse: { w: 128, h: 128, draw: siding },
  wallsShop: { w: 128, h: 128, draw: shop },
  wallsPlain: { w: 64, h: 64, draw: plain },
  roofs: { w: 64, h: 64, draw: roof },
};

// Wet streets and roofs are darker; snow cover makes them a little brighter, so it reads
// as snow under a gray sky. Returns the brightness of the ground and roof materials (1 = as made).
export function surfaceShade(sc, snow = 0) {
  const wet = sc?.precip === 'rain' ? 0.5 + 0.5 * (sc.precipStrength ?? 0.6) : 0;
  const lift = 0.25 * (snow || 0);
  return { wet, ground: 1 - 0.22 * wet + lift, roofs: 1 - 0.15 * wet + lift };
}
