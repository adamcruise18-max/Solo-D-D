// Rain and snow around the player: the moving drops only, no 3D library. The three.js view
// (precip.js) and the Babylon.js world (../babylon/precip.js) draw what this fills in.
// Rain is short lines that fall fast and lean with the wind; snow is soft points that drift.
//
//   const sim = createPrecipSim({ count })
//   sim.set(sc)                  scene values (src/engine/scene.js): precip, precipStrength, windMph
//   sim.step(dt, cameraPos)      moves the drops, fills sim.rain (count*6) or sim.snow (count*3)
//   sim.kind                     'none' | 'rain' | 'snow'
export const BOX = 36; // metres around the player, each way (x, z)
export const TOP = 18; // metres above the eye
export const HIDDEN_Y = -100; // drops not in use go under the ground

export function createPrecipSim({ count = 1000 } = {}) {
  let s = 12345;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const drops = new Float32Array(count * 3); // x, y, z relative to the box
  for (let i = 0; i < count; i++) { drops[i * 3] = rnd() * BOX * 2 - BOX; drops[i * 3 + 1] = rnd() * TOP * 1.5 - 2; drops[i * 3 + 2] = rnd() * BOX * 2 - BOX; }
  const speed = new Float32Array(count);
  for (let i = 0; i < count; i++) speed[i] = 0.8 + rnd() * 0.4;
  const rain = new Float32Array(count * 6); // two ends per line
  const snow = new Float32Array(count * 3);
  rain.fill(HIDDEN_Y); for (let i = 0; i < count; i++) snow[i * 3 + 1] = HIDDEN_Y;

  const sim = { count, rain, snow, kind: 'none', strength: 0, wind: 0, t: 0 };
  sim.set = (sc) => {
    sim.kind = sc?.precip === 'rain' || sc?.precip === 'snow' ? sc.precip : 'none';
    sim.strength = Math.max(0.15, Math.min(1, sc?.precipStrength ?? 0.6));
    sim.wind = Math.min(40, sc?.windMph || 0);
  };
  sim.step = (dt, cam) => {
    const { kind, strength, wind } = sim;
    if (kind === 'none') return false;
    sim.t += dt;
    const t = sim.t;
    const n = Math.floor(count * strength);
    const fall = kind === 'rain' ? 11 : 1.1;
    const lean = (kind === 'rain' ? 0.06 : 0.04) * wind; // metres sideways per metre down
    const pos = kind === 'rain' ? rain : snow;
    for (let i = 0; i < count; i++) {
      let y = drops[i * 3 + 1] - fall * speed[i] * dt;
      let x = drops[i * 3] + lean * fall * speed[i] * dt;
      if (y < -2) y += TOP * 1.5;
      if (x > BOX) x -= BOX * 2;
      drops[i * 3] = x; drops[i * 3 + 1] = y;
      // keep each drop in a box that follows the player (wraps at the edges)
      const wx = cam.x + ((((x - cam.x) % (BOX * 2)) + BOX * 3) % (BOX * 2)) - BOX;
      const wz = cam.z + ((((drops[i * 3 + 2] - cam.z) % (BOX * 2)) + BOX * 3) % (BOX * 2)) - BOX;
      const wy = cam.y + y;
      if (i >= n) { // lighter rain: fewer drops (hide the rest under the ground)
        if (kind === 'rain') for (let k = 0; k < 6; k++) pos[i * 6 + k] = HIDDEN_Y;
        else { pos[i * 3] = 0; pos[i * 3 + 1] = HIDDEN_Y; pos[i * 3 + 2] = 0; }
        continue;
      }
      if (kind === 'rain') {
        const len = 0.5 + 0.3 * strength;
        pos[i * 6] = wx; pos[i * 6 + 1] = wy; pos[i * 6 + 2] = wz;
        pos[i * 6 + 3] = wx - lean * len; pos[i * 6 + 4] = wy + len; pos[i * 6 + 5] = wz;
      } else {
        pos[i * 3] = wx + Math.sin(t * 0.9 + i) * 0.3; pos[i * 3 + 1] = wy; pos[i * 3 + 2] = wz + Math.cos(t * 0.7 + i * 1.3) * 0.3;
      }
    }
    return true;
  };
  return sim;
}
